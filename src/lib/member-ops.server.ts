/**
 * Server-only database operations for Member CRM, Loyalty, VIP Retention Radar,
 * and 7x24 Asia/Bangkok Peak Hour Heatmap.
 *
 * Uses zero `@/` path aliases so BOTH Vite/TanStack Start and Node `--experimental-strip-types`
 * PGLite probes execute the exact same production SQL logic.
 */
import type { Sql } from "./db.ts";
import {
  cleanDigitsPhone,
  cleanMemberNickname,
  cleanMemberPin,
  cleanOptionalText,
  computePosEarnedStamps,
  escapeLike,
  extractSearchDigits,
  finalizePagination,
  isTestMemberAccount,
  MEMBER_DOMAIN,
  normalizeMemberFilter,
  normalizeMemberSort,
  parseMemberCode,
  parseOptionalStampPoints,
  requiresOwnerForMemberUpdate,
  resolveMemberIdentity,
  STAMP_GOAL,
  type MemberCard,
  type MemberSearchFilter,
  type MemberSearchResult,
  type MemberSearchSort,
  type PosMemberSnapshot,
  type StaffMemberRow,
  type StaffMemberView,
  type StampAction,
  type StampKind,
} from "./member-helpers.ts";
import {
  buildPeakHeatmap,
  clampInactiveDays,
  computeVipRetentionRadar,
  normalizeHeatmapRange,
  type HeatmapRange,
  type PeakHeatmapData,
  type RawHeatmapOrderBucket,
  type RawHeatmapStampBucket,
  type RawVipMemberInput,
  type VipRetentionRadarData,
} from "./analytics-helpers.ts";

export type MemberProfile = {
  userId: string;
  nickname: string | null;
  phone: string | null;
  displayLabel: string;
  qrKey: string;
  lookupKey: string;
  note: string | null;
  vipTag: string | null;
  since: string;
};

const ensuredCrmSql = new WeakSet<object>();

/**
 * Runtime additive schema guard matching `migrations/0015_member_crm_fields.sql`
 * and `migrations/0010_member_quick_keys.sql`. Runs once per `Sql` instance and
 * never caches transient failures.
 */
export async function ensureMemberCrmCols(sql: Sql): Promise<void> {
  const key = sql as unknown as object;
  if (ensuredCrmSql.has(key)) return;
  await sql`alter table members add column if not exists note text`;
  await sql`alter table members add column if not exists vip_tag text`;
  await sql`alter table members add column if not exists updated_at timestamptz not null default now()`;
  await sql`create index if not exists members_vip_tag_idx on members (vip_tag) where vip_tag is not null`;
  await sql`
    create table if not exists member_quick_keys (
      user_id text primary key references "user" ("id") on delete cascade,
      phone text not null unique,
      nickname_lower text not null unique,
      pin_hash text not null,
      pin_cipher text not null,
      created_at timestamptz not null default now()
    )`;
  await sql`create index if not exists idx_member_quick_keys_pin_hash on member_quick_keys (pin_hash)`;
  ensuredCrmSql.add(key);
}

/** Matches `src/routes/api/member.ts` `secretKey()` byte-for-byte. */
async function memberSecretKey(): Promise<Buffer> {
  const { createHash } = await import("node:crypto");
  const s = process.env.BETTER_AUTH_SECRET ?? "jaguar-spk-member-secret";
  return createHash("sha256").update(`jg-member-v1|${s}`).digest();
}

/** Matches `src/routes/api/member.ts` `hashPin()` byte-for-byte. */
export async function hashMemberPin(pin: string): Promise<string> {
  const { createHmac } = await import("node:crypto");
  const key = await memberSecretKey();
  return createHmac("sha256", key).update(pin).digest("hex");
}

/** Matches `src/routes/api/member.ts` `encryptPin()` byte-for-byte. */
export async function encryptMemberPin(pin: string): Promise<string> {
  const { createCipheriv, randomBytes } = await import("node:crypto");
  const key = await memberSecretKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(pin, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

/**
 * Ensures `members` and both `stamp_balances` rows exist for `userId`.
 * Collision-safe when `preferredCode` is already owned by another `members.member_code`.
 */
async function ensureMemberRows(sql: Sql, userId: string, preferredCode: string): Promise<void> {
  const code = preferredCode.trim().slice(0, 48) || userId.slice(0, 48);
  await sql`
    insert into members (user_id, member_code)
    values (${userId}, ${code})
    on conflict do nothing`;
  const existing = await sql<{ user_id: string }>`
    select user_id from members where user_id = ${userId} limit 1`;
  if (!existing[0]) {
    await sql`
      insert into members (user_id, member_code)
      values (${userId}, ${userId.slice(0, 48)})
      on conflict do nothing`;
  }
  await sql`
    insert into stamp_balances (user_id, kind)
    values (${userId}, 'kratom'), (${userId}, 'cannabis')
    on conflict do nothing`;
}

export async function resolveProfile(sql: Sql, userId: string): Promise<MemberProfile> {
  await ensureMemberCrmCols(sql);

  const uRows = await sql<{ name: string | null; email: string | null; created_at: string }>`
    select name, email, "createdAt"::text as created_at from "user" where id = ${userId} limit 1`;
  const u = uRows[0];

  const qRows = await sql<{ phone: string }>`
    select phone from member_quick_keys where user_id = ${userId} limit 1`;
  const qPhone = qRows[0]?.phone ?? null;

  const preIdentity = resolveMemberIdentity({
    userId,
    rawName: u?.name,
    rawEmail: u?.email,
    quickPhone: qPhone,
  });

  await ensureMemberRows(sql, userId, preIdentity.qrKey);

  const mRow = await sql<{
    member_code: string;
    note: string | null;
    vip_tag: string | null;
    created_at: string;
  }>`
    select member_code, note, vip_tag, created_at::text as created_at
    from members
    where user_id = ${userId}
    limit 1`;
  const m = mRow[0];

  const identity = resolveMemberIdentity({
    userId,
    rawName: u?.name,
    rawEmail: u?.email,
    quickPhone: qPhone,
    memberCode: m?.member_code,
  });

  return {
    userId,
    nickname: identity.nickname,
    phone: identity.phone,
    displayLabel: identity.displayName,
    qrKey: identity.qrKey,
    lookupKey: identity.lookupKey,
    note: m?.note ?? null,
    vipTag: m?.vip_tag ?? null,
    since: m?.created_at ?? u?.created_at ?? new Date().toISOString(),
  };
}

export async function readCard(sql: Sql, profile: MemberProfile, limit: number): Promise<MemberCard> {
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
  for (const b of bal) balances[b.kind] = Number(b.points);
  return {
    memberCode: profile.displayLabel,
    nickname: profile.nickname,
    phone: profile.phone,
    qrKey: profile.qrKey,
    balances,
    history: ev.map((e) => ({
      id: Number(e.id),
      kind: e.kind,
      action: e.action,
      delta: Number(e.delta),
      pointsAfter: Number(e.points_after),
      staffLabel: e.staff_label,
      createdAt: e.created_at,
    })),
  };
}

/**
 * Finds a member by ANY of:
 *  1. Direct `user_id` match (from QR scan or `lookupKey`)
 *  2. 10-digit Thai phone (`0812345678`)
 *  3. 6-digit PIN (`123456`)
 *  4. Nickname (exact case-insensitive)
 *  5. Fallback `members.member_code`
 */
export async function findMemberByQuery(sql: Sql, rawInput: string): Promise<MemberProfile | null> {
  const q = parseMemberCode(rawInput);
  if (!q) return null;
  await ensureMemberCrmCols(sql);

  // 1. Direct user_id match (from QR scan / lookupKey)
  const byUid = await sql<{ id: string }>`select id from "user" where id = ${q} limit 1`;
  if (byUid[0]) return resolveProfile(sql, byUid[0].id);

  const byMemberUid = await sql<{ user_id: string }>`select user_id from members where user_id = ${q} limit 1`;
  if (byMemberUid[0]) return resolveProfile(sql, byMemberUid[0].user_id);

  // 2. 10-digit Thai phone number
  const phone = cleanDigitsPhone(q);
  if (phone) {
    const qk = await sql<{ user_id: string }>`
      select user_id from member_quick_keys where phone = ${phone} limit 1`;
    if (qk[0]) return resolveProfile(sql, qk[0].user_id);

    const uByPhone = await sql<{ id: string }>`
      select id from "user" where lower(email) = ${phone + MEMBER_DOMAIN} limit 1`;
    if (uByPhone[0]) return resolveProfile(sql, uByPhone[0].id);

    const mByPhone = await sql<{ user_id: string }>`
      select user_id from members where member_code = ${phone} limit 1`;
    if (mByPhone[0]) return resolveProfile(sql, mByPhone[0].user_id);
  }

  // 3. 6-digit PIN lookup
  if (/^\d{6}$/.test(q)) {
    const pHash = await hashMemberPin(q);
    const matches = await sql<{ user_id: string }>`
      select user_id from member_quick_keys where pin_hash = ${pHash} limit 2`;
    if (matches.length > 1) {
      throw new Error("มีสมาชิกใช้รหัส 6 หลักนี้มากกว่า 1 คน กรุณาค้นหาด้วยชื่อเล่นหรือเบอร์โทรแทนครับ");
    }
    if (matches[0]) return resolveProfile(sql, matches[0].user_id);
  }

  // 4. Nickname lookup (case-insensitive)
  const lower = q.toLowerCase();
  const byNickKey = await sql<{ user_id: string }>`
    select user_id from member_quick_keys where nickname_lower = ${lower} limit 1`;
  if (byNickKey[0]) return resolveProfile(sql, byNickKey[0].user_id);

  const byUserName = await sql<{ id: string }>`
    select id from "user" where lower(name) = ${lower} order by "createdAt" desc limit 1`;
  if (byUserName[0]) return resolveProfile(sql, byUserName[0].id);

  // 5. Fallback for any existing QR / member row
  const legacy = await sql<{ user_id: string }>`
    select user_id from members where lower(member_code) = ${lower} limit 1`;
  if (legacy[0]) return resolveProfile(sql, legacy[0].user_id);

  return null;
}

/** Server-only helper consumed by `ops-api.ts` (`staffCreatePosSale`) to link `orders.user_id` & card snapshot. */
export async function resolveMemberSnapshot(
  sql: Sql,
  rawInput: string | null | undefined,
): Promise<PosMemberSnapshot | null> {
  if (!rawInput || !String(rawInput).trim()) return null;
  const profile = await findMemberByQuery(sql, rawInput);
  if (!profile) return null;
  const bal = await sql<{ kind: StampKind; points: number }>`
    select kind, points from stamp_balances where user_id = ${profile.userId}`;
  const balances: Record<StampKind, number> = { kratom: 0, cannabis: 0 };
  for (const b of bal) balances[b.kind] = Number(b.points);
  return {
    userId: profile.userId,
    displayName: profile.displayLabel,
    nickname: profile.nickname,
    phone: profile.phone,
    qrKey: profile.qrKey,
    kratomPoints: balances.kratom,
    cannabisPoints: balances.cannabis,
  };
}

// ── Paginated Member Directory Search (10/page) ──────────────────────────

export type SearchMembersInput = {
  q: string;
  page: number;
  pageSize: number;
  filter: MemberSearchFilter;
  sort: MemberSearchSort;
  hideTest?: boolean;
};

const TEST_ACCOUNT_SQL = `(
  coalesce(raw_name, '') ~* '(\\mtest\\M|\\mdemo\\M|\\me2e\\M|\\mqa\\M|\\mmock\\M|\\mfake\\M|\\mdummy\\M|ทดสอบ|เทส|ลองระบบ|บัญชีทดสอบ|^กะดึกวีไอพี[0-9]{4,}$|^ลูกค้าทดสอบ)'
  or coalesce(note, '') ~* '(\\mtest\\M|\\mdemo\\M|\\me2e\\M|\\mqa\\M|\\mmock\\M|ทดสอบ|บัญชีทดสอบ)'
  or coalesce(vip_tag, '') ~* '(\\mtest\\M|\\mdemo\\M|\\me2e\\M|\\mqa\\M|ทดสอบ)'
  or coalesce(qk_phone, member_code, '') ~ '^(000[0-9]{7}|099000[0-9]{4}|0800000[0-9]{3}|0811111111|0899999999|0999999999)$'
)`;

const MEMBER_ENRICHED_CTE = `
with base_ids as (
  select user_id from members
  union
  select user_id from member_quick_keys
  union
  select id as user_id from "user" where lower(email) like '%@member.jaguarspk.app'
),
bal as (
  select
    user_id,
    coalesce(max(points) filter (where kind = 'kratom'), 0)::int as kratom_pts,
    coalesce(max(points) filter (where kind = 'cannabis'), 0)::int as cannabis_pts
  from stamp_balances
  group by user_id
),
ev as (
  select
    user_id,
    coalesce(sum(delta) filter (where action = 'stamp'), 0)::int as total_stamps,
    count(*) filter (where action = 'redeem')::int as redeem_count,
    max(created_at) as last_stamp_at
  from stamp_events
  group by user_id
),
ord as (
  select
    user_id,
    count(*)::int as order_count,
    coalesce(sum(total), 0)::int as spend
  from orders
  where user_id is not null and status <> 'cancelled'
  group by user_id
),
enriched as (
  select
    b.user_id,
    coalesce(
      m.member_code,
      qk.phone,
      case when lower(u.email) like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
      u.name,
      b.user_id
    ) as member_code,
    u.name as raw_name,
    u.email as raw_email,
    case
      when lower(u.email) like '%@member.jaguarspk.app' then split_part(u.email, '@', 1)
      else coalesce(u.email, '')
    end as search_email,
    qk.phone as qk_phone,
    qk.pin_hash as pin_hash,
    m.note as note,
    m.vip_tag as vip_tag,
    coalesce(bal.kratom_pts, 0)::int as kratom_pts,
    coalesce(bal.cannabis_pts, 0)::int as cannabis_pts,
    greatest(coalesce(bal.kratom_pts, 0), coalesce(bal.cannabis_pts, 0))::int as max_points,
    coalesce(ev.total_stamps, 0)::int as total_stamps,
    coalesce(ev.redeem_count, 0)::int as redeem_count,
    coalesce(ord.spend, 0)::int as spend,
    coalesce(ord.order_count, 0)::int as order_count,
    ev.last_stamp_at as last_stamp_ts,
    coalesce(m.created_at, qk.created_at, u."createdAt", now()) as since_ts,
    coalesce(ev.last_stamp_at, m.updated_at, m.created_at, qk.created_at, u."createdAt", now()) as activity_ts,
    coalesce(
      nullif(trim(u.name), ''),
      qk.phone,
      case when lower(u.email) like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
      m.member_code,
      b.user_id
    ) as sort_name
  from base_ids b
  left join members m on m.user_id = b.user_id
  left join "user" u on u.id = b.user_id
  left join member_quick_keys qk on qk.user_id = b.user_id
  left join bal on bal.user_id = b.user_id
  left join ev on ev.user_id = b.user_id
  left join ord on ord.user_id = b.user_id
)
`;

function filterConditionSql(filter: MemberSearchFilter): string {
  switch (filter) {
    case "near_vip":
      return "max_points >= 7 and max_points < 10";
    case "ready_free":
      return "max_points >= 10";
    case "recent":
      return "(last_stamp_ts >= now() - interval '7 days' or since_ts >= now() - interval '7 days')";
    case "all":
    default:
      return "true";
  }
}

function orderBySql(sort: MemberSearchSort): string {
  switch (sort) {
    case "points_desc":
      return "max_points desc, total_stamps desc, activity_ts desc, user_id asc";
    case "stamps_desc":
      return "total_stamps desc, max_points desc, activity_ts desc, user_id asc";
    case "name_asc":
      return "lower(sort_name) asc, user_id asc";
    case "recent":
    default:
      return "activity_ts desc, max_points desc, user_id asc";
  }
}

export async function searchMembersInDb(sql: Sql, input: SearchMembersInput): Promise<MemberSearchResult> {
  await ensureMemberCrmCols(sql);

  const q = parseMemberCode(input.q) ?? "";
  const filter = normalizeMemberFilter(input.filter);
  const sort = normalizeMemberSort(input.sort);
  const hideTest = Boolean(input.hideTest);

  const params: unknown[] = [];
  let searchWhere = "true";

  if (q) {
    const clauses: string[] = [];
    const likePattern = `%${escapeLike(q)}%`;
    params.push(likePattern);
    const pLike = `$${params.length}`;
    params.push(q);
    const pExact = `$${params.length}`;

    clauses.push(
      `coalesce(raw_name, '') ilike ${pLike} escape '\\'`,
      `coalesce(qk_phone, '') ilike ${pLike} escape '\\'`,
      `search_email ilike ${pLike} escape '\\'`,
      `coalesce(member_code, '') ilike ${pLike} escape '\\'`,
      `coalesce(note, '') ilike ${pLike} escape '\\'`,
      `coalesce(vip_tag, '') ilike ${pLike} escape '\\'`,
      `user_id = ${pExact}`,
    );

    const digits = extractSearchDigits(q);
    if (digits) {
      params.push(`%${escapeLike(digits)}%`);
      const pDigits = `$${params.length}`;
      clauses.push(
        `coalesce(qk_phone, '') ilike ${pDigits} escape '\\'`,
        `search_email ilike ${pDigits} escape '\\'`,
        `coalesce(member_code, '') ilike ${pDigits} escape '\\'`,
      );
    }

    if (/^\d{6}$/.test(q)) {
      const pinHash = await hashMemberPin(q);
      params.push(pinHash);
      clauses.push(`pin_hash = $${params.length}`);
    }

    searchWhere = `(${clauses.join(" or ")})`;
  }

  const hideTestWhere = hideTest ? `not (${TEST_ACCOUNT_SQL})` : "true";
  const filterSql = filterConditionSql(filter);

  const countRows = await sql.query<{
    all_cnt: number;
    near_vip_cnt: number;
    ready_free_cnt: number;
    test_cnt: number;
    filtered_total: number;
  }>(
    `${MEMBER_ENRICHED_CTE}
    select
      count(*) filter (where ${hideTestWhere})::int as all_cnt,
      count(*) filter (where (${hideTestWhere}) and max_points >= 7 and max_points < 10)::int as near_vip_cnt,
      count(*) filter (where (${hideTestWhere}) and max_points >= 10)::int as ready_free_cnt,
      count(*) filter (where ${TEST_ACCOUNT_SQL})::int as test_cnt,
      count(*) filter (where (${hideTestWhere}) and (${filterSql}))::int as filtered_total
    from enriched
    where ${searchWhere}`,
    params,
  );

  const countsRow = countRows[0];
  const allCount = Number(countsRow?.all_cnt ?? 0);
  const nearVipCount = Number(countsRow?.near_vip_cnt ?? 0);
  const readyFreeCount = Number(countsRow?.ready_free_cnt ?? 0);
  const testCount = Number(countsRow?.test_cnt ?? 0);
  const filteredTotal = Number(countsRow?.filtered_total ?? 0);

  const pag = finalizePagination(input.page, input.pageSize, filteredTotal);

  if (filteredTotal === 0) {
    return {
      items: [],
      total: 0,
      page: pag.page,
      pageSize: pag.pageSize,
      totalPages: pag.totalPages,
      counts: { all: allCount, nearVip: nearVipCount, readyFree: readyFreeCount, testAccounts: testCount },
    };
  }

  const pageParams = [...params, pag.pageSize, pag.offset];
  const pLimit = `$${params.length + 1}`;
  const pOffset = `$${params.length + 2}`;

  const rows = await sql.query<{
    user_id: string;
    member_code: string;
    raw_name: string | null;
    raw_email: string | null;
    qk_phone: string | null;
    note: string | null;
    vip_tag: string | null;
    kratom_pts: number;
    cannabis_pts: number;
    max_points: number;
    total_stamps: number;
    redeem_count: number;
    spend: number;
    order_count: number;
    last_stamp_at: string | null;
    since: string;
  }>(
    `${MEMBER_ENRICHED_CTE}
    select
      user_id,
      member_code,
      raw_name,
      raw_email,
      qk_phone,
      note,
      vip_tag,
      kratom_pts,
      cannabis_pts,
      max_points,
      total_stamps,
      redeem_count,
      spend,
      order_count,
      last_stamp_ts::text as last_stamp_at,
      since_ts::text as since
    from enriched
    where ${searchWhere} and (${hideTestWhere}) and (${filterSql})
    order by ${orderBySql(sort)}
    limit ${pLimit} offset ${pOffset}`,
    pageParams,
  );

  const items: StaffMemberRow[] = rows.map((r) => {
    const identity = resolveMemberIdentity({
      userId: r.user_id,
      rawName: r.raw_name,
      rawEmail: r.raw_email,
      quickPhone: r.qk_phone,
      memberCode: r.member_code,
    });
    const isTest = isTestMemberAccount({
      displayName: identity.displayName,
      nickname: identity.nickname,
      phone: identity.phone,
      note: r.note,
      vipTag: r.vip_tag,
      email: r.raw_email,
    });
    return {
      userId: r.user_id,
      memberCode: (r.member_code ?? "").trim() || identity.qrKey,
      displayName: identity.displayName,
      nickname: identity.nickname,
      phone: identity.phone,
      qrKey: identity.qrKey,
      lookupKey: identity.lookupKey,
      note: r.note ?? null,
      vipTag: r.vip_tag ?? null,
      kratomPoints: Number(r.kratom_pts),
      cannabisPoints: Number(r.cannabis_pts),
      maxPoints: Number(r.max_points),
      totalStamps: Number(r.total_stamps),
      redeemCount: Number(r.redeem_count),
      spend: Number(r.spend),
      orderCount: Number(r.order_count),
      lastStampAt: r.last_stamp_at ?? null,
      since: r.since,
      isTest,
    };
  });

  return {
    items,
    total: filteredTotal,
    page: pag.page,
    pageSize: pag.pageSize,
    totalPages: pag.totalPages,
    counts: { all: allCount, nearVip: nearVipCount, readyFree: readyFreeCount, testAccounts: testCount },
  };
}

/**
 * Automatically awards earned Kratom / Cannabis stamps on POS sale (every 100฿ net = 1 stamp per category,
 * capped cleanly at `STAMP_GOAL` = 10) and logs `staffLabel` + orderCode in `stamp_events`.
 */
export async function applyPosAutoStampsInDb(
  sql: Sql,
  input: {
    userId: string;
    items: { id: string; name?: string; qty: number; price: number }[];
    actualTotal: number;
    orderCode: string;
    staffLabel: string | null;
  },
): Promise<{
  kratomEarned: number;
  cannabisEarned: number;
  kratomPoints: number;
  cannabisPoints: number;
}> {
  const earned = computePosEarnedStamps(input.items, input.actualTotal);
  await ensureMemberRows(sql, input.userId, input.userId);

  const actor = (input.staffLabel ? `${input.staffLabel} · POS ${input.orderCode}` : `POS ${input.orderCode}`).slice(0, 40);
  const applied: Record<StampKind, number> = { kratom: 0, cannabis: 0 };

  for (const [kind, want] of [
    ["kratom", earned.kratomStamps],
    ["cannabis", earned.cannabisStamps],
  ] as const) {
    if (want <= 0) continue;
    const upd = await sql<{ added: number; points: number }>`
      with prev as (
        select points from stamp_balances
        where user_id = ${input.userId} and kind = ${kind}
        for update
      ),
       step as (
        update stamp_balances sb
        set points = least(${STAMP_GOAL}::int, prev.points + ${want}::int),
            updated_at = now()
        from prev
        where sb.user_id = ${input.userId} and sb.kind = ${kind} and prev.points < ${STAMP_GOAL}::int
        returning (sb.points - prev.points)::int as added, sb.points::int as points
      ),
      ev as (
        insert into stamp_events (user_id, kind, action, delta, points_after, staff_label)
        select ${input.userId}, ${kind}, 'stamp', step.added, step.points, ${actor}
        from step
        where step.added > 0
      )
      select added, points from step`;
    if (upd[0] && upd[0].added > 0) {
      applied[kind] = Number(upd[0].added);
    }
  }

  const bal = await sql<{ kind: StampKind; points: number }>`
    select kind, points from stamp_balances where user_id = ${input.userId}`;
  const balances: Record<StampKind, number> = { kratom: 0, cannabis: 0 };
  for (const b of bal) balances[b.kind] = Number(b.points);

  return {
    kratomEarned: applied.kratom,
    cannabisEarned: applied.cannabis,
    kratomPoints: balances.kratom,
    cannabisPoints: balances.cannabis,
  };
}

/**
 * Purges test member accounts (or a single member by `userId`) cleanly from CRM & auth tables,
 * unlinking `orders.user_id = null` first so historical order revenue & shift reconciliation stay intact.
 */
export async function purgeTestMembersInDb(
  sql: Sql,
  targetUserId?: string | null,
): Promise<{ deletedCount: number; deletedNames: string[] }> {
  await ensureMemberCrmCols(sql);
  let targetIds: { user_id: string; label: string }[] = [];

  if (targetUserId && targetUserId.trim()) {
    const uid = targetUserId.trim();
    const found = await sql<{ user_id: string; label: string }>`
      select u.id as user_id, coalesce(u.name, u.email, u.id) as label
      from "user" u
      where u.id = ${uid}
      limit 1`;
    if (found[0]) {
      targetIds = found;
    } else {
      const mFound = await sql<{ user_id: string; label: string }>`
        select user_id, member_code as label from members where user_id = ${uid} limit 1`;
      targetIds = mFound;
    }
  } else {
    const found = await sql.query<{ user_id: string; label: string }>(
      `${MEMBER_ENRICHED_CTE}
      select user_id, sort_name as label
      from enriched
      where ${TEST_ACCOUNT_SQL}`,
    );
    targetIds = found;
  }

  if (targetIds.length === 0) {
    return { deletedCount: 0, deletedNames: [] };
  }

  for (const t of targetIds) {
    await sql`update orders set user_id = null where user_id = ${t.user_id}`;
    await sql`delete from stamp_events where user_id = ${t.user_id}`;
    await sql`delete from stamp_balances where user_id = ${t.user_id}`;
    await sql`delete from member_quick_keys where user_id = ${t.user_id}`;
    await sql`delete from members where user_id = ${t.user_id}`;
    await sql`delete from "account" where "userId" = ${t.user_id}`.catch(() => {});
    await sql`delete from "session" where "userId" = ${t.user_id}`.catch(() => {});
    await sql`delete from "user" where id = ${t.user_id}`.catch(() => {});
  }

  return {
    deletedCount: targetIds.length,
    deletedNames: targetIds.map((t) => t.label).slice(0, 12),
  };
}

// ── Staff Member Creation (Zero Cookie Pollution + 100% /api/member Parity) ──

export type CreateMemberInput = {
  nickname: string;
  phone: string;
  pin: string | null;
  note: string | null;
  vipTag: string | null;
  staffLabel: string | null;
};

function translateUniqueError(err: unknown): Error | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { code?: string; constraint?: string; message?: string };
  if (e.code !== "23505") return null;
  const hint = `${e.constraint ?? ""} ${e.message ?? ""}`.toLowerCase();
  if (hint.includes("nickname")) {
    return new Error("ชื่อเล่นนี้มีคนใช้แล้ว ลองเติมตัวอักษร เช่น ต้น2 หรือ ต้นบางพลี");
  }
  if (hint.includes("phone") || hint.includes("email") || hint.includes("member_code")) {
    return new Error("เบอร์โทรนี้ลงทะเบียนเป็นสมาชิกแล้วครับ");
  }
  return new Error("ข้อมูลสมาชิกซ้ำในระบบ กรุณาตรวจสอบเบอร์โทรและชื่อเล่น");
}

export async function createMemberInDb(
  sql: Sql,
  input: CreateMemberInput,
): Promise<{ member: StaffMemberView; generatedPin?: string }> {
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

  let normalizedPin: string | null = null;
  if (input.pin !== null && input.pin !== undefined) {
    if (typeof input.pin !== "string") {
      throw new Error("รหัส PIN ต้องเป็นตัวเลข 6 หลัก");
    }
    const rawPin = input.pin.trim();
    if (rawPin.length > 0) {
      normalizedPin = cleanMemberPin(rawPin);
      if (!normalizedPin) throw new Error("รหัส PIN ต้องเป็นตัวเลข 6 หลัก");
    }
  }

  const note = cleanOptionalText(input.note, 200);
  const vipTag = cleanOptionalText(input.vipTag, 32);

  await ensureMemberCrmCols(sql);

  const phoneEmail = `${phone}${MEMBER_DOMAIN}`;
  const nickLower = nickname.toLowerCase();

  // Upfront uniqueness validation across all 3 identity tables (no raw BEGIN/COMMIT on pg.Pool)
  const [phoneQk, phoneUser, phoneMember] = await Promise.all([
    sql<{ user_id: string }>`select user_id from member_quick_keys where phone = ${phone} limit 1`,
    sql<{ id: string }>`select id from "user" where lower(email) = ${phoneEmail} limit 1`,
    sql<{ user_id: string }>`select user_id from members where member_code = ${phone} limit 1`,
  ]);
  if (phoneQk[0] || phoneUser[0] || phoneMember[0]) {
    throw new Error("เบอร์โทรนี้ลงทะเบียนเป็นสมาชิกแล้วครับ");
  }

  const [nickQk, nickUser] = await Promise.all([
    sql<{ user_id: string }>`select user_id from member_quick_keys where nickname_lower = ${nickLower} limit 1`,
    sql<{ id: string }>`
      select id from "user"
      where lower(name) = ${nickLower} and lower(email) like ${"%" + MEMBER_DOMAIN}
      limit 1`,
  ]);
  if (nickQk[0] || nickUser[0]) {
    throw new Error("ชื่อเล่นนี้มีคนใช้แล้ว ลองเติมตัวอักษร เช่น ต้น2 หรือ ต้นบางพลี");
  }

  const { randomInt, randomUUID } = await import("node:crypto");
  let finalPin = normalizedPin;
  let generatedPin: string | undefined;

  if (!finalPin) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = String(randomInt(100000, 1000000));
      const h = await hashMemberPin(candidate);
      const clash = await sql<{ user_id: string }>`
        select user_id from member_quick_keys where pin_hash = ${h} limit 1`;
      if (!clash[0]) {
        finalPin = candidate;
        generatedPin = candidate;
        break;
      }
    }
    if (!finalPin) {
      finalPin = String(randomInt(100000, 1000000));
      generatedPin = finalPin;
    }
  }

  const { hashPassword } = await import("better-auth/crypto");
  const passwordHash = await hashPassword(`jgpin-${finalPin}`);
  const pinHash = await hashMemberPin(finalPin);
  const pinCipher = await encryptMemberPin(finalPin);

  const userId = randomUUID();
  const accountId = randomUUID();

  try {
    await sql`
      insert into "user" ("id", "name", "email", "emailVerified", "image", "createdAt", "updatedAt")
      values (${userId}, ${nickname}, ${phoneEmail}, false, null, now(), now())`;

    await sql`
      insert into "account" ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
      values (${accountId}, ${userId}, 'credential', ${userId}, ${passwordHash}, now(), now())`;

    await sql`
      insert into members (user_id, member_code, note, vip_tag, updated_at)
      values (${userId}, ${phone}, ${note}, ${vipTag}, now())`;

    await sql`
      insert into stamp_balances (user_id, kind, points)
      values (${userId}, 'kratom', 0), (${userId}, 'cannabis', 0)`;

    await sql`
      insert into member_quick_keys (user_id, phone, nickname_lower, pin_hash, pin_cipher)
      values (${userId}, ${phone}, ${nickLower}, ${pinHash}, ${pinCipher})`;
  } catch (err) {
    await sql`delete from members where user_id = ${userId}`.catch(() => {});
    await sql`delete from "user" where id = ${userId}`.catch(() => {});
    const translated = translateUniqueError(err);
    if (translated) throw translated;
    throw err;
  }

  const profile = await resolveProfile(sql, userId);
  const card = await readCard(sql, profile, 8);
  const member: StaffMemberView = {
    ...card,
    since: profile.since,
    userId: profile.userId,
    note: profile.note,
    vipTag: profile.vipTag,
  };

  return generatedPin ? { member, generatedPin } : { member };
}

// ── Atomic Synchronized Member Update (Staff vs Owner Policy) ────────────

export type UpdateMemberInput = {
  userId: string;
  nickname?: string;
  phone?: string;
  hasNote: boolean;
  note: string | null;
  hasVipTag: boolean;
  vipTag: string | null;
  kratomPoints?: number;
  cannabisPoints?: number;
  staffLabel: string | null;
};

export async function updateMemberInDb(
  sql: Sql,
  input: UpdateMemberInput,
  requireOwner: () => void,
): Promise<StaffMemberView> {
  // Defense-in-depth normalization & validation BEFORE any DB read/write or role check.
  const userId = typeof input?.userId === "string" ? input.userId.trim().slice(0, 80) : "";
  if (!userId) throw new Error("ไม่พบรหัสสมาชิก (userId)");

  let nickname: string | undefined;
  if (input.nickname !== undefined) {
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
  if (input.phone !== undefined) {
    if (typeof input.phone !== "string") {
      throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
    }
    const clean = cleanDigitsPhone(input.phone);
    if (!clean) throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก เช่น 0812345678");
    phone = clean;
  }

  const kratomPoints = parseOptionalStampPoints(input.kratomPoints, "แต้มน้ำกระท่อม");
  const cannabisPoints = parseOptionalStampPoints(input.cannabisPoints, "แต้มกัญชา");

  const hasNote = Boolean(input.hasNote);
  const note = hasNote ? cleanOptionalText(input.note, 200) : null;
  const hasVipTag = Boolean(input.hasVipTag);
  const vipTag = hasVipTag ? cleanOptionalText(input.vipTag, 32) : null;
  const staffLabel = cleanOptionalText(input.staffLabel, 40);

  await ensureMemberCrmCols(sql);

  const [uRows, mRows, qkRows] = await Promise.all([
    sql<{ id: string; name: string | null; email: string | null }>`
      select id, name, email from "user" where id = ${userId} limit 1`,
    sql<{ user_id: string; member_code: string; note: string | null; vip_tag: string | null }>`
      select user_id, member_code, note, vip_tag from members where user_id = ${userId} limit 1`,
    sql<{ user_id: string; phone: string; nickname_lower: string }>`
      select user_id, phone, nickname_lower from member_quick_keys where user_id = ${userId} limit 1`,
  ]);

  const u = uRows[0];
  const m = mRows[0];
  const qk = qkRows[0];

  if (!u && !m) {
    throw new Error("ไม่พบข้อมูลสมาชิกในระบบ");
  }

  const emailPhone =
    u?.email && u.email.toLowerCase().endsWith(MEMBER_DOMAIN)
      ? cleanDigitsPhone(u.email.slice(0, -MEMBER_DOMAIN.length))
      : null;
  const currentPhone = cleanDigitsPhone(qk?.phone) ?? emailPhone ?? cleanDigitsPhone(m?.member_code);

  // Enforce Owner role before any DB write whenever phone changes or direct balance override is requested.
  if (
    requiresOwnerForMemberUpdate({
      currentPhone,
      nextPhone: phone,
      kratomPoints,
      cannabisPoints,
    })
  ) {
    requireOwner();
  }

  const phoneChanged = phone !== undefined && phone !== currentPhone;

  if (nickname !== undefined) {
    const nickLower = nickname.toLowerCase();
    const [nickQk, nickUser] = await Promise.all([
      sql<{ user_id: string }>`
        select user_id from member_quick_keys
        where nickname_lower = ${nickLower} and user_id <> ${userId}
        limit 1`,
      sql<{ id: string }>`
        select id from "user"
        where lower(name) = ${nickLower} and lower(email) like ${"%" + MEMBER_DOMAIN} and id <> ${userId}
        limit 1`,
    ]);
    if (nickQk[0] || nickUser[0]) {
      throw new Error("ชื่อเล่นนี้มีสมาชิกท่านอื่นใช้แล้วครับ");
    }
  }

  if (phoneChanged && phone) {
    const nextEmail = `${phone}${MEMBER_DOMAIN}`;
    const [phoneQk, phoneUser, phoneMember] = await Promise.all([
      sql<{ user_id: string }>`
        select user_id from member_quick_keys
        where phone = ${phone} and user_id <> ${userId}
        limit 1`,
      sql<{ id: string }>`
        select id from "user"
        where lower(email) = ${nextEmail} and id <> ${userId}
        limit 1`,
      sql<{ user_id: string }>`
        select user_id from members
        where member_code = ${phone} and user_id <> ${userId}
        limit 1`,
    ]);
    if (phoneQk[0] || phoneUser[0] || phoneMember[0]) {
      throw new Error("เบอร์โทรนี้มีสมาชิกท่านอื่นใช้งานอยู่แล้วครับ");
    }
  }

  // Ensure `members` and `stamp_balances` exist using EXISTING identity only (never pre-write new phone).
  const existingCode = currentPhone ?? (u?.name?.trim() || null) ?? userId;
  await ensureMemberRows(sql, userId, existingCode);

  const hasNick = nickname !== undefined;
  const nextNick = nickname ?? null;
  const nextNickLower = nickname ? nickname.toLowerCase() : null;
  const nextPhone = phoneChanged && phone ? phone : null;
  // Preserve non-member OAuth emails; only sync `@member.jaguarspk.app` member emails.
  const updateMemberEmail = Boolean(
    phoneChanged && phone && u?.email && u.email.toLowerCase().endsWith(MEMBER_DOMAIN),
  );
  const nextEmail = updateMemberEmail && phone ? `${phone}${MEMBER_DOMAIN}` : null;
  const touchProfile = hasNick || phoneChanged || hasNote || hasVipTag;

  try {
    if (touchProfile) {
      // Single atomic PostgreSQL data-modifying CTE: rolls back ALL 3 tables if any 23505 unique conflict fires.
      await sql`
        with u_upd as (
          update "user"
          set
            name = case when ${hasNick}::boolean then ${nextNick}::text else name end,
            email = case when ${updateMemberEmail}::boolean then ${nextEmail}::text else email end,
            "updatedAt" = now()
          where id = ${userId} and (${hasNick}::boolean or ${updateMemberEmail}::boolean)
          returning id
        ),
        qk_upd as (
          update member_quick_keys
          set
            nickname_lower = case when ${hasNick}::boolean then ${nextNickLower}::text else nickname_lower end,
            phone = case when ${phoneChanged}::boolean then ${nextPhone}::text else phone end
          where user_id = ${userId} and (${hasNick}::boolean or ${phoneChanged}::boolean)
          returning user_id
        ),
        m_upd as (
          update members
          set
            member_code = case when ${phoneChanged}::boolean then ${nextPhone}::text else member_code end,
            note = case when ${hasNote}::boolean then ${note}::text else note end,
            vip_tag = case when ${hasVipTag}::boolean then ${vipTag}::text else vip_tag end,
            updated_at = now()
          where user_id = ${userId}
          returning user_id
        )
        select
          (select count(*)::int from u_upd) as u_cnt,
          (select count(*)::int from qk_upd) as qk_cnt,
          (select count(*)::int from m_upd) as m_cnt`;
    }

    const overrides: Array<[StampKind, number | undefined]> = [
      ["kratom", kratomPoints],
      ["cannabis", cannabisPoints],
    ];
    for (const [kind, nextVal] of overrides) {
      if (nextVal === undefined) continue;
      // Atomic row-locked balance update + 'adjust' audit event in a single PostgreSQL CTE (no-op when unchanged).
      await sql`
        with prev as (
          select user_id, kind, points from stamp_balances
          where user_id = ${userId} and kind = ${kind}
          for update
        ),
        upd as (
          update stamp_balances sb
          set points = ${nextVal}::int, updated_at = now()
          from prev
          where sb.user_id = prev.user_id and sb.kind = prev.kind and sb.points <> ${nextVal}::int
          returning sb.points, prev.points as prev_points
        )
        insert into stamp_events (user_id, kind, action, delta, points_after, staff_label)
        select ${userId}, ${kind}, 'adjust', (upd.points - upd.prev_points), upd.points, ${staffLabel}::text
        from upd`;
    }
  } catch (err) {
    const translated = translateUniqueError(err);
    if (translated) throw translated;
    throw err;
  }

  const profile = await resolveProfile(sql, userId);
  const card = await readCard(sql, profile, 8);
  return {
    ...card,
    since: profile.since,
    userId: profile.userId,
    note: profile.note,
    vipTag: profile.vipTag,
  };
}

// ── Sales Growth Analytics SQL Queries (Neon + PGLite Compatible) ────────

export async function queryVipRetentionRadarInDb(
  sql: Sql,
  inactiveDays?: number,
): Promise<VipRetentionRadarData> {
  await ensureMemberCrmCols(sql);
  const threshold = clampInactiveDays(inactiveDays);

  const rows = await sql<{
    user_id: string;
    member_code: string | null;
    raw_name: string | null;
    raw_email: string | null;
    qk_phone: string | null;
    kratom_pts: number;
    cannabis_pts: number;
    total_stamps: number;
    redeem_count: number;
    order_count: number;
    total_spend: number;
    last_stamp_at: string | null;
    last_order_at: string | null;
    days_since_visit: number | null;
  }>`
    with base_ids as (
      select user_id from members
      union
      select user_id from member_quick_keys
      union
      select id as user_id from "user" where lower(email) like '%@member.jaguarspk.app'
    ),
    bal as (
      select
        user_id,
        coalesce(max(points) filter (where kind = 'kratom'), 0)::int as kratom_pts,
        coalesce(max(points) filter (where kind = 'cannabis'), 0)::int as cannabis_pts
      from stamp_balances
      group by user_id
    ),
    ev as (
      select
        user_id,
        coalesce(sum(delta) filter (where action = 'stamp'), 0)::int as total_stamps,
        count(*) filter (where action = 'redeem')::int as redeem_count,
        max(created_at) as last_stamp_at
      from stamp_events
      group by user_id
    ),
    ord as (
      select
        user_id,
        count(*)::int as order_count,
        coalesce(sum(total), 0)::int as total_spend,
        max(created_at) as last_order_at
      from orders
      where user_id is not null and status <> 'cancelled'
      group by user_id
    )
    select
      b.user_id,
      coalesce(m.member_code, qk.phone, u.name, b.user_id) as member_code,
      u.name as raw_name,
      u.email as raw_email,
      qk.phone as qk_phone,
      coalesce(bal.kratom_pts, 0)::int as kratom_pts,
      coalesce(bal.cannabis_pts, 0)::int as cannabis_pts,
      coalesce(ev.total_stamps, 0)::int as total_stamps,
      coalesce(ev.redeem_count, 0)::int as redeem_count,
      coalesce(ord.order_count, 0)::int as order_count,
      coalesce(ord.total_spend, 0)::int as total_spend,
      ev.last_stamp_at::text as last_stamp_at,
      ord.last_order_at::text as last_order_at,
      case
        when greatest(ev.last_stamp_at, ord.last_order_at) is null then null
        else ((now() at time zone 'Asia/Bangkok')::date - (greatest(ev.last_stamp_at, ord.last_order_at) at time zone 'Asia/Bangkok')::date)::int
      end as days_since_visit
    from base_ids b
    left join members m on m.user_id = b.user_id
    left join "user" u on u.id = b.user_id
    left join member_quick_keys qk on qk.user_id = b.user_id
    left join bal on bal.user_id = b.user_id
    left join ev on ev.user_id = b.user_id
    left join ord on ord.user_id = b.user_id`;

  const mapped: RawVipMemberInput[] = rows.map((r) => ({
    userId: r.user_id,
    memberCode: r.member_code,
    rawName: r.raw_name,
    rawEmail: r.raw_email,
    quickPhone: r.qk_phone,
    kratomPoints: Number(r.kratom_pts),
    cannabisPoints: Number(r.cannabis_pts),
    totalStamps: Number(r.total_stamps),
    redeemCount: Number(r.redeem_count),
    orderCount: Number(r.order_count),
    totalSpend: Number(r.total_spend),
    lastStampAt: r.last_stamp_at,
    lastOrderAt: r.last_order_at,
    daysSinceLastVisit: r.days_since_visit === null ? null : Number(r.days_since_visit),
  }));

  return computeVipRetentionRadar(mapped, threshold);
}

export async function queryPeakHourHeatmapInDb(
  sql: Sql,
  rawRange?: HeatmapRange,
): Promise<PeakHeatmapData> {
  const range = normalizeHeatmapRange(rawRange);

  let orderRows: { dow: number; hr: number; orders: number; revenue: number }[];
  let stampRows: { dow: number; hr: number; stamps: number }[];

  if (range === "all") {
    [orderRows, stampRows] = await Promise.all([
      sql<{ dow: number; hr: number; orders: number; revenue: number }>`
        select
          (extract(isodow from (created_at at time zone 'Asia/Bangkok'))::int - 1) as dow,
          extract(hour from (created_at at time zone 'Asia/Bangkok'))::int as hr,
          count(*)::int as orders,
          coalesce(sum(total), 0)::int as revenue
        from orders
        where status <> 'cancelled'
        group by 1, 2`,
      sql<{ dow: number; hr: number; stamps: number }>`
        select
          (extract(isodow from (created_at at time zone 'Asia/Bangkok'))::int - 1) as dow,
          extract(hour from (created_at at time zone 'Asia/Bangkok'))::int as hr,
          coalesce(sum(delta), 0)::int as stamps
        from stamp_events
        where action = 'stamp'
        group by 1, 2`,
    ]);
  } else {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    const offsetDays = days - 1;
    [orderRows, stampRows] = await Promise.all([
      sql<{ dow: number; hr: number; orders: number; revenue: number }>`
        select
          (extract(isodow from (created_at at time zone 'Asia/Bangkok'))::int - 1) as dow,
          extract(hour from (created_at at time zone 'Asia/Bangkok'))::int as hr,
          count(*)::int as orders,
          coalesce(sum(total), 0)::int as revenue
        from orders
        where status <> 'cancelled'
          and created_at >= (((now() at time zone 'Asia/Bangkok')::date - ${offsetDays}::int)::timestamp at time zone 'Asia/Bangkok')
        group by 1, 2`,
      sql<{ dow: number; hr: number; stamps: number }>`
        select
          (extract(isodow from (created_at at time zone 'Asia/Bangkok'))::int - 1) as dow,
          extract(hour from (created_at at time zone 'Asia/Bangkok'))::int as hr,
          coalesce(sum(delta), 0)::int as stamps
        from stamp_events
        where action = 'stamp'
          and created_at >= (((now() at time zone 'Asia/Bangkok')::date - ${offsetDays}::int)::timestamp at time zone 'Asia/Bangkok')
        group by 1, 2`,
    ]);
  }

  const orderBuckets: RawHeatmapOrderBucket[] = orderRows.map((r) => ({
    dow: Number(r.dow),
    hour: Number(r.hr),
    orders: Number(r.orders),
    revenue: Number(r.revenue),
  }));

  const stampBuckets: RawHeatmapStampBucket[] = stampRows.map((r) => ({
    dow: Number(r.dow),
    hour: Number(r.hr),
    stamps: Number(r.stamps),
  }));

  return buildPeakHeatmap(range, orderBuckets, stampBuckets);
}

// ── Unified Member Count & Customer Detail Queries (A-04 Consistency) ────

/**
 * Counts all unified members (`members` UNION `member_quick_keys` UNION self-registered
 * `@member.jaguarspk.app` `"user"` rows) so Executive Dashboard matches `/staff?view=stamp`
 * and VIP Retention Radar counts 1:1.
 */
export async function countUnifiedMembersInDb(sql: Sql): Promise<number> {
  await ensureMemberCrmCols(sql);
  const rows = await sql<{ cnt: number }>`
    with base_ids as (
      select user_id from members
      union
      select user_id from member_quick_keys
      union
      select id as user_id from "user" where lower(email) like '%@member.jaguarspk.app'
    )
    select count(*)::int as cnt from base_ids`;
  return Number(rows[0]?.cnt ?? 0);
}

export type UnifiedCustomerRow = {
  userId: string;
  memberCode: string;
  name: string | null;
  email: string | null;
  joinedAt: string;
  totalStamps: number;
  kratom: number;
  cannabis: number;
  orderCount: number;
  spend: number;
  lastStampAt: string | null;
  lastOrderAt: string | null;
};

export type UnifiedCustomerHistoryOrder = {
  orderCode: string;
  items: { name: string; qty: number; price: number }[];
  total: number;
  status: string;
  area: string | null;
  createdAt: string;
};

export type UnifiedCustomerDetail = {
  customer: UnifiedCustomerRow;
  orders: UnifiedCustomerHistoryOrder[];
};

/**
 * Resolves a single member's CRM profile and up to 20 recent orders from the unified `base_ids`
 * CTE so self-registered customers with orders (who have not yet visited `/card`) still load
 * their real order history instead of throwing "ไม่พบลูกค้า".
 */
export async function queryCustomerDetailInDb(
  sql: Sql,
  userId: string,
): Promise<UnifiedCustomerDetail> {
  const cleanId = String(userId ?? "").trim().slice(0, 80);
  if (!cleanId) throw new Error("ไม่พบลูกค้า");
  await ensureMemberCrmCols(sql);

  const members = await sql<{
    user_id: string;
    member_code: string;
    name: string | null;
    email: string | null;
    joined_at: string;
    total_stamps: number;
    kratom: number;
    cannabis: number;
    order_count: number;
    spend: number;
    last_stamp_at: string | null;
    last_order_at: string | null;
  }>`
    with base_ids as (
      select user_id from members
      union
      select user_id from member_quick_keys
      union
      select id as user_id from "user" where lower(email) like '%@member.jaguarspk.app'
    )
    select
      b.user_id,
      coalesce(
        m.member_code,
        qk.phone,
        case when lower(u.email) like '%@member.jaguarspk.app' then split_part(u.email, '@', 1) else null end,
        u.name,
        b.user_id
      ) as member_code,
      u.name,
      u.email,
      coalesce(m.created_at, qk.created_at, u."createdAt", now())::text as joined_at,
      coalesce((select sum(e.delta) from stamp_events e where e.user_id = b.user_id and e.action = 'stamp'), 0)::int as total_stamps,
      coalesce((select sb.points from stamp_balances sb where sb.user_id = b.user_id and sb.kind = 'kratom'), 0)::int as kratom,
      coalesce((select sb.points from stamp_balances sb where sb.user_id = b.user_id and sb.kind = 'cannabis'), 0)::int as cannabis,
      coalesce((select count(*) from orders o where o.user_id = b.user_id and o.status <> 'cancelled'), 0)::int as order_count,
      coalesce((select sum(o.total) from orders o where o.user_id = b.user_id and o.status <> 'cancelled'), 0)::int as spend,
      (select max(e.created_at)::text from stamp_events e where e.user_id = b.user_id) as last_stamp_at,
      (select max(o.created_at)::text from orders o where o.user_id = b.user_id) as last_order_at
    from base_ids b
    left join members m on m.user_id = b.user_id
    left join "user" u on u.id = b.user_id
    left join member_quick_keys qk on qk.user_id = b.user_id
    where b.user_id = ${cleanId}
    limit 1`;
  const m = members[0];
  if (!m) throw new Error("ไม่พบลูกค้า");

  const orderRows = await sql<{
    order_code: string;
    items_json: string;
    total: number;
    status: string;
    area: string | null;
    created_at: string;
  }>`
    select order_code, items_json, total, status, area, created_at::text as created_at
    from orders where user_id = ${cleanId}
    order by created_at desc, id desc
    limit 20`;

  return {
    customer: {
      userId: m.user_id,
      memberCode: m.member_code,
      name: m.name,
      email: m.email,
      joinedAt: m.joined_at,
      totalStamps: Number(m.total_stamps ?? 0),
      kratom: Number(m.kratom ?? 0),
      cannabis: Number(m.cannabis ?? 0),
      orderCount: Number(m.order_count ?? 0),
      spend: Number(m.spend ?? 0),
      lastStampAt: m.last_stamp_at,
      lastOrderAt: m.last_order_at,
    },
    orders: orderRows.map((o) => {
      let items: { name: string; qty: number; price: number }[] = [];
      try {
        const parsed = JSON.parse(o.items_json);
        if (Array.isArray(parsed)) items = parsed;
      } catch {
        items = [];
      }
      return {
        orderCode: o.order_code,
        items,
        total: Number(o.total ?? 0),
        status: o.status,
        area: o.area,
        createdAt: o.created_at,
      };
    }),
  };
}

