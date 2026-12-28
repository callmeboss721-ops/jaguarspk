/**
 * Server-only Staff & Owner PIN Authorization.
 *
 * Security model:
 *  - Compares entered PIN against OWNER_PIN and STAFF_PIN (server-only env vars,
 *    never exposed to the client) using constant-time SHA-256 + timingSafeEqual.
 *  - No per-user accounts or Better Auth sessions are used for staff/owner login.
 *  - Issues an HMAC-SHA256 signed token `role.expiresAt.sig` stored in a Secure,
 *    HttpOnly, SameSite=Lax cookie (`jg_staff_auth`), AND returned for preview-iframe
 *    fallback compatibility.
 *  - Failed attempts are IP rate-limited (5 failures / 15 min) with a generic
 *    error message so attackers cannot enumerate PINs or remaining attempts.
 *  - Every staff server action verifies via `assertStaff()` and every owner-only
 *    server action verifies via `assertOwner()` on the server.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getCookie, getRequestIP, setCookie } from "@tanstack/react-start/server";
import { dbSource, getSql } from "./db.ts";

export const PREVIEW_PIN = "2468";
export const STAFF_COOKIE_NAME = "jg_staff_auth";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12-hour shift
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export type StaffRole = "staff" | "owner";

export class StaffError extends Error {
  public code: "not_configured" | "bad_pin" | "locked" | "expired" | "forbidden";

  constructor(
    message: string,
    code: "not_configured" | "bad_pin" | "locked" | "expired" | "forbidden",
  ) {
    super(message);
    this.code = code;
  }
}

function isPreview() {
  // Netlify sets SITE_ID at runtime: a deployed site must never accept the public preview PIN.
  return dbSource === "pglite" && !process.env.VERCEL && !process.env.SITE_ID;
}

export function staffPin(): string | null {
  const pin = process.env.STAFF_PIN?.trim();
  if (pin && /^\d{4,12}$/.test(pin)) return pin;
  return isPreview() ? PREVIEW_PIN : null;
}

export function hasExplicitOwnerPin(): boolean {
  const pin = process.env.OWNER_PIN?.trim();
  return Boolean(pin && /^\d{4,12}$/.test(pin));
}

export function ownerPin(): string | null {
  const pin = process.env.OWNER_PIN?.trim();
  if (pin && /^\d{4,12}$/.test(pin)) return pin;
  // Single-PIN shop or preview mode: when no separate OWNER_PIN is configured,
  // the single configured PIN grants full owner/menu-management permissions.
  return staffPin();
}

export function staffMode() {
  const configured = staffPin() !== null || hasExplicitOwnerPin();
  const usingPreviewPin = configured && !process.env.STAFF_PIN && !process.env.OWNER_PIN && isPreview();
  return { configured, previewPin: usingPreviewPin ? PREVIEW_PIN : null };
}

function pinFor(role: string) {
  return role === "owner" ? ownerPin() : role === "staff" ? staffPin() : null;
}

function key(pin: string) {
  const salt = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-preview";
  return createHash("sha256").update(`${pin}|${salt}|staff`).digest();
}

function sign(pin: string, payload: string) {
  return createHmac("sha256", key(pin)).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Constant-time PIN comparison via fixed-length SHA-256 digests + timingSafeEqual. */
function constantTimePinMatch(input: string, target: string | null): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(target ?? "__unset_pin_sentinel__").digest();
  const eq = timingSafeEqual(a, b);
  return target !== null && eq;
}

function clientIp() {
  try {
    return getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    return "unknown";
  }
}

export function writeStaffAuthCookie(token: string, expiresAt: number) {
  try {
    const maxAge = Math.max(1, Math.floor((expiresAt - Date.now()) / 1000));
    setCookie(STAFF_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === "production"),
      sameSite: "lax",
      maxAge,
    });
  } catch {
    /* non-HTTP context (e.g. Telegram webhook) */
  }
}

export function clearStaffAuthCookie() {
  try {
    setCookie(STAFF_COOKIE_NAME, "", {
      path: "/",
      httpOnly: true,
      secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === "production"),
      sameSite: "lax",
      maxAge: 0,
    });
  } catch {
    /* ignore */
  }
}

export function readStaffCookieToken(): string | undefined {
  try {
    return getCookie(STAFF_COOKIE_NAME) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function loginStaff(pinInput: string): Promise<{ token: string; expiresAt: number; role: StaffRole }> {
  const sPin = staffPin();
  const oPin = ownerPin();
  if (!sPin && !oPin) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN ในระบบ", "not_configured");

  const sql = await getSql();
  const ip = clientIp();
  const [{ n }] = await sql<{ n: number }>`
    select count(*)::int as n from staff_pin_failures
    where ip = ${ip} and created_at > now() - make_interval(mins => ${LOCK_MINUTES})`;
  if (n >= MAX_FAILURES) {
    throw new StaffError("ใส่รหัสผิดเกินกำหนด กรุณารอสักครู่แล้วลองใหม่", "locked");
  }

  // Evaluate BOTH constant-time comparisons every time so timing never leaks which PIN is set
  const matchOwner = constantTimePinMatch(pinInput, oPin);
  const matchStaff = constantTimePinMatch(pinInput, sPin);
  const role: StaffRole | null = matchOwner ? "owner" : matchStaff ? "staff" : null;

  if (!role) {
    await sql`insert into staff_pin_failures (ip) values (${ip})`;
    void sql`delete from staff_pin_failures where created_at < now() - interval '1 day'`.catch(() => {});
    // Generic error message (never reveals remaining attempts or whether owner vs staff failed)
    throw new StaffError("รหัส PIN ไม่ถูกต้อง", "bad_pin");
  }

  await sql`delete from staff_pin_failures where ip = ${ip}`;
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${role}.${exp}`;
  const token = `${payload}.${sign(pinFor(role)!, payload)}`;
  writeStaffAuthCookie(token, exp);
  return { token, expiresAt: exp, role };
}

export function verifyStaffToken(explicitToken?: string): { role: StaffRole; expiresAt: number; token: string } | null {
  if (!staffPin() && !ownerPin()) return null;
  const raw = readStaffCookieToken() || explicitToken;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const role = parts[0] === "owner" || parts[0] === "staff" ? parts[0] : null;
  const pin = role ? pinFor(role) : null;
  if (!role || !pin) return null;
  const exp = Number(parts[1]);
  const payload = `${role}.${parts[1]}`;
  if (!Number.isFinite(exp) || exp < Date.now() || !safeEqual(parts[2], sign(pin, payload))) {
    return null;
  }
  return { role, expiresAt: exp, token: raw };
}

/** Require a valid `staff` OR `owner` session (from signed HttpOnly cookie or explicit token). */
export function assertStaff(token?: string): StaffRole {
  if (!staffPin() && !ownerPin()) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN ในระบบ", "not_configured");
  const verified = verifyStaffToken(token);
  if (!verified) throw new StaffError("กรุณาใส่ PIN ใหม่", "expired");
  return verified.role;
}

/** In single-PIN mode (no separate OWNER_PIN), upgrade an existing `staff.` cookie to `owner.` seamlessly. */
export function upgradeSinglePinSessionIfNeeded(
  session: { role: StaffRole; expiresAt: number; token: string } | null,
): { role: StaffRole; expiresAt: number; token: string } | null {
  if (!session || session.role === "owner" || hasExplicitOwnerPin()) return session;
  const oPin = ownerPin();
  if (!oPin) return session;
  const payload = `owner.${session.expiresAt}`;
  const token = `${payload}.${sign(oPin, payload)}`;
  writeStaffAuthCookie(token, session.expiresAt);
  return { role: "owner", expiresAt: session.expiresAt, token };
}

/** Require a verified `owner` session on the server — rejects `staff` role when a separate OWNER_PIN is configured. */
export function assertOwner(token?: string): "owner" {
  const role = assertStaff(token);
  if (role !== "owner" && hasExplicitOwnerPin()) {
    throw new StaffError("เฉพาะเจ้าของร้าน (Owner) เท่านั้น", "forbidden");
  }
  return "owner";
}
