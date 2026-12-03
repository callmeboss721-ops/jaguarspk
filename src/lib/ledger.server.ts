/** Ledger snapshot + entry helpers shared by the Telegram bot (server-only). */
import type { Sql } from "@/lib/db";
import type { SummaryData } from "@/lib/bot-cards.server";

export const BOT_CATS = [
  { key: "stock", label: "ค่าของ/สต๊อก", icon: "📦" },
  { key: "ship", label: "ค่าส่ง", icon: "🛵" },
  { key: "wage", label: "ค่าแรง", icon: "👷" },
  { key: "rent", label: "ค่าเช่า", icon: "🏠" },
  { key: "util", label: "ค่าน้ำ-ไฟ", icon: "💡" },
  { key: "mkt", label: "การตลาด", icon: "📣" },
  { key: "other", label: "อื่นๆ", icon: "➕" },
] as const;

/** Guess a category from free text, e.g. "ค่าขวด" → stock. */
export function guessCat(text: string): (typeof BOT_CATS)[number]["key"] | null {
  const t = text.toLowerCase();
  const rules: [RegExp, (typeof BOT_CATS)[number]["key"]][] = [
    [/ของ|ขวด|ฝา|น้ำแข็ง|ใบ|วัตถุดิบ|สต๊อก|สต็อก|ซื้อ|ถุง|กล่อง|แพ็ค/, "stock"],
    [/ส่ง|ไรเดอร์|grab|lineman|ไลน์แมน|น้ำมัน|ค่าเดินทาง/, "ship"],
    [/แรง|เงินเดือน|พนักงาน|โอที|ot/, "wage"],
    [/เช่า/, "rent"],
    [/ค่าน้ำ|ค่าไฟ|ไฟฟ้า|ประปา|เน็ต|อินเทอร์เน็ต/, "util"],
    [/โฆษณา|ads|แอด|การตลาด|ป้าย|ใบปลิว/, "mkt"],
  ];
  return rules.find(([re]) => re.test(t))?.[1] ?? null;
}

export async function ledgerSnapshot(sql: Sql): Promise<SummaryData> {
  const [ord] = await sql<{ n: number; total: number }>`
    select count(*)::int as n, coalesce(sum(total),0)::float8 as total from orders
    where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const [pend] = await sql<{ n: number }>`select count(*)::int as n from orders where status in ('received','delivering')`;
  const [li] = await sql<{ income: number; expense: number; slips: number }>`
    select coalesce(sum(amount) filter (where kind='income' and counts),0)::float8 as income,
           coalesce(sum(amount) filter (where kind='expense'),0)::float8 as expense,
           count(*) filter (where source in ('slip','telegram') and slip_ref is not null)::int as slips
    from ledger_entries where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const cats = await sql<{ cat: string; amount: number }>`
    select category as cat, sum(amount)::float8 as amount from ledger_entries
    where kind='expense' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date group by 1 order by 2 desc limit 3`;
  const series = await sql<{ d: string; income: number }>`
    with d as (select generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day')::date as d)
    select d.d::text as d,
      (coalesce((select sum(total) from orders o where o.status <> 'cancelled' and (o.created_at at time zone 'Asia/Bangkok')::date = d.d),0)
       + coalesce((select sum(amount) from ledger_entries l where l.kind='income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d),0))::float8 as income
    from d order by d.d`;
  const [cashRow] = await sql<{ cash: number }>`
    select (coalesce((select sum(total) from orders where status <> 'cancelled' and area ilike '%เงินสด%' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date),0)
          + coalesce((select sum(amount) from ledger_entries where kind='income' and counts and method='cash' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date),0))::float8 as cash`;
  const todays = await sql<{ items_json: string }>`
    select items_json from orders where status <> 'cancelled' and (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date`;
  const agg = new Map<string, { name: string; qty: number; amount: number }>();
  for (const o of todays) {
    try {
      for (const it of JSON.parse(o.items_json) as { name?: string; qty?: number; price?: number }[]) {
        const name = String(it.name ?? "?");
        const cur = agg.get(name) ?? { name, qty: 0, amount: 0 };
        cur.qty += Number(it.qty) || 0;
        cur.amount += (Number(it.qty) || 0) * (Number(it.price) || 0);
        agg.set(name, cur);
      }
    } catch {
      /* skip malformed */
    }
  }
  const income = ord.total + li.income;
  return {
    cash: Math.min(income, cashRow.cash),
    top: [...agg.values()].sort((a, b) => b.amount - a.amount).slice(0, 4),
    income,
    expense: li.expense,
    orders: ord.n,
    pending: pend.n,
    slips: li.slips,
    days: series.map((s) => ({ date: s.d, income: s.income })),
    topCats: cats,
  };
}

export type EntryInput = {
  kind: "income" | "expense";
  amount: number;
  category: string;
  note: string | null;
  slipRef: string | null;
  staff: string;
};

export async function addEntry(sql: Sql, e: EntryInput) {
  const isSlip = !!e.slipRef;
  try {
    const r = await sql<{ id: number }>`
      insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, staff_label)
      values (${e.kind}, ${e.amount}, ${e.category}, ${isSlip ? "transfer" : "cash"}, ${e.note}, 'telegram', ${e.slipRef}, ${e.staff})
      returning id::int as id`;
    return { id: r[0].id, duplicate: false };
  } catch (err) {
    if (e.slipRef && /ledger_slip_ref_uidx|unique|duplicate/i.test(String(err instanceof Error ? err.message : err))) return { id: 0, duplicate: true };
    throw err;
  }
}

export async function todayTotals(sql: Sql) {
  const s = await ledgerSnapshot(sql);
  return { income: s.income, expense: s.expense };
}
