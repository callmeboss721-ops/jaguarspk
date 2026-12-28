import { COMBO, COMBO_DUO, COMBO_TRIO, MENU, type MenuCat } from "./catalog.ts";
import { assertPublicOrderItemsAllowed } from "./storefront-visibility.ts";

/** SKUs no longer sold; leftover `menu_items_custom` rows for them are ignored. */
export const RETIRED_SKU_IDS: ReadonlySet<string> = new Set(["ice-cup", "roll-kit"]);

export type PublicOrderLine = { id: string; name: string; qty: number; price: number };

export type PublicMenuOverride = {
  id: string;
  name: string;
  price: number;
  cat: MenuCat;
  image: string;
  isDeleted: boolean;
};

type LiveProduct = {
  id: string;
  name: string;
  price: number;
  cat?: string;
  image?: string;
  isDeleted?: boolean;
};

/** Default catalog and combos, replaced or extended by back-office rows. */
export function buildLiveCatalog(overrides: readonly PublicMenuOverride[]): Map<string, LiveProduct> {
  const catalog = new Map<string, LiveProduct>(
    [...MENU, COMBO, COMBO_TRIO, COMBO_DUO].map((product) => [product.id, product]),
  );
  for (const row of overrides) {
    if (!RETIRED_SKU_IDS.has(row.id)) catalog.set(row.id, row);
  }
  return catalog;
}

/**
 * Turns client-submitted order lines into trusted ones. The live menu (default
 * catalog + back-office overrides) decides what may be ordered, its name and its
 * price; the submitted price is only compared so customers never pay an amount
 * they were not shown.
 */
export function resolvePublicOrderItems(
  items: readonly PublicOrderLine[],
  overrides: readonly PublicMenuOverride[],
): { items: PublicOrderLine[]; total: number } {
  const catalog = buildLiveCatalog(overrides);
  assertPublicOrderItemsAllowed(items, [...catalog.values()]);

  const resolved = items.map((item) => {
    const product = catalog.get(item.id);
    if (!product || product.isDeleted) {
      throw new Error("มีสินค้าที่ไม่มีในเมนูแล้ว กรุณาเลือกสินค้าใหม่อีกครั้ง");
    }
    if (product.price !== item.price) {
      throw new Error("ราคาสินค้ามีการเปลี่ยนแปลง กรุณาตรวจสอบยอดแล้วสั่งใหม่อีกครั้ง");
    }
    return { id: product.id, name: product.name, qty: item.qty, price: product.price };
  });
  return { items: resolved, total: resolved.reduce((sum, line) => sum + line.price * line.qty, 0) };
}
