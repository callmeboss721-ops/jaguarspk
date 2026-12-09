import { useMemo, useState } from "react";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const sweep = Math.min(359.99, Math.max(0.01, endDeg - startDeg));
  if (sweep >= 359.95) {
    // Full-circle ring via two 180° arcs
    const oTop = polarToCartesian(cx, cy, outerR, 0);
    const oBot = polarToCartesian(cx, cy, outerR, 180);
    const iTop = polarToCartesian(cx, cy, innerR, 0);
    const iBot = polarToCartesian(cx, cy, innerR, 180);
    return [
      `M ${oTop.x.toFixed(2)} ${oTop.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 1 1 ${oBot.x.toFixed(2)} ${oBot.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 1 1 ${oTop.x.toFixed(2)} ${oTop.y.toFixed(2)}`,
      `Z`,
      `M ${iTop.x.toFixed(2)} ${iTop.y.toFixed(2)}`,
      `A ${innerR} ${innerR} 0 1 0 ${iBot.x.toFixed(2)} ${iBot.y.toFixed(2)}`,
      `A ${innerR} ${innerR} 0 1 0 ${iTop.x.toFixed(2)} ${iTop.y.toFixed(2)}`,
      `Z`,
    ].join(" ");
  }

  const actualEnd = startDeg + sweep;
  const largeArc = sweep > 180 ? 1 : 0;
  const outerStart = polarToCartesian(cx, cy, outerR, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, actualEnd);
  const innerEnd = polarToCartesian(cx, cy, innerR, actualEnd);
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    `Z`,
  ].join(" ");
}

/**
 * Ultra-lightweight Zero-Dependency Pure-SVG Donut Chart (replaces 352 KB Recharts + D3 chunk!):
 *  - Starts at 12 o'clock (0° clockwise)
 *  - Maximum 6 slices (collapses smaller tail slices into "อื่นๆ" automatically)
 *  - Thin even gap between slices (3°)
 *  - Center label anchored directly inside the chart container
 *  - Hovering/tapping a slice OR its legend row pops that slice out and shows its value & share in the hole
 */
export function JaguarDonutChart({
  slices,
  centerTitle = "ยอดรวม",
  unitPrefix = "฿",
  emptyText = "ยังไม่มีข้อมูลตัวเลขในช่วงนี้",
  id,
}: {
  slices: DonutSlice[];
  centerTitle?: string;
  unitPrefix?: string;
  emptyText?: string;
  id?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const normalized = useMemo(() => {
    const positive = slices.filter((s) => Number.isFinite(s.value) && s.value > 0);
    if (positive.length <= 6) return positive;
    const head = positive.slice(0, 5);
    const tailSum = positive.slice(5).reduce((sum, s) => sum + s.value, 0);
    return [
      ...head,
      { id: "__other__", label: "อื่นๆ", value: tailSum, color: "#64748b" },
    ];
  }, [slices]);

  const total = useMemo(() => normalized.reduce((s, x) => s + x.value, 0), [normalized]);

  const arcs = useMemo(() => {
    if (total <= 0 || normalized.length === 0) return [];
    const gapDeg = normalized.length > 1 ? 3 : 0;
    let cursor = 0;
    return normalized.map((slice, idx) => {
      const span = (slice.value / total) * 360;
      const halfGap = Math.min(gapDeg / 2, Math.max(0, (span - 0.8) / 2));
      const startDeg = cursor + halfGap;
      const endDeg = cursor + span - halfGap;
      cursor += span;
      return {
        slice,
        idx,
        startDeg,
        endDeg,
      };
    });
  }, [normalized, total]);

  if (total <= 0 || normalized.length === 0) {
    return (
      <div
        id={id}
        className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--fy-border)] bg-[#060B08] p-4 text-center text-xs text-[#94A3B8]"
      >
        <img
          src="/brand/mascot/3064.png"
          alt=""
          className="h-16 w-16 object-contain opacity-90"
        />
        <span>{emptyText}</span>
      </div>
    );
  }

  const active = activeIndex != null ? normalized[activeIndex] : null;
  const activePct = active ? Math.round((active.value / total) * 100) : 100;

  return (
    <div id={id} className="grid items-center gap-3 sm:grid-cols-[176px_1fr]">
      {/* Donut Ring + Exact Center Label */}
      <div className="relative mx-auto size-44 shrink-0">
        <svg viewBox="0 0 176 176" className="size-full overflow-visible" role="img" aria-label={centerTitle}>
          {arcs.map(({ slice, idx, startDeg, endDeg }) => {
            const isActive = activeIndex === idx;
            const d = describeDonutSector(
              88,
              88,
              isActive ? 52 : 54,
              isActive ? 81 : 76,
              startDeg,
              endDeg,
            );
            return (
              <path
                key={slice.id}
                d={d}
                fill={slice.color}
                fillRule="evenodd"
                className="cursor-pointer transition-[d,opacity] duration-150 outline-none"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex((cur) => (cur === idx ? null : idx))}
              />
            );
          })}
        </svg>

        {/* Center Hole Label */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="max-w-[96px] truncate text-[10px] font-bold text-[var(--fy-fg-m)]">
            {active ? active.label : centerTitle}
          </span>
          <span className="mt-0.5 font-mono text-base font-black text-[var(--fy-fg)]">
            {unitPrefix}
            {Math.round(active ? active.value : total).toLocaleString("th-TH")}
          </span>
          {active && (
            <span className="font-mono text-[10px] font-extrabold text-emerald-600 dark:text-amber-300">
              {activePct}%
            </span>
          )}
        </div>
      </div>

      {/* Matching Color-Ordered Legend */}
      <ul className="grid gap-1.5" aria-label="คำอธิบายสัดส่วนกราฟ">
        {normalized.map((s, idx) => {
          const pct = Math.round((s.value / total) * 100);
          const isHovered = activeIndex === idx;
          return (
            <li key={s.id}>
              <button
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex((cur) => (cur === idx ? null : idx))}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                  isHovered
                    ? "border-emerald-500/60 bg-emerald-500/10 text-[var(--fy-fg)]"
                    : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] hover:bg-[var(--fy-card)]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate font-bold">{s.label}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] font-extrabold">
                  <span className="text-[var(--fy-fg)]">
                    {unitPrefix}
                    {Math.round(s.value).toLocaleString("th-TH")}
                  </span>{" "}
                  <span className="text-emerald-600 dark:text-amber-300">({pct}%)</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
