import { isProtectedRealProductPhoto, normalizeJaguarProductName } from "./asset-map.ts";
import { BRAND_ASSETS } from "./brand-assets.ts";
import { MENU } from "./catalog.ts";

export const JAGUAR_MINI_ICONS = {
  "bottle-gold": "/icons/motion_apng_256/bottle-gold.png",
  "bottle-silver": "/icons/3d/krt-silver.webp",
  "bottle-red": "/icons/motion_apng_256/bottle-red.png",
  "cigarette-pack": "/icons/motion_apng_256/cigarette-pack.png",
  "herb-gram": "/icons/motion_apng_256/herb-gram.png",
  "combo-set": "/icons/motion_apng_256/combo-set.png",
  "tx-cash": "/icons/motion_apng_256/tx-cash.png",
  "tx-qr": "/icons/motion_apng_256/tx-qr.png",
  "tx-expense": "/icons/motion_apng_256/tx-expense.png",
  "tx-staff-quota": "/icons/motion_apng_256/tx-staff-quota.png",
  "wallet-counter": "/icons/motion_apng_256/wallet-counter.png",
  "wallet-gold-reserve": "/icons/motion_apng_256/wallet-gold-reserve.png",
  "wallet-safe": "/icons/motion_apng_256/wallet-safe.png",
  "drawer-balanced": "/icons/motion_apng_256/drawer-balanced.png",
  "telegram-sync": "/icons/motion_apng_256/telegram-sync.png",
  "ice-cube": "/icons/minicons/ice-cube.png",
  "glass-tumbler": "/icons/minicons/clear-glass-tumbler.png",
  "bag-kraft": "/icons/minicons/kraft-herb-bag.png",
  "mixer-syrup": "/icons/minicons/bar-mixer-set.png",
  "product-generic": "/icons/minicons/product-generic-fallback.png",
  "formula-red": BRAND_ASSETS.real_icons.formula_red_1l,
  "formula-silver": BRAND_ASSETS.real_icons.formula_silver_1l,
  "formula-kai": BRAND_ASSETS.real_icons.formula_strong_1l,
  "real-cigarette-pack": BRAND_ASSETS.real_icons.mini.cigarette_pack,
  "real-combo-150": BRAND_ASSETS.real_icons.combo_150,
  "real-jar-3g": BRAND_ASSETS.real_icons.jar_3g,
  "real-ice-palm": BRAND_ASSETS.real_icons.ice_palm,
  "pos-kratom-red": BRAND_ASSETS.pos_mini.kratom_red_1l,
  "pos-kratom-silver": BRAND_ASSETS.pos_mini.kratom_silver_1l,
  "pos-kratom-kai": BRAND_ASSETS.pos_mini.kratom_kai_1l,
  "pos-palm-fresh": BRAND_ASSETS.pos_mini.palm_fresh,
  "pos-pro-cap-gy": BRAND_ASSETS.pos_mini.pro_cap_gy,
  "pos-pro-fatech": BRAND_ASSETS.pos_mini.pro_fatech,
  "pos-pro-set-150": BRAND_ASSETS.pos_mini.pro_set_150,
  "pos-pro-set-200": BRAND_ASSETS.pos_mini.pro_set_200,
  "pos-flower-king": BRAND_ASSETS.pos_mini.flower_king_1g,
  "pos-flower-superboof-3g": BRAND_ASSETS.pos_mini.flower_superboof_3g,
  "pos-flower-superboof-1g": BRAND_ASSETS.pos_mini.flower_superboof_1g,
  "pos-flower-mochi": BRAND_ASSETS.pos_mini.flower_mochi_1g,
  "pos-flower-miami": BRAND_ASSETS.pos_mini.flower_miami_1g,
  "pos-flower-trim": BRAND_ASSETS.pos_mini.flower_trim_1g,
  "pos-smoke-vess-red": BRAND_ASSETS.pos_mini.smoke_vess_red,
  "pos-smoke-vess-green": BRAND_ASSETS.pos_mini.smoke_vess_green,
  "pos-smoke-krongthip": BRAND_ASSETS.pos_mini.smoke_krongthip,
  "pos-smoke-texas-blue": BRAND_ASSETS.pos_mini.smoke_texas_blue,
  "pos-combo-150": BRAND_ASSETS.pos_mini.combo_150,
  "pos-combo-trio": BRAND_ASSETS.pos_mini.combo_trio_3x1l,
  "pos-combo-duo": BRAND_ASSETS.pos_mini.combo_duo_120,
} as const;

export type JaguarMiniIconKey = keyof typeof JAGUAR_MINI_ICONS;
export type JaguarMotionIconKey =
  | "bottle-gold"
  | "bottle-red"
  | "cigarette-pack"
  | "herb-gram"
  | "combo-set"
  | "tx-cash"
  | "tx-qr"
  | "tx-expense"
  | "tx-staff-quota"
  | "wallet-counter"
  | "wallet-gold-reserve"
  | "wallet-safe"
  | "drawer-balanced"
  | "telegram-sync"
  | "product-generic";

export const JAGUAR_MINI_ICON_SHORT_NAMES: Record<string, string> = {
  red: "ฝาแดง 1L",
  silver: "ฝาเงิน 1L",
  kai: "ฝาไก่ 1L",
  "palm-fresh": "น้ำตาลสด",
  "cap-gy": "แคปซูล ข-ย",
  "fatech-syrup": "ฟาเทค",
  "set-150-cap2fa1": "เซตโปร 150",
  "set-200-cap3fa1": "เซตโปร 200",
  king: "คิง 1G",
  superboof: "ซุปเปอร์บูฟ 3G",
  superboof1: "ซุปเปอร์บูฟ 1G",
  mochi: "โมชิ 1G",
  miami: "ไมอามี่ 1G",
  trim: "ทริม 1G",
  "vess-red": "Vess แดง",
  "vess-green": "Vess เขียว",
  kruengthip: "กรองทิพย์",
  "texas-blue": "Texas ฟ้า",
  "combo-150": "คอมโบ 150",
  "pos-trio-mix": "เซต 3 ขวด",
  "combo-120": "คู่ดูโอ้ 120",
};

const JAGUAR_MINI_ICON_IDS: Record<string, JaguarMiniIconKey> = {
  red: "formula-red",
  silver: "formula-silver",
  kai: "formula-kai",
  "cap-gy": "pos-pro-cap-gy",
  "fatech-syrup": "pos-pro-fatech",
  "set-150-cap2fa1": "pos-pro-set-150",
  "set-200-cap3fa1": "pos-pro-set-200",
  king: "pos-flower-king",
  superboof: "real-jar-3g",
  superboof1: "pos-flower-superboof-1g",
  mochi: "pos-flower-mochi",
  miami: "pos-flower-miami",
  trim: "pos-flower-trim",
  "vess-red": "pos-smoke-vess-red",
  "vess-green": "pos-smoke-vess-green",
  kruengthip: "real-cigarette-pack",
  "texas-blue": "pos-smoke-texas-blue",
  "palm-fresh": "real-ice-palm",
  "ice-cup": "ice-cube",
  "combo-150": "real-combo-150",
  "pos-trio-mix": "pos-combo-trio",
  "combo-120": "pos-combo-duo",
};

function resolveProductKey(nameOrNote: string, unit?: string): JaguarMiniIconKey {
  const s = nameOrNote.toLowerCase();
  if (unit === "ซอง" || /กรองทิพย์|vess|บุหรี่|ซอง/.test(s)) return "cigarette-pack";
  if (/ฝาแดง/.test(s)) return "bottle-red";
  if (/ฝาไก่/.test(s)) return "bottle-gold";
  if (/น้ำแข็ง|ไอซ์|ค่าน้ำแข็ง|กระสอบ|\bice\b/.test(s)) return "ice-cube";
  if (/แก้ว|\bglass\b|tumbler|\bcup\b/.test(s)) return "glass-tumbler";
  if (/ถุง|\bbag\b|kraft/.test(s)) return "bag-kraft";
  if (/มิกเซอร์|ไซรัป|syrup|เชคเกอร์|shaker|อุปกรณ์|หม้อต้ม|jg01|\bmixer\b|\bboil\b/.test(s)) return "mixer-syrup";
  if (/(สมุนไพร|ใบชา|ถุงคราฟต์|วัตถุดิบ|\bherb\b|\btea\s*bag\b)/.test(s)) return "bag-kraft";
  if (unit === "กรัม" || /กรัม|ดอก|กัญชา/.test(s)) return "herb-gram";
  if (unit === "ชุด" || /ชุด|โปร|คอมโบ/.test(s)) return "combo-set";
  return "product-generic";
}

function resolveBillKey(nameOrNote: string): JaguarMiniIconKey {
  const normalized = normalizeJaguarProductName(nameOrNote);
  const found = MENU.find(
    (item) =>
      normalized.includes(item.name) ||
      (JAGUAR_MINI_ICON_SHORT_NAMES[item.id] && normalized.includes(JAGUAR_MINI_ICON_SHORT_NAMES[item.id])),
  );
  if (found) return JAGUAR_MINI_ICON_IDS[found.id] ?? "product-generic";

  const s = normalized.toLowerCase();
  if (s.includes("ฝาแดง") || s.includes("สูตรแดง")) return "pos-kratom-red";
  if (s.includes("ฝาเงิน") || s.includes("สูตรเงิน")) return "pos-kratom-silver";
  if (s.includes("ฝาไก่") || s.includes("สูตรไก่") || s.includes("ฝาทอง")) return "pos-kratom-kai";
  if (s.includes("vess") || s.includes("กรองทิพย์") || s.includes("บุหรี่") || s.includes("texas") || s.includes("ซอง")) {
    return resolveProductKey(normalized);
  }
  if (s.includes("โมชิ") || s.includes("moshi") || s.includes("mochi")) return "pos-flower-mochi";
  if (s.includes("ซุปเปอร์บูฟ") || s.includes("superboof")) {
    return s.includes("3g") ? "pos-flower-superboof-3g" : "pos-flower-superboof-1g";
  }
  if (s.includes("คิง") || s.includes("king")) return "pos-flower-king";
  if (s.includes("ไมอามี่") || s.includes("miami")) return "pos-flower-miami";
  if (s.includes("ทริม") || s.includes("trim")) return "pos-flower-trim";
  if (s.includes("กรองทิพย์")) return "pos-smoke-krongthip";
  if (s.includes("vess") && s.includes("เขียว")) return "pos-smoke-vess-green";
  if (s.includes("vess")) return "pos-smoke-vess-red";
  if (s.includes("texas")) return "pos-smoke-texas-blue";
  if (s.includes("น้ำตาลสด")) return "pos-palm-fresh";
  if (s.includes("ฟาเทค")) return "pos-pro-fatech";
  if (s.includes("แคปซูล") || s.includes("เขียว-เหลือง")) return "pos-pro-cap-gy";
  if (s.includes("คอมโบ")) return "pos-combo-150";
  if (/น้ำแข็ง|ไอซ์|ค่าน้ำแข็ง|\bice\b/.test(s)) return "ice-cube";
  return "product-generic";
}

export function resolveJaguarMiniIconKey(nameOrNote: string, unit?: string): JaguarMotionIconKey {
  const s = normalizeJaguarProductName(nameOrNote).toLowerCase();
  if (unit === "ซอง" || /กรองทิพย์|vess|บุหรี่|ซอง/.test(s)) return "cigarette-pack";
  if (/ฝาแดง/.test(s)) return "bottle-red";
  if (/ฝาไก่/.test(s)) return "bottle-gold";
  if (unit === "กรัม" || /กรัม|ดอก|กัญชา|สมุนไพร/.test(s)) return "herb-gram";
  if (/ขวด|1l/.test(s) || unit === "ขวด") return "product-generic";
  if (unit === "ชุด" || /ชุด|โปร|คอมโบ/.test(s)) return "combo-set";
  if (/telegram|เทเลแกรม/.test(s)) return "telegram-sync";
  if (/ตรงเป๊ะ|balanced/.test(s)) return "drawer-balanced";
  if (/เซฟ|safe/.test(s)) return "wallet-safe";
  if (/พักทุน|สำรองทุน|ทอง/.test(s)) return "wallet-gold-reserve";
  if (/เก๊ะ|เคาน์เตอร์/.test(s)) return "wallet-counter";
  if (/เบิก|จ่าย/.test(s)) return "tx-expense";
  if (/โควต้า|ราคาทุน|พนง/.test(s)) return "tx-staff-quota";
  if (/qr|โอน/.test(s)) return "tx-qr";
  return "tx-cash";
}

export interface ResolveJaguarMiniIconOptions {
  context?: "product" | "bill";
  id?: string;
}

export function resolveJaguarMiniIcon(
  nameOrNote: string,
  unit?: string,
  options: ResolveJaguarMiniIconOptions = {},
): string {
  if (isProtectedRealProductPhoto(nameOrNote)) return nameOrNote;
  if (options.id) {
    return JAGUAR_MINI_ICONS[JAGUAR_MINI_ICON_IDS[options.id] ?? "product-generic"];
  }
  const normalized = normalizeJaguarProductName(nameOrNote);
  const key = options.context === "bill" ? resolveBillKey(normalized) : resolveProductKey(normalized, unit);
  return JAGUAR_MINI_ICONS[key];
}
