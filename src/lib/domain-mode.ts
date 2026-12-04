/**
 * Host-based domain separation between Customer Storefront and Staff/Owner Backoffice.
 *
 * Backoffice host is detected when:
 * 1. `VITE_BACKOFFICE_HOST` env var matches `window.location.hostname` (exact match), OR
 * 2. The hostname starts with `staff.`, `ops.`, `pos.`, `admin.`, `backoffice.`, OR
 * 3. The hostname contains `-ops.`, `-pos.`, or `-staff.` (e.g. `jaguarspk-ops.vercel.app`).
 */

const BACKOFFICE_PREFIXES = ["staff.", "ops.", "pos.", "admin.", "backoffice."];
const BACKOFFICE_INFIXES = ["-ops.", "-pos.", "-staff."];

export function getConfiguredBackofficeHost(): string | null {
  const raw = (import.meta.env.VITE_BACKOFFICE_HOST as string | undefined)?.trim();
  if (!raw) return null;
  return raw.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
}

export function isBackofficeHost(hostname?: string): boolean {
  const host = (
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "")
  )
    .trim()
    .toLowerCase();
  if (!host) return false;

  const configured = getConfiguredBackofficeHost();
  if (configured && host === configured) return true;

  if (BACKOFFICE_PREFIXES.some((p) => host.startsWith(p))) return true;
  if (BACKOFFICE_INFIXES.some((p) => host.includes(p))) return true;
  return false;
}

export function getBackofficeHref(path = "/"): string {
  const configured = getConfiguredBackofficeHost();
  if (configured) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `https://${configured}${cleanPath}`;
  }
  return "/staff";
}
