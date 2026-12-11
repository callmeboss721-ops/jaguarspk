import { test } from "node:test";
import assert from "node:assert/strict";
import { bucketKey, bucketize, listBuckets, parseRangeInput, resolveRange } from "./date-range.ts";

// 2026-12-10 12:00 Bangkok (05:00Z) — a Thursday
const NOW = new Date("2026-12-10T05:00:00Z");

test("today / yesterday resolve to Bangkok midnights", () => {
  const t = resolveRange({ preset: "today" }, NOW);
  assert.equal(t.fromDate, "2026-12-10");
  assert.equal(t.fromIso, "2026-12-09T17:00:00.000Z");
  assert.equal(t.toIso, "2026-12-10T17:00:00.000Z");
  assert.equal(t.days, 1);
  const y = resolveRange({ preset: "yesterday" }, NOW);
  assert.equal(y.fromDate, "2026-12-09");
  assert.equal(y.toDate, "2026-12-09");
});

test("late-night UTC still counts as the next Bangkok day", () => {
  const r = resolveRange({ preset: "today" }, new Date("2026-12-10T18:30:00Z"));
  assert.equal(r.fromDate, "2026-12-11");
});

test("7d / 30d / months", () => {
  assert.equal(resolveRange({ preset: "7d" }, NOW).fromDate, "2026-12-04");
  assert.equal(resolveRange({ preset: "30d" }, NOW).days, 30);
  const tm = resolveRange({ preset: "thisMonth" }, NOW);
  assert.equal(tm.fromDate, "2026-12-01");
  assert.equal(tm.toDate, "2026-12-10");
  const lm = resolveRange({ preset: "lastMonth" }, NOW);
  assert.equal(lm.fromDate, "2026-11-01");
  assert.equal(lm.toDate, "2026-11-30");
});

test("custom range swaps reversed dates and clamps the future", () => {
  const r = resolveRange({ preset: "custom", from: "2026-12-08", to: "2026-12-01" }, NOW);
  assert.equal(r.fromDate, "2026-12-01");
  assert.equal(r.toDate, "2026-12-08");
  const f = resolveRange({ preset: "custom", from: "2026-12-05", to: "2027-01-30" }, NOW);
  assert.equal(f.toDate, "2026-12-10");
});

test("bad input falls back safely", () => {
  assert.deepEqual(parseRangeInput({ preset: "evil", from: "x", to: "2026-01-01" }), {
    preset: "today",
    from: null,
    to: "2026-01-01",
  });
});

test("week buckets start on Monday, month buckets on the 1st", () => {
  assert.equal(bucketKey("2026-12-10", "week"), "2026-12-07");
  assert.equal(bucketKey("2026-12-07", "week"), "2026-12-07");
  assert.equal(bucketKey("2026-12-06", "week"), "2026-11-30");
  assert.equal(bucketKey("2026-12-10", "month"), "2026-12-01");
  const r = resolveRange({ preset: "30d" }, NOW);
  assert.equal(listBuckets(r, "day").length, 30);
  assert.equal(listBuckets(r, "month").length, 2);
});

test("bucketize sums values and fills gaps", () => {
  const r = resolveRange({ preset: "7d" }, NOW);
  const out = bucketize(r, "day", [
    { date: "2026-12-04", income: 100, expense: 10 },
    { date: "2026-12-04", income: 50, expense: 0 },
    { date: "2026-12-10", income: 5, expense: 1 },
  ], ["income", "expense"]);
  assert.equal(out.length, 7);
  assert.equal(out[0].income, 150);
  assert.equal(out[3].income, 0);
  assert.equal(out[6].expense, 1);
});
