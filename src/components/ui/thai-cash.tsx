import { useMemo } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type ThaiDenom = 1000 | 500 | 100 | 50 | 20 | 10 | 5 | 1;

export type DenomMeta = {
  value: ThaiDenom;
  kind: "note" | "coin";
  label: string;
  short: string;
  bgFrom: string;
  bgTo: string;
  border: string;
  text: string;
  accent: string;
};

export const THAI_DENOMS: DenomMeta[] = [
  {
    value: 1000,
    kind: "note",
    label: "แบงค์ 1,000",
    short: "฿1,000",
    bgFrom: "#4a3b34",
    bgTo: "#2d231f",
    border: "#c8a98e",
    text: "#f8ede3",
    accent: "#e2c4a8",
  },
  {
    value: 500,
    kind: "note",
    label: "แบงค์ 500",
    short: "฿500",
    bgFrom: "#582b73",
    bgTo: "#341647",
    border: "#c794eb",
    text: "#f6ebff",
    accent: "#dfaef7",
  },
  {
    value: 100,
    kind: "note",
    label: "แบงค์ 100",
    short: "฿100",
    bgFrom: "#8c1d2b",
    bgTo: "#520e17",
    border: "#f58492",
    text: "#ffeef0",
    accent: "#ffa6b0",
  },
  {
    value: 50,
    kind: "note",
    label: "แบงค์ 50",
    short: "฿50",
    bgFrom: "#154c8a",
    bgTo: "#0b2c54",
    border: "#7ab8ff",
    text: "#ebf4ff",
    accent: "#9ecbff",
  },
  {
    value: 20,
    kind: "note",
    label: "แบงค์ 20",
    short: "฿20",
    bgFrom: "#156e43",
    bgTo: "#0a3f25",
    border: "#6ee7a8",
    text: "#ebfff4",
    accent: "#8bf2bc",
  },
  {
    value: 10,
    kind: "coin",
    label: "เหรียญ 10",
    short: "฿10",
    bgFrom: "#cbd5e1",
    bgTo: "#94a3b8",
    border: "#f59e0b",
    text: "#1e293b",
    accent: "#d97706",
  },
  {
    value: 5,
    kind: "coin",
    label: "เหรียญ 5",
    short: "฿5",
    bgFrom: "#e2e8f0",
    bgTo: "#94a3b8",
    border: "#b91c1c",
    text: "#0f172a",
    accent: "#cbd5e1",
  },
  {
    value: 1,
    kind: "coin",
    label: "เหรียญ 1",
    short: "฿1",
    bgFrom: "#f1f5f9",
    bgTo: "#cbd5e1",
    border: "#94a3b8",
    text: "#0f172a",
    accent: "#e2e8f0",
  },
];

const DENOM_MAP: Record<ThaiDenom, DenomMeta> = Object.fromEntries(
  THAI_DENOMS.map((d) => [d.value, d]),
) as Record<ThaiDenom, DenomMeta>;

export type DenomCounts = Partial<Record<ThaiDenom, number>>;

export function sumDenomCounts(counts: DenomCounts): number {
  let total = 0;
  for (const d of THAI_DENOMS) {
    total += (counts[d.value] ?? 0) * d.value;
  }
  return total;
}

/** Greedy Thai Baht breakdown into standard notes & coins (1000..1) */
export function breakdownThaiBaht(amount: number): { denom: ThaiDenom; count: number; meta: DenomMeta }[] {
  let rem = Math.max(0, Math.round(Number(amount) || 0));
  const res: { denom: ThaiDenom; count: number; meta: DenomMeta }[] = [];
  for (const meta of THAI_DENOMS) {
    if (rem >= meta.value) {
      const count = Math.floor(rem / meta.value);
      rem -= count * meta.value;
      res.push({ denom: meta.value, count, meta });
    }
  }
  return res;
}

/**
 * Crisp Vector Thai Banknote / Coin Icon (฿1000, ฿500, ฿100, ฿50, ฿20, ฿10, ฿5, ฿1)
 */
export function ThaiMoneyIcon({
  denom,
  size = "md",
  className = "",
}: {
  denom: ThaiDenom;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const m = DENOM_MAP[denom];
  if (m.kind === "coin") {
    const dim = size === "xs" ? 20 : size === "sm" ? 24 : size === "lg" ? 40 : 30;
    return (
      <svg
        width={dim}
        height={dim}
        viewBox="0 0 36 36"
        className={`shrink-0 select-none drop-shadow-[0_2px_4px_rgb(0_0_0/0.45)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`coin-rim-${denom}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={m.bgFrom} />
            <stop offset="100%" stopColor={m.bgTo} />
          </linearGradient>
          <radialGradient id={`coin-core-${denom}`} cx="45%" cy="40%" r="55%">
            <stop offset="0%" stopColor={denom === 10 ? "#fde68a" : "#f8fafc"} />
            <stop offset="100%" stopColor={denom === 10 ? "#d97706" : "#94a3b8"} />
          </radialGradient>
        </defs>
        {/* Outer rim (decagon hint for ฿5, bi-metallic silver ring for ฿10) */}
        <circle
          cx="18"
          cy="18"
          r="16.5"
          fill={`url(#coin-rim-${denom})`}
          stroke={denom === 5 ? "#dc2626" : "#e2e8f0"}
          strokeWidth={denom === 5 ? "1.6" : "1.2"}
        />
        <circle
          cx="18"
          cy="18"
          r={denom === 10 ? "10.8" : "13"}
          fill={`url(#coin-core-${denom})`}
          stroke={denom === 10 ? "#b45309" : "#64748b"}
          strokeWidth="1"
        />
        <text
          x="18"
          y="22.5"
          textAnchor="middle"
          fontFamily="JetBrains Mono, ui-monospace, monospace"
          fontWeight="900"
          fontSize={denom === 10 ? "12" : "13"}
          fill={denom === 10 ? "#451a03" : "#0f172a"}
        >
          {denom}
        </text>
      </svg>
    );
  }

  // 3D Realistic Thai Banknote (20 / 50 / 100 / 500 / 1000) with stacked depth, holographic foil & Thai numeral
  const THAI_NUM: Record<number, string> = {
    1000: "๑๐๐๐",
    500: "๕๐๐",
    100: "๑๐๐",
    50: "๕๐",
    20: "๒๐",
  };
  const w = size === "xs" ? 40 : size === "sm" ? 48 : size === "lg" ? 76 : 60;
  const h = Math.round(w * 0.56);
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 74 42"
      className={`shrink-0 select-none drop-shadow-[0_4px_6px_rgb(0_0_0/0.45)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`note-bg-${denom}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={m.bgFrom} />
          <stop offset="55%" stopColor={m.bgTo} />
          <stop offset="100%" stopColor={m.bgFrom} />
        </linearGradient>
        <linearGradient id={`note-holo-${denom}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="70%" stopColor={m.accent} stopOpacity="0.65" />
          <stop offset="100%" stopColor="#fde047" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={`note-gloss-${denom}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      {/* 3D Stacked banknote paper depth underneath */}
      <rect x="3" y="5" width="68" height="35" rx="5" fill={m.bgTo} fillOpacity="0.7" />
      <rect x="2" y="3.5" width="68" height="35" rx="5" fill={m.border} fillOpacity="0.45" />
      {/* Main top banknote body */}
      <rect x="1" y="1" width="68" height="35" rx="5" fill={`url(#note-bg-${denom})`} stroke={m.border} strokeWidth="1.4" />
      {/* Ornate inner guilloche border */}
      <rect
        x="4"
        y="4"
        width="62"
        height="29"
        rx="3"
        fill="none"
        stroke={m.accent}
        strokeOpacity="0.45"
        strokeDasharray="2.5 1.5"
        strokeWidth="0.9"
      />
      {/* Metallic holographic security strip */}
      <rect x="17" y="1.6" width="3.8" height="33.8" fill={`url(#note-holo-${denom})`} />
      {/* Royal Thai rosette medallion */}
      <circle cx="10.5" cy="12" r="4.5" fill={m.accent} fillOpacity="0.28" stroke={m.accent} strokeWidth="0.9" />
      <circle cx="10.5" cy="12" r="2" fill="#fef08a" fillOpacity="0.85" />
      {/* Thai numeral watermark */}
      <text
        x="10.5"
        y="29"
        textAnchor="middle"
        fontFamily="Kanit, Prompt, sans-serif"
        fontWeight="800"
        fontSize="6.5"
        fill={m.accent}
      >
        {THAI_NUM[denom] ?? denom}
      </text>
      {/* Bold 3D Denomination numeral */}
      <text
        x="45"
        y="25.5"
        textAnchor="middle"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
        fontWeight="900"
        fontSize={denom === 1000 ? "14.5" : "16.5"}
        fill="#000000"
        fillOpacity="0.35"
        transform="translate(0.8, 1.1)"
      >
        {denom}
      </text>
      <text
        x="45"
        y="25.5"
        textAnchor="middle"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
        fontWeight="900"
        fontSize={denom === 1000 ? "14.5" : "16.5"}
        fill={m.text}
      >
        {denom}
      </text>
      {/* Top 3D specular gloss overlay */}
      <rect x="1" y="1" width="68" height="35" rx="5" fill={`url(#note-gloss-${denom})`} />
    </svg>
  );
}

/**
 * Compact inline strip of Thai Banknote & Coin icons representing an exact Baht amount
 * (e.g. ฿670 -> [฿500] [฿100] [฿50] [฿20])
 */
export function ThaiCashBreakdownStrip({
  amount,
  maxChips = 5,
  size = "xs",
  className = "",
}: {
  amount: number;
  maxChips?: number;
  size?: "xs" | "sm";
  className?: string;
}) {
  const parts = useMemo(() => breakdownThaiBaht(amount), [amount]);
  if (parts.length === 0) return null;
  const shown = parts.slice(0, maxChips);
  const rest = parts.length - shown.length;

  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`} aria-label={`แยกธนบัตรรวม ฿${amount}`}>
      {shown.map(({ denom, count }) => (
        <span
          key={denom}
          className="inline-flex items-center gap-0.5 rounded-md border border-[var(--fy-border,rgb(255_255_255/0.12))] bg-[var(--fy-muted,rgb(0_0_0/0.35))] px-1 py-0.5 text-[10px] font-extrabold text-[var(--fy-fg,var(--color-ink))]"
        >
          <ThaiMoneyIcon denom={denom} size={size} />
          {count > 1 && <span className="px-0.5 font-mono text-[10px] font-black text-emerald-700 dark:text-amber-300">×{count}</span>}
        </span>
      ))}
      {rest > 0 && <span className="text-[10px] font-bold text-[var(--fy-fg-m,var(--color-muted))]">+{rest} ชนิด</span>}
    </div>
  );
}

/**
 * Interactive Fast Cash Counter (แบงค์ 1000 / 500 / 100 / 50 / 20 + เหรียญ 10 / 5 / 1)
 * Supports:
 *  - Mode "tally": counts exact pieces of each note/coin (ideal for Shift Close drawer count)
 *  - Mode "additive": tap notes/coins to quickly add to received cash or count pieces (ideal for POS)
 */
export function FastCashCounter({
  counts,
  onChange,
  targetAmount,
  title = "นับแบงค์ & เหรียญไว",
  compact = false,
}: {
  counts: DenomCounts;
  onChange: (next: DenomCounts, totalBaht: number) => void;
  targetAmount?: number;
  title?: string;
  compact?: boolean;
}) {
  const total = useMemo(() => sumDenomCounts(counts), [counts]);
  const notes = THAI_DENOMS.filter((d) => d.kind === "note");
  const coins = THAI_DENOMS.filter((d) => d.kind === "coin");

  const bump = (denom: ThaiDenom, delta: number) => {
    const cur = counts[denom] ?? 0;
    const nextQty = Math.max(0, Math.min(999, cur + delta));
    const next: DenomCounts = { ...counts, [denom]: nextQty };
    if (nextQty === 0) delete next[denom];
    unlockSfx();
    playSfx("tap");
    onChange(next, sumDenomCounts(next));
  };

  const setExactQty = (denom: ThaiDenom, raw: string) => {
    const clean = raw.replace(/[^\d]/g, "");
    const nextQty = clean === "" ? 0 : Math.min(999, Number(clean));
    const next: DenomCounts = { ...counts, [denom]: nextQty };
    if (nextQty === 0) delete next[denom];
    onChange(next, sumDenomCounts(next));
  };

  const fillExactTarget = () => {
    if (!targetAmount || targetAmount <= 0) return;
    const parts = breakdownThaiBaht(targetAmount);
    const next: DenomCounts = {};
    for (const p of parts) next[p.denom] = p.count;
    unlockSfx();
    playSfx("stamp");
    onChange(next, targetAmount);
  };

  const reset = () => {
    unlockSfx();
    playSfx(total > 0 ? "remove" : "tap");
    onChange({}, 0);
  };

  return (
    <div
      className="rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-muted)] p-3"
      id="fast-cash-counter"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">{title}</span>
          {total > 0 && (
            <span
              className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-black text-emerald-700 dark:text-emerald-300"
              id="fast-cash-sum"
            >
              รวม ฿{total.toLocaleString("th-TH")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {typeof targetAmount === "number" && targetAmount > 0 && (
            <button
              type="button"
              onClick={fillExactTarget}
              className="min-h-[44px] rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-500/25 active:scale-95 dark:text-emerald-200"
              id="fast-cash-exact"
            >
              จัดพอดี ฿{targetAmount.toLocaleString("th-TH")}
            </button>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 text-xs font-bold text-[var(--fy-fg-m)] transition hover:text-[var(--fy-fg)] active:scale-95"
            id="fast-cash-reset"
          >
            <RotateCcw size={13} /> ล้างนับใหม่
          </button>
        </div>
      </div>

      {/* Banknotes Grid (20 / 50 / 100 / 500 / 1000) */}
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
        ธนบัตรไทย (แตะเพื่อบวกทีละใบ · หรือพิมพ์จำนวนใบ)
      </p>
      <div className={`grid gap-1.5 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
        {notes.map((n) => {
          const qty = counts[n.value] ?? 0;
          const subTotal = qty * n.value;
          return (
            <div
              key={n.value}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-2 py-1.5 transition ${
                qty > 0
                  ? "border-emerald-500/55 bg-emerald-500/10"
                  : "border-[var(--fy-border)] bg-[var(--fy-card)]"
              }`}
            >
              <button
                type="button"
                onClick={() => bump(n.value, 1)}
                className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 py-1 text-left transition active:scale-95"
                id={`cash-note-${n.value}`}
              >
                <ThaiMoneyIcon denom={n.value} size="sm" />
                <div className="min-w-0 leading-tight">
                  <p className="whitespace-nowrap text-[11px] font-extrabold text-[var(--fy-fg)]">
                    แบงค์ {n.value.toLocaleString("th-TH")}
                  </p>
                  <p className="whitespace-nowrap font-mono text-[10px] font-bold text-emerald-700 dark:text-amber-300">
                    {qty > 0 ? `= ฿${subTotal.toLocaleString("th-TH")}` : `฿${n.value}/ใบ`}
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => bump(n.value, -1)}
                  disabled={qty === 0}
                  aria-label={`ลด ${n.label}`}
                  className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] disabled:opacity-30"
                >
                  <Minus size={14} />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`จำนวน ${n.label}`}
                  value={qty === 0 ? "" : String(qty)}
                  placeholder="0"
                  onChange={(e) => setExactQty(n.value, e.target.value)}
                  className="min-h-[44px] w-12 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] text-center font-mono text-base font-extrabold text-[var(--fy-fg)] sm:text-xs"
                  id={`cash-qty-${n.value}`}
                />
                <button
                  type="button"
                  onClick={() => bump(n.value, 1)}
                  aria-label={`เพิ่ม ${n.label}`}
                  className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl bg-emerald-600 text-white active:scale-95"
                >
                  <Plus size={14} />
                </button>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => bump(n.value, 5)}
                    className="min-h-[44px] min-w-[44px] rounded-xl border border-amber-500/35 bg-amber-500/12 px-2 font-mono text-xs font-extrabold text-amber-800 active:scale-95 dark:text-amber-200"
                    title="บวกทีละ 5 ใบ"
                  >
                    +5
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Coins Grid (10 / 5 / 1) — single-row cards on mobile/tablet/1024px, 3-col on xl+ */}
      <p className="mb-1.5 mt-2.5 text-[10px] font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">
        เหรียญกษาปณ์ (฿10 · ฿5 · ฿1)
      </p>
      <div className="grid grid-cols-1 gap-1.5 xl:grid-cols-3">
        {coins.map((c) => {
          const qty = counts[c.value] ?? 0;
          return (
            <div
              key={c.value}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-2 transition xl:flex-col xl:items-stretch ${
                qty > 0
                  ? "border-emerald-500/55 bg-emerald-500/10"
                  : "border-[var(--fy-border)] bg-[var(--fy-card)]"
              }`}
            >
              <button
                type="button"
                onClick={() => bump(c.value, 1)}
                className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 py-1 text-left active:scale-95"
                id={`cash-coin-${c.value}`}
              >
                <ThaiMoneyIcon denom={c.value} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-extrabold text-[var(--fy-fg)]">{c.short}</p>
                  <p className="font-mono text-[10px] font-bold text-emerald-700 dark:text-amber-300">
                    {qty > 0 ? `฿${qty * c.value}` : "แตะ +1"}
                  </p>
                </div>
              </button>
              <div className="flex shrink-0 items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => bump(c.value, -1)}
                  disabled={qty === 0}
                  aria-label={`ลด ${c.label}`}
                  className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)] disabled:opacity-30"
                >
                  <Minus size={14} />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`จำนวน ${c.label}`}
                  value={qty === 0 ? "" : String(qty)}
                  placeholder="0"
                  onChange={(e) => setExactQty(c.value, e.target.value)}
                  className="min-h-[44px] w-12 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] text-center font-mono text-base font-extrabold text-[var(--fy-fg)] sm:text-xs"
                  id={`cash-qty-${c.value}`}
                />
                <button
                  type="button"
                  onClick={() => bump(c.value, 1)}
                  aria-label={`เพิ่ม ${c.label}`}
                  className="grid size-11 min-h-[44px] min-w-[44px] place-items-center rounded-xl bg-emerald-600 text-white active:scale-95"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
