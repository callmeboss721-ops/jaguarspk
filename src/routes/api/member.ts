import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { getSql } from "@/lib/db";

/**
 * Ultra-fast 1-of-3 Member Auth for JAGUAR SPK:
 *  - Sign up: phone + nickname + 6-digit PIN (no OTP)
 *  - Sign in: enter ONLY 1 of 3 — 6-digit PIN OR Nickname OR Phone!
 *    (If two members happen to share the same 6-digit PIN, the API returns
 *    `need_id: true` so the form asks for nickname/phone to disambiguate.)
 */
const MEMBER_DOMAIN = "member.jaguarspk.app";
const phoneEmail = (phone: string) => `${phone}@${MEMBER_DOMAIN}`;
const pinPassword = (pin: string) => `jgpin-${pin}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function secretKey(): Buffer {
  const s = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-member-secret";
  return createHash("sha256").update(`jg-member-v1|${s}`).digest();
}

function hashPin(pin: string): string {
  return createHmac("sha256", secretKey()).update(pin).digest("hex");
}

function encryptPin(pin: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const enc = Buffer.concat([cipher.update(pin, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

function decryptPin(packed: string): string | null {
  try {
    const [ivB64, tagB64, encB64] = packed.split(".");
    if (!ivB64 || !tagB64 || !encB64) return null;
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(encB64, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

let ensured = false;
async function ensureQuickTable() {
  if (ensured) return;
  const sql = await getSql();
  await sql`
    create table if not exists member_quick_keys (
      user_id text primary key references "user" ("id") on delete cascade,
      phone text not null unique,
      nickname_lower text not null unique,
      pin_hash text not null,
      pin_cipher text not null,
      created_at timestamptz not null default now()
    )`;
  ensured = true;
}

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

async function nickTaken(nick: string): Promise<boolean> {
  const sql = await getSql();
  const rows = await sql<{ n: number }>`
    select 1 as n from "user" where lower(name) = lower(${nick}) and email like ${"%@" + MEMBER_DOMAIN} limit 1`;
  return rows.length > 0;
}

async function saveQuickKey(phone: string, nick: string, pin: string) {
  await ensureQuickTable();
  const sql = await getSql();
  const email = phoneEmail(phone);
  const u = await sql<{ id: string }>`select id from "user" where email = ${email} limit 1`;
  if (!u[0]) return;
  const pHash = hashPin(pin);
  const pCipher = encryptPin(pin);
  await sql`
    insert into member_quick_keys (user_id, phone, nickname_lower, pin_hash, pin_cipher)
    values (${u[0].id}, ${phone}, ${nick.toLowerCase()}, ${pHash}, ${pCipher})
    on conflict (user_id) do update set
      phone = excluded.phone,
      nickname_lower = excluded.nickname_lower,
      pin_hash = excluded.pin_hash,
      pin_cipher = excluded.pin_cipher`;
}

async function handle(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);
  }

  // ── SIGN UP (Phone + Nickname + 6-digit PIN) ──
  if (body.action === "signup") {
    const phone = cleanPhone(body.phone);
    const nick = cleanNick(body.nickname);
    const pin = cleanPin(body.pin);
    if (!phone) return json({ error: "เบอร์โทรต้องเป็น 10 หลัก เช่น 0812345678" }, 400);
    if (!nick) return json({ error: "กรอกชื่อเล่น (ไม่เกิน 30 ตัวอักษร)" }, 400);
    if (/^\d+$/.test(nick)) return json({ error: "ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน" }, 400);
    if (!pin) return json({ error: "รหัส PIN ต้องเป็นตัวเลข 6 หลัก" }, 400);
    if (await nickTaken(nick)) {
      return json({ error: "ชื่อเล่นนี้มีคนใช้แล้ว ลองเติมตัวอักษร เช่น ต้น2 หรือ ต้นบางพลี" }, 409);
    }
    try {
      const res = await auth.api.signUpEmail({
        body: { email: phoneEmail(phone), password: pinPassword(pin), name: nick },
        headers: request.headers,
        asResponse: true,
      });
      if (res.ok) {
        await saveQuickKey(phone, nick, pin).catch(() => {});
      }
      return res;
    } catch {
      return json({ error: "สมัครไม่สำเร็จ ลองใหม่อีกครั้ง" }, 400);
    }
  }

  // ── 1-OF-3 QUICK SIGN IN (Enter ONLY Phone OR Nickname OR 6-digit PIN) ──
  if (body.action === "signin") {
    await ensureQuickTable();
    const sql = await getSql();
    const keyRaw = String(body.key ?? body.id ?? "").trim();
    const extraPin = cleanPin(body.pin);

    // Determine what single value the customer typed
    const asPhone = cleanPhone(keyRaw);
    const asPinOnly = !asPhone && cleanPin(keyRaw);
    const asNick = !asPhone && !asPinOnly ? cleanNick(keyRaw) : null;

    // Path A: Customer typed ONLY their 6-digit PIN
    if (asPinOnly && !body.id) {
      const pHash = hashPin(asPinOnly);
      const matches = await sql<{ phone: string }>`
        select phone from member_quick_keys where pin_hash = ${pHash} limit 2`;
      if (matches.length === 0) {
        return json({ error: "ไม่พบรหัส PIN 6 หลักนี้ ลองใส่เบอร์โทรหรือชื่อเล่นแทนครับ" }, 404);
      }
      if (matches.length > 1) {
        return json(
          { error: "มีสมาชิกใช้ PIN นี้มากกว่า 1 คน กรุณาพิมพ์ชื่อเล่นหรือเบอร์โทรแทนครับ", need_id: true },
          409,
        );
      }
      try {
        return await auth.api.signInEmail({
          body: { email: phoneEmail(matches[0].phone), password: pinPassword(asPinOnly) },
          headers: request.headers,
          asResponse: true,
        });
      } catch {
        return json({ error: "เข้าสู่ระบบไม่สำเร็จ ลองใส่เบอร์โทรหรือชื่อเล่น" }, 401);
      }
    }

    // Path B: Customer typed ONLY their Phone (10 digits) OR ONLY their Nickname
    if (asPhone || asNick) {
      const quick = asPhone
        ? await sql<{ phone: string; pin_cipher: string }>`
            select phone, pin_cipher from member_quick_keys where phone = ${asPhone} limit 1`
        : await sql<{ phone: string; pin_cipher: string }>`
            select phone, pin_cipher from member_quick_keys where nickname_lower = ${(asNick ?? "").toLowerCase()} limit 1`;

      if (quick[0]) {
        const storedPin = extraPin ?? decryptPin(quick[0].pin_cipher);
        if (storedPin) {
          try {
            return await auth.api.signInEmail({
              body: { email: phoneEmail(quick[0].phone), password: pinPassword(storedPin) },
              headers: request.headers,
              asResponse: true,
            });
          } catch {
            return json({ error: "เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง" }, 401);
          }
        }
      }

      // Legacy account created before member_quick_keys existed:
      // Check if the user exists in "user"; if they also supplied PIN, sign in and backfill quick key!
      const legacy = asPhone
        ? await sql<{ email: string; name: string }>`
            select email, name from "user" where email = ${phoneEmail(asPhone)} limit 1`
        : await sql<{ email: string; name: string }>`
            select email, name from "user" where lower(name) = lower(${asNick ?? ""}) and email like ${"%@" + MEMBER_DOMAIN} limit 1`;

      if (!legacy[0]) {
        return json({ error: "ไม่พบข้อมูลสมาชิกนี้ — กดแท็บ “สมัครใหม่” ได้เลยครับ" }, 404);
      }

      if (!extraPin) {
        return json(
          {
            error: "บัญชีเดิม กรุณาใส่รหัส PIN 6 หลักอีกครั้งเดียว (รอบหน้าเข้าด้วยช่องเดียวได้เลย)",
            need_pin: true,
          },
          401,
        );
      }

      try {
        const res = await auth.api.signInEmail({
          body: { email: legacy[0].email, password: pinPassword(extraPin) },
          headers: request.headers,
          asResponse: true,
        });
        if (res.ok) {
          const legacyPhone = legacy[0].email.split("@")[0] ?? "";
          if (/^0\d{9}$/.test(legacyPhone)) {
            await saveQuickKey(legacyPhone, legacy[0].name, extraPin).catch(() => {});
          }
        }
        return res;
      } catch {
        return json({ error: "รหัส PIN ไม่ถูกต้อง" }, 401);
      }
    }

    return json({ error: "กรุณากรอก PIN 6 หลัก หรือ ชื่อเล่น หรือ เบอร์โทร อย่างใดอย่างหนึ่ง" }, 400);
  }

  return json({ error: "ไม่รู้จักคำสั่ง" }, 400);
}

export const Route = createFileRoute("/api/member")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
