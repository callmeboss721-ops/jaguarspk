import React from "react";
import { classifyOrderPayment } from "@/lib/sales-totals";

const baht = (n: number): string => `฿${Math.round(n).toLocaleString("th-TH")}`;

const CHANNEL_COLORS = {
  cash: "#A6FF00",
  transfer: "#0088FF",
  other: "#F59E0B",
} as const;

/** Conditional alert strip: renders nothing when there is no problem to report. */
export function StaffAlertStrip({ items }: { items: { severity: "error" | "warn"; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div id="staff-discrepancy-alert" role="alert" className="flex flex-col gap-1.5">
      {items.map((item, i) => (
        <div
          key={i}
          className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{
            borderColor: item.severity === "error" ? "#FF453A" : "#F59E0B",
            color: item.severity === "error" ? "#FF453A" : "#F59E0B",
            backgroundColor: item.severity === "error" ? "rgba(255,69,58,.08)" : "rgba(245,158,11,.08)",
          }}
        >
          <span aria-hidden="true">⚠️</span>
          <span>{item.text}</span>
        </div>
      ))}
    </div>
  );
}

export interface KpiBentoCard {
  id: string;
  title: string;
  valueThb: number | null;
  /** Timeframe label matching the real data: วันนี้ / 7 วัน / สะสม / กะปัจจุบัน */
  periodLabel: string;
  description?: string;
  footer?: string;
  tone?: "lime" | "gold" | "sky" | "emerald";
  channelBar?: { cash: number; transfer: number; other: number; total: number };
  sparklinePoints?: number[];
}

const TONE_BORDER: Record<NonNullable<KpiBentoCard["tone"]>, string> = {
  lime: "#A6FF00",
  gold: "#FFC400",
  sky: "#0088FF",
  emerald: "#00A651",
};

function MiniSparkline({ points }: { points: number[] }) {
  const data = points.length > 0 ? points : [0];
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = Math.max(max - min, 1);
  const w = 120;
  const h = 34;
  const coords = data.map((v, i) => [
    (i / Math.max(data.length - 1, 1)) * (w - 8) + 4,
    h - 4 - ((v - min) / span) * (h - 8),
  ] as const);
  const d = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-9 w-full" aria-hidden="true">
      <path d={d} fill="none" stroke="#A6FF00" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** 2×2 Bento KPI grid. Every card carries a period label that matches its real data. */
export function KpiBentoGrid({ cards }: { cards: KpiBentoCard[] }) {
  return (
    <div id="staff-kpi-bento" className="grid grid-cols-2 gap-2.5">
      {cards.map((card) => {
        const tone = TONE_BORDER[card.tone ?? "lime"];
        const barTotal = card.channelBar?.total ?? 0;
        return (
          <section
            key={card.id}
            className="fy-card relative overflow-hidden rounded-2xl p-3"
            style={{ borderColor: `${tone}55` }}
            aria-label={card.title}
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px]" style={{ background: tone }} />
            <div className="flex items-start justify-between gap-1">
              <p className="font-sans text-xs font-semibold text-[var(--fy-fg-m)]">{card.title}</p>
              <span className="shrink-0 rounded-full bg-white/5 px-1.5 py-0.5 font-sans text-[10px] font-medium text-[var(--fy-fg-m)]">
                {card.periodLabel}
              </span>
            </div>
            <p className="mt-1.5 truncate font-mono text-xl font-bold tabular-nums" style={{ color: tone }}>
              {card.valueThb == null ? "—" : baht(card.valueThb)}
            </p>
            {card.description && (
              <p className="mt-1 font-sans text-[10px] leading-snug text-[var(--fy-fg-m)]">{card.description}</p>
            )}
            {card.channelBar && barTotal > 0 && (
              <div className="mt-2">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  {(["cash", "transfer", "other"] as const).map((ch) => {
                    const part = card.channelBar![ch];
                    if (part <= 0) return null;
                    return (
                      <span
                        key={ch}
                        style={{ width: `${(part / barTotal) * 100}%`, backgroundColor: CHANNEL_COLORS[ch] }}
                      />
                    );
                  })}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 font-sans text-[10px] text-[var(--fy-fg-m)]">
                  {(["cash", "transfer", "other"] as const).map((ch) => (
                    <span key={ch} className="inline-flex items-center gap-1">
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: CHANNEL_COLORS[ch] }} />
                      {ch === "cash" ? "เงินสด" : ch === "transfer" ? "โอน" : "อื่นๆ"} {baht(card.channelBar![ch])}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {card.sparklinePoints && <MiniSparkline points={card.sparklinePoints} />}
            {card.footer && (
              <p className="mt-1.5 truncate font-sans text-[10px] text-[var(--fy-fg-m)]">{card.footer}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Thumb-friendly quick actions: 4 short labels, never truncated. */
export function QuickActionsRow({
  onNavigate,
}: {
  onNavigate: (view: "pos" | "ledger" | "stock" | "shift") => void;
}) {
  const actions = [
    { view: "pos" as const, label: "ขาย/POS" },
    { view: "ledger" as const, label: "ลงจ่าย" },
    { view: "stock" as const, label: "ซื้อของ" },
    { view: "shift" as const, label: "ปิดกะ" },
  ];
  return (
    <div id="staff-quick-actions" className="grid grid-cols-4 gap-2">
      {actions.map((a) => (
        <button
          key={a.view}
          type="button"
          onClick={() => onNavigate(a.view)}
          className="whitespace-nowrap rounded-xl border border-[#A6FF00]/35 bg-[#A6FF00]/10 px-1 py-2.5 font-sans text-xs font-semibold text-[#A6FF00] transition active:scale-[0.97]"
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

export interface BillTicketItem {
  code: string;
  total: number;
  area?: string | null;
  at?: string;
}

const CHANNEL_LABEL = { cash: "เงินสด", transfer: "โอน", other: "อื่นๆ" } as const;

/** Recent bills as notched tickets; channel icon colors match the KPI channel bar. */
export function BillTicketList({ bills, onViewAll }: { bills: BillTicketItem[]; onViewAll: () => void }) {
  return (
    <section id="staff-bill-ticket-list" aria-label="บิลล่าสุด">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-sans text-sm font-semibold text-[var(--fy-fg)]">บิลล่าสุด</h3>
        <button
          type="button"
          onClick={onViewAll}
          className="whitespace-nowrap font-sans text-xs font-semibold text-[#A6FF00]"
        >
          ดูทั้งหมด
        </button>
      </div>
      {bills.length === 0 ? (
        <p className="fy-card rounded-2xl p-4 text-center font-sans text-xs text-[var(--fy-fg-m)]">ยังไม่มีบิล</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {bills.map((bill) => {
            const channel = classifyOrderPayment(bill.area);
            return (
              <li
                key={bill.code}
                className="jg-notched-bill fy-card flex items-center justify-between gap-2 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: CHANNEL_COLORS[channel] }}
                    aria-label={CHANNEL_LABEL[channel]}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-bold tabular-nums">{bill.code}</p>
                    <p className="font-sans text-[10px] text-[var(--fy-fg-m)]">{CHANNEL_LABEL[channel]}</p>
                  </div>
                </div>
                <p className="shrink-0 font-mono text-sm font-bold tabular-nums">{baht(bill.total)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export interface ShiftCashReconcileProps {
  openingFloat: number;
  cashSalesIn: number;
  cashExpensesOut: number;
  counterWithdrawalsOut: number;
  /** expected cash computed by the server */
  cashExpected: number;
}

/**
 * closingCash = openingCash + cashSales + manualCashIn(included in cashSalesIn)
 *               - cashExpenses - withdrawals
 * Compares the shared equation against the server value and flags any mismatch.
 */
export function ShiftCashReconcile(p: ShiftCashReconcileProps) {
  const expected =
    p.openingFloat + p.cashSalesIn - p.cashExpensesOut - p.counterWithdrawalsOut;
  const discrepancy = Math.round(expected - p.cashExpected);
  const rows: [string, string][] = [
    ["ยอดเปิดเก๊ะ", baht(p.openingFloat)],
    ["+ รับเงินสดหน้าร้าน", baht(p.cashSalesIn)],
    ["- รายจ่ายเงินสด", baht(p.cashExpensesOut)],
    ["- เบิกเงินสดเคาน์เตอร์", baht(p.counterWithdrawalsOut)],
  ];
  return (
    <section id="staff-shift-cash-reconcile" className="fy-card rounded-2xl p-3" aria-label="กระทบยอดเงินสดปิดกะ">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-sans text-sm font-semibold text-[var(--fy-fg)]">กระทบยอดเงินสดกะปัจจุบัน</h3>
        <span className="rounded-full bg-white/5 px-1.5 py-0.5 font-sans text-[10px] text-[var(--fy-fg-m)]">
          กะปัจจุบัน
        </span>
      </div>
      <dl className="flex flex-col gap-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="font-sans text-xs text-[var(--fy-fg-m)]">{label}</dt>
            <dd className="font-mono text-xs font-bold tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
          <dt className="font-sans text-xs font-semibold">เงินสดตามระบบควรมี</dt>
          <dd className="font-mono text-sm font-bold tabular-nums text-[#A6FF00]">{baht(expected)}</dd>
        </div>
      </dl>
      {discrepancy !== 0 && (
        <p role="alert" className="mt-2 rounded-lg bg-[#FF453A]/10 px-2 py-1.5 font-sans text-[11px] font-semibold text-[#FF453A]">
          ⚠️ ยอดไม่ตรงกับเซิร์ฟเวอร์ {discrepancy > 0 ? "+" : ""}
          {discrepancy.toLocaleString("th-TH")} บาท — กรุณาตรวจสอบ
        </p>
      )}
    </section>
  );
}
