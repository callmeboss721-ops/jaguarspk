/**
 * Direct 1-tap workspace view contract for the `/staff` backoffice shell.
 * Every high-frequency operational workspace (including shift, menu, vault, bot)
 * is a direct top-level view without multi-layer nested sub-tabs.
 */

export type OwnerView =
  | "pos"
  | "orders"
  | "stamp"
  | "shift"
  | "dash"
  | "menu"
  | "stock"
  | "boil"
  | "perks"
  | "staffbuy"
  | "ledger"
  | "vault"
  | "bot"
  | "settings";

export type LegacyOwnerView = OwnerView | "logs";

export type SettingsSubTab = "general" | "logs";
export type StaffSubTab = SettingsSubTab;

export const OWNER_VIEWS: readonly OwnerView[] = [
  "pos",
  "orders",
  "stamp",
  "shift",
  "dash",
  "menu",
  "stock",
  "boil",
  "perks",
  "staffbuy",
  "ledger",
  "vault",
  "bot",
  "settings",
] as const;

export const LEGACY_OWNER_VIEWS: readonly LegacyOwnerView[] = [
  ...OWNER_VIEWS,
  "logs",
] as const;

const OWNER_SET = new Set<string>(OWNER_VIEWS);
const LEGACY_SET = new Set<string>(LEGACY_OWNER_VIEWS);

export function isLegacyOrOwnerView(raw: unknown): raw is LegacyOwnerView {
  return typeof raw === "string" && LEGACY_SET.has(raw);
}

export function resolveStaffView(raw?: string | null): { view: OwnerView; subTab?: StaffSubTab } {
  const key = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (key === "logs") return { view: "settings", subTab: "logs" };
  if (OWNER_SET.has(key)) return { view: key as OwnerView };
  return { view: "dash" };
}
