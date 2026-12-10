/**
 * Pure analytics types and deterministic builders for:
 *  1. VIP Retention Radar (`computeVipRetentionRadar`)
 *  2. 7x24 Asia/Bangkok Peak Hour Heatmap (`buildPeakHeatmap`)
 *
 * Zero `@/` aliases or server/DB imports so this module executes identically under
 * Vite/TanStack Start and Node `--experimental-strip-types` unit tests.
 */
import { resolveMemberIdentity, STAMP_GOAL } from "./member-helpers.ts";

// ── VIP Retention Radar ──────────────────────────────────────────────────

export type VipRadarSegment = "ready" | "almost" | "at_risk" | "active";

export type VipRadarMember = {
  userId: string;
  displayName: string;
  nickname: string | null;
  phone: string | null;
  lookupKey: string;
  memberCode: string;
  kratomPoints: number;
  cannabisPoints: number;
  maxPoints: number;
  nearestKind: "kratom" | "cannabis";
  stampsToGoal: number;
  totalStamps: number;
  redeemCount: number;
  orderCount: number;
  totalSpend: number;
  lastStampAt: string | null;
  lastOrderAt: string | null;
  lastActivityAt: string | null;
  daysSinceLastVisit: number | null;
  segment: VipRadarSegment;
  isAtRisk: boolean;
};

export type VipRetentionRadarData = {
  inactiveDaysThreshold: number;
  summary: {
    totalMembers: number;
    readyCount: number;
    almostCount: number;
    atRiskCount: number;
    nearlyCloseRevenueEst: number;
  };
  members: VipRadarMember[];
  generatedAt: string;
};

export type RawVipMemberInput = {
  userId: string;
  memberCode?: string | null;
  rawName?: string | null;
  rawEmail?: string | null;
  quickPhone?: string | null;
  kratomPoints: number;
  cannabisPoints: number;
  totalStamps: number;
  redeemCount: number;
  orderCount: number;
  totalSpend: number;
  lastStampAt: string | null;
  lastOrderAt: string | null;
  /** Optional precomputed Bangkok calendar days since last activity. */
  daysSinceLastVisit?: number | null;
};

/** Estimated revenue per earned stamp (1 bottle ฿50 / 1 cannabis bag ฿60–100 → avg ≈ ฿60). */
export const THB_PER_STAMP = 60;

/** Asia/Bangkok is permanently UTC+7 with no daylight saving time. */
const BKK_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

export function clampInactiveDays(raw?: unknown): number {
  if (raw === undefined || raw === null || raw === "") return 14;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 14;
  return Math.min(60, Math.max(7, Math.floor(n)));
}

function parsePgTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const iso = (trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T")).replace(/([+-]\d{2})$/, "$1:00");
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/** Sanitizes arbitrary numeric input to a finite non-negative integer (`0` for NaN/Infinity/negative/invalid). */
function sanitizeNonNegInt(raw: unknown): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  return 0;
}

function toFiniteInt(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.floor(raw) : Number.NaN;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return Number.NaN;
    const n = Number(trimmed);
    return Number.isFinite(n) ? Math.floor(n) : Number.NaN;
  }
  return Number.NaN;
}

function sanitizeStampPoints(raw: unknown): number {
  return Math.min(STAMP_GOAL, sanitizeNonNegInt(raw));
}

/** Integer Asia/Bangkok calendar day difference between `nowMs` and `isoTimestamp`. */
export function computeBangkokDaysSince(isoTimestamp: string | null | undefined, nowMs: number): number | null {
  const tsMs = parsePgTimestampMs(isoTimestamp);
  if (tsMs === null || !Number.isFinite(nowMs)) return null;
  const nowBkkDay = Math.floor((nowMs + BKK_OFFSET_MS) / DAY_MS);
  const tsBkkDay = Math.floor((tsMs + BKK_OFFSET_MS) / DAY_MS);
  return Math.max(0, nowBkkDay - tsBkkDay);
}

const SEGMENT_RANK: Record<VipRadarSegment, number> = {
  ready: 0,
  almost: 1,
  at_risk: 2,
  active: 3,
};

export function computeVipRetentionRadar(
  rows: RawVipMemberInput[],
  inactiveDays?: number,
  nowMs = Date.now(),
): VipRetentionRadarData {
  const threshold = clampInactiveDays(inactiveDays);
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();

  const members: VipRadarMember[] = rows.map((row) => {
    const identity = resolveMemberIdentity({
      userId: row.userId,
      rawName: row.rawName,
      rawEmail: row.rawEmail,
      quickPhone: row.quickPhone,
      memberCode: row.memberCode,
    });

    const kratomPoints = sanitizeStampPoints(row.kratomPoints);
    const cannabisPoints = sanitizeStampPoints(row.cannabisPoints);
    const maxPoints = Math.max(kratomPoints, cannabisPoints);
    const nearestKind: "kratom" | "cannabis" = kratomPoints >= cannabisPoints ? "kratom" : "cannabis";
    const stampsToGoal = Math.max(0, STAMP_GOAL - maxPoints);

    const totalStamps = sanitizeNonNegInt(row.totalStamps);
    const redeemCount = sanitizeNonNegInt(row.redeemCount);
    const orderCount = sanitizeNonNegInt(row.orderCount);
    const totalSpend = sanitizeNonNegInt(row.totalSpend);

    const stampMs = parsePgTimestampMs(row.lastStampAt);
    const orderMs = parsePgTimestampMs(row.lastOrderAt);
    let lastActivityAt: string | null = null;
    if (stampMs !== null && orderMs !== null) {
      lastActivityAt = stampMs >= orderMs ? row.lastStampAt : row.lastOrderAt;
    } else if (stampMs !== null) {
      lastActivityAt = row.lastStampAt;
    } else if (orderMs !== null) {
      lastActivityAt = row.lastOrderAt;
    }

    const daysSinceLastVisit =
      typeof row.daysSinceLastVisit === "number" && Number.isFinite(row.daysSinceLastVisit)
        ? Math.max(0, Math.floor(row.daysSinceLastVisit))
        : computeBangkokDaysSince(lastActivityAt, safeNowMs);

    const ready = kratomPoints >= STAMP_GOAL || cannabisPoints >= STAMP_GOAL;
    const almost = !ready && maxPoints >= 7;
    const isValuedVip = maxPoints >= 5 || totalStamps >= 5 || totalSpend >= 500 || redeemCount >= 1;
    const isAtRisk = !ready && daysSinceLastVisit !== null && daysSinceLastVisit >= threshold && isValuedVip;

    const segment: VipRadarSegment = ready ? "ready" : almost ? "almost" : isAtRisk ? "at_risk" : "active";

    return {
      userId: row.userId,
      displayName: identity.displayName,
      nickname: identity.nickname,
      phone: identity.phone,
      lookupKey: identity.lookupKey,
      memberCode: (row.memberCode ?? "").trim() || identity.qrKey,
      kratomPoints,
      cannabisPoints,
      maxPoints,
      nearestKind,
      stampsToGoal,
      totalStamps,
      redeemCount,
      orderCount,
      totalSpend,
      lastStampAt: row.lastStampAt ?? null,
      lastOrderAt: row.lastOrderAt ?? null,
      lastActivityAt,
      daysSinceLastVisit,
      segment,
      isAtRisk,
    };
  });

  members.sort((a, b) => {
    const segDiff = SEGMENT_RANK[a.segment] - SEGMENT_RANK[b.segment];
    if (segDiff !== 0) return segDiff;

    if (a.segment === "ready") {
      return (
        b.totalSpend - a.totalSpend ||
        b.totalStamps - a.totalStamps ||
        (b.daysSinceLastVisit ?? -1) - (a.daysSinceLastVisit ?? -1) ||
        a.userId.localeCompare(b.userId)
      );
    }

    if (a.segment === "almost") {
      return (
        a.stampsToGoal - b.stampsToGoal ||
        (b.daysSinceLastVisit ?? -1) - (a.daysSinceLastVisit ?? -1) ||
        b.totalSpend - a.totalSpend ||
        b.totalStamps - a.totalStamps ||
        a.userId.localeCompare(b.userId)
      );
    }

    if (a.segment === "at_risk") {
      return (
        b.maxPoints - a.maxPoints ||
        (b.daysSinceLastVisit ?? -1) - (a.daysSinceLastVisit ?? -1) ||
        b.totalSpend - a.totalSpend ||
        b.totalStamps - a.totalStamps ||
        a.userId.localeCompare(b.userId)
      );
    }

    return (
      b.maxPoints - a.maxPoints ||
      b.totalStamps - a.totalStamps ||
      b.totalSpend - a.totalSpend ||
      a.userId.localeCompare(b.userId)
    );
  });

  let readyCount = 0;
  let almostCount = 0;
  let atRiskCount = 0;
  let nearlyCloseRevenueEst = 0;

  for (const m of members) {
    if (m.segment === "ready") readyCount++;
    if (m.segment === "almost") {
      almostCount++;
      nearlyCloseRevenueEst += m.stampsToGoal * THB_PER_STAMP;
    }
    if (m.isAtRisk) atRiskCount++;
  }

  return {
    inactiveDaysThreshold: threshold,
    summary: {
      totalMembers: members.length,
      readyCount,
      almostCount,
      atRiskCount,
      nearlyCloseRevenueEst,
    },
    members,
    generatedAt: new Date(safeNowMs).toISOString(),
  };
}

// ── Peak Hour Heatmap (7x24 Asia/Bangkok) ────────────────────────────────

export type HeatmapRange = "7d" | "30d" | "90d" | "all";
export type HeatmapMetric = "revenue" | "orders" | "stamps";

export type HeatmapCell = {
  /** 0 = จันทร์ (Mon) .. 6 = อาทิตย์ (Sun) via ISO DOW - 1 in Asia/Bangkok */
  dow: number;
  /** 0..23 hour in Asia/Bangkok (UTC+7) */
  hour: number;
  orders: number;
  revenue: number;
  stamps: number;
};

export type PeakWindowInsight = {
  dow: number;
  dowLabel: string;
  hour: number;
  hourLabel: string;
  orders: number;
  revenue: number;
  stamps: number;
};

export type HeatmapDaypartId = "late_night" | "morning" | "afternoon" | "evening";

export type HeatmapDaypart = {
  id: HeatmapDaypartId;
  label: string;
  hours: string;
  orders: number;
  revenue: number;
  stamps: number;
};

export type PeakHeatmapData = {
  range: HeatmapRange;
  timezone: "Asia/Bangkok";
  cells: HeatmapCell[];
  hourlyTotals: { hour: number; orders: number; revenue: number; stamps: number }[];
  weekdayTotals: { dow: number; label: string; orders: number; revenue: number; stamps: number }[];
  dayparts: HeatmapDaypart[];
  topRevenueSlots: PeakWindowInsight[];
  topOrderSlots: PeakWindowInsight[];
  topStampSlots: PeakWindowInsight[];
  totals: {
    orders: number;
    revenue: number;
    stamps: number;
    activeSlots: number;
    avgOrder: number;
  };
  generatedAt: string;
};

export type RawHeatmapOrderBucket = {
  dow: number;
  hour: number;
  orders: number;
  revenue: number;
};

export type RawHeatmapStampBucket = {
  dow: number;
  hour: number;
  stamps: number;
};

export const WEEKDAY_LABELS_TH: readonly string[] = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."] as const;

export function normalizeHeatmapRange(raw?: unknown): HeatmapRange {
  if (raw === "7d" || raw === "30d" || raw === "90d" || raw === "all") return raw;
  return "30d";
}

export function formatHourWindow(hour: number): string {
  const h = Number.isFinite(hour) ? Math.max(0, Math.min(23, Math.floor(hour))) : 0;
  const next = (h + 1) % 24;
  return `${String(h).padStart(2, "0")}:00–${String(next).padStart(2, "0")}:00`;
}

function toPeakInsight(cell: HeatmapCell): PeakWindowInsight {
  return {
    dow: cell.dow,
    dowLabel: WEEKDAY_LABELS_TH[cell.dow] ?? "",
    hour: cell.hour,
    hourLabel: formatHourWindow(cell.hour),
    orders: cell.orders,
    revenue: cell.revenue,
    stamps: cell.stamps,
  };
}

export function buildPeakHeatmap(
  range: HeatmapRange,
  orderBuckets: RawHeatmapOrderBucket[],
  stampBuckets: RawHeatmapStampBucket[],
  generatedAt = new Date().toISOString(),
): PeakHeatmapData {
  // 168 deterministic cells: dow 0..6 (Mon..Sun) x hour 0..23
  const cells: HeatmapCell[] = [];
  for (let dow = 0; dow < 7; dow++) {
    for (let hour = 0; hour < 24; hour++) {
      cells.push({ dow, hour, orders: 0, revenue: 0, stamps: 0 });
    }
  }

  for (const b of orderBuckets) {
    if (!b) continue;
    const dow = toFiniteInt(b.dow);
    const hour = toFiniteInt(b.hour);
    if (!Number.isFinite(dow) || !Number.isFinite(hour) || dow < 0 || dow > 6 || hour < 0 || hour > 23) continue;
    const cell = cells[dow * 24 + hour];
    cell.orders += sanitizeNonNegInt(b.orders);
    cell.revenue += sanitizeNonNegInt(b.revenue);
  }

  for (const b of stampBuckets) {
    if (!b) continue;
    const dow = toFiniteInt(b.dow);
    const hour = toFiniteInt(b.hour);
    if (!Number.isFinite(dow) || !Number.isFinite(hour) || dow < 0 || dow > 6 || hour < 0 || hour > 23) continue;
    const cell = cells[dow * 24 + hour];
    cell.stamps += sanitizeNonNegInt(b.stamps);
  }

  const hourlyTotals = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    orders: 0,
    revenue: 0,
    stamps: 0,
  }));

  const weekdayTotals = Array.from({ length: 7 }, (_, dow) => ({
    dow,
    label: WEEKDAY_LABELS_TH[dow],
    orders: 0,
    revenue: 0,
    stamps: 0,
  }));

  const dayparts: HeatmapDaypart[] = [
    { id: "late_night", label: "ดึก–โต้รุ่ง", hours: "00:00–05:59", orders: 0, revenue: 0, stamps: 0 },
    { id: "morning", label: "เช้า", hours: "06:00–11:59", orders: 0, revenue: 0, stamps: 0 },
    { id: "afternoon", label: "บ่าย", hours: "12:00–17:59", orders: 0, revenue: 0, stamps: 0 },
    { id: "evening", label: "ค่ำ–พีค", hours: "18:00–23:59", orders: 0, revenue: 0, stamps: 0 },
  ];

  let totalOrders = 0;
  let totalRevenue = 0;
  let totalStamps = 0;
  let activeSlots = 0;

  for (const c of cells) {
    hourlyTotals[c.hour].orders += c.orders;
    hourlyTotals[c.hour].revenue += c.revenue;
    hourlyTotals[c.hour].stamps += c.stamps;

    weekdayTotals[c.dow].orders += c.orders;
    weekdayTotals[c.dow].revenue += c.revenue;
    weekdayTotals[c.dow].stamps += c.stamps;

    const dpIdx = Math.floor(c.hour / 6); // 0=late_night, 1=morning, 2=afternoon, 3=evening
    dayparts[dpIdx].orders += c.orders;
    dayparts[dpIdx].revenue += c.revenue;
    dayparts[dpIdx].stamps += c.stamps;

    totalOrders += c.orders;
    totalRevenue += c.revenue;
    totalStamps += c.stamps;
    if (c.orders > 0 || c.revenue > 0 || c.stamps > 0) activeSlots++;
  }

  const topRevenueSlots = cells
    .filter((c) => c.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.orders - a.orders || b.stamps - a.stamps || a.dow - b.dow || a.hour - b.hour)
    .slice(0, 3)
    .map(toPeakInsight);

  const topOrderSlots = cells
    .filter((c) => c.orders > 0)
    .sort((a, b) => b.orders - a.orders || b.revenue - a.revenue || b.stamps - a.stamps || a.dow - b.dow || a.hour - b.hour)
    .slice(0, 3)
    .map(toPeakInsight);

  const topStampSlots = cells
    .filter((c) => c.stamps > 0)
    .sort((a, b) => b.stamps - a.stamps || b.revenue - a.revenue || b.orders - a.orders || a.dow - b.dow || a.hour - b.hour)
    .slice(0, 3)
    .map(toPeakInsight);

  return {
    range: normalizeHeatmapRange(range),
    timezone: "Asia/Bangkok",
    cells,
    hourlyTotals,
    weekdayTotals,
    dayparts,
    topRevenueSlots,
    topOrderSlots,
    topStampSlots,
    totals: {
      orders: totalOrders,
      revenue: totalRevenue,
      stamps: totalStamps,
      activeSlots,
      avgOrder: totalOrders > 0 && Number.isFinite(totalRevenue / totalOrders) ? Math.round(totalRevenue / totalOrders) : 0,
    },
    generatedAt,
  };
}
