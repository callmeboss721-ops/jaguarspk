/**
 * Pure, zero-server-dep validation and formatting helpers for POS, Orders, Stock,
 * Ledger, Vault, and safe browser storage.
 *
 * Uses zero `@/` path aliases so Node `--experimental-strip-types` unit tests and
 * Vite/TanStack Start execute the exact same production validation logic.
 */

export const MAX_ORDER_LINE_QTY = 50;
export const MAX_ORDER_LINE_PRICE = 10_000;
export const MAX_ORDER_MONEY = 1_000_000;
export const MAX_PG_INT4 = 2_147_483_647;

export type ValidatedOrderLine = {
  id: string;
  name: string;
  qty: number;
  price: number;
};

export type PosOrderNoteMemberSnapshot = {
  displayName: string;
  nickname: string | null;
  phone: string | null;
};

/**
 * True when the input represents a 6-digit member login PIN (raw, spaced/hyphenated,
 * or wrapped in a `JAGUARSPK|M|` QR payload). Standalone login credential — must NEVER
 * be persisted into `orders.note` or rendered onto shareable VIP slips.
 */
export function isSixDigitPin(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim().replace(/^JAGUARSPK\|M\|/i, "").trim();
  if (!/^[\d\s-]+$/.test(trimmed)) return false;
  return trimmed.replace(/\D/g, "").length === 6;
}

/**
 * Assembles the persisted `orders.note` for a POS sale AFTER `resolveMemberSnapshot()` runs.
 * Strictly guarantees a customer's secret 6-digit login PIN is NEVER written into `orders.note`
 * (which is returned by public unauthenticated `trackOrder` and printed on shareable VIP slips).
 */
export function buildPosOrderNote(params: {
  baseNote?: string | null;
  diffNote?: string | null;
  rawMemberCode?: string | null;
  memberSnapshot?: PosOrderNoteMemberSnapshot | null;
}): string | null {
  const base = typeof params.baseNote === "string" ? params.baseNote.trim() : "";
  const diff = typeof params.diffNote === "string" ? params.diffNote.trim() : "";

  let memberTag: string | null = null;
  const snap = params.memberSnapshot ?? null;
  if (snap) {
    const candidates = [snap.phone, snap.nickname, snap.displayName];
    const safeLabel = candidates
      .map((c) => (typeof c === "string" ? c.trim() : ""))
      .find((c) => c.length > 0 && !isSixDigitPin(c));
    if (safeLabel) {
      memberTag = `สมาชิก ${safeLabel}`;
    }
  } else if (typeof params.rawMemberCode === "string") {
    const raw = params.rawMemberCode.trim();
    if (raw && !isSixDigitPin(raw)) {
      memberTag = `สมาชิก ${raw}`;
    }
  }

  const parts = [base || null, diff || null, memberTag].filter(Boolean);
  return parts.join(" · ") || null;
}

/**
 * Strictly parses a finite numeric value into a floored integer.
 * Rejects `NaN`, `Infinity`, booleans, `null`, `undefined`, objects, arrays,
 * empty/whitespace strings, and non-numeric strings.
 */
export function parseStrictFiniteInt(raw: unknown): number | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    const floored = Math.floor(raw);
    return floored === 0 ? 0 : floored;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    const floored = Math.floor(n);
    return floored === 0 ? 0 : floored;
  }
  return null;
}

function isOmittedOptional(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");
}

export type ValidatedDeliveryPin = {
  lat: number;
  lng: number;
  distanceKm: number | null;
  etaMinutes: number | null;
  label: string | null;
};

/**
 * Validates customer/POS order line items (`qty` in `1..50`, `price` in `0..10000`)
 * with strict finite-integer checks so `NaN` / non-numeric inputs can never bypass bounds.
 */
export function validateOrderInput(input: {
  items: unknown;
  area?: unknown;
  note?: unknown;
  promoCode?: unknown;
  referralCode?: unknown;
  deliveryPin?: unknown;
}): {
  items: ValidatedOrderLine[];
  total: number;
  area: string | null;
  note: string | null;
  promoCode?: string | null;
  referralCode?: string | null;
  deliveryPin?: ValidatedDeliveryPin | null;
} {
  const raw = Array.isArray(input?.items) ? input.items : [];
  if (raw.length === 0 || raw.length > 30) throw new Error("ไม่มีสินค้าในออเดอร์");
  const items: ValidatedOrderLine[] = raw.map((entry) => {
    const l = (entry && typeof entry === "object" ? entry : null) as Record<string, unknown> | null;
    if (!l) throw new Error("รายการสินค้าไม่ถูกต้อง");
    const qty = parseStrictFiniteInt(l.qty);
    const price = parseStrictFiniteInt(l.price);
    const name = typeof l.name === "string" ? l.name.trim().slice(0, 80) : "";
    const id = typeof l.id === "string" ? l.id.trim().slice(0, 40) : "";
    if (
      !id ||
      !name ||
      qty === null ||
      qty < 1 ||
      qty > MAX_ORDER_LINE_QTY ||
      price === null ||
      price < 0 ||
      price > MAX_ORDER_LINE_PRICE
    ) {
      throw new Error("รายการสินค้าไม่ถูกต้อง");
    }
    return { id, name, qty, price };
  });
  const total = items.reduce((s, l) => s + l.price * l.qty, 0);
  const area = typeof input?.area === "string" ? input.area.trim().slice(0, 60) || null : null;
  const note = typeof input?.note === "string" ? input.note.trim().slice(0, 200) || null : null;

  const promoCode =
    typeof input?.promoCode === "string"
      ? input.promoCode
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, "")
          .slice(0, 20) || null
      : null;

  const rawRef =
    typeof input?.referralCode === "string"
      ? input.referralCode
          .trim()
          .replace(/[^a-zA-Z0-9ก-๙_-]/g, "")
          .slice(0, 24)
      : "";
  const referralCode = rawRef && !isSixDigitPin(rawRef) ? rawRef : null;

  let deliveryPin: ValidatedDeliveryPin | null = null;
  if (input?.deliveryPin && typeof input.deliveryPin === "object") {
    const p = input.deliveryPin as Record<string, unknown>;
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      const dist = Number(p.distanceKm);
      const eta = Number(p.etaMinutes);
      deliveryPin = {
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        distanceKm: Number.isFinite(dist) && dist > 0 && dist < 500 ? Math.round(dist * 10) / 10 : null,
        etaMinutes: Number.isFinite(eta) && eta > 0 && eta < 600 ? Math.round(eta) : null,
        label: typeof p.label === "string" ? p.label.trim().slice(0, 60) || null : null,
      };
    }
  }

  return {
    items,
    total,
    area,
    note,
    ...(promoCode ? { promoCode } : {}),
    ...(referralCode ? { referralCode } : {}),
    ...(deliveryPin ? { deliveryPin } : {}),
  };
}

/**
 * Parses an optional POS monetary amount (`actualTotal` or `cashReceived`).
 * Omitted (`undefined`, `null`, `""`, whitespace) falls back to `fallback`.
 * Provided values MUST be finite integers in `[0, max]`.
 */
export function parseOptionalPosAmount(
  raw: unknown,
  fallback: number,
  errorMessage: string,
  max = MAX_ORDER_MONEY,
): number {
  if (isOmittedOptional(raw)) return fallback;
  const parsed = parseStrictFiniteInt(raw);
  if (parsed === null || parsed < 0 || parsed > max) {
    throw new Error(errorMessage);
  }
  return parsed;
}

/**
 * Strictly parses a required order `total` (`0..1_000_000`) for `staffUpdateOrder`.
 * Rejects `null`, `""`, booleans, `NaN`, negatives, and int4 overflow so blank input never zeroes an order.
 */
export function parseRequiredOrderTotal(raw: unknown, max = MAX_ORDER_MONEY): number {
  const parsed = parseStrictFiniteInt(raw);
  if (parsed === null || parsed < 0 || parsed > max) {
    throw new Error("ยอดเงินไม่ถูกต้อง");
  }
  return parsed;
}

/**
 * Parses optional stock `cost` or `low` threshold (`0..1_000_000`) for `staffMoveStock`.
 * Rejects `NaN`, invalid strings, booleans, negative values, and int4 overflow.
 */
export function parseOptionalStockBound(raw: unknown, max = MAX_ORDER_MONEY): number | undefined {
  if (isOmittedOptional(raw)) return undefined;
  const parsed = parseStrictFiniteInt(raw);
  if (parsed === null || parsed < 0 || parsed > max) {
    throw new Error("ข้อมูลต้นทุนหรือเกณฑ์ขั้นต่ำไม่ถูกต้อง");
  }
  return parsed;
}

/**
 * Parses a required positive integer database record ID (`1..2_147_483_647`).
 * Used by delete/update endpoints (`staffDeleteEntry`, `staffDeleteProfitSweep`, etc.).
 */
export function parsePositiveIntId(raw: unknown): number {
  const parsed = parseStrictFiniteInt(raw);
  if (parsed === null || parsed <= 0 || parsed > MAX_PG_INT4) {
    throw new Error("รหัสรายการไม่ถูกต้อง");
  }
  return parsed;
}

export const MAX_PAGE_PARAM = 100_000;

/**
 * Parses an optional positive integer URL `?page=` query parameter (`1..100_000`).
 * Returns `undefined` for omitted, non-numeric, float, zero/negative, boolean, or non-finite values.
 * Large positive integers are capped at `MAX_PAGE_PARAM` so server pagination can safely clamp to `totalPages`.
 */
export function parsePageParam(raw: unknown): number | undefined {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw) || raw < 1) return undefined;
    return Math.min(MAX_PAGE_PARAM, raw);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return undefined;
    const stripped = trimmed.replace(/^0+/, "");
    if (!stripped) return undefined;
    if (stripped.length > 6) return MAX_PAGE_PARAM;
    const n = Number(stripped);
    if (!Number.isSafeInteger(n) || n < 1) return undefined;
    return Math.min(MAX_PAGE_PARAM, n);
  }
  return undefined;
}

/**
 * Safely writes to `sessionStorage` without throwing in restricted / private / cross-origin iframe contexts.
 * Returns `true` if persisted, or `false` if storage rejected the write.
 */
export function safeSessionStorageSet(
  storage: Pick<Storage, "setItem"> | null | undefined,
  key: string,
  value: string,
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
