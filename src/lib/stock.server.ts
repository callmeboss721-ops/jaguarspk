/** Stock ledger helpers (server-only). Items without a stock_levels row are untracked (unlimited). */
import { getSql, type Sql } from "@/lib/db";
import { MENU } from "@/lib/catalog";

export type MoveKind = "receive" | "sale" | "adjust" | "waste" | "restore";
export type StockRow = {
  id: string;
  shortCode: string;
  name: string;
  cat: string;
  image: string;
  price: number;
  qty: number;
  low: number;
  cost: number;
  tracked: boolean;
};
export type StockMove = {
  id: number;
  itemId: string;
  kind: MoveKind;
  delta: number;
  qtyAfter: number;
  ref: string | null;
  staff: string | null;
  note: string | null;
  at: string;
};

/** Catalog merged with custom menu rows and stock levels. */
export async function listStock(sql?: Sql): Promise<StockRow[]> {
  const q = sql ?? (await getSql());
  const custom = await q<{ id: string; name: string; cat: string; image: string; price: number }>`
    select id, name, cat, image, price from menu_items_custom`;
  const levels = await q<{ item_id: string; qty: number; low_threshold: number; cost: number }>`
    select item_id, qty, low_threshold, cost from stock_levels`;
  const lv = new Map(levels.map((l) => [l.item_id, l]));
  const map = new Map<string, Omit<StockRow, "shortCode" | "qty" | "low" | "cost" | "tracked">>();
  for (const m of MENU) map.set(m.id, { id: m.id, name: m.name, cat: m.cat, image: m.image, price: m.price });
  for (const c of custom) map.set(c.id, { id: c.id, name: c.name, cat: c.cat, image: c.image, price: c.price });
  return [...map.values()].map((m, idx) => {
    const l = lv.get(m.id);
    return { ...m, shortCode: `JSPK-${idx + 1}`, qty: l?.qty ?? 0, low: l?.low_threshold ?? 5, cost: l?.cost ?? 0, tracked: !!l };
  });
}

const STOCK_THAI_ALIASES: [RegExp, string][] = [
  [/^(?:น้ำ|น้ำท่อม|ท่อม|สูตร)?แดง$/i, "red"],
  [/^(?:น้ำ|น้ำท่อม|ท่อม|สูตร)?(?:เงิน|ขาว|ซิลเวอร์)$/i, "silver"],
  [/^(?:น้ำ|น้ำท่อม|ท่อม|สูตร)?ไก่$/i, "kai"],
  [/^(?:ดอก)?(?:คิง|คิงทาร์|king)$/i, "king"],
  [/^(?:ดอก)?(?:โมชิ|โมจิ|moshi|mochi)$/i, "mochi"],
  [/^(?:ดอก)?(?:ไมอามี่|ไมอามี|miami)$/i, "miami"],
  [/^(?:ซุปเปอร์บูฟ)?(?:ทริม|trim|เศษ)$/i, "trim"],
  [/^(?:ซุปเปอร์)?บูฟ(?:1|1g)$/i, "superboof1"],
  [/^(?:ซุปเปอร์)?บูฟ(?:3|3g|โปร)?$/i, "superboof"],
  [/^(?:บุหรี่)?(?:เวสแดง|vessแดง|vessred|แดงซอง)$/i, "vess-red"],
  [/^(?:บุหรี่)?(?:เวสเขียว|vessเขียว|vessgreen|เขียวซอง)$/i, "vess-green"],
  [/^(?:บุหรี่)?(?:กรองทิพย์|กรอง|ทิพย์)$/i, "kruengthip"],
  [/^(?:บุหรี่)?(?:เท็กซัส|เทกซัส|เท็กซัสฟ้า|texas|ฟ้า)$/i, "texas-blue"],
];

/** Match by exact item id, JSPK-N / jspkN / #N / plain 1..N index, or Thai nickname. */
export function resolveStockRow(rows: StockRow[], raw: string): StockRow | undefined {
  const q = raw.trim().toLowerCase();
  if (!q) return undefined;
  const direct = rows.find((r) => r.id.toLowerCase() === q || r.shortCode.toLowerCase() === q);
  if (direct) return direct;
  const m = q.match(/^(?:jspk-?|#)?(\d{1,3})$/);
  if (m) {
    const idx = Number(m[1]) - 1;
    if (idx >= 0 && idx < rows.length) return rows[idx];
  }
  const compact = q.replace(/\s+/g, "");
  for (const [re, id] of STOCK_THAI_ALIASES) {
    if (re.test(compact)) {
      const hit = rows.find((r) => r.id === id);
      if (hit) return hit;
    }
  }
  return rows.find((r) => r.name.toLowerCase().replace(/\s+/g, "").includes(compact));
}

export async function findStockName(sql: Sql, id: string): Promise<string | null> {
  const row = (await listStock(sql)).find((r) => r.id === id);
  return row ? row.name : null;
}

/** Apply a stock change. mode "delta" adds; "set" sets absolute qty. Starts tracking if needed. */
export async function moveStock(
  sql: Sql,
  p: {
    itemId: string;
    kind: MoveKind;
    amount: number;
    mode?: "delta" | "set";
    ref?: string | null;
    staff?: string | null;
    note?: string | null;
    cost?: number;
    low?: number;
  },
) {
  await sql`insert into stock_levels (item_id, qty) values (${p.itemId}, 0) on conflict (item_id) do nothing`;
  const cur = (await sql<{ qty: number }>`select qty from stock_levels where item_id = ${p.itemId} for update`)[0];
  const next = p.mode === "set" ? p.amount : cur.qty + p.amount;
  const delta = next - cur.qty;
  const rows = await sql<{ qty: number }>`
    update stock_levels set qty = ${next},
      cost = coalesce(${p.cost ?? null}::int, cost),
      low_threshold = coalesce(${p.low ?? null}::int, low_threshold),
      updated_at = now()
    where item_id = ${p.itemId} returning qty`;
  await sql`insert into stock_moves (item_id, kind, delta, qty_after, ref, staff_label, note)
    values (${p.itemId}, ${p.kind}, ${delta}, ${rows[0].qty}, ${p.ref ?? null}, ${p.staff ?? null}, ${p.note ?? null})`;
  return { qty: rows[0].qty, delta };
}

/** Deduct sold lines for tracked items only. Returns ids that fell to/below threshold. */
export async function deductForOrder(
  sql: Sql,
  lines: { id: string; qty: number }[],
  ref: string,
  staff?: string | null,
  restore = false,
) {
  const low: { id: string; qty: number }[] = [];
  for (const l of lines) {
    const t = await sql<{ low_threshold: number }>`select low_threshold from stock_levels where item_id = ${l.id}`;
    if (!t[0]) continue;
    const r = await moveStock(sql, {
      itemId: l.id,
      kind: restore ? "restore" : "sale",
      amount: restore ? l.qty : -l.qty,
      ref,
      staff,
    });
    if (!restore && r.qty <= t[0].low_threshold) low.push({ id: l.id, qty: r.qty });
  }
  return low;
}

export async function recentMoves(limit = 40): Promise<StockMove[]> {
  const sql = await getSql();
  const rows = await sql<{
    id: number; item_id: string; kind: MoveKind; delta: number; qty_after: number;
    ref: string | null; staff_label: string | null; note: string | null; at: string;
  }>`select id::int as id, item_id, kind, delta, qty_after, ref, staff_label, note, created_at::text as at
     from stock_moves order by id desc limit ${limit}`;
  return rows.map((r) => ({
    id: r.id, itemId: r.item_id, kind: r.kind, delta: r.delta, qtyAfter: r.qty_after,
    ref: r.ref, staff: r.staff_label, note: r.note, at: r.at,
  }));
}
