/**
 * Stock ledger helpers (server-only).
 * - All 16 core catalog SKUs are auto-linked into `stock_levels` (100% tracked).
 * - Flower SKUs track inventory in Grams (`G`); `superboof` (3G pack) shares the master gram pool `superboof1` (`1 pack = 3G`).
 */
import type { Sql } from "./db.ts";
import { MENU } from "./catalog.ts";

export type MoveKind =
  | "receive" | "sale" | "adjust" | "waste" | "restore"
  | "giveaway" | "freebie" | "quota" | "staff_buy";
export type StockUnit = "ขวด" | "กรัม" | "ซอง" | "ชุด";

export type StockRow = {
  id: string;
  shortCode: string;
  name: string;
  cat: string;
  image: string;
  price: number;
  qty: number;
  low: number;
  /** Unit cost per stock unit (per bottle / per gram / per pack / per set). */
  cost: number;
  /** Total unit cost for 1 sold pack of this SKU (`cost * packGrams`). */
  packCost: number;
  /** Gross margin % for selling 1 pack at `price`. */
  marginPct: number;
  /** Stock unit label: 'ขวด' | 'กรัม' | 'ซอง' | 'ชุด'. */
  unit: StockUnit;
  /** Grams/units deducted from master pool when 1 SKU pack is sold (e.g. `superboof` = 3G). */
  packGrams: number;
  /** If this SKU draws from a shared master gram pool (e.g. `superboof` -> `superboof1`). */
  sharedPoolId: string | null;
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

/** Default initial stock seed so all 16 catalog SKUs are 100% linked out of the box. */
export const DEFAULT_CATALOG_STOCK: Record<string, { qty: number; low: number; cost: number }> = {
  red: { qty: 30, low: 5, cost: 13 },
  silver: { qty: 30, low: 5, cost: 13 },
  kai: { qty: 30, low: 5, cost: 15 },
  king: { qty: 50, low: 5, cost: 25 },
  superboof1: { qty: 100, low: 10, cost: 18 },
  superboof: { qty: 100, low: 10, cost: 18 },
  mochi: { qty: 50, low: 5, cost: 15 },
  miami: { qty: 50, low: 5, cost: 12 },
  trim: { qty: 80, low: 10, cost: 7 },
  "vess-red": { qty: 20, low: 5, cost: 24 },
  "vess-green": { qty: 20, low: 5, cost: 24 },
  kruengthip: { qty: 20, low: 5, cost: 24 },
  "texas-blue": { qty: 20, low: 5, cost: 28 },
  "palm-fresh": { qty: 30, low: 6, cost: 15 },
};

const RETIRED_STOCK_IDS = new Set(["ice-cup", "roll-kit"]);

/** Maps multi-gram bundle SKUs to their master gram pool (`superboof` 3G -> `superboof1` 1G pool, 3 grams per pack). */
export const FLOWER_POOL_MAP: Record<string, { poolId: string; gramsPerPack: number }> = {
  superboof: { poolId: "superboof1", gramsPerPack: 3 },
};

export function stockUnitForCat(cat: string, itemId?: string): StockUnit {
  if (cat === "flower") return "กรัม";
  if (cat === "bottle" || itemId === "palm-fresh") return "ขวด";
  if (cat === "smoke") return "ซอง";
  return "ชุด";
}

export function resolvePoolSpec(itemId: string): { poolId: string; factor: number; isAlias: boolean } {
  const mapped = FLOWER_POOL_MAP[itemId];
  if (mapped) {
    return { poolId: mapped.poolId, factor: mapped.gramsPerPack, isAlias: mapped.poolId !== itemId };
  }
  return { poolId: itemId, factor: 1, isAlias: false };
}

const ensuredStockSeedSql = new WeakSet<object>();

export async function ensureFullCatalogStockLinked(sql: Sql): Promise<void> {
  const key = sql as unknown as object;
  if (ensuredStockSeedSql.has(key)) return;
  await sql`delete from menu_items_custom where id in ('ice-cup', 'roll-kit')`.catch(() => {});
  await sql`delete from stock_levels where item_id in ('ice-cup', 'roll-kit')`.catch(() => {});
  for (const m of MENU) {
    const def = DEFAULT_CATALOG_STOCK[m.id] ?? { qty: 20, low: 5, cost: Math.max(1, Math.round(m.price * 0.45)) };
    await sql`
      insert into stock_levels (item_id, qty, low_threshold, cost)
      values (${m.id}, ${def.qty}, ${def.low}, ${def.cost})
      on conflict (item_id) do nothing`;
  }
  ensuredStockSeedSql.add(key);
}

/** Compute total inventory cost value without double-counting shared gram-pool aliases (`superboof`). */
export function computeTotalStockCostValue(items: Pick<StockRow, "tracked" | "sharedPoolId" | "qty" | "cost">[]): number {
  return items.reduce((sum, r) => {
    if (!r.tracked || r.sharedPoolId) return sum;
    return sum + Math.max(0, r.qty) * Math.max(0, r.cost);
  }, 0);
}

/** Derive storefront/POS pack availability map (`superboof` available packs = `floor(poolGrams / 3)`). */
export function toPublicPackStock(rows: { item_id: string; qty: number; low_threshold: number }[]): Record<string, { qty: number; low: number }> {
  const byId = new Map(rows.map((r) => [r.item_id, r]));
  const out: Record<string, { qty: number; low: number }> = {};
  for (const r of rows) {
    if (RETIRED_STOCK_IDS.has(r.item_id)) continue;
    out[r.item_id] = { qty: r.qty, low: r.low_threshold };
  }
  for (const [aliasId, spec] of Object.entries(FLOWER_POOL_MAP)) {
    const master = byId.get(spec.poolId);
    if (master) {
      out[aliasId] = {
        qty: Math.max(0, Math.floor(master.qty / spec.gramsPerPack)),
        low: Math.max(1, Math.ceil(master.low_threshold / spec.gramsPerPack)),
      };
    }
  }
  return out;
}

/** Catalog merged with custom menu rows and 100%-linked stock levels. */
export async function listStock(sql?: Sql): Promise<StockRow[]> {
  const q = sql ?? (await (await import("@/lib/db")).getSql());
  await ensureFullCatalogStockLinked(q);
  const custom = await q<{ id: string; name: string; cat: string; image: string; price: number }>`
    select id, name, cat, image, price from menu_items_custom`;
  const levels = await q<{ item_id: string; qty: number; low_threshold: number; cost: number }>`
    select item_id, qty, low_threshold, cost from stock_levels`;
  const lv = new Map(levels.map((l) => [l.item_id, l]));
  const map = new Map<string, { id: string; name: string; cat: string; image: string; price: number }>();
  for (const m of MENU) map.set(m.id, { id: m.id, name: m.name, cat: m.cat, image: m.image, price: m.price });
  for (const c of custom) {
    if (RETIRED_STOCK_IDS.has(c.id)) continue;
    map.set(c.id, { id: c.id, name: c.name, cat: c.cat, image: c.image, price: c.price });
  }
  return [...map.values()].map((m, idx) => {
    const pool = resolvePoolSpec(m.id);
    const l = lv.get(pool.poolId) ?? lv.get(m.id);
    const unit = stockUnitForCat(m.cat, m.id);
    const qty = l?.qty ?? 0;
    const low = l?.low_threshold ?? 5;
    const cost = l?.cost ?? 0;
    const packCost = cost * pool.factor;
    const marginPct = m.price > 0 ? Math.round(((m.price - packCost) / m.price) * 1000) / 10 : 0;
    return {
      ...m,
      shortCode: `JSPK-${idx + 1}`,
      qty,
      low,
      cost,
      packCost,
      marginPct,
      unit,
      packGrams: pool.factor,
      sharedPoolId: pool.isAlias ? pool.poolId : null,
      tracked: !!l,
    };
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

/**
 * Apply a stock change in base units (bottles / grams / packs / sets).
 * If `itemId` is a gram-bundle alias (e.g. `superboof` 3G), routes automatically to the master gram pool (`superboof1`).
 */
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
  const isSet = p.mode === "set";
  const amount = Math.floor(Number(p.amount));
  if (!Number.isFinite(amount)) throw new Error("จำนวนสต๊อกไม่ถูกต้อง");

  const pool = resolvePoolSpec(p.itemId);
  const targetId = pool.poolId;

  await sql`insert into stock_levels (item_id, qty) values (${targetId}, 0) on conflict (item_id) do nothing`;
  const rows = await sql<{ qty: number; delta: number }>`
    with prev as (
      select item_id, qty from stock_levels where item_id = ${targetId} for update
    ),
    upd as (
      update stock_levels s
      set qty = case when ${isSet}::boolean then ${amount}::int else s.qty + ${amount}::int end,
          cost = coalesce(${p.cost ?? null}::int, s.cost),
          low_threshold = coalesce(${p.low ?? null}::int, s.low_threshold),
          updated_at = now()
      from prev
      where s.item_id = prev.item_id
      returning s.qty, prev.qty as prev_qty
    ),
    log as (
      insert into stock_moves (item_id, kind, delta, qty_after, ref, staff_label, note)
      select ${targetId}, ${p.kind}, (upd.qty - upd.prev_qty), upd.qty, ${p.ref ?? null}, ${p.staff ?? null}, ${p.note ?? null}
      from upd
    )
    select qty::int as qty, (qty - prev_qty)::int as delta from upd`;
  if (!rows[0]) throw new Error("อัปเดตสต๊อกไม่สำเร็จ");

  // Keep alias mirror row synchronized for external SQL readers
  if (pool.isAlias) {
    await sql`
      insert into stock_levels (item_id, qty, low_threshold, cost, updated_at)
      select ${p.itemId}, qty, low_threshold, cost, now()
      from stock_levels
      where item_id = ${targetId}
      on conflict (item_id) do update set
        qty = excluded.qty,
        low_threshold = excluded.low_threshold,
        cost = excluded.cost,
        updated_at = now()`;
  }

  return { qty: Number(rows[0].qty), delta: Number(rows[0].delta) };
}

/**
 * Deduct sold lines for tracked items.
 * Multiplies pack quantity by `packGrams` for flower bundles (`superboof` x1 -> -3G from `superboof1`).
 */
export async function deductForOrder(
  sql: Sql,
  lines: { id: string; qty: number }[],
  ref: string,
  staff?: string | null,
  restore = false,
) {
  const low: { id: string; qty: number }[] = [];
  for (const l of lines) {
    const qty = Math.floor(Number(l?.qty));
    if (!l?.id || !Number.isFinite(qty) || qty <= 0) continue;
    const pool = resolvePoolSpec(l.id);
    const targetId = pool.poolId;
    const totalUnits = qty * pool.factor;
    const t = await sql<{ low_threshold: number }>`select low_threshold from stock_levels where item_id = ${targetId}`;
    if (!t[0]) continue;
    const note = pool.isAlias ? `${restore ? "คืน" : "ตัด"}โปร ${l.id} (${qty} แพ็ก = ${totalUnits} กรัม)` : null;
    const r = await moveStock(sql, {
      itemId: targetId,
      kind: restore ? "restore" : "sale",
      amount: restore ? totalUnits : -totalUnits,
      ref,
      staff,
      note,
    });
    if (!restore && r.qty <= t[0].low_threshold) low.push({ id: targetId, qty: r.qty });
  }
  return low;
}

export async function recentMoves(limit = 40, sql?: Sql): Promise<StockMove[]> {
  const q = sql ?? (await (await import("@/lib/db")).getSql());
  const rows = await q<{
    id: number; item_id: string; kind: MoveKind; delta: number; qty_after: number;
    ref: string | null; staff_label: string | null; note: string | null; at: string;
  }>`select id::int as id, item_id, kind, delta, qty_after, ref, staff_label, note, created_at::text as at
     from stock_moves order by id desc limit ${limit}`;
  return rows.map((r) => ({
    id: r.id, itemId: r.item_id, kind: r.kind, delta: r.delta, qtyAfter: r.qty_after,
    ref: r.ref, staff: r.staff_label, note: r.note, at: r.at,
  }));
}
