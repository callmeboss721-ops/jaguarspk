import type { MenuCat } from "./catalog.ts";

export const VALID_MENU_CATS: readonly MenuCat[] = [
  "bottle",
  "promo_gy",
  "flower",
  "smoke",
  "addon",
] as const;

export interface StorefrontVisibilityConfig {
  /** แบนเนอร์โปรโมชันด้านบน (VIP 10 แถม 1) */
  showPromoBanner: boolean;
  /** โซนวิธีแวะรับหน้าร้าน 3 ขั้นตอน */
  showHowItWorks: boolean;
  /** โซนคลับสมาชิกบัตรสะสมแต้ม VIP 10+1 */
  showVipClub: boolean;
  /** โซนแผนที่ร้าน & พิกัดซอยบุญศิริ 6 */
  showStoreMap: boolean;
  /** หมวดสินค้าที่ซ่อนจากหน้าเว็บ (แต่ยังขายในหลังบ้าน POS ได้ตามปกติ) */
  hiddenCategories: MenuCat[];
  /** รหัสสินค้า (SKU) ที่ซ่อนจากหน้าเว็บเฉพาะรายการ (แต่ยังขายใน POS ได้ตามปกติ) */
  hiddenItemIds: string[];
}

export const DEFAULT_STOREFRONT_VISIBILITY: StorefrontVisibilityConfig = {
  showPromoBanner: true,
  showHowItWorks: true,
  showVipClub: true,
  showStoreMap: true,
  hiddenCategories: [],
  hiddenItemIds: [],
};

export const STOREFRONT_SECTION_TOGGLES: readonly {
  key: keyof Pick<
    StorefrontVisibilityConfig,
    | "showPromoBanner"
    | "showHowItWorks"
    | "showVipClub"
    | "showStoreMap"
  >;
  label: string;
  sub: string;
}[] = [
  {
    key: "showPromoBanner",
    label: "แบนเนอร์โปรโมชันด้านบน",
    sub: "ป้ายแบนเนอร์ใหญ่ VIP 10 แถม 1 ใต้ Hero",
  },
  {
    key: "showVipClub",
    label: "โซนบัตรสะสมแต้ม VIP 10+1",
    sub: "แสดงตัวอย่างบัตรสะสมแต้มหน้าเว็บ",
  },
  {
    key: "showHowItWorks",
    label: "ขั้นตอนแวะรับหน้าร้าน",
    sub: "คู่มือรับของง่าย 3 ขั้นตอนสำหรับลูกค้าใหม่",
  },
  {
    key: "showStoreMap",
    label: "แผนที่ร้านซอยบุญศิริ 6",
    sub: "แผนที่พิกัดร้านและปุ่มนำทาง Google Maps",
  },
] as const;

export function normalizeStorefrontVisibility(raw: unknown): StorefrontVisibilityConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_STOREFRONT_VISIBILITY,
      hiddenCategories: [],
      hiddenItemIds: [],
    };
  }
  const obj = raw as Partial<Record<keyof StorefrontVisibilityConfig, unknown>>;
  const boolOr = (val: unknown, fallback: boolean): boolean =>
    typeof val === "boolean" ? val : fallback;

  const hiddenCategories = Array.isArray(obj.hiddenCategories)
    ? Array.from(
        new Set(
          obj.hiddenCategories.filter((c): c is MenuCat =>
            typeof c === "string" && (VALID_MENU_CATS as readonly string[]).includes(c),
          ),
        ),
      )
    : [];

  const hiddenItemIds = Array.isArray(obj.hiddenItemIds)
    ? Array.from(
        new Set(
          obj.hiddenItemIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 32))
            .filter(Boolean),
        ),
      ).slice(0, 200)
    : [];

  return {
    showPromoBanner: boolOr(obj.showPromoBanner, DEFAULT_STOREFRONT_VISIBILITY.showPromoBanner),
    showHowItWorks: boolOr(obj.showHowItWorks, DEFAULT_STOREFRONT_VISIBILITY.showHowItWorks),
    showVipClub: boolOr(obj.showVipClub, DEFAULT_STOREFRONT_VISIBILITY.showVipClub),
    showStoreMap: boolOr(obj.showStoreMap, DEFAULT_STOREFRONT_VISIBILITY.showStoreMap),
    hiddenCategories,
    hiddenItemIds,
  };
}

export function parseStorefrontVisibilityJson(jsonStr: string | null | undefined): StorefrontVisibilityConfig {
  if (!jsonStr) return normalizeStorefrontVisibility(null);
  try {
    return normalizeStorefrontVisibility(JSON.parse(jsonStr));
  } catch {
    return normalizeStorefrontVisibility(null);
  }
}

const PUBLIC_COMPLIANCE_HIDDEN_CATEGORIES: readonly MenuCat[] = ["flower", "smoke"];
const PUBLIC_COMPLIANCE_HIDDEN_ITEM_IDS = new Set([
  "king",
  "superboof",
  "superboof1",
  "mochi",
  "miami",
  "trim",
  "vess-red",
  "vess-green",
  "kruengthip",
  "texas-blue",
  "combo-150",
  "combo-120",
]);
const PUBLIC_COMPLIANCE_TEXT_RE =
  /cannabis|marijuana|cigarette|smoke|smk-|cnb-|leaf|leaves|กัญชา|บุหรี่|ดอกคัด|ใบกระท่อม|ใบสมุนไพร/i;

export function isPublicProductAllowed(item: {
  id: string;
  cat?: string;
  name?: string;
  image?: string;
}): boolean {
  const id = item.id.trim().toLowerCase();
  if (item.cat && (PUBLIC_COMPLIANCE_HIDDEN_CATEGORIES as readonly string[]).includes(item.cat)) return false;
  if (PUBLIC_COMPLIANCE_HIDDEN_ITEM_IDS.has(id)) return false;
  return !PUBLIC_COMPLIANCE_TEXT_RE.test(`${item.name ?? ""} ${item.image ?? ""}`);
}

export function isItemVisibleOnStorefront(
  item: { id: string; cat: MenuCat; name?: string; image?: string },
  cfg: StorefrontVisibilityConfig,
): boolean {
  if (!isPublicProductAllowed(item)) return false;
  if (cfg.hiddenCategories.includes(item.cat)) return false;
  if (cfg.hiddenItemIds.includes(item.id)) return false;
  return true;
}

export function assertPublicOrderItemsAllowed(
  items: readonly { id: string; name?: string }[],
  catalog: readonly { id: string; cat?: string; name?: string; image?: string }[],
): void {
  for (const item of items) {
    const canonical = catalog.find((product) => product.id === item.id);
    if (!isPublicProductAllowed(item) || (canonical && !isPublicProductAllowed(canonical))) {
      throw new Error("รายการสินค้านี้ไม่พร้อมจำหน่ายผ่านช่องทางออนไลน์");
    }
  }
}
