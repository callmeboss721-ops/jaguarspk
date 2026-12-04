import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Sector } from "recharts";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

/**
 * NameThatUI Donut Chart (2D Recharts `<Pie innerRadius paddingAngle>`):
 *  - Starts at 12 o'clock (`startAngle={90}`, `endAngle={-270}`)
 *  - Maximum 6 slices (collapses smaller tail slices into "อื่นๆ" automatically)
 *  - Thin even gap between slices (`paddingAngle={3}`)
 *  - Center label anchored directly inside the chart container (never off-center)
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

  if (total <= 0 || normalized.length === 0) {
    return (
      <div
        id={id}
        className="grid min-h-40 place-items-center rounded-2xl border border-dashed border-[var(--fy-border)] bg-[var(--fy-muted)] p-4 text-center text-xs text-[var(--fy-fg-m)]"
      >
        {emptyText}
      </div>
    );
  }

  const active = activeIndex != null ? normalized[activeIndex] : null;
  const activePct = active ? Math.round((active.value / total) * 100) : 100;

  return (
    <div id={id} className="grid items-center gap-3 sm:grid-cols-[176px_1fr]">
      {/* Donut Ring + Exact Center Label */}
      <div className="relative mx-auto size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={normalized}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              startAngle={90}
              endAngle={-270}
              innerRadius={54}
              outerRadius={76}
              paddingAngle={normalized.length > 1 ? 3 : 0}
              stroke="none"
              isAnimationActive={false}
              activeIndex={activeIndex ?? undefined}
              activeShape={(props: unknown) => {
                const p = props as {
                  cx: number;
                  cy: number;
                  innerRadius: number;
                  outerRadius: number;
                  startAngle: number;
                  endAngle: number;
                  fill: string;
                };
                return (
                  <Sector
                    cx={p.cx}
                    cy={p.cy}
                    innerRadius={p.innerRadius - 2}
                    outerRadius={p.outerRadius + 5}
                    startAngle={p.startAngle}
                    endAngle={p.endAngle}
                    fill={p.fill}
                  />
                );
              }}
              onMouseEnter={(_, idx) => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={(_, idx) => setActiveIndex((cur) => (cur === idx ? null : idx))}
            >
              {normalized.map((entry) => (
                <Cell key={entry.id} fill={entry.color} className="cursor-pointer outline-none" />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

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
            <span className="font-mono text-[10px] font-extrabold text-emerald-600 dark:text-amber-300">{activePct}%</span>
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
