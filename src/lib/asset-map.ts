/**
 * JAGUAR SPK · Canonical Zero-Duplicate 3D UI Asset System (v2026.3.1 Autofix Edition)
 *
 * - 32 Single-Source-of-Truth WebP Icons organized into 5 clean folders:
 *   `/assets/ui/{nav,actions,categories,wallets,badges}/<id>.webp`
 * - Resolves ALL 32 canonical IDs, ALL 51 legacy slugs, shorthand aliases, AND fuzzy Lucide/Thai menu keys.
 * - CRITICAL GUARDRAIL: NEVER touch or replace any of the 19 real store product photos (`isProtectedRealProductPhoto`).
 */

export type JaguarUiGroup = "nav" | "actions" | "categories" | "wallets" | "badges";
export type JaguarZone = "staff" | "member" | "shared";
export type JaguarSemanticTone = "emerald" | "cyan" | "amber" | "gold" | "coral" | "purple" | "slate";
export type JaguarMotionFxClass =
  | "fx-add-to-cart"
  | "fx-vip-stamp"
  | "fx-slip-ocr-beam"
  | "fx-free-reward"
  | "fx-shift-close"
  | "fx-low-stock"
  | "fx-telegram-dispatch";

export interface JaguarSemanticToneStyle {
  hex: string;
  glowRgba: string;
  wellBgClass: string;
  wellBorderClass: string;
  textClass: string;
}

export const JAGUAR_TONE_STYLES: Record<JaguarSemanticTone, JaguarSemanticToneStyle> = {
  emerald: { hex: "#A6FF00", glowRgba: "rgba(166, 255, 0, 0.34)", wellBgClass: "bg-[#00B14F]/15", wellBorderClass: "border-[#A6FF00]/35", textClass: "text-[#A6FF00]" },
  cyan:    { hex: "#0088FF", glowRgba: "rgba(0, 136, 255, 0.34)", wellBgClass: "bg-[#0088FF]/15", wellBorderClass: "border-[#0088FF]/35", textClass: "text-[#38BDF8]" },
  amber:   { hex: "#F59E0B", glowRgba: "rgba(245, 158, 11, 0.34)", wellBgClass: "bg-[#F59E0B]/15", wellBorderClass: "border-[#F59E0B]/35", textClass: "text-[#FBBF24]" },
  gold:    { hex: "#FFC400", glowRgba: "rgba(255, 196, 0, 0.36)", wellBgClass: "bg-[#FFC400]/15", wellBorderClass: "border-[#FFC400]/40", textClass: "text-[#FFC400]" },
  coral:   { hex: "#FF453A", glowRgba: "rgba(255, 69, 58, 0.34)", wellBgClass: "bg-[#FF453A]/15", wellBorderClass: "border-[#FF453A]/35", textClass: "text-[#FF6B6B]" },
  purple:  { hex: "#A855F7", glowRgba: "rgba(168, 85, 247, 0.34)", wellBgClass: "bg-[#A855F7]/15", wellBorderClass: "border-[#A855F7]/35", textClass: "text-[#C084FC]" },
  slate:   { hex: "#94A3B8", glowRgba: "rgba(148, 163, 184, 0.28)", wellBgClass: "bg-white/[0.06]", wellBorderClass: "border-white/[0.14]", textClass: "text-slate-300" },
};

const PROTECTED_PRODUCT_PATTERNS: readonly RegExp[] = [
  /\/products?\//i,
  /\/brand\/menu(?:-v2)?\//i,
  /product-kratom/i,
  /product-cannabis/i,
  /real-product/i,
  /menu-photo/i,
];

export function isProtectedRealProductPhoto(src: string | null | undefined): boolean {
  return Boolean(src && PROTECTED_PRODUCT_PATTERNS.some((re) => re.test(src)));
}

/**
 * Canonical product display name normalizer across POS, Orders, Shift Close, and Storefront.
 * Unifies legacy "ฝาเทา" variants to "ฝาเงิน" without modifying image paths or IDs.
 */
export function normalizeJaguarProductName(rawName: string | null | undefined): string {
  if (!rawName) return "";
  if (isProtectedRealProductPhoto(rawName)) return rawName;
  return rawName
    .replace(/ฝาเทา\s*1\s*(?:ลิตร|[lL]\.?)(?![a-zA-Z])/g, "ฝาเงิน 1L")
    .replace(/สูตรเทา/g, "สูตรเงิน")
    .replace(/ฝาเทา/g, "ฝาเงิน")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Automatically hides empty product categories on POS & Storefront tabs.
 */
export function filterNonEmptyPosCategories<TCategory>(
  categories: readonly TCategory[],
  getCount: (category: TCategory) => number,
  alwaysKeepAllKey?: (category: TCategory) => boolean,
): TCategory[] {
  return categories.filter((cat) => (alwaysKeepAllKey?.(cat) ?? false) || getCount(cat) > 0);
}

export const JAGUAR_CANONICAL_IDS = [
  "fab-staff-pos-orb",
  "fab-member-cart-orb",
  "sales-overview",
  "delivery-scooter",
  "vip-crown",
  "pos-terminal",
  "qr-slip-scanner",
  "history-9cats",
  "expense-log",
  "telegram-dispatch",
  "export-csv",
  "data-refresh",
  "sound-alert",
  "return-10-bottles",
  "stock-inventory",
  "jg01-brewing-pot",
  "shift-lock",
  "formula-red-1l",
  "formula-gold-1l",
  "herbal-signature-1l",
  "fresh-palm-sugar",
  "combo-3bottles",
  "late-night-promo",
  "craft-flower",
  "jar-3g-bundle",
  "safe-vault",
  "cash-drawer",
  "promptpay-qr-mobile",
  "vip-crown-card",
  "qr-verified-badge",
  "age-20plus-badge",
  "free-1bottle-voucher",
] as const;

export type JaguarCanonicalIconId = (typeof JAGUAR_CANONICAL_IDS)[number];

export type JaguarFallbackGlyph =
  | "pos"
  | "qr"
  | "crown"
  | "safe"
  | "telegram"
  | "cube"
  | "coins"
  | "lock"
  | "sound"
  | "refresh"
  | "csv"
  | "crate"
  | "bottle"
  | "leaf"
  | "scooter"
  | "shield20"
  | "bag"
  | "moon"
  | "voucher"
  | "pot"
  | "chart"
  | "folder"
  | "expense";

export interface JaguarIconEntry {
  id: JaguarCanonicalIconId;
  labelTh: string;
  uiGroup: JaguarUiGroup;
  zone: JaguarZone;
  tone: JaguarSemanticTone;
  src: string;
  fallbackGlyph: JaguarFallbackGlyph;
  defaultMotionFx?: JaguarMotionFxClass;
}

export const JAGUAR_ICON_MAP: Record<JaguarCanonicalIconId, JaguarIconEntry> = {
  "fab-staff-pos-orb": {
    id: "fab-staff-pos-orb",
    labelTh: "POS ขาย (Center FAB พนักงาน)",
    uiGroup: "nav",
    zone: "staff",
    tone: "emerald",
    src: "/assets/ui/nav/fab-staff-pos-orb.webp",
    fallbackGlyph: "pos",
  },
  "fab-member-cart-orb": {
    id: "fab-member-cart-orb",
    labelTh: "ตะกร้าสินค้า (Center FAB ลูกค้า)",
    uiGroup: "nav",
    zone: "member",
    tone: "gold",
    src: "/assets/ui/nav/fab-member-cart-orb.webp",
    fallbackGlyph: "bag",
    defaultMotionFx: "fx-add-to-cart",
  },
  "sales-overview": {
    id: "sales-overview",
    labelTh: "ภาพรวมยอดขาย",
    uiGroup: "nav",
    zone: "staff",
    tone: "emerald",
    src: "/assets/ui/nav/sales-overview.webp",
    fallbackGlyph: "chart",
  },
  "delivery-scooter": {
    id: "delivery-scooter",
    labelTh: "ออเดอร์ & ส่งด่วน 24 ชม.",
    uiGroup: "nav",
    zone: "shared",
    tone: "cyan",
    src: "/assets/ui/nav/delivery-scooter.webp",
    fallbackGlyph: "scooter",
  },
  "vip-crown": {
    id: "vip-crown",
    labelTh: "สมาชิก VIP มงกุฎทอง",
    uiGroup: "nav",
    zone: "shared",
    tone: "gold",
    src: "/assets/ui/nav/vip-crown.webp",
    fallbackGlyph: "crown",
    defaultMotionFx: "fx-vip-stamp",
  },
  "pos-terminal": {
    id: "pos-terminal",
    labelTh: "เครื่องคิดเงิน POS",
    uiGroup: "actions",
    zone: "staff",
    tone: "emerald",
    src: "/assets/ui/actions/pos-terminal.webp",
    fallbackGlyph: "pos",
  },
  "qr-slip-scanner": {
    id: "qr-slip-scanner",
    labelTh: "สแกนสลิป QR OCR",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    src: "/assets/ui/actions/qr-slip-scanner.webp",
    fallbackGlyph: "qr",
    defaultMotionFx: "fx-slip-ocr-beam",
  },
  "history-9cats": {
    id: "history-9cats",
    labelTh: "ศูนย์รวมประวัติ 9 หมวด",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    src: "/assets/ui/actions/history-9cats.webp",
    fallbackGlyph: "folder",
  },
  "expense-log": {
    id: "expense-log",
    labelTh: "ลงรายจ่าย",
    uiGroup: "actions",
    zone: "staff",
    tone: "coral",
    src: "/assets/ui/actions/expense-log.webp",
    fallbackGlyph: "expense",
  },
  "telegram-dispatch": {
    id: "telegram-dispatch",
    labelTh: "ส่งแจ้งเตือน Telegram",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    src: "/assets/ui/actions/telegram-dispatch.webp",
    fallbackGlyph: "telegram",
    defaultMotionFx: "fx-telegram-dispatch",
  },
  "export-csv": {
    id: "export-csv",
    labelTh: "ส่งออกไฟล์ CSV",
    uiGroup: "actions",
    zone: "staff",
    tone: "cyan",
    src: "/assets/ui/actions/export-csv.webp",
    fallbackGlyph: "csv",
  },
  "data-refresh": {
    id: "data-refresh",
    labelTh: "รีเฟรชข้อมูล",
    uiGroup: "actions",
    zone: "shared",
    tone: "emerald",
    src: "/assets/ui/actions/data-refresh.webp",
    fallbackGlyph: "refresh",
  },
  "sound-alert": {
    id: "sound-alert",
    labelTh: "เสียงแจ้งเตือน",
    uiGroup: "actions",
    zone: "staff",
    tone: "emerald",
    src: "/assets/ui/actions/sound-alert.webp",
    fallbackGlyph: "sound",
  },
  "return-10-bottles": {
    id: "return-10-bottles",
    labelTh: "คืนขวดเปล่า 10 ขวด",
    uiGroup: "actions",
    zone: "shared",
    tone: "emerald",
    src: "/assets/ui/actions/return-10-bottles.webp",
    fallbackGlyph: "crate",
  },
  "stock-inventory": {
    id: "stock-inventory",
    labelTh: "สต็อก / นับของ",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    src: "/assets/ui/actions/stock-inventory.webp",
    fallbackGlyph: "cube",
  },
  "jg01-brewing-pot": {
    id: "jg01-brewing-pot",
    labelTh: "สูตรต้ม JG01 มาตรฐาน",
    uiGroup: "actions",
    zone: "staff",
    tone: "purple",
    src: "/assets/ui/actions/jg01-brewing-pot.webp",
    fallbackGlyph: "pot",
  },
  "shift-lock": {
    id: "shift-lock",
    labelTh: "ล็อกกะ / ตั้งค่าระบบ",
    uiGroup: "actions",
    zone: "staff",
    tone: "slate",
    src: "/assets/ui/actions/shift-lock.webp",
    fallbackGlyph: "lock",
  },
  "formula-red-1l": {
    id: "formula-red-1l",
    labelTh: "หมวดสูตรแดง 1L",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    src: "/assets/ui/categories/formula-red-1l.webp",
    fallbackGlyph: "bottle",
  },
  "formula-gold-1l": {
    id: "formula-gold-1l",
    labelTh: "หมวดสูตรเงิน/ออริจินัล 1L",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    src: "/assets/ui/categories/formula-gold-1l.webp",
    fallbackGlyph: "bottle",
  },
  "herbal-signature-1l": {
    id: "herbal-signature-1l",
    labelTh: "หมวดน้ำสมุนไพร 1L",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    src: "/assets/ui/categories/herbal-signature-1l.webp",
    fallbackGlyph: "bottle",
  },
  "fresh-palm-sugar": {
    id: "fresh-palm-sugar",
    labelTh: "น้ำตาลสดแท้แช่เย็น",
    uiGroup: "categories",
    zone: "shared",
    tone: "amber",
    src: "/assets/ui/categories/fresh-palm-sugar.webp",
    fallbackGlyph: "bottle",
  },
  "combo-3bottles": {
    id: "combo-3bottles",
    labelTh: "ชุดคอมโบ 3 ขวด ส่งฟรี",
    uiGroup: "categories",
    zone: "shared",
    tone: "gold",
    src: "/assets/ui/categories/combo-3bottles.webp",
    fallbackGlyph: "bottle",
  },
  "late-night-promo": {
    id: "late-night-promo",
    labelTh: "โปรโมชันรอบดึก",
    uiGroup: "categories",
    zone: "shared",
    tone: "gold",
    src: "/assets/ui/categories/late-night-promo.webp",
    fallbackGlyph: "moon",
  },
  "craft-flower": {
    id: "craft-flower",
    labelTh: "หมวดดอกคัดเกรด",
    uiGroup: "categories",
    zone: "shared",
    tone: "purple",
    src: "/assets/ui/categories/craft-flower.webp",
    fallbackGlyph: "leaf",
  },
  "jar-3g-bundle": {
    id: "jar-3g-bundle",
    labelTh: "โปรโหล 3G คัดพิเศษ",
    uiGroup: "categories",
    zone: "shared",
    tone: "purple",
    src: "/assets/ui/categories/jar-3g-bundle.webp",
    fallbackGlyph: "cube",
  },
  "safe-vault": {
    id: "safe-vault",
    labelTh: "ตู้เซฟ / ปิดกะ",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    src: "/assets/ui/wallets/safe-vault.webp",
    fallbackGlyph: "safe",
    defaultMotionFx: "fx-shift-close",
  },
  "cash-drawer": {
    id: "cash-drawer",
    labelTh: "เก๊ะเงินสด / เงินทอน",
    uiGroup: "wallets",
    zone: "staff",
    tone: "gold",
    src: "/assets/ui/wallets/cash-drawer.webp",
    fallbackGlyph: "coins",
  },
  "promptpay-qr-mobile": {
    id: "promptpay-qr-mobile",
    labelTh: "โอนพร้อมเพย์ QR",
    uiGroup: "wallets",
    zone: "shared",
    tone: "cyan",
    src: "/assets/ui/wallets/promptpay-qr-mobile.webp",
    fallbackGlyph: "qr",
    defaultMotionFx: "fx-slip-ocr-beam",
  },
  "vip-crown-card": {
    id: "vip-crown-card",
    labelTh: "บัตรสมาชิก VIP 10 แถม 1",
    uiGroup: "badges",
    zone: "shared",
    tone: "gold",
    src: "/assets/ui/badges/vip-crown-card.webp",
    fallbackGlyph: "crown",
    defaultMotionFx: "fx-vip-stamp",
  },
  "qr-verified-badge": {
    id: "qr-verified-badge",
    labelTh: "สลิปผ่าน AI OCR",
    uiGroup: "badges",
    zone: "shared",
    tone: "cyan",
    src: "/assets/ui/badges/qr-verified-badge.webp",
    fallbackGlyph: "qr",
  },
  "age-20plus-badge": {
    id: "age-20plus-badge",
    labelTh: "เฉพาะผู้มีอายุ 20+",
    uiGroup: "badges",
    zone: "shared",
    tone: "coral",
    src: "/assets/ui/badges/age-20plus-badge.webp",
    fallbackGlyph: "shield20",
  },
  "free-1bottle-voucher": {
    id: "free-1bottle-voucher",
    labelTh: "บัตรแลกฟรี 1 ขวด",
    uiGroup: "badges",
    zone: "member",
    tone: "gold",
    src: "/assets/ui/badges/free-1bottle-voucher.webp",
    fallbackGlyph: "voucher",
    defaultMotionFx: "fx-free-reward",
  },
};

export const JAGUAR_ICON_ALIASES = {
  // Shorthand aliases
  pos: "pos-terminal",
  cashier: "pos-terminal",
  "pos-fab": "fab-staff-pos-orb",
  "cart-fab": "fab-member-cart-orb",
  cart: "fab-member-cart-orb",
  overview: "sales-overview",
  dashboard: "sales-overview",
  home: "herbal-signature-1l",
  orders: "delivery-scooter",
  delivery: "delivery-scooter",
  rider: "delivery-scooter",
  qr: "qr-slip-scanner",
  ocr: "qr-slip-scanner",
  promptpay: "promptpay-qr-mobile",
  history: "history-9cats",
  safe: "safe-vault",
  shift: "safe-vault",
  drawer: "cash-drawer",
  cash: "cash-drawer",
  expense: "expense-log",
  expenses: "expense-log",
  vip: "vip-crown",
  "vip-card": "vip-crown-card",
  stock: "stock-inventory",
  inventory: "stock-inventory",
  menu: "stock-inventory",
  jg01: "jg01-brewing-pot",
  recipe: "jg01-brewing-pot",
  telegram: "telegram-dispatch",
  csv: "export-csv",
  export: "export-csv",
  refresh: "data-refresh",
  sound: "sound-alert",
  bell: "sound-alert",
  "return-10": "return-10-bottles",
  "bottle-return": "return-10-bottles",
  lock: "shift-lock",
  settings: "shift-lock",
  "20+": "age-20plus-badge",
  combo: "combo-3bottles",
  "late-night": "late-night-promo",
  "palm-sugar": "fresh-palm-sugar",
  voucher: "free-1bottle-voucher",

  // Legacy 51-icon pack compatibility aliases (zero broken imports!)
  "herbal-bottle-1l": "herbal-signature-1l",
  "vault-safe-dial": "safe-vault",
  "stock-glass-cube": "stock-inventory",
  "gold-coins-revenue": "cash-drawer",
  "shift-padlock": "shift-lock",
  "sound-alert-toggle": "sound-alert",
  "data-refresh-sync": "data-refresh",
  "export-csv-sheet": "export-csv",
  "return-10-bottles-crate": "return-10-bottles",
  "chilled-green-bottle": "formula-gold-1l",
  "cannabis-gold-leaf": "craft-flower",
  "combo-3bottles-ribbon": "combo-3bottles",
  "fast-delivery-scooter": "delivery-scooter",
  "vip-emerald-crown": "vip-crown",
  "qr-verified-check": "qr-verified-badge",
  "emerald-glass-bag": "fab-member-cart-orb",
  "chilled-fresh-palm-sugar": "fresh-palm-sugar",
  "free-1bottle-gift-voucher": "free-1bottle-voucher",
  "formula-red-bottle": "formula-red-1l",
  "formula-gold-bottle": "formula-gold-1l",
  "fresh-herbal-leaf": "craft-flower",
  "craft-flower-bud": "craft-flower",
  "jar-3g-gold-lid": "jar-3g-bundle",
  "emerald-gold-scooter": "delivery-scooter",
  "royal-crown-emblem": "vip-crown",
  "mobile-qr-scan": "promptpay-qr-mobile",
  "menu-sales-overview": "sales-overview",
  "menu-delivery-orders": "delivery-scooter",
  "menu-qr-ocr-check": "qr-slip-scanner",
  "menu-history-9cats": "history-9cats",
  "menu-safe-vault": "safe-vault",
  "menu-cash-drawer": "cash-drawer",
  "menu-expense-log": "expense-log",
  "menu-vip-stamp": "vip-crown-card",
  "menu-stock-crate": "stock-inventory",
  "menu-jg01-cauldron": "jg01-brewing-pot",
  "menu-telegram-alert": "telegram-dispatch",
  "menu-system-shift-lock": "shift-lock",
} as const satisfies Record<string, JaguarCanonicalIconId>;

export type JaguarIconAlias = keyof typeof JAGUAR_ICON_ALIASES;
export type JaguarKnownIconName = JaguarCanonicalIconId | JaguarIconAlias;
export type JaguarIconName = JaguarKnownIconName | (string & {});

export interface ResolvedJaguarIcon extends JaguarIconEntry {
  webpSrc: string;
  pngSrc: string;
  toneStyle: JaguarSemanticToneStyle;
}

const FUZZY_KEYWORD_FALLBACKS: ReadonlyArray<readonly [RegExp, JaguarCanonicalIconId]> = [
  [/สแกน|สลิป|ocr|qr/i, "qr-slip-scanner"],
  [/ประวัติ|history|archive|folder/i, "history-9cats"],
  [/vip|มงกุฎ|แต้ม|crown|loyalty/i, "vip-crown-card"],
  [/รายจ่าย|expense|cost|จ่ายออก/i, "expense-log"],
  [/เซฟ|ปิดกะ|safe|vault|closeout/i, "safe-vault"],
  [/เก๊ะ|เงินสด|ทอน|drawer|cash|wallet/i, "cash-drawer"],
  [/csv|ส่งออก|export|download|sheet/i, "export-csv"],
  [/telegram|แจ้งเตือนบอท|dispatch/i, "telegram-dispatch"],
  [/คืนขวด|return.*10|ลังขวด/i, "return-10-bottles"],
  [/สต็อก|นับของ|คลัง|stock|inventory|box|package/i, "stock-inventory"],
  [/สูตร|ต้ม|jg01|pot|brew|recipe/i, "jg01-brewing-pot"],
  [/ล็อก|ตั้งค่า|pin|lock|setting|gear/i, "shift-lock"],
  [/เสียง|ลำโพง|กระดิ่ง|sound|audio|volume|bell/i, "sound-alert"],
  [/รีเฟรช|อัปเดต|ซิงก์|refresh|reload|sync/i, "data-refresh"],
  [/ออเดอร์|จัดส่ง|ไรเดอร์|order|deliver|truck|scooter/i, "delivery-scooter"],
  [/ภาพรวม|ยอดขาย|กราฟ|overview|chart|trend|analytics/i, "sales-overview"],
  [/ตะกร้า|cart|basket|bag/i, "fab-member-cart-orb"],
  [/น้ำตาลสด|palm/i, "fresh-palm-sugar"],
  [/รอบดึก|ดึก|night|moon/i, "late-night-promo"],
  [/แลกฟรี|คูปอง|voucher|gift|free/i, "free-1bottle-voucher"],
  [/คอมโบ|combo/i, "combo-3bottles"],
  [/ฝาแดง|สูตรแดง|red/i, "formula-red-1l"],
  [/ฝาเงิน|ฝาเทา|ออริจินัล|gold|silver/i, "formula-gold-1l"],
  [/ดอก|สมุนไพรอบ|craft|flower|bud/i, "craft-flower"],
  [/3g|โหล/i, "jar-3g-bundle"],
  [/20\+|อายุ/i, "age-20plus-badge"],
];

export function resolveJaguarIcon(
  name: JaguarIconName,
  basePath = "/assets/ui",
): ResolvedJaguarIcon {
  const trimmed = (name || "").trim();
  const lower = trimmed.toLowerCase();

  let canonicalId: JaguarCanonicalIconId | undefined;
  if (lower in JAGUAR_ICON_MAP) {
    canonicalId = lower as JaguarCanonicalIconId;
  } else if (lower in JAGUAR_ICON_ALIASES) {
    canonicalId = JAGUAR_ICON_ALIASES[lower as JaguarIconAlias];
  } else {
    const matched = FUZZY_KEYWORD_FALLBACKS.find(([re]) => re.test(trimmed));
    canonicalId = matched ? matched[1] : "pos-terminal";
  }

  const entry = JAGUAR_ICON_MAP[canonicalId];
  const normalizedBase = basePath.replace(/\/+$/, "") || "/assets/ui";
  const resolvedSrc =
    normalizedBase === "/assets/ui"
      ? entry.src
      : `${normalizedBase}/${entry.uiGroup}/${entry.id}.webp`;

  return {
    ...entry,
    src: resolvedSrc,
    webpSrc: resolvedSrc,
    pngSrc: resolvedSrc,
    toneStyle: JAGUAR_TONE_STYLES[entry.tone],
  };
}

export interface JaguarNavSlot {
  key: string;
  labelTh: string;
  href: string;
  icon: JaguarCanonicalIconId;
  isCenterFab?: boolean;
  isActionSheetTrigger?: boolean;
}

export const STAFF_CENTER_FAB_NAV_ITEMS: readonly JaguarNavSlot[] = [
  { key: "overview", labelTh: "ภาพรวม", href: "/staff?tab=overview", icon: "sales-overview" },
  { key: "orders", labelTh: "ออเดอร์", href: "/staff?tab=orders", icon: "delivery-scooter" },
  { key: "pos", labelTh: "POS ขาย", href: "/staff?tab=pos", icon: "fab-staff-pos-orb", isCenterFab: true },
  { key: "shift", labelTh: "ปิดกะ/เงิน", href: "/staff?tab=shift", icon: "safe-vault" },
  { key: "menu", labelTh: "เมนู", href: "#staff-action-sheet", icon: "stock-inventory", isActionSheetTrigger: true },
] as const;

export const MEMBER_CENTER_FAB_NAV_ITEMS: readonly JaguarNavSlot[] = [
  { key: "store", labelTh: "หน้าร้าน", href: "/", icon: "herbal-signature-1l" },
  { key: "promo", labelTh: "โปรโมชัน", href: "/#promo", icon: "late-night-promo" },
  { key: "cart", labelTh: "ตะกร้า", href: "/cart", icon: "fab-member-cart-orb", isCenterFab: true },
  { key: "track", labelTh: "ออเดอร์ฉัน", href: "/track", icon: "delivery-scooter" },
  { key: "vip", labelTh: "สมาชิก VIP", href: "/card", icon: "vip-crown" },
] as const;

export const STAFF_ACTION_SHEET_3_GROUPS = [
  {
    groupKey: "sales" as const,
    titleTh: "งานขาย & ออเดอร์",
    tone: "emerald" as const,
    items: [
      { key: "pos-new", labelTh: "เปิดบิล POS", sublabelTh: "ขายด่วน 1 แตะ", icon: "pos-terminal" as const },
      { key: "qr-scan", labelTh: "สแกนสลิป QR", sublabelTh: "ตรวจยอด AI OCR", icon: "qr-slip-scanner" as const },
      { key: "check-orders", labelTh: "เช็กออเดอร์", sublabelTh: "คิวออเดอร์สด", icon: "history-9cats" as const },
    ],
  },
  {
    groupKey: "finance" as const,
    titleTh: "การเงิน & ปิดกะ",
    tone: "gold" as const,
    items: [
      { key: "shift-close", labelTh: "ปิดกะ / นับเงิน", sublabelTh: "นับเก๊ะ & สรุปกะ", icon: "cash-drawer" as const },
      { key: "expense", labelTh: "บันทึกค่าใช้จ่าย", sublabelTh: "บันทึกบิลเงินออก", icon: "expense-log" as const },
      { key: "safe-drawer", labelTh: "ตู้เซฟ / โอนส่ง", sublabelTh: "ยอดเงินสด & เงินทอน", icon: "safe-vault" as const },
    ],
  },
  {
    groupKey: "ops" as const,
    titleTh: "สต็อก • สูตรต้ม • ระบบ",
    tone: "purple" as const,
    items: [
      { key: "stock-count", labelTh: "เช็กสต็อก", sublabelTh: "เช็กคลัง & คืนขวด 10", icon: "stock-inventory" as const },
      { key: "jg01-recipe", labelTh: "สูตรต้ม JG01", sublabelTh: "มาตรฐาน 26–28 ขวด", icon: "jg01-brewing-pot" as const },
      { key: "telegram-alert", labelTh: "แจ้งเตือน Telegram", sublabelTh: "สถานะบอท & ส่งสรุป", icon: "telegram-dispatch" as const },
    ],
  },
] as const;

export const STAFF_QUICK_UTILITY_ACTIONS = [
  { key: "return-10-bottles", labelTh: "คืนขวด 10", icon: "return-10-bottles" as const, tone: "emerald" as const },
  { key: "sound-alert", labelTh: "เสียงเตือน", icon: "sound-alert" as const, tone: "emerald" as const },
  { key: "data-refresh", labelTh: "รีเฟรช", icon: "data-refresh" as const, tone: "cyan" as const },
  { key: "telegram-dispatch", labelTh: "ส่ง TG", icon: "telegram-dispatch" as const, tone: "cyan" as const },
] as const;


export const JAGUAR_BUTTON_SKIN_IDS = [
  "btn-lime-emerald-bevel",
  "btn-royal-gold-bevel",
  "btn-obsidian-glass-bevel",
  "btn-cyan-ocr-bevel",
  "btn-coral-danger-bevel",
  "btn-purple-craft-bevel",
  "btn-line-chat-bevel",
  "btn-call-phone-bevel",
  "btn-gps-pin-bevel",
  "btn-hold-track-bevel",
  "chip-active-lime",
  "chip-active-gold",
  "toggle-on-lime",
  "toggle-off-gold",
  "stepper-minus-orb",
  "stepper-plus-lime-orb",
  "tile-keypad-glass",
  "tile-biometric-face",
  "tile-backspace-gold",
  "dock-notched-fab-plate",
] as const;

export type JaguarButtonSkinId = (typeof JAGUAR_BUTTON_SKIN_IDS)[number];

export const JAGUAR_BUTTON_SKIN_PATHS: Record<JaguarButtonSkinId, string> = {
  "btn-lime-emerald-bevel": "/assets/ui/buttons/btn-lime-emerald-bevel.webp",
  "btn-royal-gold-bevel": "/assets/ui/buttons/btn-royal-gold-bevel.webp",
  "btn-obsidian-glass-bevel": "/assets/ui/buttons/btn-obsidian-glass-bevel.webp",
  "btn-cyan-ocr-bevel": "/assets/ui/buttons/btn-cyan-ocr-bevel.webp",
  "btn-coral-danger-bevel": "/assets/ui/buttons/btn-coral-danger-bevel.webp",
  "btn-purple-craft-bevel": "/assets/ui/buttons/btn-purple-craft-bevel.webp",
  "btn-line-chat-bevel": "/assets/ui/buttons/btn-line-chat-bevel.webp",
  "btn-call-phone-bevel": "/assets/ui/buttons/btn-call-phone-bevel.webp",
  "btn-gps-pin-bevel": "/assets/ui/buttons/btn-gps-pin-bevel.webp",
  "btn-hold-track-bevel": "/assets/ui/buttons/btn-hold-track-bevel.webp",
  "chip-active-lime": "/assets/ui/buttons/chip-active-lime.webp",
  "chip-active-gold": "/assets/ui/buttons/chip-active-gold.webp",
  "toggle-on-lime": "/assets/ui/buttons/toggle-on-lime.webp",
  "toggle-off-gold": "/assets/ui/buttons/toggle-off-gold.webp",
  "stepper-minus-orb": "/assets/ui/buttons/stepper-minus-orb.webp",
  "stepper-plus-lime-orb": "/assets/ui/buttons/stepper-plus-lime-orb.webp",
  "tile-keypad-glass": "/assets/ui/buttons/tile-keypad-glass.webp",
  "tile-biometric-face": "/assets/ui/buttons/tile-biometric-face.webp",
  "tile-backspace-gold": "/assets/ui/buttons/tile-backspace-gold.webp",
  "dock-notched-fab-plate": "/assets/ui/buttons/dock-notched-fab-plate.webp",
};


export type JaguarDepthPlane = "L0" | "L1" | "L2" | "L3" | "L4";

export const JAGUAR_COMPOSITING_LAYER_IDS = [
  "frame-perforated-ticket",
  "frame-bento-top-glow",
  "frame-kanok-corner-gold",
  "frame-crown-header-crest",
  "surface-pedestal-lime",
  "surface-pedestal-gold",
  "surface-vip-slot-gold",
  "surface-glass-well-dark",
  "fx-crystal-ice-splash",
  "fx-gold-shimmer-burst",
  "fx-neon-pulse-wave",
  "fx-gold-crown-ripple",
  "fx-ocr-laser-reticle",
  "fx-vault-gold-seal-ring",
  "fx-coral-alert-radar",
  "fx-lime-launch-orbit",
] as const;

export type JaguarCompositingLayerId = (typeof JAGUAR_COMPOSITING_LAYER_IDS)[number];

export const JAGUAR_COMPOSITING_LAYER_PATHS: Record<JaguarCompositingLayerId, string> = {
  "frame-perforated-ticket": "/assets/ui/layers/frames/frame-perforated-ticket.webp",
  "frame-bento-top-glow": "/assets/ui/layers/frames/frame-bento-top-glow.webp",
  "frame-kanok-corner-gold": "/assets/ui/layers/frames/frame-kanok-corner-gold.webp",
  "frame-crown-header-crest": "/assets/ui/layers/frames/frame-crown-header-crest.webp",
  "surface-pedestal-lime": "/assets/ui/layers/surfaces/surface-pedestal-lime.webp",
  "surface-pedestal-gold": "/assets/ui/layers/surfaces/surface-pedestal-gold.webp",
  "surface-vip-slot-gold": "/assets/ui/layers/surfaces/surface-vip-slot-gold.webp",
  "surface-glass-well-dark": "/assets/ui/layers/surfaces/surface-glass-well-dark.webp",
  "fx-crystal-ice-splash": "/assets/ui/layers/fx/fx-crystal-ice-splash.webp",
  "fx-gold-shimmer-burst": "/assets/ui/layers/fx/fx-gold-shimmer-burst.webp",
  "fx-neon-pulse-wave": "/assets/ui/layers/fx/fx-neon-pulse-wave.webp",
  "fx-gold-crown-ripple": "/assets/ui/layers/fx/fx-gold-crown-ripple.webp",
  "fx-ocr-laser-reticle": "/assets/ui/layers/fx/fx-ocr-laser-reticle.webp",
  "fx-vault-gold-seal-ring": "/assets/ui/layers/fx/fx-vault-gold-seal-ring.webp",
  "fx-coral-alert-radar": "/assets/ui/layers/fx/fx-coral-alert-radar.webp",
  "fx-lime-launch-orbit": "/assets/ui/layers/fx/fx-lime-launch-orbit.webp",
};
