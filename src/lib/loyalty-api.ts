import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql, type Sql } from "@/lib/db";
import {
  clampMemberPagination,
  cleanDigitsPhone,
  cleanMemberNickname,
  cleanMemberPin,
  cleanOptionalText,
  computePosEarnedStamps,
  isTestMemberAccount,
  KINDS,
  normalizeMemberFilter,
  normalizeMemberSort,
  parseMemberCode,
  parseOptionalStampPoints,
  qrPayload,
  STAMP_GOAL,
  type MemberCard,
  type MemberSearchFilter,
  type MemberSearchResult,
  type MemberSearchSort,
  type PosMemberSnapshot,
  type StaffMemberRow,
  type StaffMemberView,
  type StampAction,
  type StampEvent,
  type StampKind,
} from "./member-helpers.ts";

export {
  computePosEarnedStamps,
  isTestMemberAccount,
  KINDS,
  parseMemberCode,
  qrPayload,
  STAMP_GOAL,
  type MemberCard,
  type MemberSearchFilter,
  type MemberSearchResult,
  type MemberSearchSort,
  type PosMemberSnapshot,
  type StaffMemberRow,
  type StaffMemberView,
  type StampAction,
  type StampEvent,
  type StampKind,
};

/**
 * Server-only helper consumed by `src/lib/ops-api.ts` (`staffCreatePosSale`) to resolve a
 * member lookup query (phone, nickname, 6-digit PIN, QR key, or userId) into a card snapshot.
 */
export const resolveMemberSnapshot = createServerOnlyFn(
  async (sql: Sql, rawInput: string | null | undefined): Promise<PosMemberSnapshot | null> => {
    const { resolveMemberSnapshot: resolveSnapshotInDb } = await import("./member-ops.server.ts");
    return resolveSnapshotInDb(sql, rawInput);
  },
);

// ── Customer ─────────────────────────────────────────────────────────────

/** The signed-in customer's own card. Read-only: customers can never stamp. */
export const getMyCard = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<MemberCard> => {
    const sql = await getSql();
    const { resolveProfile, readCard } = await import("./member-ops.server.ts");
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
    const { findMemberByQuery, readCard } = await import("./member-ops.server.ts");
    const profile = await findMemberByQuery(sql, data.code);
    if (!profile) throw new Error(`ไม่พบสมาชิก “${data.code}”`);
    const card = await readCard(sql, profile, 8);
    return {
      ...card,
      since: profile.since,
      userId: profile.userId,
      note: profile.note,
      vipTag: profile.vipTag,
    };
  });

export const staffApply = createServerFn({ method: "POST" })
  .validator(
    (input: { token: string; code: string; kind: StampKind; action: StampAction; count?: number; staffLabel?: string }) => {
      const kind = input?.kind;
      const action = input?.action;
      if (kind !== "kratom" && kind !== "cannabis") throw new Error("ประเภทบัตรไม่ถูกต้อง");
      if (action !== "stamp" && action !== "redeem" && action !== "adjust") throw new Error("คำสั่งไม่ถูกต้อง");
      const count = Math.floor(Number(input?.count ?? 1));
      if (action === "stamp" && !(count >= 1 && count <= STAMP_GOAL)) {
        throw new Error(`ปั๊มได้ครั้งละ 1–${STAMP_GOAL} แต้ม`);
      }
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
    const { findMemberByQuery, readCard } = await import("./member-ops.server.ts");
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
    return {
      ...card,
      since: profile.since,
      userId: profile.userId,
      note: profile.note,
      vipTag: profile.vipTag,
    };
  });

/** Paginated member directory & partial live search (default 10 members per page). */
export const staffSearchMembers = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      q?: string;
      page?: number;
      pageSize?: number;
      filter?: MemberSearchFilter;
      sort?: MemberSearchSort;
      hideTest?: boolean;
    }) => {
      const pag = clampMemberPagination(input?.page, input?.pageSize);
      return {
        token: String(input?.token ?? ""),
        q: parseMemberCode(String(input?.q ?? "")) ?? "",
        page: pag.page,
        pageSize: pag.pageSize,
        filter: normalizeMemberFilter(input?.filter),
        sort: normalizeMemberSort(input?.sort),
        hideTest: Boolean(input?.hideTest),
      };
    },
  )
  .handler(async ({ data }): Promise<MemberSearchResult> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const { searchMembersInDb } = await import("./member-ops.server.ts");
    return searchMembersInDb(sql, {
      q: data.q,
      page: data.page,
      pageSize: data.pageSize,
      filter: data.filter,
      sort: data.sort,
      hideTest: data.hideTest,
    });
  });

/** Counter member registration with 100% `/api/member` 1-of-3 login parity and zero staff cookie hijack. */
export const staffCreateMember = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      nickname: string;
      phone: string;
      pin?: string;
      note?: string;
      vipTag?: string;
      staffLabel?: string;
    }) => {
      if (typeof input?.phone !== "string") {
        throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
      }
      const phone = cleanDigitsPhone(input.phone);
      if (!phone) throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");

      if (typeof input?.nickname !== "string") {
        throw new Error("กรอกชื่อเล่น 1–30 ตัวอักษร");
      }
      const rawNick = input.nickname.trim().replace(/\s+/g, " ");
      if (/^\d+$/.test(rawNick)) throw new Error("ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน");
      const nickname = cleanMemberNickname(rawNick);
      if (!nickname) throw new Error("กรอกชื่อเล่น 1–30 ตัวอักษร");

      let pin: string | null = null;
      if (input?.pin !== undefined && input?.pin !== null) {
        if (typeof input.pin !== "string") {
          throw new Error("รหัส PIN ต้องเป็นตัวเลข 6 หลัก");
        }
        const rawPin = input.pin.trim();
        if (rawPin.length > 0) {
          pin = cleanMemberPin(rawPin);
          if (!pin) throw new Error("รหัส PIN ต้องเป็นตัวเลข 6 หลัก");
        }
      }

      return {
        token: String(input?.token ?? ""),
        nickname,
        phone,
        pin,
        note: cleanOptionalText(input?.note, 200),
        vipTag: cleanOptionalText(input?.vipTag, 32),
        staffLabel: cleanOptionalText(input?.staffLabel, 40),
      };
    },
  )
  .handler(async ({ data }): Promise<{ member: StaffMemberView; generatedPin?: string }> => {
    const { assertStaff } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const { createMemberInDb } = await import("./member-ops.server.ts");
    return createMemberInDb(sql, {
      nickname: data.nickname,
      phone: data.phone,
      pin: data.pin,
      note: data.note,
      vipTag: data.vipTag,
      staffLabel: data.staffLabel,
    });
  });

/**
 * Synchronized member profile & balance editor:
 *  - Staff role may edit `nickname`, `note`, `vipTag` (and pass unchanged `phone`).
 *  - Owner role is enforced on server whenever `phone` changes OR direct `kratomPoints` / `cannabisPoints` override is passed.
 */
export const staffUpdateMember = createServerFn({ method: "POST" })
  .validator(
    (input: {
      token: string;
      userId: string;
      nickname?: string;
      phone?: string;
      note?: string | null;
      vipTag?: string | null;
      kratomPoints?: number;
      cannabisPoints?: number;
      staffLabel?: string;
    }) => {
      const userId = typeof input?.userId === "string" ? input.userId.trim().slice(0, 80) : "";
      if (!userId) throw new Error("ไม่พบรหัสสมาชิก (userId)");

      let nickname: string | undefined;
      if (input?.nickname !== undefined) {
        if (typeof input.nickname !== "string") {
          throw new Error("กรอกชื่อเล่น 1–30 ตัวอักษร");
        }
        const rawNick = input.nickname.trim().replace(/\s+/g, " ");
        if (/^\d+$/.test(rawNick)) throw new Error("ชื่อเล่นต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน");
        const clean = cleanMemberNickname(rawNick);
        if (!clean) throw new Error("กรอกชื่อเล่น 1–30 ตัวอักษร");
        nickname = clean;
      }

      let phone: string | undefined;
      if (input?.phone !== undefined) {
        if (typeof input.phone !== "string") {
          throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
        }
        const clean = cleanDigitsPhone(input.phone);
        if (!clean) throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
        phone = clean;
      }

      const hasNote = input !== null && typeof input === "object" && "note" in input && input.note !== undefined;
      const note = hasNote ? cleanOptionalText(input.note, 200) : null;

      const hasVipTag = input !== null && typeof input === "object" && "vipTag" in input && input.vipTag !== undefined;
      const vipTag = hasVipTag ? cleanOptionalText(input.vipTag, 32) : null;

      const kratomPoints = parseOptionalStampPoints(input?.kratomPoints, "แต้มน้ำกระท่อม");
      const cannabisPoints = parseOptionalStampPoints(input?.cannabisPoints, "แต้มกัญชา");

      return {
        token: String(input?.token ?? ""),
        userId,
        nickname,
        phone,
        hasNote,
        note,
        hasVipTag,
        vipTag,
        kratomPoints,
        cannabisPoints,
        staffLabel: cleanOptionalText(input?.staffLabel, 40),
      };
    },
  )
  .handler(async ({ data }): Promise<StaffMemberView> => {
    const { assertStaff, assertOwner } = await import("@/lib/staff.server");
    assertStaff(data.token);
    const sql = await getSql();
    const { updateMemberInDb } = await import("./member-ops.server.ts");
    return updateMemberInDb(
      sql,
      {
        userId: data.userId,
        nickname: data.nickname,
        phone: data.phone,
        hasNote: data.hasNote,
        note: data.note,
        hasVipTag: data.hasVipTag,
        vipTag: data.vipTag,
        kratomPoints: data.kratomPoints,
        cannabisPoints: data.cannabisPoints,
        staffLabel: data.staffLabel,
      },
      () => {
        assertOwner(data.token);
      },
    );
  });

/** Owner-only cleanup: deletes all detected Test/QA/E2E member accounts (or a single member by `userId`). */
export const staffPurgeTestMembers = createServerFn({ method: "POST" })
  .validator((input: { token: string; userId?: string | null }) => ({
    token: String(input?.token ?? ""),
    userId: typeof input?.userId === "string" ? input.userId.trim().slice(0, 80) || null : null,
  }))
  .handler(async ({ data }): Promise<{ deletedCount: number; deletedNames: string[] }> => {
    const { assertOwner } = await import("@/lib/staff.server");
    assertOwner(data.token);
    const sql = await getSql();
    const { purgeTestMembersInDb } = await import("./member-ops.server.ts");
    return purgeTestMembersInDb(sql, data.userId);
  });
