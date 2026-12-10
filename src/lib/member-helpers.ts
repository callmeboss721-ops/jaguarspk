/**
 * Pure member loyalty & CRM types, validation, pagination, identity normalization,
 * and staff-vs-owner authorization classification helpers.
 *
 * Zero `@/` aliases or server/DB imports so this module executes identically under
 * Vite/TanStack Start and Node `--experimental-strip-types` unit tests.
 */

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

export type StaffMemberView = MemberCard & {
  since: string;
  userId?: string;
  note?: string | null;
  vipTag?: string | null;
};

export type MemberSearchFilter = "all" | "near_vip" | "ready_free" | "recent";
export type MemberSearchSort = "recent" | "points_desc" | "stamps_desc" | "name_asc";

export type StaffMemberRow = {
  userId: string;
  memberCode: string;
  displayName: string;
  nickname: string | null;
  phone: string | null;
  qrKey: string;
  lookupKey: string;
  note: string | null;
  vipTag: string | null;
  kratomPoints: number;
  cannabisPoints: number;
  maxPoints: number;
  totalStamps: number;
  redeemCount: number;
  spend: number;
  orderCount: number;
  lastStampAt: string | null;
  since: string;
  isTest?: boolean;
};

export type MemberSearchResult = {
  items: StaffMemberRow[];
  total: number;
  page: number;
  pageSize: number; // default 10, clamped 1..50
  totalPages: number;
  counts: { all: number; nearVip: number; readyFree: number; testAccounts?: number };
};

const KRATOM_STAMP_IDS = new Set(["red", "silver", "kai"]);
const CANNABIS_STAMP_IDS = new Set(["king", "superboof", "superboof1", "mochi", "miami", "trim"]);

/** Points earned per 1 unit of a combo/set SKU: [kratom bottles, cannabis bags]. */
const COMBO_STAMP_UNITS: Record<string, [number, number]> = {
  "pos-trio-mix": [3, 0], // เซต 3 ขวด คละสูตร
  "combo-150": [1, 1], // น้ำ 1L + ดอก
  "combo-120": [1, 1], // ดูโอ้ น้ำ 1L + ดอก
};

/**
 * Loyalty rule 2026-12 (unit based, not spend based):
 *  - น้ำสมุนไพร 1 ขวด = 1 แต้มน้ำ
 *  - กัญชา 1 ถุง (ทุกพันธุ์ ทั้ง 1G / 3G) = 1 แต้มกัญชา
 *  - เซต/คอมโบ นับตามของข้างใน · ครบ 10 แต้ม ฟรี 1
 * Lines with price 0 (แจก / แถม / โควต้า พนง) never earn points.
 * `actualTotal` is accepted for backward compatibility; a bill discounted to 0 earns nothing.
 * `kratomSpend` / `cannabisSpend` are still reported (net of bill discount) for analytics.
 */
export function computePosEarnedStamps(
  lines: { id: string; name?: string; qty: number; price: number }[],
  actualTotal?: number,
): { kratomSpend: number; cannabisSpend: number; kratomStamps: number; cannabisStamps: number } {
  let rawKratom = 0;
  let rawCannabis = 0;
  let rawAll = 0;
  let kratomUnits = 0;
  let cannabisUnits = 0;

  for (const l of lines) {
    const qty = Math.max(0, Math.floor(Number(l?.qty) || 0));
    const price = Math.max(0, Number(l?.price) || 0);
    if (qty <= 0 || price <= 0) continue;
    const lineSub = qty * price;
    rawAll += lineSub;
    const id = String(l?.id ?? "").trim().toLowerCase();
    const combo = COMBO_STAMP_UNITS[id];
    if (combo) {
      kratomUnits += combo[0] * qty;
      cannabisUnits += combo[1] * qty;
      if (combo[1] === 0) {
        rawKratom += lineSub;
      } else {
        const bottlePart = Math.min(lineSub, 50 * combo[0] * qty);
        rawKratom += bottlePart;
        rawCannabis += Math.max(0, lineSub - bottlePart);
      }
    } else if (KRATOM_STAMP_IDS.has(id)) {
      kratomUnits += qty;
      rawKratom += lineSub;
    } else if (CANNABIS_STAMP_IDS.has(id)) {
      cannabisUnits += qty;
      rawCannabis += lineSub;
    }
  }

  const netAll =
    actualTotal !== undefined && Number.isFinite(actualTotal) && actualTotal >= 0
      ? actualTotal
      : rawAll;
  const ratio = rawAll > 0 ? Math.min(1, Math.max(0, netAll / rawAll)) : 1;
  const kratomSpend = Math.round(rawKratom * ratio);
  const cannabisSpend = Math.round(rawCannabis * ratio);
  const paid = netAll > 0;

  return {
    kratomSpend,
    cannabisSpend,
    kratomStamps: paid ? Math.min(STAMP_GOAL, kratomUnits) : 0,
    cannabisStamps: paid ? Math.min(STAMP_GOAL, cannabisUnits) : 0,
  };
}

/** Customer-facing one-liner for the loyalty rule (used on cards, home, QR, promo). */
export const LOYALTY_RULE_TEXT = "น้ำ 1 ขวด = 1 แต้ม · กัญชา 1 ถุง = 1 แต้ม · ครบ 10 ฟรี 1";

const TEST_NAME_RE =
  /(?:\btest\b|\bdemo\b|\be2e\b|\bqa\b|\bmock\b|\bfake\b|\bdummy\b|ทดสอบ|เทส|ลองระบบ|บัญชีทดสอบ|^กะดึกวีไอพี\d{4,}$|^ลูกค้าทดสอบ)/i;
const TEST_PHONE_RE = /^(?:000\d{7}|099000\d{4}|0800000\d{3}|0811111111|0899999999|0999999999)$/;

/** Pure detector for test / QA / E2E member accounts so staff can hide or purge them safely. */
export function isTestMemberAccount(input: {
  displayName?: string | null;
  nickname?: string | null;
  phone?: string | null;
  note?: string | null;
  vipTag?: string | null;
  email?: string | null;
}): boolean {
  const fields = [input.displayName, input.nickname, input.note, input.vipTag, input.email];
  for (const f of fields) {
    if (f && TEST_NAME_RE.test(f.trim())) return true;
  }
  if (input.phone && TEST_PHONE_RE.test(input.phone.trim())) return true;
  return false;
}

export type PosMemberSnapshot = {
  userId: string;
  displayName: string;
  nickname: string | null;
  phone: string | null;
  qrKey: string;
  kratomPoints: number;
  cannabisPoints: number;
};

export const MEMBER_DOMAIN = "@member.jaguarspk.app";
const LEGACY_CODE_RE = /^JG-[A-Z0-9]{6}$/i;

/** QR payload a customer shows; staff scanner parses it back. */
export function qrPayload(qrKey: string): string {
  return `JAGUARSPK|M|${qrKey}`;
}

/**
 * Extracts a lookup query from either a scanned QR payload (`JAGUARSPK|M|<key>`)
 * or direct staff input: Nickname, 10-digit Phone, 6-digit PIN, or partial query.
 */
export function parseMemberCode(input: string): string | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  const qrMatch = raw.match(/^JAGUARSPK\|M\|(.*)$/i);
  if (qrMatch) return qrMatch[1].trim().slice(0, 64) || null;
  return raw.slice(0, 64);
}

/** Normalizes a Thai mobile phone (supports spaces, dashes, +66 prefix) to `0XXXXXXXXX`. */
export function cleanDigitsPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s || !/^[\d\s+\-().]+$/.test(s)) return null;
  const d = s.replace(/\D/g, "");
  const p = d.startsWith("66") && d.length === 11 ? `0${d.slice(2)}` : d;
  return /^0\d{9}$/.test(p) ? p : null;
}

/** Validates a customer nickname (1..30 chars, collapsed whitespace, never digits-only). */
export function cleanMemberNickname(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const n = raw.trim().replace(/\s+/g, " ");
  if (n.length < 1 || n.length > 30) return null;
  if (/^\d+$/.test(n)) return null;
  return n;
}

/** Validates a 6-digit numeric member PIN. */
export function cleanMemberPin(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const p = raw.trim();
  return /^\d{6}$/.test(p) ? p : null;
}

/** Trims and bounds optional CRM text fields (`note`, `vipTag`, `staffLabel`), returning `null` if blank or non-string. */
export function cleanOptionalText(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().slice(0, maxLen).trim();
  return s.length > 0 ? s : null;
}

/** Escapes `%`, `_`, and `\` for PostgreSQL `ILIKE ... ESCAPE '\'` queries. */
export function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

/**
 * Strictly parses an optional stamp-point override (`0..STAMP_GOAL` integer).
 * - `undefined` -> `undefined` (field omitted / no override)
 * - `null`, booleans, empty/whitespace strings, floats, non-finite numbers, or out-of-range values -> throws Thai error
 */
export function parseOptionalStampPoints(raw: unknown, label: string): number | undefined {
  if (raw === undefined) return undefined;
  const errMsg = `${label}ต้องเป็นจำนวนเต็ม 0–${STAMP_GOAL}`;
  if (raw === null || typeof raw === "boolean") {
    throw new Error(errMsg);
  }
  let n: number;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) throw new Error(errMsg);
    n = Number(trimmed);
  } else if (typeof raw === "number") {
    n = raw;
  } else {
    n = Number.NaN;
  }
  if (!Number.isInteger(n) || n < 0 || n > STAMP_GOAL) {
    throw new Error(errMsg);
  }
  return n === 0 ? 0 : n;
}

/**
 * Extracts normalized digit substring when the query contains formatted phone digits
 * (e.g. `081-234` -> `081234`, `+66812345678` -> `0812345678`) so phone search matches
 * formatted inputs. Returns `null` for alphanumeric queries or when no distinct digit pattern applies.
 */
export function extractSearchDigits(q: string): string | null {
  if (!/^[\d\s+\-().]+$/.test(q)) return null;
  const digits = q.replace(/\D/g, "");
  if (digits.length < 3) return null;
  const normalized = digits.startsWith("66") && digits.length === 11 ? `0${digits.slice(2)}` : digits;
  return normalized !== q ? normalized : null;
}

/** Clamps requested `page` (`1..1_000_000`) and `pageSize` (default 10, clamped `1..50`). */
export function clampMemberPagination(
  page?: unknown,
  pageSize?: unknown,
): { page: number; pageSize: number; offset: number } {
  const rawSize = pageSize === undefined || pageSize === null || pageSize === "" ? 10 : Number(pageSize);
  const clampedSize = Number.isFinite(rawSize) ? Math.min(50, Math.max(1, Math.floor(rawSize))) : 10;

  const rawPage = page === undefined || page === null || page === "" ? 1 : Number(page);
  const clampedPage = Number.isFinite(rawPage) ? Math.min(1_000_000, Math.max(1, Math.floor(rawPage))) : 1;

  return {
    page: clampedPage,
    pageSize: clampedSize,
    offset: (clampedPage - 1) * clampedSize,
  };
}

/** Computes totalPages (>= 1) and clamps requested page to `1..totalPages`. */
export function finalizePagination(
  requestedPage: number,
  pageSize: number,
  total: number,
): { page: number; pageSize: number; totalPages: number; offset: number } {
  const safeTotal = Math.max(0, Math.floor(Number.isFinite(total) ? total : 0));
  const safeSize = Math.min(50, Math.max(1, Math.floor(Number.isFinite(pageSize) ? pageSize : 10)));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const safeReq = Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1));
  const page = Math.min(safeReq, totalPages);
  return {
    page,
    pageSize: safeSize,
    totalPages,
    offset: (page - 1) * safeSize,
  };
}

export function normalizeMemberFilter(raw?: unknown): MemberSearchFilter {
  if (raw === "near_vip" || raw === "ready_free" || raw === "recent") return raw;
  return "all";
}

export function normalizeMemberSort(raw?: unknown): MemberSearchSort {
  if (raw === "points_desc" || raw === "stamps_desc" || raw === "name_asc") return raw;
  return "recent";
}

export type ResolvedMemberIdentity = {
  nickname: string | null;
  phone: string | null;
  displayName: string;
  qrKey: string;
  lookupKey: string;
};

/** Derives canonical member identity fields across `"user"`, `member_quick_keys`, and `members`. */
export function resolveMemberIdentity(input: {
  userId: string;
  rawName?: string | null;
  rawEmail?: string | null;
  quickPhone?: string | null;
  memberCode?: string | null;
}): ResolvedMemberIdentity {
  const emailPhone =
    input.rawEmail && input.rawEmail.toLowerCase().endsWith(MEMBER_DOMAIN)
      ? cleanDigitsPhone(input.rawEmail.slice(0, -MEMBER_DOMAIN.length))
      : null;
  const phone = cleanDigitsPhone(input.quickPhone) ?? emailPhone ?? cleanDigitsPhone(input.memberCode);

  const trimmedName = (input.rawName ?? "").trim();
  const nickname = trimmedName && !LEGACY_CODE_RE.test(trimmedName) ? trimmedName : null;

  const emailPrefix = input.rawEmail ? input.rawEmail.split("@")[0]?.trim() || null : null;
  const cleanCode = (input.memberCode ?? "").trim() || null;

  const displayName = nickname || phone || emailPrefix || cleanCode || "สมาชิก";
  const qrKey = phone || nickname || input.userId;
  const lookupKey = phone || input.userId;

  return { nickname, phone, displayName, qrKey, lookupKey };
}

/**
 * Security policy helper for `staffUpdateMember`:
 *  - Staff role may update `nickname`, `note`, `vipTag` (or pass unchanged `phone`).
 *  - Owner role is REQUIRED if `phone` is modified OR direct `kratomPoints`/`cannabisPoints` override is passed.
 */
export function requiresOwnerForMemberUpdate(input: {
  currentPhone: string | null;
  nextPhone?: string;
  kratomPoints?: number;
  cannabisPoints?: number;
}): boolean {
  if (input.nextPhone !== undefined && input.nextPhone !== input.currentPhone) return true;
  if (input.kratomPoints !== undefined || input.cannabisPoints !== undefined) return true;
  return false;
}
