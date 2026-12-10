/**
 * Pure helpers for owner-creatable menu subcategories (หมวดย่อย).
 *
 * Shared by the server fns (`menu-subcats-api.ts`), the back-office menu panel,
 * the storefront menu and the POS grid. No runtime imports besides the badge
 * icon whitelist so it runs under `node --experimental-strip-types --test`.
 */
import { BADGE_ICON_NAMES, type BadgeIconName } from "./badge-icons.ts";

export type SubcatParentCat = "bottle" | "flower" | "smoke" | "addon";

export const SUBCAT_PARENT_CATS: readonly SubcatParentCat[] = ["bottle", "flower", "smoke", "addon"];

export type MenuSubcat = {
  id: string;
  cat: SubcatParentCat;
  name: string;
  icon: BadgeIconName;
  sort: number;
};

export type MenuSubcatSnapshot = {
  subcats: MenuSubcat[];
  /** item id → subcat id */
  assignments: Record<string, string>;
};

export const EMPTY_SUBCAT_SNAPSHOT: MenuSubcatSnapshot = { subcats: [], assignments: {} };

export const SUBCAT_NAME_MAX = 32;
export const SUBCATS_PER_CAT_MAX = 24;

/** Thai labels for the 4 fixed parent categories. */
export const SUBCAT_PARENT_LABEL: Record<SubcatParentCat, string> = {
  bottle: "น้ำสมุนไพร 1L",
  flower: "ดอกกัญชา",
  smoke: "บุหรี่",
  addon: "เสริม",
};

/** Default 3D medallion per parent category. */
export const SUBCAT_DEFAULT_ICON: Record<SubcatParentCat, BadgeIconName> = {
  bottle: "krt-red",
  flower: "cnb-top-bud",
  smoke: "smk-krongthip",
  addon: "raw-syrup",
};

/** Curated icon choices offered when creating/renaming a subcat in each category. */
export const SUBCAT_ICON_CHOICES: Record<SubcatParentCat, BadgeIconName[]> = {
  bottle: ["krt-red", "krt-silver", "krt-gold-fire", "raw-leaf", "pot-boil", "raw-bottles", "raw-ice"],
  flower: ["cnb-top-bud", "cnb-3g-jar", "cnb-trim-tray", "cnb-preroll", "cnb-scale", "cnb-cat"],
  smoke: ["smk-krongthip", "smk-vess-red", "smk-vess-green", "smk-texas-blue"],
  addon: ["raw-syrup", "raw-ice", "cnb-preroll", "set-combo150", "ui-crown"],
};

const ICON_SET = new Set<string>(BADGE_ICON_NAMES);

export function isSubcatParentCat(v: unknown): v is SubcatParentCat {
  return v === "bottle" || v === "flower" || v === "smoke" || v === "addon";
}

/** Coerce any stored/submitted icon into a known 3D medallion (fallback: category default). */
export function normalizeSubcatIcon(icon: unknown, cat: SubcatParentCat): BadgeIconName {
  const s = typeof icon === "string" ? icon.trim() : "";
  return ICON_SET.has(s) ? (s as BadgeIconName) : SUBCAT_DEFAULT_ICON[cat];
}

/** Trim, collapse whitespace, strip control chars and clamp length. Empty → "". */
export function normalizeSubcatName(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  return s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SUBCAT_NAME_MAX);
}

/** Subcats of one parent category, ordered by sort then name. */
export function subcatsForCat(subcats: readonly MenuSubcat[], cat: string): MenuSubcat[] {
  return subcats
    .filter((s) => s.cat === cat)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, "th") || a.id.localeCompare(b.id));
}

/**
 * Resolve an item's effective subcat id — only if the assigned subcat still
 * exists AND belongs to the item's current category (an item moved to another
 * category silently falls back to "no subcat").
 */
export function effectiveSubcatId(
  item: { id: string; cat: string },
  subcats: readonly MenuSubcat[],
  assignments: Readonly<Record<string, string>>,
): string | null {
  const sid = assignments[item.id];
  if (!sid) return null;
  const sc = subcats.find((s) => s.id === sid);
  return sc && sc.cat === item.cat ? sc.id : null;
}

export type SubcatGroup<T> = { subcat: MenuSubcat | null; items: T[] };

/**
 * Group the items of ONE parent category under its subcats (in subcat order),
 * followed by a trailing `subcat: null` group ("ไม่มีหมวดย่อย").
 * Empty groups are kept when `keepEmpty` (back-office), dropped otherwise.
 */
export function groupItemsBySubcat<T extends { id: string; cat: string }>(
  items: readonly T[],
  cat: string,
  snapshot: MenuSubcatSnapshot,
  keepEmpty = false,
): SubcatGroup<T>[] {
  const ordered = subcatsForCat(snapshot.subcats, cat);
  const buckets = new Map<string | null, T[]>(ordered.map((s) => [s.id, [] as T[]]));
  buckets.set(null, []);
  for (const item of items) {
    if (item.cat !== cat) continue;
    const sid = effectiveSubcatId(item, snapshot.subcats, snapshot.assignments);
    buckets.get(sid)!.push(item);
  }
  const groups: SubcatGroup<T>[] = ordered.map((s) => ({ subcat: s, items: buckets.get(s.id)! }));
  groups.push({ subcat: null, items: buckets.get(null)! });
  return keepEmpty ? groups : groups.filter((g) => g.items.length > 0);
}

/** Filter items by a selected subcat chip (`"all"` keeps everything). */
export function filterItemsBySubcat<T extends { id: string; cat: string }>(
  items: readonly T[],
  selected: string,
  snapshot: MenuSubcatSnapshot,
): T[] {
  if (!selected || selected === "all") return [...items];
  return items.filter((it) => effectiveSubcatId(it, snapshot.subcats, snapshot.assignments) === selected);
}

/** Chip list (with counts) for a category's subcat filter row. Empty when the category has no subcats. */
export function subcatChipsForCat<T extends { id: string; cat: string }>(
  items: readonly T[],
  cat: string,
  snapshot: MenuSubcatSnapshot,
): { id: string; name: string; icon: BadgeIconName; count: number }[] {
  const ordered = subcatsForCat(snapshot.subcats, cat);
  if (ordered.length === 0) return [];
  const inCat = items.filter((i) => i.cat === cat);
  return ordered.map((s) => ({
    id: s.id,
    name: s.name,
    icon: s.icon,
    count: inCat.filter((i) => effectiveSubcatId(i, snapshot.subcats, snapshot.assignments) === s.id).length,
  }));
}

/** Keep a chip selection valid after data changes (deleted subcat → "all"). */
export function validSubcatSelection(selected: string, cat: string, snapshot: MenuSubcatSnapshot): string {
  if (selected === "all") return "all";
  return snapshot.subcats.some((s) => s.id === selected && s.cat === cat) ? selected : "all";
}

/** Move one id up/down within an ordered list (for reorder buttons). */
export function moveSubcatId(ids: readonly string[], id: string, dir: -1 | 1): string[] {
  const out = [...ids];
  const i = out.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
