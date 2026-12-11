/**
 * Shared date-range model for the whole back office (pure — usable on client + server).
 * All day boundaries are Asia/Bangkok (UTC+7, no DST).
 */
export type DatePreset = "today" | "yesterday" | "7d" | "30d" | "thisMonth" | "lastMonth" | "custom";
export type Granularity = "day" | "week" | "month";

export type RangeInput = {
  preset?: DatePreset | string | null;
  from?: string | null;
  to?: string | null;
};

export type ResolvedRange = {
  preset: DatePreset;
  /** Inclusive first day, YYYY-MM-DD (Bangkok). */
  fromDate: string;
  /** Inclusive last day, YYYY-MM-DD (Bangkok). */
  toDate: string;
  /** Inclusive lower bound as ISO instant. */
  fromIso: string;
  /** EXCLUSIVE upper bound as ISO instant (midnight after `toDate`). */
  toIso: string;
  days: number;
  label: string;
};

export const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "วันนี้" },
  { id: "yesterday", label: "เมื่อวาน" },
  { id: "7d", label: "7 วัน" },
  { id: "30d", label: "30 วัน" },
  { id: "thisMonth", label: "เดือนนี้" },
  { id: "lastMonth", label: "เดือนก่อน" },
  { id: "custom", label: "กำหนดเอง" },
];

export const GRANULARITIES: { id: Granularity; label: string }[] = [
  { id: "day", label: "รายวัน" },
  { id: "week", label: "รายสัปดาห์" },
  { id: "month", label: "รายเดือน" },
];

const DAY_MS = 86_400_000;
const MAX_DAYS = 400;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PRESET_IDS = new Set<string>(DATE_PRESETS.map((p) => p.id));

const bkkDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Bangkok calendar date (YYYY-MM-DD) for an instant. */
export function bangkokDate(d: Date | string | number = new Date()): string {
  return bkkDateFmt.format(d instanceof Date ? d : new Date(d));
}

function dayStartMs(date: string): number {
  return Date.parse(`${date}T00:00:00+07:00`);
}

/** Add whole days to a YYYY-MM-DD string. */
export function addDays(date: string, n: number): string {
  const ms = Date.parse(`${date}T00:00:00Z`) + n * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

function isValidDate(s: unknown): s is string {
  return typeof s === "string" && ISO_DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** "10 ธ.ค." style short Thai date. */
export function thaiShortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${TH_MONTHS[(m || 1) - 1]}`;
}

export function thaiMonthLabel(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return `${TH_MONTHS[(m || 1) - 1]} ${String((y || 2026) + 543).slice(-2)}`;
}

export function normalizePreset(p: unknown): DatePreset {
  return typeof p === "string" && PRESET_IDS.has(p) ? (p as DatePreset) : "today";
}

export function normalizeGranularity(g: unknown): Granularity {
  return g === "week" || g === "month" ? g : "day";
}

/** Resolve a preset (or custom from/to) into concrete Bangkok-day bounds. */
export function resolveRange(input: RangeInput = {}, now: Date = new Date()): ResolvedRange {
  const preset = normalizePreset(input.preset);
  const today = bangkokDate(now);
  let fromDate = today;
  let toDate = today;
  switch (preset) {
    case "yesterday":
      fromDate = toDate = addDays(today, -1);
      break;
    case "7d":
      fromDate = addDays(today, -6);
      break;
    case "30d":
      fromDate = addDays(today, -29);
      break;
    case "thisMonth":
      fromDate = `${today.slice(0, 7)}-01`;
      break;
    case "lastMonth": {
      const firstThis = `${today.slice(0, 7)}-01`;
      toDate = addDays(firstThis, -1);
      fromDate = `${toDate.slice(0, 7)}-01`;
      break;
    }
    case "custom": {
      const f = isValidDate(input.from) ? input.from : today;
      const t = isValidDate(input.to) ? input.to : f;
      fromDate = f <= t ? f : t;
      toDate = f <= t ? t : f;
      if (toDate > today) toDate = today < fromDate ? fromDate : today;
      break;
    }
    default:
      break;
  }
  let days = Math.round((dayStartMs(toDate) - dayStartMs(fromDate)) / DAY_MS) + 1;
  if (days > MAX_DAYS) {
    fromDate = addDays(toDate, -(MAX_DAYS - 1));
    days = MAX_DAYS;
  }
  const presetLabel = DATE_PRESETS.find((p) => p.id === preset)?.label ?? "";
  const span = fromDate === toDate ? thaiShortDate(fromDate) : `${thaiShortDate(fromDate)} – ${thaiShortDate(toDate)}`;
  return {
    preset,
    fromDate,
    toDate,
    fromIso: new Date(dayStartMs(fromDate)).toISOString(),
    toIso: new Date(dayStartMs(addDays(toDate, 1))).toISOString(),
    days,
    label: preset === "custom" ? span : `${presetLabel} · ${span}`,
  };
}

/** Bucket key for a Bangkok date: day = itself, week = Monday, month = 1st. */
export function bucketKey(date: string, g: Granularity): string {
  if (g === "month") return `${date.slice(0, 7)}-01`;
  if (g === "week") {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sun
    return addDays(date, -((dow + 6) % 7));
  }
  return date;
}

export function bucketLabel(key: string, g: Granularity): string {
  if (g === "month") return thaiMonthLabel(key);
  if (g === "week") return `สัปดาห์ ${thaiShortDate(key)}`;
  return thaiShortDate(key);
}

/** Ordered list of bucket keys covering the range. */
export function listBuckets(r: Pick<ResolvedRange, "fromDate" | "toDate">, g: Granularity): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (let d = r.fromDate; d <= r.toDate; d = addDays(d, 1)) {
    const k = bucketKey(d, g);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
    if (out.length > MAX_DAYS) break;
  }
  return out;
}

/** Group dated values into buckets (missing buckets filled with zeros). */
export function bucketize<K extends string>(
  r: Pick<ResolvedRange, "fromDate" | "toDate">,
  g: Granularity,
  rows: ({ date: string } & Record<K, number>)[],
  fields: K[],
): ({ key: string; label: string } & Record<K, number>)[] {
  const keys = listBuckets(r, g);
  const acc = new Map<string, Record<K, number>>();
  for (const k of keys) acc.set(k, Object.fromEntries(fields.map((f) => [f, 0])) as Record<K, number>);
  for (const row of rows) {
    const k = bucketKey(row.date.slice(0, 10), g);
    const slot = acc.get(k);
    if (!slot) continue;
    for (const f of fields) slot[f] += Number(row[f]) || 0;
  }
  return keys.map((k) => ({ key: k, label: bucketLabel(k, g), ...(acc.get(k) as Record<K, number>) }));
}

/** Server-validator helper: sanitize untrusted range input. */
export function parseRangeInput(i: unknown): { preset: DatePreset; from: string | null; to: string | null } {
  const o = (i ?? {}) as Record<string, unknown>;
  return {
    preset: normalizePreset(o.preset),
    from: isValidDate(o.from) ? o.from : null,
    to: isValidDate(o.to) ? o.to : null,
  };
}
