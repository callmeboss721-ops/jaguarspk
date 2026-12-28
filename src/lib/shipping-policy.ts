import { FREE_SHIP } from "./catalog.ts";
import { resolveProductUnitMeta } from "./sales-analysis.ts";
import { FREE_SHIPPING_ZONE_LABEL } from "./store-info.ts";

export const FREE_SHIP_BOTTLE_QTY = 3;

export type ShippingItem = {
  id: string;
  name: string;
  qty: number;
};

export function countShippingBottles(items: readonly ShippingItem[]): number {
  return items.reduce((total, item) => {
    const qty = Number.isFinite(item.qty) ? Math.max(0, Math.floor(item.qty)) : 0;
    if (qty === 0) return total;
    const meta = resolveProductUnitMeta(item.id, item.name);
    if (meta.cat === "bottle") return total + qty;
    return total + qty * meta.comboBottles;
  }, 0);
}

export function isFreeShippingUnlocked(subtotal: number, bottleQty: number): boolean {
  const amount = Number.isFinite(subtotal) ? Math.max(0, subtotal) : 0;
  const bottles = Number.isFinite(bottleQty) ? Math.max(0, bottleQty) : 0;
  return amount >= FREE_SHIP || bottles >= FREE_SHIP_BOTTLE_QTY;
}

export function shipCopy(total: number, bottleQty = 0): string {
  const amount = Number.isFinite(total) ? Math.max(0, total) : 0;
  const bottles = Number.isFinite(bottleQty) ? Math.max(0, bottleQty) : 0;
  if (isFreeShippingUnlocked(amount, bottles)) {
    return bottles >= FREE_SHIP_BOTTLE_QTY && amount < FREE_SHIP
      ? `ครบ ${FREE_SHIP_BOTTLE_QTY} ขวดแล้ว · ส่งฟรี${FREE_SHIPPING_ZONE_LABEL}`
      : `ครบ ${FREE_SHIP}฿แล้ว · ส่งฟรี${FREE_SHIPPING_ZONE_LABEL}`;
  }
  if (amount === 0 && bottles === 0) {
    return `เลือกครบ ${FREE_SHIP}฿ หรือ ${FREE_SHIP_BOTTLE_QTY} ขวด ส่งฟรี${FREE_SHIPPING_ZONE_LABEL}`;
  }
  const remaining = [
    amount < FREE_SHIP ? `${FREE_SHIP - amount}฿` : null,
    bottles < FREE_SHIP_BOTTLE_QTY ? `${FREE_SHIP_BOTTLE_QTY - bottles} ขวด` : null,
  ].filter(Boolean);
  return `ขาดอีก ${remaining.join(" หรือ ")} ถึงส่งฟรี${FREE_SHIPPING_ZONE_LABEL}`;
}
