import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildPeakHeatmap,
  clampInactiveDays,
  computeBangkokDaysSince,
  computeVipRetentionRadar,
  formatHourWindow,
  normalizeHeatmapRange,
  THB_PER_STAMP,
  WEEKDAY_LABELS_TH,
  type RawVipMemberInput,
} from "./analytics-helpers.ts";

describe("VIP Retention Radar analytics", () => {
  const NOW_MS = Date.parse("2026-12-06T12:00:00Z"); // 2026-12-06 19:00 Asia/Bangkok

  it("clamps inactiveDays to 7..60 with default 14", () => {
    assert.equal(clampInactiveDays(undefined), 14);
    assert.equal(clampInactiveDays(null), 14);
    assert.equal(clampInactiveDays(""), 14);
    assert.equal(clampInactiveDays(Number.NaN), 14);
    assert.equal(clampInactiveDays(3), 7);
    assert.equal(clampInactiveDays(7), 7);
    assert.equal(clampInactiveDays(30), 30);
    assert.equal(clampInactiveDays(120), 60);
  });

  it("computes Asia/Bangkok calendar day differences accurately across UTC midnight", () => {
    // 2026-12-05T18:00:00Z is 2026-12-06 01:00 BKK (same Bangkok date as NOW_MS -> 0 days)
    assert.equal(computeBangkokDaysSince("2026-12-05 18:00:00+00", NOW_MS), 0);
    // 2026-12-05T16:30:00Z is 2026-12-05 23:30 BKK (1 Bangkok day before NOW_MS)
    assert.equal(computeBangkokDaysSince("2026-12-05T16:30:00Z", NOW_MS), 1);
    assert.equal(computeBangkokDaysSince(null, NOW_MS), null);
  });

  it("handles empty member lists cleanly with zero counts and zero estimated revenue", () => {
    const res = computeVipRetentionRadar([], 14, NOW_MS);
    assert.equal(res.inactiveDaysThreshold, 14);
    assert.deepEqual(res.summary, {
      totalMembers: 0,
      readyCount: 0,
      almostCount: 0,
      atRiskCount: 0,
      nearlyCloseRevenueEst: 0,
    });
    assert.deepEqual(res.members, []);
  });

  it("segments ready (10/10), almost (7-9), lapsed dual almost+atRisk, at_risk, and active members with exact summary math", () => {
    const rows: RawVipMemberInput[] = [
      // 1. Active low-activity member (should NOT be at_risk even after 30 days because below VIP value threshold)
      {
        userId: "u-low",
        rawName: "น้องใหม่",
        quickPhone: "0810000001",
        kratomPoints: 2,
        cannabisPoints: 0,
        totalStamps: 2,
        redeemCount: 0,
        orderCount: 1,
        totalSpend: 200,
        lastStampAt: "2026-11-01T10:00:00Z",
        lastOrderAt: null,
      },
      // 2. Pure at_risk VIP (maxPoints=6, 20 days silent)
      {
        userId: "u-risk",
        rawName: "พี่เก่ง",
        quickPhone: "0810000002",
        kratomPoints: 6,
        cannabisPoints: 1,
        totalStamps: 12,
        redeemCount: 1,
        orderCount: 5,
        totalSpend: 1200,
        lastStampAt: "2026-11-16T10:00:00Z",
        lastOrderAt: "2026-11-10T10:00:00Z",
      },
      // 3. Almost (8/10) AND lapsed 18 days -> segment="almost" AND isAtRisk=true!
      {
        userId: "u-almost-lapsed",
        rawName: "ต้น",
        quickPhone: "0810000003",
        kratomPoints: 3,
        cannabisPoints: 8,
        totalStamps: 8,
        redeemCount: 0,
        orderCount: 3,
        totalSpend: 800,
        lastStampAt: "2026-11-18T10:00:00Z",
        lastOrderAt: null,
      },
      // 4. Almost (9/10) active recently (2 days ago) -> segment="almost", isAtRisk=false
      {
        userId: "u-almost-hot",
        rawName: "บอส",
        quickPhone: "0810000004",
        kratomPoints: 9,
        cannabisPoints: 4,
        totalStamps: 9,
        redeemCount: 0,
        orderCount: 4,
        totalSpend: 900,
        lastStampAt: "2026-12-04T10:00:00Z",
        lastOrderAt: null,
      },
      // 5. Ready (10/10) -> segment="ready", isAtRisk=false even if inactive 25 days
      {
        userId: "u-ready",
        rawName: "เจ๊ฝน",
        quickPhone: "0810000005",
        kratomPoints: 10,
        cannabisPoints: 2,
        totalStamps: 20,
        redeemCount: 1,
        orderCount: 10,
        totalSpend: 2500,
        lastStampAt: "2026-11-11T10:00:00Z",
        lastOrderAt: null,
      },
    ];

    const res = computeVipRetentionRadar(rows, 14, NOW_MS);

    // Exact priority order: ready -> almost (9/10 before 8/10) -> at_risk -> active
    assert.deepEqual(
      res.members.map((m) => m.userId),
      ["u-ready", "u-almost-hot", "u-almost-lapsed", "u-risk", "u-low"],
    );

    const ready = res.members[0];
    assert.equal(ready.segment, "ready");
    assert.equal(ready.isAtRisk, false);
    assert.equal(ready.stampsToGoal, 0);
    assert.equal(ready.nearestKind, "kratom");

    const almostHot = res.members[1];
    assert.equal(almostHot.segment, "almost");
    assert.equal(almostHot.isAtRisk, false);
    assert.equal(almostHot.stampsToGoal, 1);

    const almostLapsed = res.members[2];
    assert.equal(almostLapsed.segment, "almost");
    assert.equal(almostLapsed.isAtRisk, true);
    assert.equal(almostLapsed.nearestKind, "cannabis");
    assert.equal(almostLapsed.stampsToGoal, 2);

    const risk = res.members[3];
    assert.equal(risk.segment, "at_risk");
    assert.equal(risk.isAtRisk, true);
    assert.equal(risk.lastActivityAt, "2026-11-16T10:00:00Z");

    const low = res.members[4];
    assert.equal(low.segment, "active");
    assert.equal(low.isAtRisk, false);

    // Summary: almost members need 1 + 2 = 3 stamps -> 3 * THB_PER_STAMP (300)
    // atRiskCount counts BOTH u-almost-lapsed AND u-risk = 2
    assert.deepEqual(res.summary, {
      totalMembers: 5,
      readyCount: 1,
      almostCount: 2,
      atRiskCount: 2,
      nearlyCloseRevenueEst: 3 * THB_PER_STAMP,
    });
  });

  it("sanitizes NaN/Infinity/negative precomputed daysSinceLastVisit and numeric metrics without leaking non-finite values", () => {
    const res = computeVipRetentionRadar(
      [
        {
          userId: "u-nan-days",
          rawName: "ต้น",
          quickPhone: "0819990001",
          kratomPoints: Number.NaN,
          cannabisPoints: Number.POSITIVE_INFINITY,
          totalStamps: Number.POSITIVE_INFINITY,
          redeemCount: Number.NaN,
          orderCount: -5,
          totalSpend: Number.POSITIVE_INFINITY,
          lastStampAt: "2026-11-16T10:00:00Z", // 20 BKK days before NOW_MS
          lastOrderAt: null,
          daysSinceLastVisit: Number.NaN,
        },
        {
          userId: "u-inf-days",
          rawName: "ฝน",
          quickPhone: "0819990002",
          kratomPoints: 15, // clamped to 10
          cannabisPoints: -2, // clamped to 0
          totalStamps: 10,
          redeemCount: 1,
          orderCount: 2,
          totalSpend: 1000,
          lastStampAt: "2026-12-04T10:00:00Z", // 2 BKK days before NOW_MS
          lastOrderAt: null,
          daysSinceLastVisit: Number.POSITIVE_INFINITY,
        },
        {
          userId: "u-neg-days",
          rawName: "บอส",
          quickPhone: "0819990003",
          kratomPoints: 8,
          cannabisPoints: 0,
          totalStamps: 8,
          redeemCount: 0,
          orderCount: 1,
          totalSpend: 600,
          lastStampAt: "2026-12-01T10:00:00Z",
          lastOrderAt: null,
          daysSinceLastVisit: -5,
        },
      ],
      14,
      NOW_MS,
    );

    const byId = new Map(res.members.map((m) => [m.userId, m]));
    const nanRow = byId.get("u-nan-days")!;
    assert.equal(nanRow.daysSinceLastVisit, 20); // fell back to computeBangkokDaysSince
    assert.equal(nanRow.kratomPoints, 0);
    assert.equal(nanRow.cannabisPoints, 0);
    assert.equal(nanRow.totalStamps, 0);
    assert.equal(nanRow.redeemCount, 0);
    assert.equal(nanRow.orderCount, 0);
    assert.equal(nanRow.totalSpend, 0);

    const infRow = byId.get("u-inf-days")!;
    assert.equal(infRow.daysSinceLastVisit, 2); // fell back to computeBangkokDaysSince
    assert.equal(infRow.kratomPoints, 10);
    assert.equal(infRow.cannabisPoints, 0);

    const negRow = byId.get("u-neg-days")!;
    assert.equal(negRow.daysSinceLastVisit, 0);
  });
});

describe("Peak Hour Heatmap 7x24 Asia/Bangkok analytics", () => {
  it("normalizes range and formats 24-hour window labels including midnight wrap", () => {
    assert.equal(normalizeHeatmapRange("7d"), "7d");
    assert.equal(normalizeHeatmapRange("30d"), "30d");
    assert.equal(normalizeHeatmapRange("90d"), "90d");
    assert.equal(normalizeHeatmapRange("all"), "all");
    assert.equal(normalizeHeatmapRange("invalid"), "30d");
    assert.equal(normalizeHeatmapRange(undefined), "30d");

    assert.equal(formatHourWindow(0), "00:00–01:00");
    assert.equal(formatHourWindow(22), "22:00–23:00");
    assert.equal(formatHourWindow(23), "23:00–00:00");
    assert.equal(formatHourWindow(Number.NaN), "00:00–01:00");
    assert.equal(formatHourWindow(Number.POSITIVE_INFINITY), "00:00–01:00");
    assert.equal(formatHourWindow(Number.NEGATIVE_INFINITY), "00:00–01:00");
    assert.equal(formatHourWindow(-5), "00:00–01:00");
    assert.equal(formatHourWindow(30), "23:00–00:00");
  });

  it("zero-fills 168 deterministic cells, 24 hourly, 7 weekday, 4 chronological dayparts on empty data", () => {
    const res = buildPeakHeatmap("30d", [], [], "2026-12-06T00:00:00.000Z");
    assert.equal(res.range, "30d");
    assert.equal(res.timezone, "Asia/Bangkok");
    assert.equal(res.cells.length, 168);
    assert.equal(res.hourlyTotals.length, 24);
    assert.equal(res.weekdayTotals.length, 7);
    assert.deepEqual(
      res.weekdayTotals.map((w) => w.label),
      [...WEEKDAY_LABELS_TH],
    );
    assert.deepEqual(
      res.dayparts.map((d) => d.id),
      ["late_night", "morning", "afternoon", "evening"],
    );
    assert.deepEqual(res.topRevenueSlots, []);
    assert.deepEqual(res.topOrderSlots, []);
    assert.deepEqual(res.topStampSlots, []);
    assert.deepEqual(res.totals, {
      orders: 0,
      revenue: 0,
      stamps: 0,
      activeSlots: 0,
      avgOrder: 0,
    });
  });

  it("aggregates cells, dayparts, top 3 golden windows, and ignores out-of-range buckets", () => {
    const res = buildPeakHeatmap(
      "7d",
      [
        { dow: 4, hour: 22, orders: 10, revenue: 1850 }, // Fri 22:00 (evening)
        { dow: 5, hour: 1, orders: 12, revenue: 1600 }, // Sat 01:00 (late_night)
        { dow: 6, hour: 14, orders: 5, revenue: 900 }, // Sun 14:00 (afternoon)
        { dow: 0, hour: 8, orders: 2, revenue: 250 }, // Mon 08:00 (morning)
        { dow: 9, hour: 12, orders: 99, revenue: 9999 }, // invalid dow ignored
        { dow: 1, hour: 25, orders: 99, revenue: 9999 }, // invalid hour ignored
      ],
      [
        { dow: 5, hour: 1, stamps: 15 },
        { dow: 4, hour: 22, stamps: 9 },
        { dow: 2, hour: 20, stamps: 4 }, // stamp-only active slot
      ],
      "2026-12-06T00:00:00.000Z",
    );

    assert.equal(res.cells[4 * 24 + 22].revenue, 1850);
    assert.equal(res.cells[4 * 24 + 22].stamps, 9);
    assert.equal(res.cells[5 * 24 + 1].orders, 12);
    assert.equal(res.cells[5 * 24 + 1].stamps, 15);

    // Totals & avgOrder rounding: 4600 / 29 = 158.62 -> 159
    assert.deepEqual(res.totals, {
      orders: 29,
      revenue: 4600,
      stamps: 28,
      activeSlots: 5,
      avgOrder: Math.round(4600 / 29),
    });

    // Dayparts sum must exactly match overall totals across all 24 hours
    const dpOrders = res.dayparts.reduce((s, d) => s + d.orders, 0);
    const dpRev = res.dayparts.reduce((s, d) => s + d.revenue, 0);
    const dpStamps = res.dayparts.reduce((s, d) => s + d.stamps, 0);
    assert.equal(dpOrders, res.totals.orders);
    assert.equal(dpRev, res.totals.revenue);
    assert.equal(dpStamps, res.totals.stamps);

    // Top 3 Revenue slots
    assert.equal(res.topRevenueSlots.length, 3);
    assert.deepEqual(
      res.topRevenueSlots.map((s) => `${s.dowLabel} ${s.hourLabel}`),
      ["ศ. 22:00–23:00", "ส. 01:00–02:00", "อา. 14:00–15:00"],
    );

    // Top 3 Order slots (Sat 01:00 has 12 orders > Fri 22:00 with 10)
    assert.deepEqual(
      res.topOrderSlots.map((s) => `${s.dowLabel} ${s.hourLabel}`),
      ["ส. 01:00–02:00", "ศ. 22:00–23:00", "อา. 14:00–15:00"],
    );

    // Top 3 Stamp slots
    assert.deepEqual(
      res.topStampSlots.map((s) => `${s.dowLabel} ${s.hourLabel}`),
      ["ส. 01:00–02:00", "ศ. 22:00–23:00", "พ. 20:00–21:00"],
    );
  });

  it("ignores NaN/Infinity dow/hour buckets and sanitizes Infinity/NaN/negative counts without crashing or poisoning totals", () => {
    const res = buildPeakHeatmap(
      "30d",
      [
        { dow: Number.NaN, hour: 12, orders: 5, revenue: 500 },
        { dow: 2, hour: Number.NaN, orders: 5, revenue: 500 },
        { dow: Number.POSITIVE_INFINITY, hour: 12, orders: 5, revenue: 500 },
        { dow: 1, hour: 12, orders: Number.POSITIVE_INFINITY, revenue: Number.POSITIVE_INFINITY },
        { dow: 1, hour: 13, orders: Number.NaN, revenue: -400 },
        { dow: 3, hour: 20, orders: 4, revenue: 800 },
      ],
      [
        { dow: Number.NaN, hour: 10, stamps: 9 },
        { dow: 1, hour: Number.NaN, stamps: 9 },
        { dow: 1, hour: 12, stamps: Number.POSITIVE_INFINITY },
        { dow: 1, hour: 13, stamps: -10 },
        { dow: 3, hour: 20, stamps: 6 },
      ],
      "2026-12-06T00:00:00.000Z",
    );

    assert.equal(res.cells.length, 168);
    assert.deepEqual(res.totals, {
      orders: 4,
      revenue: 800,
      stamps: 6,
      activeSlots: 1,
      avgOrder: 200,
    });
    assert.equal(Number.isFinite(res.totals.orders), true);
    assert.equal(Number.isFinite(res.totals.revenue), true);
    assert.equal(Number.isFinite(res.totals.stamps), true);
    assert.equal(Number.isFinite(res.totals.avgOrder), true);
  });
});
