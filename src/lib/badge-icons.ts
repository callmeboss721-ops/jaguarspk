export const BADGE_ICON_NAMES = [
  // 826.png (1x4)
  "smk-vess-red",
  "smk-krongthip",
  "smk-vess-green",
  "smk-texas-blue",
  // 827.png (2x4)
  "ui-back",
  "ui-plus",
  "ui-menu",
  "ui-close",
  "ui-crown",
  "ui-verify",
  "ui-unlock",
  "ui-ledger",
  // 828.png (2x4)
  "ui-export",
  "ui-list",
  "ui-table",
  "ui-edit",
  "ui-trash-red",
  "ui-refresh",
  "ui-search",
  "ui-qr-scan",
  // 829.png (2x4)
  "pt-plus-gold",
  "pt-plus-neon",
  "ui-stamp",
  "ui-eye",
  "ui-shift",
  "ui-sound",
  "ui-telegram",
  "ui-logout-red",
  // 830.png (2x4)
  "krt-red",
  "krt-silver",
  "krt-gold-fire",
  "raw-leaf",
  "pot-boil",
  "raw-ice",
  "raw-syrup",
  "raw-bottles",
  // 831.png (2x4)
  "cnb-cat",
  "cnb-top-bud",
  "cnb-3g-jar",
  "cnb-trim-tray",
  "cnb-scale",
  "cnb-preroll",
  "set-combo150",
  "badge-20plus",
  // 2026-12 back-office function set (same medallion style)
  "ui-cash",
  "ui-slip",
  "ui-hourglass",
  "ui-delivery",
  "ui-calendar",
  "ui-clock",
  "ui-chart",
  "ui-chat",
  "ui-keypad",
  "ui-gear",
  "ui-store",
  "ui-globe",
  "ui-cancel",
  "ui-box-in",
  "ui-radar",
  "ui-bell",
  "staff-cashbox",
  "staff-chart",
  "staff-pos",
  "staff-delivery",
] as const;

export type BadgeIconName = (typeof BADGE_ICON_NAMES)[number];
export type BadgeIconSize = "2xs" | "xs" | "sm" | "md" | "lg" | "xl";

/** Maps every catalog SKU & combo to its matching 3D gold-neon medallion in `/icons/3d/*.webp`. */
export const PRODUCT_BADGE_ICON: Record<string, BadgeIconName> = {
  red: "krt-red",
  silver: "krt-silver",
  kai: "krt-gold-fire",
  king: "cnb-top-bud",
  superboof: "cnb-3g-jar",
  superboof1: "cnb-top-bud",
  mochi: "cnb-top-bud",
  miami: "cnb-top-bud",
  trim: "cnb-trim-tray",
  "vess-red": "smk-vess-red",
  "vess-green": "smk-vess-green",
  kruengthip: "smk-krongthip",
  "texas-blue": "smk-texas-blue",
  "ice-cup": "raw-ice",
  "palm-fresh": "raw-syrup",
  "roll-kit": "cnb-preroll",
  "combo-150": "set-combo150",
  "pos-trio-mix": "raw-bottles",
  "combo-120": "set-combo150",
};

export function badgeIconSrc(name: BadgeIconName): string {
  return `/icons/3d/${name}.webp`;
}

export function productBadgeIconName(itemId: string, cat?: string): BadgeIconName {
  if (PRODUCT_BADGE_ICON[itemId]) return PRODUCT_BADGE_ICON[itemId];
  if (cat === "bottle") return "krt-red";
  if (cat === "flower") return "cnb-top-bud";
  if (cat === "smoke") return "smk-vess-red";
  if (cat === "addon") return "raw-ice";
  return "ui-crown";
}
