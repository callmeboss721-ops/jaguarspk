'use client';

/**
 * StaffOverviewRadial — 1-layer Radial Money Ring (Concept D)
 * Inline SVG only. No new chart deps. Zero emoji on action buttons.
 */

import { useMemo } from 'react';

const CASH = '#A6FF00';
const TRANSFER = '#0088FF';
const PROFIT = '#FFC400';
const SAFE = '#00C86B';
const BG = '#050816';

const baht = (n: number): string =>
  `฿${Math.round(n).toLocaleString('th-TH')}`;

function clamp01(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function ringArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const large = endDeg - startDeg > 180 ? 1 : 0;
  const x1 = cx + r * Math.cos(toRad(startDeg));
  const y1 = cy + r * Math.sin(toRad(startDeg));
  const x2 = cx + r * Math.cos(toRad(endDeg));
  const y2 = cy + r * Math.sin(toRad(endDeg));
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

function MiniSparkline({ points, color = SAFE }: { points: number[]; color?: string }) {
  const data = points.length > 1 ? points : points.length === 1 ? [points[0], points[0]] : [0, 0];
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = Math.max(max - min, 1);
  const w = 72;
  const h = 22;
  const coords = data.map((v, i) => {
    const x = (i / Math.max(data.length - 1, 1)) * (w - 4) + 2;
    const y = h - 2 - ((v - min) / span) * (h - 4);
    return [x, y] as const;
  });
  const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-5 w-[4.5rem] shrink-0" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export interface StaffOverviewRadialProps {
  writeEnabled: boolean;
  onToggleWrite?: () => void;
  onRefresh?: () => void;
  onExpense?: () => void;
  onPurchase?: () => void;
  onCloseShift?: () => void;
  onViewAllBills?: () => void;
  totalSales: number;
  cashSales: number;
  transferSales: number;
  billCount: number;
  netProfit: number | null;
  salesPeriodLabel: string;
  profitPeriodLabel: string;
  drawerTotal: number | null;
  openFloat?: number;
  cashIn?: number;
  expenseOut?: number;
  withdrawOut?: number;
  cashExpected?: number | null;
  safeTotal: number | null;
  safeSparkline?: number[];
  latestBill?: { id: string; amount: number } | null;
  mascotSrc?: string;
  loading?: boolean;
}

export function StaffOverviewRadial({
  writeEnabled,
  onToggleWrite,
  onRefresh,
  onExpense,
  onPurchase,
  onCloseShift,
  onViewAllBills,
  totalSales,
  cashSales,
  transferSales,
  billCount,
  netProfit,
  salesPeriodLabel,
  profitPeriodLabel,
  drawerTotal,
  openFloat = 0,
  cashIn = 0,
  expenseOut = 0,
  withdrawOut = 0,
  cashExpected = null,
  safeTotal,
  safeSparkline = [],
  latestBill = null,
  mascotSrc,
  loading = false,
}: StaffOverviewRadialProps) {
  const rings = useMemo(() => {
    const total = Math.max(0, totalSales);
    const cash = Math.max(0, cashSales);
    const transfer = Math.max(0, transferSales);
    const channelSum = cash + transfer;
    const cashRatio = channelSum > 0 ? clamp01(cash / channelSum) : 0;
    const transferRatio = channelSum > 0 ? clamp01(transfer / channelSum) : 0;
    const profit = netProfit == null ? 0 : Math.max(0, netProfit);
    const profitRatio = total > 0 ? clamp01(profit / total) : 0;
    return { cashRatio, transferRatio, profitRatio, channelSum };
  }, [totalSales, cashSales, transferSales, netProfit]);

  const cx = 100;
  const cy = 100;
  const outerR = 78;
  const innerR = 58;
  const cashEnd = rings.cashRatio * 360;
  const transferStart = cashEnd;
  const transferEnd = transferStart + rings.transferRatio * 360;
  const profitEnd = rings.profitRatio * 360;

  const expectedLocal = openFloat + cashIn - expenseOut - withdrawOut;
  const drawerWarn =
    drawerTotal != null &&
    cashExpected != null &&
    Math.round(drawerTotal) !== Math.round(cashExpected);

  return (
    <section
      id="staff-overview-radial"
      className="relative mx-auto flex w-full max-w-[420px] flex-col gap-3 px-1 pb-28"
      aria-label="ภาพรวมเงิน 1 ชั้น Radial Money Ring"
    >
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          id="staff-radial-write-toggle"
          onClick={onToggleWrite}
          disabled={!onToggleWrite}
          className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black tracking-wide ${
            writeEnabled
              ? 'border-[#A6FF00]/50 bg-[#A6FF00]/12 text-[#A6FF00]'
              : 'border-white/20 bg-white/5 text-white/70'
          }`}
          aria-pressed={writeEnabled}
        >
          <span
            className={`size-1.5 rounded-full ${
              writeEnabled ? 'bg-[#A6FF00] shadow-[0_0_8px_#A6FF00]' : 'bg-white/40'
            }`}
            aria-hidden
          />
          {writeEnabled ? 'WRITE · LIVE SYNC' : 'READ ONLY · SYNC'}
        </button>
        <div className="flex items-center gap-1.5">
          {mascotSrc ? (
            <img
              src={mascotSrc}
              alt=""
              width={28}
              height={28}
              className="size-7 rounded-full object-cover ring-1 ring-white/15"
              decoding="async"
            />
          ) : (
            <span
              className="inline-flex size-7 items-center justify-center rounded-full bg-white/10 text-[10px] font-black text-[#A6FF00]"
              aria-hidden
            >
              JG
            </span>
          )}
          <button
            type="button"
            id="staff-radial-refresh"
            onClick={onRefresh}
            disabled={loading || !onRefresh}
            className="inline-flex size-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-xs font-bold text-white/80 disabled:opacity-40"
            aria-label="รีเฟรชข้อมูล"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M4 12a8 8 0 0 1 13.66-5.66M20 12a8 8 0 0 1-13.66 5.66M4 4v4h4M20 20v-4h-4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <div className="relative mx-auto aspect-square w-full max-w-[280px]">
        <span className="absolute left-0 top-2 z-10 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-[#A6FF00]">
          เงินสด
        </span>
        <span className="absolute bottom-2 right-0 z-10 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-[#0088FF]">
          โอน
        </span>
        <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label="ยอดขายและกำไร">
          <circle cx={cx} cy={cy} r={outerR} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
          <circle cx={cx} cy={cy} r={innerR} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
          {rings.cashRatio > 0.001 && (
            <path
              d={ringArc(cx, cy, outerR, 0, Math.max(0.5, cashEnd))}
              fill="none"
              stroke={CASH}
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          {rings.transferRatio > 0.001 && (
            <path
              d={ringArc(cx, cy, outerR, transferStart, Math.max(transferStart + 0.5, transferEnd))}
              fill="none"
              stroke={TRANSFER}
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          {rings.profitRatio > 0.001 && (
            <path
              d={ringArc(cx, cy, innerR, 0, Math.max(0.5, profitEnd))}
              fill="none"
              stroke={PROFIT}
              strokeWidth="8"
              strokeLinecap="round"
            />
          )}
          <circle cx={cx} cy={cy} r={44} fill={BG} />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-[10px] font-semibold text-white/55">ยอดขายรวม</p>
          <p className="font-mono text-2xl font-black tabular-nums tracking-tight text-white">
            {baht(totalSales)}
          </p>
          <p className="mt-0.5 text-[10px] font-medium text-white/50">{salesPeriodLabel}</p>
          <p className="mt-1 text-[11px] font-semibold text-white/70">
            {billCount} บิล · กำไร{' '}
            <span className="font-mono tabular-nums text-[#FFC400]">
              {netProfit == null ? '—' : baht(netProfit)}
            </span>
          </p>
          <p className="text-[9px] text-white/40">{profitPeriodLabel}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold text-white/50">เก๊ะกะปัจจุบัน</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#A6FF00]">
            {drawerTotal == null ? '—' : baht(drawerTotal)}
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-white/45">
            เปิด {baht(openFloat)} +{baht(cashIn)} −{baht(expenseOut)} −{baht(withdrawOut)}
          </p>
          {drawerWarn && (
            <p className="mt-0.5 text-[10px] font-semibold text-[#FF5A5F]" role="status">
              ยอดเก๊ะไม่ตรงคาด {baht(expectedLocal)}
            </p>
          )}
        </div>
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-semibold text-white/50">ตู้เซฟ</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#00C86B]">
            {safeTotal == null ? '—' : baht(safeTotal)}
          </p>
          <div className="mt-0.5 flex justify-end">
            <MiniSparkline points={safeSparkline} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          id="staff-radial-expense"
          onClick={onExpense}
          className="min-h-11 rounded-xl px-2 py-2 text-xs font-extrabold text-[#0B1114]"
          style={{ backgroundColor: PROFIT }}
        >
          ลงจ่าย
        </button>
        <button
          type="button"
          id="staff-radial-purchase"
          onClick={onPurchase}
          className="min-h-11 rounded-xl border border-white/25 bg-transparent px-2 py-2 text-xs font-extrabold text-white/90"
        >
          ซื้อของ
        </button>
        <button
          type="button"
          id="staff-radial-close-shift"
          onClick={onCloseShift}
          className="min-h-11 rounded-xl px-2 py-2 text-xs font-extrabold text-white"
          style={{ backgroundColor: TRANSFER }}
        >
          ปิดกะ
        </button>
      </div>

      <button
        type="button"
        id="staff-radial-latest-bill"
        onClick={onViewAllBills}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left"
      >
        <span className="min-w-0 truncate text-xs font-semibold text-white/80">
          {latestBill
            ? `บิลล่าสุด · ${latestBill.id} · ${baht(latestBill.amount)}`
            : 'บิลล่าสุด · ยังไม่มีบิล'}
        </span>
        <span className="shrink-0 text-[11px] font-bold text-[#A6FF00]">ดูทั้งหมด →</span>
      </button>
    </section>
  );
}

export default StaffOverviewRadial;
