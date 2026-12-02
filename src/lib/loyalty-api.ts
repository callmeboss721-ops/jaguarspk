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
  memberCode: string;
  balances: Record<StampKind, number>;
  history: StampEvent[];
};

/** QR payload a customer shows; staff scanner parses it back. */
export function qrPayload(memberCode: string) {
  return `JAGUARSPK|M|${memberCode}`;
}

/** Accepts a scanned QR payload or a typed member code (any case, with/without dash). */
export function parseMemberCode(input: string): string | null {
  const raw = input.trim().toUpperCase();
  const fromQr = raw.match(/JG-?([A-Z0-9]{6})/);
  if (fromQr) return `JG-${fromQr[1]}`;
  const bare = raw.replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z0-9]{6}$/.test(bare)) return `JG-${bare}`;
  return null;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newCode() {
  let code = "JG-";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length];
  return code;
}

async function ensureMember(sql: Sql, userId: string): Promise<string> {
  const found = await sql<{ member_code: string }>`select member_code from members where user_id = ${userId}`;
  if (found[0]) return found[0].member_code;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const rows = await sql<{ member_code: string }>`
      insert into members (user_id, member_code) values (${userId}, ${code})
      on conflict do nothing
      returning member_code`;
    if (rows[0]) {
      await sql`
        insert into stamp_balances (user_id, kind) values (${userId}, 'kratom'), (${userId}, 'cannabis')
        on conflict do nothing`;
      return rows[0].member_code;
    }
    // Either a concurrent request created this member, or the code collided.
    const again = await sql<{ member_code: string }>`select member_code from members where user_id = ${userId}`;
    if (again[0]) return again[0].member_code;
  }
  throw new Error("สร้างรหัสสมาชิกไม่สำเร็จ ลองใหม่อีกครั้ง");
}

async function readCard(sql: Sql, userId: string, memberCode: string, limit: number): Promise<MemberCard> {
  const bal = await sql<{ kind: StampKind; points: number }>`
    select kind, points from stamp_balances where user_id = ${userId}`;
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
    from stamp_events where user_id = ${userId}
    order by created_at desc, id desc limit ${limit}`;
  const balances: Record<StampKind, number> = { kratom: 0, cannabis: 0 };
  for (const b of bal) balances[b.kind] = b.points;
  return {
    memberCode,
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
    const code = await ensureMember(sql, context.userId);
    return readCard(sql, context.userId, code, 15);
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

async function memberByCode(sql: Sql, code: string) {
  const rows = await sql<{ user_id: string; member_code: string; created_at: string }>`
    select user_id, member_code, created_at::text as created_at from members where member_code = ${code}`;
  return rows[0] ?? null;
}

export const staffLookup = createServerFn({ method: "POST" })
  .validator((input: { token: string; code: string }) => ({
    token: String(input?.token ?? ""),
    code: parseMemberCode(String(input?.code ?? "")),
  }))
  .handler(async ({ data }): Promise<StaffMemberView> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    if (!data.code) throw new Error("รหัสสมาชิกไม่ถูกต้อง (รูปแบบ JG-XXXXXX)");
    const sql = await getSql();
    const m = await memberByCode(sql, data.code);
    if (!m) throw new Error(`ไม่พบสมาชิก ${data.code}`);
    const card = await readCard(sql, m.user_id, m.member_code, 8);
    return { ...card, since: m.created_at };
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
    if (!data.code) throw new Error("รหัสสมาชิกไม่ถูกต้อง");
    const sql = await getSql();
    const m = await memberByCode(sql, data.code);
    if (!m) throw new Error(`ไม่พบสมาชิก ${data.code}`);

    // Each change is one conditional UPDATE, so concurrent taps can never push
    // a card past 10 or below 0.
    let rows: { points: number }[] = [];
    let delta = 0;
    if (data.action === "stamp") {
      delta = data.count;
      rows = await sql<{ points: number }>`
        update stamp_balances set points = points + ${delta}, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points + ${delta} <= ${STAMP_GOAL}
        returning points`;
      if (!rows[0]) throw new Error("แต้มจะเกิน 10 — ให้ลูกค้าแลกของฟรีก่อน หรือปั๊มน้อยลง");
    } else if (data.action === "redeem") {
      rows = await sql<{ points: number }>`
        update stamp_balances set points = 0, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points >= ${STAMP_GOAL}
        returning points`;
      if (!rows[0]) throw new Error("แต้มยังไม่ครบ 10 แลกไม่ได้");
      delta = -STAMP_GOAL;
    } else {
      rows = await sql<{ points: number }>`
        update stamp_balances set points = points - 1, updated_at = now()
        where user_id = ${m.user_id} and kind = ${data.kind} and points >= 1
        returning points`;
      if (!rows[0]) throw new Error("แต้มเป็น 0 แล้ว");
      delta = -1;
    }
    await sql`
      insert into stamp_events (user_id, kind, action, delta, points_after, staff_label)
      values (${m.user_id}, ${data.kind}, ${data.action}, ${delta}, ${rows[0].points}, ${data.staffLabel})`;
    const card = await readCard(sql, m.user_id, m.member_code, 8);
    return { ...card, since: m.created_at };
  });
