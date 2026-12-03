import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { getSql } from "@/lib/db";

/**
 * Quick member auth for walk-in customers (QR at the counter):
 *  - sign up with phone + nickname + self-chosen 6-digit PIN (no OTP)
 *  - sign in with (phone OR nickname) + PIN
 * Backed by Better Auth email/password: the phone becomes a synthetic email and
 * the PIN is padded server-side to satisfy the 8-char password minimum.
 */
const MEMBER_DOMAIN = "member.jaguarspk.app";
const phoneEmail = (phone: string) => `${phone}@${MEMBER_DOMAIN}`;
const pinPassword = (pin: string) => `jgpin-${pin}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function cleanPhone(v: unknown): string | null {
  const d = String(v ?? "").replace(/\D/g, "");
  const p = d.startsWith("66") && d.length === 11 ? `0${d.slice(2)}` : d;
  return /^0\d{9}$/.test(p) ? p : null;
}
function cleanNick(v: unknown): string | null {
  const n = String(v ?? "").trim().replace(/\s+/g, " ");
  return n.length >= 1 && n.length <= 30 ? n : null;
}
function cleanPin(v: unknown): string | null {
  const p = String(v ?? "").trim();
  return /^\d{6}$/.test(p) ? p : null;
}

async function emailForNick(nick: string): Promise<string | null> {
  const sql = await getSql();
  const rows = await sql<{ email: string }>`
    select email from "user"
    where lower(name) = lower(${nick}) and email like ${"%@" + MEMBER_DOMAIN}
    limit 2`;
  return rows.length === 1 ? rows[0].email : null;
}

async function nickTaken(nick: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql<{ n: number }>`
    select 1 as n from "user" where lower(name) = lower(${nick}) and email like ${"%@" + MEMBER_DOMAIN} limit 1`;
  return rows.length > 0;
}

async function handle(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  }
  const pin = cleanPin(body.pin);
  if (!pin) return json({ error: "รหัส PIN ต้องเป็นตัวเลข 6 หลัก" }, 400);

  if (body.action === "signup") {
    const phone = cleanPhone(body.phone);
    const nick = cleanNick(body.nickname);
    if (!phone) return json({ error: "เบอร์โทรต้องเป็น 10 หลัก เช่น 0812345678" }, 400);
    if (!nick) return json({ error: "กรอกชื่อเล่น (ไม่เกิน 30 ตัวอักษร)" }, 400);
    if (/^\d+$/.test(nick)) return json({ error: "ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน" }, 400);
    if (await nickTaken(nick)) return json({ error: "ชื่อเล่นนี้มีคนใช้แล้ว ลองเติมตัวอักษร เช่น ต้น2 หรือ ต้นบางพลี" }, 409);
    try {
      return await auth.api.signUpEmail({
        body: { email: phoneEmail(phone), password: pinPassword(pin), name: nick },
        headers: request.headers,
        asResponse: true,
      });
    } catch {
      return json({ error: "สมัครไม่สำเร็จ ลองใหม่อีกครั้ง" }, 400);
    }
  }

  if (body.action === "signin") {
    const raw = String(body.id ?? "").trim();
    const phone = cleanPhone(raw);
    const email = phone ? phoneEmail(phone) : (cleanNick(raw) && (await emailForNick(raw)));
    if (!email) return json({ error: "ไม่พบเบอร์หรือชื่อเล่นนี้ — สมัครใหม่ได้เลย" }, 404);
    try {
      return await auth.api.signInEmail({
        body: { email, password: pinPassword(pin) },
        headers: request.headers,
        asResponse: true,
      });
    } catch {
      return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
    }
  }

  return json({ error: "ไม่รู้จักคำสั่ง" }, 400);
}

export const Route = createFileRoute("/api/member")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
