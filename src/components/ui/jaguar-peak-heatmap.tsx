import { useEffect, useMemo, useState } from "react";
import { Clock, RefreshCw } from "lucide-react";
import { formatHourWindow, WEEKDAY_LABELS_TH } from "@/lib/analytics-helpers";
import {
  staffPeakHourHeatmap,
  type HeatmapCell,
  type HeatmapMetric,
  type HeatmapRange,
  type PeakHeatmapData,
  type PeakWindowInsight,
} from "@/lib/ops-api";
import { playSfx } from "@/lib/sfx";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";

export interface JaguarPeakHeatmapProps {
  token: string;
}

type SelectedSlot = {
  dow: number;
  startHour: number;
  span: 1 | 2;
};

const METRIC_OPTIONS: { id: HeatmapMetric; label: string }[] = [
  { id: "revenue", label: "ยอดขาย (฿)" },
  { id: "orders", label: "จำนวนบิล" },
  { id: "stamps", label: "ปั๊มแต้ม" },
];

const RANGE_OPTIONS: { id: HeatmapRange; label: string }[] = [
  { id: "7d", label: "7 วัน" },
  { id: "30d", label: "30 วัน" },
  { id: "90d", label: "90 วัน" },
  { id: "all", label: "ทั้งหมด" },
];

function metricValue(
  obj: { revenue: number; orders: number; stamps: number },
  metric: HeatmapMetric,
): number {
  if (metric === "revenue") return obj.revenue;
  if (metric === "orders") return obj.orders;
  return obj.stamps;
}

function formatMetricValue(val: number, metric: HeatmapMetric): string {
  const formatted = val.toLocaleString("th-TH");
  if (metric === "revenue") return `฿${formatted}`;
  if (metric === "orders") return `${formatted} บิล`;
  return `${formatted} แต้ม`;
}

function formatSlotWindow(startHour: number, span: 1 | 2): string {
  if (span === 1) return formatHourWindow(startHour);
  const s = String(startHour).padStart(2, "0");
  const e = String((startHour + 2) % 24).padStart(2, "0");
  return `${s}:00–${e}:00`;
}

function intensityLevel(val: number, maxVal: number): 0 | 1 | 2 | 3 | 4 {
  if (val <= 0 || maxVal <= 0) return 0;
  const ratio = Math.sqrt(val / maxVal);
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.78) return 3;
  return 4;
}

const HEAT_LEVEL_CLS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "border-[var(--fy-border)] bg-[var(--fy-muted)]/75 text-transparent",
  1: "border-emerald-400/50 bg-emerald-200/80 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-950/85 dark:text-emerald-200",
  2: "border-emerald-500/60 bg-emerald-500/75 text-white dark:border-emerald-400/55 dark:bg-emerald-700/80 dark:text-emerald-50",
  3: "border-amber-400/80 bg-gradient-to-br from-emerald-500 via-teal-500 to-amber-400 text-zinc-950",
  4: "border-amber-200 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-zinc-950 shadow-[0_0_10px_rgba(251,191,36,0.55)]",
};

function topSlotsForMetric(data: PeakHeatmapData | null, metric: HeatmapMetric): PeakWindowInsight[] {
  if (!data) return [];
  if (metric === "revenue") return data.topRevenueSlots;
  if (metric === "orders") return data.topOrderSlots;
  return data.topStampSlots;
}

export function JaguarPeakHeatmap({ token }: JaguarPeakHeatmapProps) {
  const [range, setRange] = useState<HeatmapRange>("30d");
  const [metric, setMetric] = useState<HeatmapMetric>("revenue");
  const [compact2h, setCompact2h] = useState(false);
  const [data, setData] = useState<PeakHeatmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [selected, setSelected] = useState<SelectedSlot | null>(null);

  // Switch cleanly to 2-hour buckets on narrow mobile screens (< 640px) after mount (SSR-safe).
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
      setCompact2h(true);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    void staffPeakHourHeatmap({ data: { token, range } })
      .then((res) => {
        if (cancelled) return;
        setData(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "โหลดกราฟช่วงเวลาทองไม่สำเร็จ");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, range, reloadNonce]);

  const topSlots = useMemo(() => topSlotsForMetric(data, metric), [data, metric]);

  // Auto-select #1 peak slot for active metric when data, metric, or grid mode changes.
  useEffect(() => {
    if (!data) return;
    const peak = topSlots[0];
    if (peak) {
      const span: 1 | 2 = compact2h ? 2 : 1;
      const startHour = compact2h ? Math.floor(peak.hour / 2) * 2 : peak.hour;
      setSelected({ dow: peak.dow, startHour, span });
    } else {
      setSelected({ dow: 4, startHour: compact2h ? 20 : 21, span: compact2h ? 2 : 1 });
    }
  }, [data, metric, compact2h, topSlots]);

  const activeMetricTotal = useMemo(() => {
    if (!data) return 0;
    return metricValue(data.totals, metric);
  }, [data, metric]);

  // Build row buckets (either 24 x 1h or 12 x 2h) and compute max cell value for sqrt ramp.
  const { rows, maxCellVal } = useMemo(() => {
    const cells = data?.cells ?? [];
    const span: 1 | 2 = compact2h ? 2 : 1;
    const colCount = compact2h ? 12 : 24;
    let maxVal = 0;

    const builtRows = Array.from({ length: 7 }, (_, dow) => {
      const buckets = Array.from({ length: colCount }, (_, colIdx) => {
        const startHour = colIdx * span;
        let orders = 0;
        let revenue = 0;
        let stamps = 0;
        for (let offset = 0; offset < span; offset++) {
          const cell: HeatmapCell | undefined = cells[dow * 24 + startHour + offset];
          if (cell) {
            orders += cell.orders;
            revenue += cell.revenue;
            stamps += cell.stamps;
          }
        }
        const val = metricValue({ orders, revenue, stamps }, metric);
        if (val > maxVal) maxVal = val;
        return { dow, startHour, span, orders, revenue, stamps, val };
      });
      return { dow, label: WEEKDAY_LABELS_TH[dow] ?? "", buckets };
    });

    return { rows: builtRows, maxCellVal: maxVal };
  }, [data, compact2h, metric]);

  // Resolve inspected cell statistics.
  const inspected = useMemo(() => {
    if (!data || !selected) return null;
    let orders = 0;
    let revenue = 0;
    let stamps = 0;
    for (let offset = 0; offset < selected.span; offset++) {
      const cell = data.cells[selected.dow * 24 + selected.startHour + offset];
      if (cell) {
        orders += cell.orders;
        revenue += cell.revenue;
        stamps += cell.stamps;
      }
    }
    const activeVal = metricValue({ orders, revenue, stamps }, metric);
    const sharePct =
      activeMetricTotal > 0 ? Math.round((activeVal / activeMetricTotal) * 1000) / 10 : 0;

    return {
      dowLabel: WEEKDAY_LABELS_TH[selected.dow] ?? "",
      windowLabel: formatSlotWindow(selected.startHour, selected.span),
      orders,
      revenue,
      stamps,
      sharePct,
    };
  }, [data, selected, metric, activeMetricTotal]);

  const maxDaypartVal = useMemo(() => {
    const list = data?.dayparts ?? [];
    return Math.max(1, ...list.map((d) => metricValue(d, metric)));
  }, [data, metric]);

  const peakBadge = useMemo(() => {
    if (loading && !data) return "กำลังโหลด...";
    const best = topSlots[0];
    if (!best) return "เวลาไทย (UTC+7)";
    return `พีคสุด ${best.dowLabel} ${best.hourLabel}`;
  }, [loading, data, topSlots]);

  const isEmpty = Boolean(data) && activeMetricTotal === 0;
  const isSparse =
    Boolean(data) && !isEmpty && (data?.totals.orders ?? 0) > 0 && (data?.totals.orders ?? 0) < 5;

  return (
    <section className="fy-card grid grid-cols-1 min-w-0 gap-3.5 p-4 sm:p-5" id="peak-hour-heatmap">
      <MedallionSectionHeader
        icon="/brand/v4/png/128/spark-bonus.png"
        title="กราฟช่วงเวลาทอง · 24 ชม."
        subtitle="JAGUAR SPK · สถิติรายชั่วโมง (เวลาไทย)"
        badge={peakBadge}
      />

      {/* Controls Row (all >= 44px touch targets) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Metric Selector */}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ตัวชี้วัดกราฟช่วงเวลาทอง">
          {METRIC_OPTIONS.map((opt) => {
            const on = metric === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={on}
                id={`heatmap-metric-${opt.id}`}
                onClick={() => {
                  playSfx("tap");
                  setMetric(opt.id);
                }}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition active:scale-95 ${
                  on
                    ? "border-amber-500 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Date Range + Density Toggle */}
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGE_OPTIONS.map((opt) => {
            const on = range === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                id={`heatmap-range-${opt.id}`}
                onClick={() => {
                  playSfx("tap");
                  setRange(opt.id);
                }}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition active:scale-95 ${
                  on
                    ? "border-amber-500 bg-amber-500/20 text-amber-800 dark:border-amber-400 dark:text-amber-200"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          <button
            type="button"
            id="heatmap-density-toggle"
            onClick={() => {
              playSfx("tap");
              setCompact2h((v) => !v);
            }}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 font-mono text-xs font-extrabold text-[var(--fy-fg)] transition hover:border-amber-400/60 active:scale-95"
          >
            <Clock size={13} className="text-amber-600 dark:text-amber-300" />
            {compact2h ? "2 ชม." : "24 ชม."}
          </button>
        </div>
      </div>

      {/* Sparse-data advisory */}
      {isSparse && !isEmpty && data && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-800 dark:text-amber-200">
          ข้อมูลเริ่มต้น ({data.totals.orders} บิล) — ยิ่งบันทึกยอดมาก กราฟยิ่งแม่นยำ
        </div>
      )}

      {/* Body: Error / Loading / Empty / Heatmap Matrix */}
      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/8 p-6 text-center">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">{error}</p>
          <button
            type="button"
            onClick={() => {
              playSfx("tap");
              setReloadNonce((n) => n + 1);
            }}
            className="fy-ghost-btn !min-h-[44px] !px-4 !text-xs"
          >
            <RefreshCw size={14} /> ลองโหลดใหม่
          </button>
        </div>
      ) : loading && !data ? (
        <div className="h-56 animate-pulse rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/70" />
      ) : (
        <>
          {/* Honest zero-intensity notice banner (keeps 7x24/7x12 grid, inspector, Top 3, and 4 Dayparts live with real 0 values) */}
          {isEmpty && (
            <div
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)]/40 px-4 py-3"
              id="heatmap-empty"
            >
              <div className="min-w-0">
                <p className="font-display text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                  ยังไม่มีข้อมูลช่วงเวลาขายในช่วงนี้
                </p>
                <p className="text-[11px] text-[var(--fy-fg-m)]">
                  ลองขยายช่วงเวลา หรือบันทึกยอดขายหน้าร้านและปั๊มแต้มเพื่อดูช่วงเวลาพีคจริงของร้าน
                </p>
              </div>
              {range !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setRange("all");
                  }}
                  className="fy-pill-btn !min-h-[44px] shrink-0 !px-4 !text-xs"
                >
                  ดูข้อมูลทั้งหมด
                </button>
              )}
            </div>
          )}

          {/* Selected Cell Inspector Bar (Mobile-friendly tap-to-inspect, never hover-only) */}
          {inspected && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-[#091f14]/10 via-[var(--fy-muted)]/70 to-amber-500/10 px-3.5 py-2.5 text-xs"
              id="heatmap-inspector"
              data-heatmap-inspector="1"
              aria-live="polite"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-gradient-to-r from-amber-400 to-yellow-400 px-2 py-0.5 font-mono text-xs font-black text-zinc-950">
                  {inspected.dowLabel} {inspected.windowLabel}
                </span>
                <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                  ยอดขาย ฿{inspected.revenue.toLocaleString("th-TH")}
                </span>
                <span className="text-[var(--fy-fg-m)]">·</span>
                <span className="font-mono font-bold text-[var(--fy-fg)]">
                  {inspected.orders.toLocaleString("th-TH")} บิล
                </span>
                <span className="text-[var(--fy-fg-m)]">·</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                  ปั๊ม {inspected.stamps.toLocaleString("th-TH")} แต้ม
                </span>
              </div>
              <span className="font-mono text-[11px] font-bold text-[var(--fy-fg-m)]">
                สัดส่วน {inspected.sharePct}% ของช่วงนี้
              </span>
            </div>
          )}

          {/* Semantic 7x24 / 7x12 CSS Grid inside horizontal scroll container */}
          <div className="min-w-0 overflow-x-auto pb-1">
            <div className={compact2h ? "grid grid-cols-1 min-w-[330px] gap-1" : "grid grid-cols-1 min-w-[660px] gap-1"}>
              {/* Hour Column Header */}
              <div
                className="grid items-center gap-1"
                style={{
                  gridTemplateColumns: compact2h
                    ? "38px repeat(12, minmax(22px, 1fr))"
                    : "42px repeat(24, minmax(22px, 1fr))",
                }}
              >
                <span className="sticky left-0 z-10 bg-[var(--fy-card)] pr-1 text-[10px] font-bold text-[var(--fy-fg-m)]">
                  วัน/ชม.
                </span>
                {Array.from({ length: compact2h ? 12 : 24 }, (_, idx) => {
                  const hr = compact2h ? idx * 2 : idx;
                  return (
                    <span
                      key={hr}
                      className="text-center font-mono text-[10px] font-bold text-[var(--fy-fg-m)]"
                    >
                      {String(hr).padStart(2, "0")}
                    </span>
                  );
                })}
              </div>

              {/* 7 Weekday Rows (Mon..Sun) */}
              {rows.map((row) => (
                <div
                  key={row.dow}
                  className="grid items-center gap-1"
                  style={{
                    gridTemplateColumns: compact2h
                      ? "38px repeat(12, minmax(22px, 1fr))"
                      : "42px repeat(24, minmax(22px, 1fr))",
                  }}
                >
                  <span className={`sticky left-0 z-10 flex items-center bg-[var(--fy-card)] pr-1.5 font-display text-xs font-extrabold text-[var(--fy-fg)] ${compact2h ? "h-10" : "h-9"}`}>
                    {row.label}
                  </span>
                  {row.buckets.map((cell) => {
                    const lvl = intensityLevel(cell.val, maxCellVal);
                    const isSelected =
                      selected?.dow === cell.dow &&
                      selected?.startHour === cell.startHour &&
                      selected?.span === cell.span;
                    const winLabel = formatSlotWindow(cell.startHour, cell.span);

                    return (
                      <button
                        key={`${cell.dow}-${cell.startHour}`}
                        type="button"
                        data-heatmap-cell="1"
                        aria-pressed={isSelected}
                        aria-label={`${row.label} ${winLabel} ${formatMetricValue(cell.val, metric)}`}
                        onClick={() => {
                          playSfx("tap");
                          setSelected({ dow: cell.dow, startHour: cell.startHour, span: cell.span });
                        }}
                        className={`${compact2h ? "h-10" : "h-9"} w-full rounded-md border transition active:scale-95 ${HEAT_LEVEL_CLS[lvl]} ${
                          isSelected
                            ? "ring-2 ring-amber-400 ring-offset-1 ring-offset-[var(--fy-card)]"
                            : "hover:brightness-110"
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* 5-Step Intensity Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fy-fg-m)]">
            <span>แตะช่องใดก็ได้เพื่อดูรายละเอียดยอดขาย · เวลาไทย (UTC+7)</span>
            <div className="flex items-center gap-1.5">
              <span>น้อย</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span key={lvl} className={`inline-block size-3.5 rounded-sm border ${HEAT_LEVEL_CLS[lvl]}`} />
              ))}
              <span className="font-bold text-amber-700 dark:text-amber-300">ช่วงเวลาทอง</span>
            </div>
          </div>

          {/* Bottom Insight Strip: Top 3 Golden Windows + 4 24H Dayparts */}
          <div className="grid grid-cols-1 min-w-0 gap-3 lg:grid-cols-12">
            {/* Top 3 Golden Windows */}
            <div className="grid grid-cols-1 min-w-0 gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/45 p-3 lg:col-span-5">
              <p className="font-display text-xs font-extrabold text-[var(--fy-fg)]">
                3 อันดับช่วงเวลาทอง ({METRIC_OPTIONS.find((m) => m.id === metric)?.label})
              </p>
              {topSlots.length === 0 ? (
                <p className="text-xs text-[var(--fy-fg-m)]">ยังไม่มีข้อมูลช่วงเวลาขายในช่วงนี้</p>
              ) : (
                <div className="grid grid-cols-1 min-w-0 gap-1.5">
                  {topSlots.map((slot, idx) => (
                    <button
                      key={`${slot.dow}-${slot.hour}`}
                      type="button"
                      onClick={() => {
                        playSfx("tap");
                        const span: 1 | 2 = compact2h ? 2 : 1;
                        const startHour = compact2h ? Math.floor(slot.hour / 2) * 2 : slot.hour;
                        setSelected({ dow: slot.dow, startHour, span });
                      }}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2 text-left transition hover:border-amber-400/70 active:scale-[0.99]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-full font-mono text-[11px] font-black ${
                            idx === 0
                              ? "bg-gradient-to-br from-amber-300 to-amber-500 text-zinc-950"
                              : "bg-[var(--fy-muted)] text-[var(--fy-fg)]"
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold text-[var(--fy-fg)]">
                            {slot.dowLabel} {slot.hourLabel}
                          </p>
                          <p className="truncate text-[10px] text-[var(--fy-fg-m)]">
                            ฿{slot.revenue.toLocaleString("th-TH")} · {slot.orders} บิล · {slot.stamps} แต้ม
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-black text-amber-700 dark:text-amber-300">
                        {formatMetricValue(metricValue(slot, metric), metric)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4 Shift Dayparts (ดึก–โต้รุ่ง / เช้า / บ่าย / ค่ำ–พีค) */}
            <div className="grid grid-cols-1 min-w-0 gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)]/45 p-3 lg:col-span-7">
              <p className="font-display text-xs font-extrabold text-[var(--fy-fg)]">สรุป 4 ช่วงกะ (เปิด 24 ชม.)</p>
              <div className="grid grid-cols-2 gap-2">
                {(data?.dayparts ?? []).map((dp) => {
                  const val = metricValue(dp, metric);
                  const pct = activeMetricTotal > 0 ? Math.round((val / activeMetricTotal) * 100) : 0;
                  const barPct = val > 0 ? Math.max(8, Math.round((val / maxDaypartVal) * 100)) : 0;
                  return (
                    <div
                      key={dp.id}
                      className="grid grid-cols-1 min-w-0 gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="truncate font-display text-xs font-extrabold text-[var(--fy-fg)]">
                          {dp.label}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-[var(--fy-fg-m)]">
                          {pct}%
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-[var(--fy-fg-m)]">{dp.hours}</p>
                      <p className="font-mono text-sm font-black text-emerald-700 dark:text-amber-300">
                        {formatMetricValue(val, metric)}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--fy-muted)]">
                        <div
                          style={{ width: `${barPct}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
