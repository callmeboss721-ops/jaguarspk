'use client';

/**
 * StaffOverviewRadial — 1-layer Radial Money Ring (Concept D)
 *
 * Performance notes:
 * - memo + stable empty defaults (no new [] / {} each render)
 * - ring path strings computed once in useMemo
 * - MiniSparkline memoized; sparkline path memoized
 * - baht format cached with values
 * - CSS containment to limit layout/paint scope on mobile
 */

import { memo, useMemo } from 'react';

const CASH = '#A6FF00';
const TRANSFER = '#0088FF';
const PROFIT = '#FFC400';
const SAFE = '#00C86B';
const BG = '#050816';

const EMPTY_NUMS: readonly number[] = Object.freeze([]);

const baht = (n: number): string =>
  `\u0e3f${Math.round(n).toLocaleString('th-TH')}`;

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

const CX = 100;
const CY = 100;
const OUTER_R = 78;
const INNER_R = 58;

type MiniSparklineProps = {
  points: readonly number[];
  color?: string;
};

const MiniSparkline = memo(function MiniSparkline({
  points,
  color = SAFE,
}: MiniSparklineProps) {
  const d = useMemo(() => {
    const data =
      points.length > 1
        ? points
        : points.length === 1
          ? [points[0], points[0]]
          : [0, 0];
    let max = 1;
    let min = 0;
    for (let i = 0; i < data.length; i++) {
      const v = data[i]!;
      if (v > max) max = v;
      if (v < min) min = v;
    }
    const span = Math.max(max - min, 1);
    const w = 72;
    const h = 22;
    const last = Math.max(data.length - 1, 1);
    let path = '';
    for (let i = 0; i < data.length; i++) {
      const x = (i / last) * (w - 4) + 2;
      const y = h - 2 - ((data[i]! - min) / span) * (h - 4);
      path += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    return path;
  }, [points]);

  return (
    <svg
      viewBox="0 0 72 22"
      className="h-5 w-[4.5rem] shrink-0"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});

export interface StaffOverviewRadialProps {
  writeEnabled: boolean;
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
  safeSparkline?: readonly number[];
  latestBill?: { id: string; amount: number } | null;
  loading?: boolean;
}

function StaffOverviewRadialInner({
  writeEnabled,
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
  safeSparkline = EMPTY_NUMS,
  latestBill = null,
}: StaffOverviewRadialProps) {
  const geometry = useMemo(() => {
    const cash = Math.max(0, cashSales);
    const transfer = Math.max(0, transferSales);
    const channelSum = cash + transfer;
    const cashRatio = channelSum > 0 ? clamp01(cash / channelSum) : 0;
    const transferRatio = channelSum > 0 ? clamp01(transfer / channelSum) : 0;
    const profit = netProfit == null ? 0 : Math.max(0, netProfit);
    const total = Math.max(0, totalSales);
    const profitRatio = total > 0 ? clamp01(profit / total) : 0;

    const cashEnd = cashRatio * 360;
    const transferStart = cashEnd;
    const transferEnd = transferStart + transferRatio * 360;
    const profitEnd = profitRatio * 360;

    return {
      cashPath:
        cashRatio > 0.001
          ? ringArc(CX, CY, OUTER_R, 0, Math.max(0.5, cashEnd))
          : null,
      transferPath:
        transferRatio > 0.001
          ? ringArc(CX, CY, OUTER_R, transferStart, Math.max(transferStart + 0.5, transferEnd))
          : null,
      profitPath:
        profitRatio > 0.001
          ? ringArc(CX, CY, INNER_R, 0, Math.max(0.5, profitEnd))
          : null,
    };
  }, [totalSales, cashSales, transferSales, netProfit]);

  const labels = useMemo(
    () => ({
      total: baht(totalSales),
      profit: netProfit == null ? '—' : baht(netProfit),
      drawer: drawerTotal == null ? '—' : baht(drawerTotal),
      safe: safeTotal == null ? '—' : baht(safeTotal),
      open: baht(openFloat),
      cashIn: baht(cashIn),
      expenseOut: baht(expenseOut),
      withdrawOut: baht(withdrawOut),
      expected: baht(openFloat + cashIn - expenseOut - withdrawOut),
      billAmount: latestBill ? baht(latestBill.amount) : null,
    }),
    [
      totalSales,
      netProfit,
      drawerTotal,
      safeTotal,
      openFloat,
      cashIn,
      expenseOut,
      withdrawOut,
      latestBill,
    ],
  );

  const drawerWarn =
    drawerTotal != null &&
    cashExpected != null &&
    Math.round(drawerTotal) !== Math.round(cashExpected);

  return (
    <section
      id="staff-overview-radial"
      className="relative mx-auto flex w-full max-w-[420px] flex-col gap-3 px-1 pb-28 [contain:layout_style]"
      aria-label="ภาพรวมเงิน Radial Money Ring"
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 420px' }}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-white/45">
        <span>
          ขอบเขตยอดขาย: <span className="text-white/70">{salesPeriodLabel}</span>
        </span>
        <span className={writeEnabled ? 'text-[#A6FF00]' : 'text-[#FF5A5F]'}>
          {writeEnabled ? 'โหมดเขียนเปิด' : 'อ่านอย่างเดียว'}
        </span>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[280px] [contain:strict]">
        <span className="absolute left-0 top-2 z-10 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-[#A6FF00]">
          เงินสด
        </span>
        <span className="absolute bottom-2 right-0 z-10 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] font-bold text-[#0088FF]">
          โอน
        </span>
        <svg
          viewBox="0 0 200 200"
          className="h-full w-full"
          role="img"
          aria-label="ยอดขายและกำไร"
          shapeRendering="geometricPrecision"
        >
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_R}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="12"
          />
          <circle
            cx={CX}
            cy={CY}
            r={INNER_R}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="8"
          />
          {geometry.cashPath && (
            <path
              d={geometry.cashPath}
              fill="none"
              stroke={CASH}
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          {geometry.transferPath && (
            <path
              d={geometry.transferPath}
              fill="none"
              stroke={TRANSFER}
              strokeWidth="12"
              strokeLinecap="round"
            />
          )}
          {geometry.profitPath && (
            <path
              d={geometry.profitPath}
              fill="none"
              stroke={PROFIT}
              strokeWidth="8"
              strokeLinecap="round"
            />
          )}
          <circle cx={CX} cy={CY} r={44} fill={BG} />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-[10px] font-semibold text-white/55">ยอดขายรวม</p>
          <p className="font-mono text-2xl font-black tabular-nums tracking-tight text-white">
            {labels.total}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-white/70">
            {billCount} บิล · กำไร{' '}
            <span className="font-mono tabular-nums text-[#FFC400]">{labels.profit}</span>
          </p>
          <p className="text-[9px] text-white/40">{profitPeriodLabel}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold text-white/50">เก๊ะกะปัจจุบัน</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#A6FF00]">
            {labels.drawer}
          </p>
          <p className="mt-0.5 text-[10px] leading-snug text-white/45">
            เปิด {labels.open} +{labels.cashIn} −{labels.expenseOut} −{labels.withdrawOut}
          </p>
          {drawerWarn && (
            <p className="mt-0.5 text-[10px] font-semibold text-[#FF5A5F]" role="status">
              ยอดเก๊ะไม่ตรงคาด {labels.expected}
            </p>
          )}
        </div>
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-semibold text-white/50">ตู้เซฟ</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#00C86B]">
            {labels.safe}
          </p>
          <div className="mt-0.5 flex justify-end">
            <MiniSparkline points={safeSparkline} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          id="staff-radial-purchase"
          onClick={onPurchase}
          className="min-h-11 touch-manipulation rounded-xl border border-white/25 bg-transparent px-2 py-2 text-xs font-extrabold text-white/90"
        >
          ซื้อของเข้าสต็อก
        </button>
        <button
          type="button"
          id="staff-radial-close-shift"
          onClick={onCloseShift}
          className="min-h-11 touch-manipulation rounded-xl px-2 py-2 text-xs font-extrabold text-white"
          style={{ backgroundColor: TRANSFER }}
        >
          ปิดกะ / นับเงิน
        </button>
      </div>

      <button
        type="button"
        id="staff-radial-latest-bill"
        onClick={onViewAllBills}
        className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left"
      >
        <span className="min-w-0 truncate text-xs font-semibold text-white/80">
          {latestBill
            ? `บิลล่าสุด · ${latestBill.id} · ${labels.billAmount}`
            : 'บิลล่าสุด · ยังไม่มีบิล'}
        </span>
        <span className="shrink-0 text-[11px] font-bold text-[#A6FF00]">ดูทั้งหมด →</span>
      </button>
    </section>
  );
}

function propsAreEqual(
  prev: StaffOverviewRadialProps,
  next: StaffOverviewRadialProps,
): boolean {
  if (prev.writeEnabled !== next.writeEnabled) return false;
  if (prev.totalSales !== next.totalSales) return false;
  if (prev.cashSales !== next.cashSales) return false;
  if (prev.transferSales !== next.transferSales) return false;
  if (prev.billCount !== next.billCount) return false;
  if (prev.netProfit !== next.netProfit) return false;
  if (prev.salesPeriodLabel !== next.salesPeriodLabel) return false;
  if (prev.profitPeriodLabel !== next.profitPeriodLabel) return false;
  if (prev.drawerTotal !== next.drawerTotal) return false;
  if ((prev.openFloat ?? 0) !== (next.openFloat ?? 0)) return false;
  if ((prev.cashIn ?? 0) !== (next.cashIn ?? 0)) return false;
  if ((prev.expenseOut ?? 0) !== (next.expenseOut ?? 0)) return false;
  if ((prev.withdrawOut ?? 0) !== (next.withdrawOut ?? 0)) return false;
  if (prev.cashExpected !== next.cashExpected) return false;
  if (prev.safeTotal !== next.safeTotal) return false;
  if (prev.loading !== next.loading) return false;
  if (prev.onPurchase !== next.onPurchase) return false;
  if (prev.onCloseShift !== next.onCloseShift) return false;
  if (prev.onViewAllBills !== next.onViewAllBills) return false;

  const a = prev.latestBill;
  const b = next.latestBill;
  if (a !== b) {
    if (!a || !b) return false;
    if (a.id !== b.id || a.amount !== b.amount) return false;
  }

  const sa = prev.safeSparkline ?? EMPTY_NUMS;
  const sb = next.safeSparkline ?? EMPTY_NUMS;
  if (sa !== sb) {
    if (sa.length !== sb.length) return false;
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return false;
    }
  }

  return true;
}

export const StaffOverviewRadial = memo(StaffOverviewRadialInner, propsAreEqual);
export default StaffOverviewRadial;
