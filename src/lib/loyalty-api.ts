import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";

export type StampKind = "kratom" | "cannabis";
export type StampAction = "stamp" | "redeem" | "adjust";
export const STAMP_GOAL = 10;
export const KINDS: StampKind[] = ["kratom", "cannabis"];

export type StampEvent = {
  id: number;
  kind: StampKind;
  action: StampAction;
  delta: number;
  pointsAfter: number;
  staffLabel: string | null;
  createdAt: string;
};

export type MemberCard = {
  /** Primary display identity: Nickname (preferred), Phone, or User label — never a generated JG-XXXXXX code. */
  memberCode: string;
  nickname: string | null;
  phone: string | null;
  /** Internal QR / lookup key (phone or userId) so QR scanning & 1-tap lookup are unambiguous. */
  qrKey: string;
  balances: Record<StampKind, number>;
  history: StampEvent[];
};

const MEMBER_DOMAIN = "@member.jaguarspk.app";

/** QR payload a customer shows; staff scanner parses it back. */
export function qrPayload(qrKey: string) {
  return `JAGUARSPK|M|${qrKey}`;
}

/**
 * Extracts a lookup query from either a scanned QR payload (`JAGUARSPK|M|<key>`)
 * or direct staff input: Nickname, 10-digit Phone, or 6-digit PIN!
 */
export function parseMemberCode(input: string): string | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  const qrMatch = raw.match(/^JAGUARSPK\|M\|(.+)$/i);
  if (qrMatch) return qrMatch[1].trim();
  return raw.slice(0, 64);
}

type MemberProfile = {
  userId: string;
  nickname: string | null;
  phone: string | null;
  displayLabel: string;
  qrKey: string;
  since: string;
};

function cleanDigitsPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const p = d.startsWith("66") && d.length === 11 ? `0${d.slice(2)}` : d;
  return /^0\d{9}$/.test(p) ? p : null;
}

async function resolveProfile(sql: Sql, userId: string): Promise<MemberProfile> {
  const uRows = await sql<{ name: string | null; email: string | null; created_at: string }>`
    select name, email, "createdAt"::text as created_at from "user" where id = ${userId} limit 1`;
  const u = uRows[0];

  let qPhone: string | null = null;
  try {
    const qRows = await sql<{ phone: string }>`
      select phone from member_quick_keys where user_id = ${userId} limit 1`;
    qPhone = qRows[0]?.phone ?? null;
  } catch {
    /* member_quick_keys may not exist before first signup */
  }

  const emailPhone =
    u?.email && u.email.endsWith(MEMBER_DOMAIN)
      ? cleanDigitsPhone(u.email.slice(0, -MEMBER_DOMAIN.length))
      : null;

  const phone = qPhone ?? emailPhone;
  const rawName = (u?.name ?? "").trim();
  const nickname = rawName && !/^JG-[A-Z0-9]{6}$/i.test(rawName) ? rawName : null;
  const displayLabel = nickname || phone || (u?.email ? u.email.split("@")[0] : "สมาชิก");
  const qrKey = phone || nickname || userId;

  // Ensure stamp_balances & members row exist (storing natural label instead of random JG- code)
  await sql`
    insert into members (user_id, member_code)
    values (${userId}, ${qrKey.slice(0, 48)})
    on conflict (user_id) do nothing`;
  await sql`
    insert into stamp_balances (user_id, kind)
    values (${userId}, 'kratom'), (${userId}, 'cannabis')
    on conflict do nothing`;

  const mRow = await sql<{ created_at: string }>`
    select created_at::text as created_at from members where user_id = ${userId} limit 1`;

  return {
    userId,
    nickname,
    phone,
    displayLabel,
    qrKey,
    since: mRow[0]?.created_at ?? u?.created_at ?? new Date().toISOString(),
  };
}

async function readCard(sql: Sql, profile: MemberProfile, limit: number): Promise<MemberCard> {
  const bal = await sql<{ kind: StampKind; points: number }>`
    select kind, points from stamp_balances where user_id = ${profile.userId}`;
  const ev = await sql<{
    id: number;
    kind: StampKind;
    action: StampAction;
    delta: number;
    points_after: number;
    staff_label: string | null;
    created_at: string;
  }>`
    select id, kind, action, delta, points_after, staff_label, created_at::text as created_at
    from stamp_events where user_id = ${profile.userId}
    order by created_at desc, id desc limit ${limit}`;
  const balances: Record<StampKind, number> = { kratom: 0, cannabis: 0 };
  for (const b of bal) balances[b.kind] = b.points;
  return {
    memberCode: profile.displayLabel,
    nickname: profile.nickname,
    phone: profile.phone,
    qrKey: profile.qrKey,
    balances,
    history: ev.map((e) => ({
      id: e.id,
      kind: e.kind,
      action: e.action,
      delta: e.delta,
      pointsAfter: e.points_after,
      staffLabel: e.staff_label,
      createdAt: e.created_at,
    })),
  };
}

// ── Customer ─────────────────────────────────────────────────────────────

/** The signed-in customer's own card. Read-only: customers can never stamp. */
export const getMyCard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MemberCard> => {
    const sql = await getSql();
    const profile = await resolveProfile(sql, context.userId);
    return readCard(sql, profile, 15);
  });

// ── Staff ────────────────────────────────────────────────────────────────

export const getStaffMode = createServerFn({ method: "GET" }).handler(async () => {
  const { staffMode } = await import("@/lib/staff.server");
  return staffMode();
});

export const staffLogin = createServerFn({ method: "POST" })
  .validator((input: { pin: string }) => ({ pin: String(input?.pin ?? "").replace(/\D/g, "").slice(0, 12) }))
  .handler(async ({ data }) => {
    const { loginStaff } = await import("@/lib/staff.server");
    return loginStaff(data.pin);
  });

export type StaffMemberView = MemberCard & { since: string };

async function hashMemberPin(pin: string): Promise<string> {
  const { createHash, createHmac } = await import("node:crypto");
  const s = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-member-secret";
  const key = createHash("sha256").update(`jg-member-v1|${s}`).digest();
  return createHmac("sha256", key).update(pin).digest("hex");
}

/**
 * Finds a member by ANY of:
 *  1. 10-digit Phone (`0812345678`)
 *  2. 6-digit PIN (`123456`)
 *  3. Nickname (exact case-insensitive, e.g. `บอส`, `ต้น`)
 *  4. Scanned QR key (`user_id`, phone, or legacy code)
 */
async function findMemberByQuery(sql: Sql, rawInput: string): Promise<MemberProfile | null> {
  const q = parseMemberCode(rawInput);
  if (!q) return null;

  // 1. Direct user_id match (from QR scan)
  const byUid = await sql<{ id: string }>`select id from "user" where id = ${q} limit 1`;
  if (byUid[0]) return resolveProfile(sql, byUid[0].id);

  // 2. 10-digit Thai phone number
  const phone = cleanDigitsPhone(q);
  if (phone) {
    try {
      const qk = await sql<{ user_id: string }>`
        select user_id from member_quick_keys where phone = ${phone} limit 1`;
      if (qk[0]) return resolveProfile(sql, qk[0].user_id);
    } catch {
      /* ignore */
    }
    const uByPhone = await sql<{ id: string }>`
      select id from "user" where email = ${phone + MEMBER_DOMAIN} limit 1`;
    if (uByPhone[0]) return resolveProfile(sql, uByPhone[0].id);
  }

  // 3. 6-digit PIN lookup
  if (/^\d{6}$/.test(q)) {
    try {
      const pHash = await hashMemberPin(q);
      const matches = await sql<{ user_id: string }>`
        select user_id from member_quick_keys where pin_hash = ${pHash} limit 2`;
      if (matches.length > 1) {
        throw new Error("มีสมาชิกใช้รหัส 6 หลักนี้มากกว่า 1 คน กรุณาค้นหาด้วยชื่อเล่นหรือเบอร์โทรแทนครับ");
      }
      if (matches[0]) return resolveProfile(sql, matches[0].user_id);
    } catch (e) {
      if (e instanceof Error && e.message.includes("มากกว่า 1 คน")) throw e;
    }
  }

  // 4. Nickname lookup (case-insensitive)
  const lower = q.toLowerCase();
  try {
    const byNickKey = await sql<{ user_id: string }>`
      select user_id from member_quick_keys where nickname_lower = ${lower} limit 1`;
    if (byNickKey[0]) return resolveProfile(sql, byNickKey[0].user_id);
  } catch {
    /* ignore */
  }
  const byUserName = await sql<{ id: string }>`
    select id from "user" where lower(name) = ${lower} order by "createdAt" desc limit 1`;
  if (byUserName[0]) return resolveProfile(sql, byUserName[0].id);

  // 5. Fallback for any existing QR / member row
  const legacy = await sql<{ user_id: string }>`
    select user_id from members where lower(member_code) = ${lower} limit 1`;
  if (legacy[0]) return resolveProfile(sql, legacy[0].user_id);

  return null;
}

export const staffLookup = createServerFn({ method: "POST" })
  .validator((input: { token: string; code: string }) => ({
    token: String(input?.token ?? ""),
    code: parseMemberCode(String(input?.code ?? "")),
  }))
  .handler(async ({ data }): Promise<StaffMemberView> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!data.code) throw new Error("กรุณากรอกชื่อเล่น เบอร์โทร หรือรหัส 6 หลัก");
    const sql = await getSql();
    const profile = await findMemberByQuery(sql, data.code);
    if (!profile) throw new Error(`ไม่พบสมาชิก “${data.code}”`);
    const card = await readCard(sql, profile, 8);
    return { ...card, since: profile.since };
  });

export const staffApply = createServerFn({ method: "POST" })
  .validator(
    (input: { token: string; code: string; kind: StampKind; action: StampAction; count?: number; staffLabel?: string }) => {
      const kind = input?.kind;
      const action = input?.action;
      if (kind !== "kratom" && kind !== "cannabis") throw new Error("ประเภทบัตรไม่ถูกต้อง");
      if (action !== "stamp" && action !== "redeem" && action !== "adjust") throw new Error("คำสั่งไม่ถูกต้อง");
      const count = Math.floor(Number(input?.count ?? 1));
      if (action === "stamp" && !(count >= 1 && count <= 5)) throw new Error("ปั๊มได้ครั้งละ 1–5 แต้ม");
      return {
        token: String(input?.token ?? ""),
        code: parseMemberCode(String(input?.code ?? "")),
        kind,
        action,
        count: action === "stamp" ? count : 1,
        staffLabel: String(input?.staffLabel ?? "").trim().slice(0, 40) || null,
      };
    },
  )
  .handler(async ({ data }): Promise<StaffMemberView> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!data.code) throw new Error("กรุณาระบุชื่อเล่นหรือเบอร์โทรสมาชิก");
    const sql = await getSql();
    const profile = await findMemberByQuery(sql, data.code);
    if (!profile) throw new Error(`ไม่พบสมาชิก “${data.code}”`);

    let rows: { points: number }[] = [];
    let delta = 0;
    if (data.action === "stamp") {
      delta = data.count;
      rows = await sql<{ points: number }>`
        update stamp_balances set points = points + ${delta}, updated_at = now()
        where user_id = ${profile.userId} and kind = ${data.kind} and points + ${delta} <= ${STAMP_GOAL}
        returning points`;
      if (!rows[0]) throw new Error("แต้มจะเกิน 10 — ให้ลูกค้าแลกของฟรีก่อน หรือปั๊มน้อยลง");
    } else if (data.action === "redeem") {
      rows = await sql<{ points: number }>`
        update stamp_balances set points = 0, updated_at = now()
        where user_id = ${profile.userId} and kind = ${data.kind} and points >= ${STAMP_GOAL}
        returning points`;
      if (!rows[0]) throw new Error("แต้มยังไม่ครบ 10 แลกไม่ได้");
      delta = -STAMP_GOAL;
    } else {
      rows = await sql<{ points: number }>`
        update stamp_balances set points = points - 1, updated_at = now()
        where user_id = ${profile.userId} and kind = ${data.kind} and points >= 1
        returning points`;
      if (!rows[0]) throw new Error("แต้มเป็น 0 แล้ว");
      delta = -1;
    }
    await sql`
      insert into stamp_events (user_id, kind, action, delta, points_after, staff_label)
      values (${profile.userId}, ${data.kind}, ${data.action}, ${delta}, ${rows[0].points}, ${data.staffLabel})`;
    const card = await readCard(sql, profile, 8);
    return { ...card, since: profile.since };
  });
