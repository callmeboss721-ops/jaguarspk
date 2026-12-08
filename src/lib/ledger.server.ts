/** Ledger snapshot + Profit Vault snapshot + entry helpers shared by the Telegram bot (server-only). */
import type { Sql } from "@/lib/db";
import type { SummaryData, VaultCardData } from "@/lib/bot-cards.server";

export const BOT_CATS = [
  { key: "ice", label: "ค่าน้ำแข็ง", icon: "🧊" },
  { key: "mixer", label: "มิกเซอร์/ไซรัป", icon: "🧪" },
  { key: "draw", label: "พนักงานเบิก", icon: "👷" },
  { key: "stock", label: "ค่าของ/สต๊อก", icon: "📦" },
  { key: "ship", label: "ค่าส่ง", icon: "🛵" },
  { key: "wage", label: "ค่าแรง", icon: "💵" },
  { key: "rent", label: "ค่าเช่า", icon: "🏠" },
  { key: "util", label: "ค่าน้ำ-ไฟ", icon: "💡" },
  { key: "mkt", label: "การตลาด", icon: "📣" },
  { key: "other", label: "อื่นๆ", icon: "➕" },
] as const;

export const SWEEP_CHANNELS = [
  { key: "bank" as const, label: "โอนเข้าธนาคาร", dest: "บัญชีเก็บกำไรหลัก", icon: "🏦" },
  { key: "cash_safe" as const, label: "เข้าเซฟเงินสด", dest: "เซฟเงินสดเจ้าของ", icon: "🔐" },
  { key: "promptpay" as const, label: "พร้อมเพย์เก็บ", dest: "พร้อมเพย์ส่วนตัว", icon: "📲" },
] as const;

/** Guess a category from free text, e.g. "ค่าน้ำแข็ง" → ice. */
export function guessCat(text: string): (typeof BOT_CATS)[number]["key"] | null {
  const t = text.toLowerCase();
  const rules: [RegExp, (typeof BOT_CATS)[number]["key"]][] = [
    [/น้ำแข็ง|กระสอบ/, "ice"],
    [/น้ำตาลสด|ติ่งฟง|ไซรัป|syrup|มิกเซอร์/, "mixer"],
    [/เบิก/, "draw"],
    [/ของ|ขวด|ฝา|ใบ|แก๊ส|ก๊าซ|น้ำดื่ม|หลอด|สติ๊กเกอร์|สติกเกอร์|ซิป|ซอง|วัตถุดิบ|สต๊อก|สต็อก|ซื้อ|ถุง|กล่อง|แพ็ค|แพ็ก/, "stock"],
    [/ส่ง|ไรเดอร์|grab|lineman|ไลน์แมน|น้ำมัน|ค่าเดินทาง|แกร็บ/, "ship"],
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

const ensuredProfitSweepsSql = new WeakSet<object>();

export async function ensureProfitSweepsTable(sql: Sql) {
  const key = sql as unknown as object;
  if (ensuredProfitSweepsSql.has(key)) return;
  await sql`
    create table if not exists profit_sweeps (
      id          bigserial primary key,
      amount      numeric(12,2) not null check (amount > 0),
      channel     text not null default 'bank' check (channel in ('bank','cash_safe','promptpay')),
      destination text not null default 'บัญชีเก็บกำไรหลัก',
      note        text,
      staff_label text,
      created_at  timestamptz not null default now()
    )`;
  ensuredProfitSweepsSql.add(key);
}

/** Snapshot of cumulative Profit Vault (net profit, total swept into safe/bank, unswept available, 7-day sweep vs profit). */
export async function vaultSnapshot(sql: Sql): Promise<VaultCardData> {
  await ensureProfitSweepsTable(sql);
  const stockRows = await sql<{ item_id: string; cost: number }>`
    select item_id, cost::float8 as cost from stock_levels where cost > 0`;
  const costMap = new Map<string, number>(stockRows.map((r) => [r.item_id, Number(r.cost) || 0]));

  const allOrders = await sql<{ total: number; items_json: string; bkk_date: string }>`
    select total::float8 as total, items_json, (created_at at time zone 'Asia/Bangkok')::date::text as bkk_date
    from orders where status <> 'cancelled'`;

  let allOrderRev = 0;
  let allCogs = 0;
  const dailyOrderNet = new Map<string, number>();
  for (const o of allOrders) {
    let orderCost = 0;
    try {
      const parsed = JSON.parse(String(o.items_json || "[]")) as { id?: string; qty?: number }[];
      if (Array.isArray(parsed)) {
        for (const it of parsed) orderCost += (costMap.get(String(it?.id ?? "")) ?? 0) * (Number(it?.qty) || 0);
      }
    } catch {
      /* ignore */
    }
    allOrderRev += o.total;
    allCogs += orderCost;
    dailyOrderNet.set(o.bkk_date, (dailyOrderNet.get(o.bkk_date) ?? 0) + (o.total - orderCost));
  }

  const [allLedger] = await sql<{ inc: number; exp_ops: number; exp_stock: number }>`
    select
      coalesce(sum(amount) filter (where kind = 'income' and counts), 0)::float8 as inc,
      coalesce(sum(amount) filter (where kind = 'expense' and category <> 'ค่าของ/สต๊อก'), 0)::float8 as exp_ops,
      coalesce(sum(amount) filter (where kind = 'expense' and category = 'ค่าของ/สต๊อก'), 0)::float8 as exp_stock
    from ledger_entries`;

  const effectiveStockCost = costMap.size > 0 ? allCogs + allLedger.exp_stock : allLedger.exp_stock;
  const netProfit = Math.round(allOrderRev + allLedger.inc - effectiveStockCost - allLedger.exp_ops);

  const [sweepTotals] = await sql<{ total: number; bank: number; cash_safe: number; promptpay: number; today: number }>`
    select
      coalesce(sum(amount), 0)::float8 as total,
      coalesce(sum(amount) filter (where channel = 'bank'), 0)::float8 as bank,
      coalesce(sum(amount) filter (where channel = 'cash_safe'), 0)::float8 as cash_safe,
      coalesce(sum(amount) filter (where channel = 'promptpay'), 0)::float8 as promptpay,
      coalesce(sum(amount) filter (where (created_at at time zone 'Asia/Bangkok')::date = (now() at time zone 'Asia/Bangkok')::date), 0)::float8 as today
    from profit_sweeps`;

  const recent = await sql<{ amount: number; destination: string; channel: string; staff_label: string | null }>`
    select amount::float8 as amount, destination, channel, staff_label
    from profit_sweeps order by created_at desc limit 4`;

  const last7 = await sql<{ d: string; l_inc: number; l_exp: number; swept: number }>`
    with d as (
      select generate_series((now() at time zone 'Asia/Bangkok')::date - 6, (now() at time zone 'Asia/Bangkok')::date, interval '1 day')::date as d
    )
    select
      d.d::text as d,
      coalesce((select sum(amount) from ledger_entries l where l.kind = 'income' and l.counts and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_inc,
      coalesce((select sum(amount) from ledger_entries l where l.kind = 'expense' and (l.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as l_exp,
      coalesce((select sum(amount) from profit_sweeps p where (p.created_at at time zone 'Asia/Bangkok')::date = d.d), 0)::float8 as swept
    from d order by d.d`;

  const sweptTotal = Math.round(sweepTotals.total);
  return {
    netProfit,
    sweptTotal,
    unsweptAvailable: netProfit - sweptTotal,
    sweptToday: Math.round(sweepTotals.today),
    channels: {
      bank: Math.round(sweepTotals.bank),
      cash_safe: Math.round(sweepTotals.cash_safe),
      promptpay: Math.round(sweepTotals.promptpay),
    },
    recent: recent.map((r) => ({
      amount: Math.round(r.amount),
      destination: r.destination,
      channel: r.channel,
      by: r.staff_label,
    })),
    days: last7.map((r) => ({
      date: r.d,
      netProfit: Math.round((dailyOrderNet.get(r.d) ?? 0) + r.l_inc - r.l_exp),
      swept: Math.round(r.swept),
    })),
  };
}

export async function addSweepEntry(
  sql: Sql,
  s: { amount: number; channel: "bank" | "cash_safe" | "promptpay"; destination: string; note: string | null; staff: string },
) {
  await ensureProfitSweepsTable(sql);
  const [row] = await sql<{ id: number }>`
    insert into profit_sweeps (amount, channel, destination, note, staff_label)
    values (${s.amount}, ${s.channel}, ${s.destination}, ${s.note}, ${s.staff})
    returning id::int as id`;
  return { id: row.id };
}

export type EntryInput = {
  kind: "income" | "expense";
  amount: number;
  category: string;
  note: string | null;
  slipRef: string | null;
  staff: string;
  pocket?: "counter_cash" | "working_capital" | "advance";
  pocketAmount?: number | null;
  pocket2?: "counter_cash" | "working_capital" | "advance" | null;
};

export async function addEntry(sql: Sql, e: EntryInput) {
  const isSlip = !!e.slipRef;
  const { ensureBatchAndWithdrawalTables, resolveExpensePockets } = await import("@/lib/batch.server");
  await ensureBatchAndWithdrawalTables(sql);
  const pocketRes =
    e.kind === "expense"
      ? await resolveExpensePockets(sql, e.amount, {
          pocket: e.pocket ?? "counter_cash",
          pocketAmount: e.pocketAmount,
          pocket2: e.pocket2,
          autoSplit: e.pocket2 == null,
        })
      : { pocket: "counter_cash" as const, pocketAmount: null, pocket2: null, pocket2Amount: 0, label: "" };

  try {
    const r = await sql<{ id: number }>`
      insert into ledger_entries (kind, amount, category, method, note, source, slip_ref, staff_label, pocket, pocket_amount, pocket2, pocket2_amount)
      values (${e.kind}, ${e.amount}, ${e.category}, ${isSlip ? "transfer" : "cash"}, ${e.note}, 'telegram', ${e.slipRef}, ${e.staff},
              ${pocketRes.pocket}, ${pocketRes.pocketAmount}, ${pocketRes.pocket2}, ${pocketRes.pocket2Amount})
      returning id::int as id`;
    return { id: r[0].id, duplicate: false, pocketLabel: pocketRes.label };
  } catch (err) {
    if (e.slipRef && /ledger_slip_ref_uidx|unique|duplicate/i.test(String(err instanceof Error ? err.message : err))) return { id: 0, duplicate: true, pocketLabel: "" };
    throw err;
  }
}

export async function todayTotals(sql: Sql) {
  const s = await ledgerSnapshot(sql);
  return { income: s.income, expense: s.expense };
}
