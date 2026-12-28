import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "./db.ts";
import { MENU } from "./catalog.ts";
import {
  isSubcatParentCat,
  normalizeSubcatIcon,
  normalizeSubcatName,
  SUBCATS_PER_CAT_MAX,
  type MenuSubcat,
  type MenuSubcatSnapshot,
  type SubcatParentCat,
} from "./menu-subcats.ts";

export type { MenuSubcat, MenuSubcatSnapshot, SubcatParentCat };

/**
 * Menu subcategories (หมวดย่อย) — public read + owner-only mutations.
 * Schema: migrations/0020_menu_subcats.sql (`menu_subcats`, `menu_item_subcat`).
 * Auth: same signed staff token as `staffSaveMenuItem` (`assertOwner`).
 */

const ensuredSql = new WeakSet<object>();

/** Idempotent safety net in case the migration has not been applied to this DB instance yet. */
async function ensureSubcatTables(sql: Sql): Promise<void> {
  const key = sql as unknown as object;
  if (ensuredSql.has(key)) return;
  await sql`create table if not exists menu_subcats (
    id text primary key,
    cat text not null check (cat in ('bottle', 'flower', 'smoke', 'addon', 'promo_gy')),
    name text not null,
    icon text not null default '',
    sort integer not null default 0,
    created_at timestamptz not null default now()
  )`;
  await sql`alter table menu_subcats drop constraint if exists menu_subcats_cat_check`.catch(() => {});
  await sql`alter table menu_subcats add constraint menu_subcats_cat_check check (cat in ('bottle', 'flower', 'smoke', 'addon', 'promo_gy'))`.catch(() => {});
  await sql`create table if not exists menu_item_subcat (
    item_id text primary key,
    subcat_id text not null,
    updated_at timestamptz not null default now()
  )`;
  ensuredSql.add(key);
}

type SubcatRow = { id: string; cat: string; name: string; icon: string; sort: number };

function toSubcat(r: SubcatRow): MenuSubcat | null {
  if (!isSubcatParentCat(r.cat)) return null;
  return { id: r.id, cat: r.cat, name: r.name, icon: normalizeSubcatIcon(r.icon, r.cat), sort: Number(r.sort) || 0 };
}

async function readSnapshot(sql: Sql): Promise<MenuSubcatSnapshot> {
  await ensureSubcatTables(sql);
  const [rows, links] = await Promise.all([
    sql<SubcatRow>`select id, cat, name, icon, sort from menu_subcats order by cat, sort, created_at`,
    sql<{ item_id: string; subcat_id: string }>`select item_id, subcat_id from menu_item_subcat`,
  ]);
  const subcats = rows.map(toSubcat).filter((s): s is MenuSubcat => s !== null);
  const known = new Set(subcats.map((s) => s.id));
  const assignments: Record<string, string> = {};
  for (const l of links) if (known.has(l.subcat_id)) assignments[l.item_id] = l.subcat_id;
  return { subcats, assignments };
}

let cached: { epoch: number; expiresAt: number; data: MenuSubcatSnapshot } | null = null;
const CACHE_TTL_MS = 5_000;

async function invalidate() {
  cached = null;
  const { invalidatePublicCaches } = await import("./bg-task.server.ts");
  invalidatePublicCaches();
}

export async function requireOwner(token: string) {
  const { assertOwner } = await import("./staff.server.ts");
  assertOwner(token);
}

/** Public: all subcats + item→subcat assignments (storefront, POS, back-office). */
export const getMenuSubcats = createServerFn({ method: "GET" }).handler(async (): Promise<MenuSubcatSnapshot> => {
  const { getPublicCacheEpoch } = await import("./bg-task.server.ts");
  const epoch = getPublicCacheEpoch();
  if (cached && cached.epoch === epoch && cached.expiresAt > Date.now()) return cached.data;
  try {
    const sql = await getSql();
    const data = await readSnapshot(sql);
    cached = { epoch, expiresAt: Date.now() + CACHE_TTL_MS, data };
    return data;
  } catch (err) {
    console.error("[menu-subcats] read failed", err);
    return { subcats: [], assignments: {} };
  }
});

/** Owner: create a subcat under one of the 4 parent categories (appended last). */
export const staffCreateMenuSubcat = createServerFn({ method: "POST" })
  .validator((input: { token: string; cat: SubcatParentCat; name: string; icon?: string }) => {
    const cat = input?.cat;
    if (!isSubcatParentCat(cat)) throw new Error("หมวดหลักไม่ถูกต้อง");
    const name = normalizeSubcatName(input?.name);
    if (!name) throw new Error("กรุณาตั้งชื่อหมวดย่อย");
    return { token: String(input?.token ?? ""), cat, name, icon: normalizeSubcatIcon(input?.icon, cat) };
  })
  .handler(async ({ data }): Promise<MenuSubcatSnapshot> => {
    await requireOwner(data.token);
    const sql = await getSql();
    await ensureSubcatTables(sql);
    const existing = await sql<{ name: string; sort: number }>`
      select name, sort from menu_subcats where cat = ${data.cat}`;
    if (existing.length >= SUBCATS_PER_CAT_MAX) throw new Error(`หมวดย่อยเต็มแล้ว (สูงสุด ${SUBCATS_PER_CAT_MAX})`);
    if (existing.some((r) => r.name.toLowerCase() === data.name.toLowerCase())) {
      throw new Error(`มีหมวดย่อย "${data.name}" อยู่แล้ว`);
    }
    const nextSort = existing.reduce((m, r) => Math.max(m, Number(r.sort) || 0), 0) + 10;
    const id = `sc-${data.cat}-${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}`;
    await sql`
      insert into menu_subcats (id, cat, name, icon, sort)
      values (${id}, ${data.cat}, ${data.name}, ${data.icon}, ${nextSort})`;
    await invalidate();
    return readSnapshot(sql);
  });

/** Owner: rename and/or change the icon of a subcat. */
export const staffUpdateMenuSubcat = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string; name?: string; icon?: string }) => {
    const id = String(input?.id ?? "").trim().slice(0, 40);
    if (!id) throw new Error("ไม่พบหมวดย่อย");
    const name = input?.name === undefined ? undefined : normalizeSubcatName(input.name);
    if (name !== undefined && !name) throw new Error("กรุณาตั้งชื่อหมวดย่อย");
    return {
      token: String(input?.token ?? ""),
      id,
      name,
      icon: input?.icon === undefined ? undefined : String(input.icon),
    };
  })
  .handler(async ({ data }): Promise<MenuSubcatSnapshot> => {
    await requireOwner(data.token);
    const sql = await getSql();
    await ensureSubcatTables(sql);
    const rows = await sql<SubcatRow>`select id, cat, name, icon, sort from menu_subcats where id = ${data.id} limit 1`;
    const cur = rows[0] ? toSubcat(rows[0]) : null;
    if (!cur) throw new Error("ไม่พบหมวดย่อย (อาจถูกลบไปแล้ว)");
    const name = data.name ?? cur.name;
    const icon = data.icon === undefined ? cur.icon : normalizeSubcatIcon(data.icon, cur.cat);
    if (name.toLowerCase() !== cur.name.toLowerCase()) {
      const dup = await sql<{ id: string }>`
        select id from menu_subcats where cat = ${cur.cat} and lower(name) = ${name.toLowerCase()} and id <> ${cur.id} limit 1`;
      if (dup.length > 0) throw new Error(`มีหมวดย่อย "${name}" อยู่แล้ว`);
    }
    await sql`update menu_subcats set name = ${name}, icon = ${icon} where id = ${cur.id}`;
    await invalidate();
    return readSnapshot(sql);
  });

/** Owner: persist a new order for the subcats of one parent category. */
export const staffReorderMenuSubcats = createServerFn({ method: "POST" })
  .validator((input: { token: string; cat: SubcatParentCat; ids: string[] }) => {
    if (!isSubcatParentCat(input?.cat)) throw new Error("หมวดหลักไม่ถูกต้อง");
    const ids = Array.isArray(input?.ids)
      ? input.ids.map((x) => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, SUBCATS_PER_CAT_MAX)
      : [];
    return { token: String(input?.token ?? ""), cat: input.cat, ids };
  })
  .handler(async ({ data }): Promise<MenuSubcatSnapshot> => {
    await requireOwner(data.token);
    const sql = await getSql();
    await ensureSubcatTables(sql);
    for (let i = 0; i < data.ids.length; i++) {
      await sql`update menu_subcats set sort = ${(i + 1) * 10} where id = ${data.ids[i]} and cat = ${data.cat}`;
    }
    await invalidate();
    return readSnapshot(sql);
  });

/** Owner: delete a subcat — its items fall back to "no subcat". */
export const staffDeleteMenuSubcat = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: string }) => ({
    token: String(input?.token ?? ""),
    id: String(input?.id ?? "").trim().slice(0, 40),
  }))
  .handler(async ({ data }): Promise<MenuSubcatSnapshot> => {
    await requireOwner(data.token);
    const sql = await getSql();
    await ensureSubcatTables(sql);
    await sql`delete from menu_item_subcat where subcat_id = ${data.id}`;
    await sql`delete from menu_subcats where id = ${data.id}`;
    await invalidate();
    return readSnapshot(sql);
  });

/** Owner: assign a menu item (built-in or custom) to a subcat of its own category, or clear it (`subcatId: null`). */
export const staffAssignMenuSubcat = createServerFn({ method: "POST" })
  .validator((input: { token: string; itemId: string; subcatId: string | null }) => {
    const itemId = String(input?.itemId ?? "").trim().slice(0, 32);
    if (!itemId) throw new Error("ไม่พบสินค้า");
    const raw = input?.subcatId;
    const subcatId = raw === null || raw === undefined || raw === "" ? null : String(raw).trim().slice(0, 40);
    return { token: String(input?.token ?? ""), itemId, subcatId };
  })
  .handler(async ({ data }): Promise<MenuSubcatSnapshot> => {
    await requireOwner(data.token);
    const sql = await getSql();
    await ensureSubcatTables(sql);
    if (data.subcatId === null) {
      await sql`delete from menu_item_subcat where item_id = ${data.itemId}`;
    } else {
      const sc = await sql<{ cat: string }>`select cat from menu_subcats where id = ${data.subcatId} limit 1`;
      if (!sc[0]) throw new Error("ไม่พบหมวดย่อย (อาจถูกลบไปแล้ว)");
      const custom = await sql<{ cat: string }>`select cat from menu_items_custom where id = ${data.itemId} limit 1`;
      const itemCat = custom[0]?.cat ?? MENU.find((m) => m.id === data.itemId)?.cat;
      if (!itemCat) throw new Error("ไม่พบสินค้า");
      if (itemCat !== sc[0].cat) throw new Error("หมวดย่อยต้องอยู่ในหมวดหลักเดียวกับสินค้า");
      await sql`
        insert into menu_item_subcat (item_id, subcat_id, updated_at)
        values (${data.itemId}, ${data.subcatId}, now())
        on conflict (item_id) do update set subcat_id = excluded.subcat_id, updated_at = now()`;
    }
    await invalidate();
    return readSnapshot(sql);
  });
