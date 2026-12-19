import { JAGUAR_MINI_ICONS, resolveJaguarMiniIcon } from "./jaguar-mini-icons.ts";

export type PosIconKey =
  | "bottle-gold"
  | "bottle-silver"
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
  | "ice-cube"
  | "glass-tumbler"
  | "bag-kraft"
  | "mixer-syrup"
  | "product-generic";

export const POS_ICON_PATHS: Record<PosIconKey, string> = {
  "bottle-gold": JAGUAR_MINI_ICONS["bottle-gold"],
  "bottle-silver": JAGUAR_MINI_ICONS["bottle-silver"],
  "bottle-red": JAGUAR_MINI_ICONS["bottle-red"],
  "cigarette-pack": JAGUAR_MINI_ICONS["cigarette-pack"],
  "herb-gram": JAGUAR_MINI_ICONS["herb-gram"],
  "combo-set": JAGUAR_MINI_ICONS["combo-set"],
  "tx-cash": JAGUAR_MINI_ICONS["tx-cash"],
  "tx-qr": JAGUAR_MINI_ICONS["tx-qr"],
  "tx-expense": JAGUAR_MINI_ICONS["tx-expense"],
  "tx-staff-quota": JAGUAR_MINI_ICONS["tx-staff-quota"],
  "wallet-counter": JAGUAR_MINI_ICONS["wallet-counter"],
  "wallet-gold-reserve": JAGUAR_MINI_ICONS["wallet-gold-reserve"],
  "wallet-safe": JAGUAR_MINI_ICONS["wallet-safe"],
  "ice-cube": JAGUAR_MINI_ICONS["ice-cube"],
  "glass-tumbler": JAGUAR_MINI_ICONS["glass-tumbler"],
  "bag-kraft": JAGUAR_MINI_ICONS["bag-kraft"],
  "mixer-syrup": JAGUAR_MINI_ICONS["mixer-syrup"],
  "product-generic": JAGUAR_MINI_ICONS["product-generic"],
};

export function resolveProductIcon(nameOrNote: string, unit?: string): string {
  return resolveJaguarMiniIcon(nameOrNote, unit, { context: "product" });
}
