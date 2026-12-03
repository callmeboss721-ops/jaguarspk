/**
 * Staff authorization for stamping (server-only).
 *
 * Staff do not need an account: a shop device unlocks with the shop PIN and
 * receives a short-lived HMAC-signed token (kept in that tab's sessionStorage).
 * Every staff server function re-verifies the token. Changing STAFF_PIN
 * invalidates every token issued with the old PIN.
 *
 * Config:  STAFF_PIN — 4–12 digits, set in the hosting environment.
 * Preview: when STAFF_PIN is unset AND the app runs on the local preview DB
 *          (PGLite, never on Vercel) a fixed preview PIN is used so the flow
 *          can be tried. It is never active on a real deployment.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getRequestIP } from "@tanstack/react-start/server";
import { dbSource, getSql } from "@/lib/db";

export const PREVIEW_PIN = "2468";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // one shift
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

export class StaffError extends Error {
  constructor(
    message: string,
    public code: "not_configured" | "bad_pin" | "locked" | "expired",
  ) {
    super(message);
  }
}

function isPreview() {
  return dbSource === "pglite" && !process.env.VERCEL;
}

export function staffPin(): string | null {
  const pin = process.env.STAFF_PIN?.trim();
  if (pin && /^\d{4,12}$/.test(pin)) return pin;
  return isPreview() ? PREVIEW_PIN : null;
}

export function staffMode() {
  const configured = staffPin() !== null;
  const usingPreviewPin = configured && !process.env.STAFF_PIN && isPreview();
  return { configured, previewPin: usingPreviewPin ? PREVIEW_PIN : null };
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

function clientIp() {
  try {
    return getRequestIP({ xForwardedFor: true }) ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Owner PIN (OWNER_PIN env, 4–12 digits) — unlocks everything staff can, role "owner". */
export function ownerPin(): string | null {
  const pin = process.env.OWNER_PIN?.trim();
  return pin && /^\d{4,12}$/.test(pin) ? pin : null;
}

function pinFor(role: string) {
  return role === "owner" ? ownerPin() : role === "staff" ? staffPin() : null;
}

function hashEq(a: string, b: string) {
  return safeEqual(createHash("sha256").update(a).digest("hex"), createHash("sha256").update(b).digest("hex"));
}

export async function loginStaff(pinInput: string) {
  const sPin = staffPin();
  const oPin = ownerPin();
  if (!sPin && !oPin) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN พนักงาน (STAFF_PIN)", "not_configured");
  const sql = await getSql();
  const ip = clientIp();
  const [{ n }] = await sql<{ n: number }>`
    select count(*)::int as n from staff_pin_failures
    where ip = ${ip} and created_at > now() - make_interval(mins => ${LOCK_MINUTES})`;
  if (n >= MAX_FAILURES) {
    throw new StaffError(`ใส่ PIN ผิดหลายครั้ง ล็อก ${LOCK_MINUTES} นาที`, "locked");
  }
  const role = oPin && hashEq(pinInput, oPin) ? "owner" : sPin && hashEq(pinInput, sPin) ? "staff" : null;
  if (!role) {
    await sql`insert into staff_pin_failures (ip) values (${ip})`;
    const left = MAX_FAILURES - n - 1;
    throw new StaffError(left > 0 ? `PIN ไม่ถูกต้อง (เหลือ ${left} ครั้ง)` : `PIN ผิดครบ ${MAX_FAILURES} ครั้ง ล็อก ${LOCK_MINUTES} นาที`, "bad_pin");
  }
  await sql`delete from staff_pin_failures where ip = ${ip}`;
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = `${role}.${exp}`;
  return { token: `${payload}.${sign(pinFor(role)!, payload)}`, expiresAt: exp, role };
}

export function assertStaff(token: string | undefined) {
  if (!staffPin() && !ownerPin()) throw new StaffError("ยังไม่ได้ตั้งรหัส PIN พนักงาน (STAFF_PIN)", "not_configured");
  const parts = (token ?? "").split(".");
  const pin = parts.length === 3 ? pinFor(parts[0]) : null;
  if (!pin) throw new StaffError("กรุณาใส่ PIN ใหม่", "expired");
  const exp = Number(parts[1]);
  const payload = `${parts[0]}.${parts[1]}`;
  if (!Number.isFinite(exp) || exp < Date.now() || !safeEqual(parts[2], sign(pin, payload))) {
    throw new StaffError("หมดเวลาใช้งาน กรุณาใส่ PIN ใหม่", "expired");
  }
  return parts[0] as "staff" | "owner";
}
