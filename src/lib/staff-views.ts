/**
 * Canonical 7-workspace view contract for the `/staff` backoffice shell,
 * with backward-compatible resolution for legacy `?view=menu|vault|shift` links.
 */

export type OwnerView = "pos" | "orders" | "stamp" | "dash" | "stock" | "ledger" | "settings";
export type LegacyOwnerView = OwnerView | "menu" | "vault" | "shift";

export type StockSubTab = "stock" | "menu";
export type LedgerSubTab = "ledger" | "vault" | "shift";
export type SettingsSubTab = "general" | "bot" | "logs";
export type StaffSubTab = StockSubTab | LedgerSubTab | SettingsSubTab;

export const OWNER_VIEWS: readonly OwnerView[] = [
  "pos",
  "orders",
  "stamp",
  "dash",
  "stock",
  "ledger",
  "settings",
] as const;

export const LEGACY_OWNER_VIEWS: readonly LegacyOwnerView[] = [
  ...OWNER_VIEWS,
  "menu",
  "vault",
  "shift",
] as const;

const OWNER_SET = new Set<string>(OWNER_VIEWS);
const LEGACY_SET = new Set<string>(LEGACY_OWNER_VIEWS);

export function isLegacyOrOwnerView(raw: unknown): raw is LegacyOwnerView {
  return typeof raw === "string" && LEGACY_SET.has(raw);
}

export function resolveStaffView(raw?: string | null): { view: OwnerView; subTab?: StaffSubTab } {
  const key = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (key === "menu") return { view: "stock", subTab: "menu" };
  if (key === "vault") return { view: "ledger", subTab: "vault" };
  if (key === "shift") return { view: "ledger", subTab: "shift" };
  if (OWNER_SET.has(key)) return { view: key as OwnerView };
  return { view: "dash" };
}
