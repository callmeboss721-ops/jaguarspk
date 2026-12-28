/**
 * Host-based domain separation between:
 * 1. Customer Storefront (`jaguarspk.vercel.app`)
 * 2. Dedicated Member Loyalty / Stamp Card Portal (`card.*`, `member.*`, `vip.*`, `stamp.*`, `*-card.*`, `*-member.*`, `*-vip.*`, or `VITE_MEMBER_HOST`)
 * 3. Staff / Owner Backoffice (`staff.*`, `ops.*`, `pos.*`, `admin.*`, `backoffice.*`, `*-ops.*`, `*-pos.*`, `*-staff.*`, or `VITE_BACKOFFICE_HOST`)
 */

const BACKOFFICE_PREFIXES = ["staff.", "ops.", "pos.", "admin.", "backoffice."];
const BACKOFFICE_INFIXES = ["-ops.", "-pos.", "-staff."];

const MEMBER_PREFIXES = ["card.", "member.", "vip.", "stamp.", "club."];
const MEMBER_INFIXES = ["-card.", "-member.", "-vip.", "-stamp."];

export const BACKOFFICE_PATHS = [
  "/staff",
  "/dashboard",
  "/products",
  "/orders",
  "/bot-settings",
  "/customers",
  "/inventory",
  "/reports",
  "/logs",
] as const;

export function isBackofficePath(pathname: string): boolean {
  return BACKOFFICE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function readViteEnv(key: string): string | undefined {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (metaEnv && typeof metaEnv[key] === "string") return metaEnv[key];
  if (typeof process !== "undefined" && process.env && typeof process.env[key] === "string") {
    return process.env[key];
  }
  return undefined;
}

export function getConfiguredBackofficeHost(): string | null {
  const raw = readViteEnv("VITE_BACKOFFICE_HOST")?.trim();
  if (!raw) return null;
  return raw.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
}

export function getConfiguredMemberHost(): string | null {
  const raw = readViteEnv("VITE_MEMBER_HOST")?.trim();
  if (!raw) return null;
  return raw.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
}

export function getConfiguredStorefrontHost(): string | null {
  const raw = readViteEnv("VITE_STOREFRONT_HOST")?.trim();
  if (!raw) return null;
  return raw.replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
}

function resolveHostname(hostname?: string): string {
  return (
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "")
  )
    .trim()
    .toLowerCase();
}

export function isBackofficeHost(hostname?: string): boolean {
  const host = resolveHostname(hostname);
  if (!host) return false;

  const configured = getConfiguredBackofficeHost();
  if (configured && host === configured) return true;

  if (BACKOFFICE_PREFIXES.some((p) => host.startsWith(p))) return true;
  if (BACKOFFICE_INFIXES.some((p) => host.includes(p))) return true;
  return false;
}

export function isMemberCardHost(hostname?: string): boolean {
  const host = resolveHostname(hostname);
  if (!host || isBackofficeHost(host)) return false;

  const configured = getConfiguredMemberHost();
  if (configured && host === configured) return true;

  if (MEMBER_PREFIXES.some((p) => host.startsWith(p))) return true;
  if (MEMBER_INFIXES.some((p) => host.includes(p))) return true;
  return false;
}

/** True when on the dedicated member domain OR viewing `/card` / `/cannabis-card` with `?portal=1`. */
export function isMemberPortalMode(hostname?: string, search?: string): boolean {
  if (isMemberCardHost(hostname)) return true;
  const q = search ?? (typeof window !== "undefined" ? window.location.search : "");
  if (!q) return false;
  try {
    const params = new URLSearchParams(q);
    return params.get("portal") === "1" || params.get("mode") === "card";
  } catch {
    return false;
  }
}

export function getBackofficeHref(path = "/"): string {
  const configured = getConfiguredBackofficeHost();
  if (configured) {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    return `https://${configured}${cleanPath}`;
  }
  return "/staff";
}

/** Derive the dedicated Member Stamp Card Portal URL when on a custom or `*.vercel.app` domain. */
export function getMemberPortalUrl(path = "/card", hostname?: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const configured = getConfiguredMemberHost();
  if (configured) {
    return `https://${configured}${cleanPath}`;
  }
  const host = resolveHostname(hostname);
  if (!host || host === "localhost" || host === "127.0.0.1" || host.endsWith(".grok-sandbox.com")) {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://jaguarspk.vercel.app";
    return `${origin}${cleanPath}`;
  }
  if (isMemberCardHost(host)) {
    return `https://${host}${cleanPath}`;
  }
  if (host.endsWith(".vercel.app")) {
    const sub = host.slice(0, -".vercel.app".length);
    const baseSub = sub.replace(/-(?:ops|pos|staff)$/i, "");
    return `https://${baseSub}-card.vercel.app${cleanPath}`;
  }
  const bare = host.replace(/^(?:www|staff|ops|pos|admin|backoffice)\./i, "");
  return `https://card.${bare}${cleanPath}`;
}

/** Derive the main Customer Storefront URL from a dedicated Member or Backoffice domain. */
export function getStorefrontHref(path = "/", hostname?: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const configured = getConfiguredStorefrontHost();
  if (configured) {
    return `https://${configured}${cleanPath}`;
  }
  const host = resolveHostname(hostname);
  if (!host || (!isMemberCardHost(host) && !isBackofficeHost(host))) {
    return cleanPath;
  }
  if (host.endsWith(".vercel.app")) {
    const sub = host.slice(0, -".vercel.app".length);
    const baseSub = sub.replace(/-(?:card|member|vip|stamp|ops|pos|staff)$/i, "");
    return `https://${baseSub}.vercel.app${cleanPath}`;
  }
  for (const p of [...MEMBER_PREFIXES, ...BACKOFFICE_PREFIXES]) {
    if (host.startsWith(p)) {
      return `https://${host.slice(p.length)}${cleanPath}`;
    }
  }
  return `https://jaguarspk.vercel.app${cleanPath}`;
}
