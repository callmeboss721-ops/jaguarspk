import type { MenuCat } from "./catalog.ts";
import { buildLiveCatalog, type PublicMenuOverride } from "./public-order.ts";
import { isItemVisibleOnStorefront, type StorefrontVisibilityConfig } from "./storefront-visibility.ts";

export type HotSeller = { id: string; sold: number; rank: number };

export const DEFAULT_HOT_IDS = ["red", "silver", "kai"] as const;
const MAX_HOT = 4;
const MIN_HOT = 3;

/**
 * Best sellers among products customers can actually see. Orders include POS
 * sales, so hidden products are dropped before ranking: otherwise they would
 * use up the few slots and leave the storefront tab short or empty.
 */
export function rankHotSellers(
  rows: readonly { items_json: string }[],
  overrides: readonly PublicMenuOverride[],
  visibility: StorefrontVisibilityConfig,
): HotSeller[] {
  const catalog = buildLiveCatalog(overrides);
  const isListed = (id: string) => {
    const product = catalog.get(id);
    return Boolean(
      product?.cat &&
        !product.isDeleted &&
        isItemVisibleOnStorefront({ ...product, cat: product.cat as MenuCat }, visibility),
    );
  };

  const counts = new Map<string, number>();
  for (const row of rows) {
    try {
      const list: unknown = JSON.parse(row.items_json);
      if (!Array.isArray(list)) continue;
      for (const line of list) {
        const id = typeof line?.id === "string" ? line.id : "";
        const qty = typeof line?.qty === "number" && line.qty > 0 ? line.qty : 1;
        if (id) counts.set(id, (counts.get(id) ?? 0) + qty);
      }
    } catch {
      /* ignore malformed row */
    }
  }

  const ranked = [...counts.entries()]
    .filter(([id]) => isListed(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_HOT)
    .map(([id, sold], i) => ({ id, sold, rank: i + 1 }));
  for (const id of DEFAULT_HOT_IDS) {
    if (ranked.length >= MIN_HOT) break;
    if (isListed(id) && !ranked.some((r) => r.id === id)) ranked.push({ id, sold: 0, rank: ranked.length + 1 });
  }
  return ranked;
}
