import React from "react";
import { classifyOrderPayment } from "@/lib/sales-totals";
import { TriangleAlert } from "@/components/staff/StaffLucide3DBridge";
import {
  JgButton,
  JgCard,
  JgKpiTile,
  JgPill,
  JgSectionHeader,
  type JgButtonTone,
  type JgTone,
} from "@/components/ui/jaguar-executive";

const baht = (n: number): string => `฿${Math.round(n).toLocaleString("th-TH")}`;

const CHANNEL_COLORS = {
  cash: "var(--jg-pos-emerald)",
  transfer: "var(--jg-qr-blue)",
  other: "var(--jg-amber-tea)",
} as const;

export function StaffAlertStrip({ items }: { items: { severity: "error" | "warn"; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div id="staff-discrepancy-alert" role="alert" className="flex flex-col gap-1.5">
      {items.map((item, i) => {
        const error = item.severity === "error";
        return (
          <div
            key={i}
            className="jg-card jg-card--compact flex items-center gap-2 text-xs font-semibold"
            style={{
              borderColor: error ? "var(--jg-danger-coral)" : "var(--jg-amber-tea)",
              color: error ? "var(--jg-danger-coral)" : "var(--jg-amber-tea)",
              backgroundColor: error ? "var(--jg-danger-coral-muted)" : "var(--jg-amber-tea-muted)",
            }}
          >
            <TriangleAlert size={16} />
            <span>{item.text}</span>
          </div>
        );
      })}
    </div>
  );
}

export interface KpiBentoCard {
  id: string;
  title: string;
  valueThb: number | null;
  periodLabel: string;
  description?: string;
  footer?: string;
  tone?: "lime" | "gold" | "sky" | "emerald";
  channelBar?: { cash: number; transfer: number; other: number; total: number };
  sparklinePoints?: number[];
}

const KPI_TONES: Record<NonNullable<KpiBentoCard["tone"]>, JgTone> = {
  lime: "emerald",
  gold: "gold",
  sky: "blue",
  emerald: "emerald",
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
      <path
        d={d}
        fill="none"
        stroke="var(--jg-pos-emerald)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KpiBentoGrid({ cards }: { cards: KpiBentoCard[] }) {
  return (
    <div id="staff-kpi-bento" className="grid grid-cols-2 gap-2.5">
      {cards.map((card) => {
        const barTotal = card.channelBar?.total ?? 0;
        return (
          <JgKpiTile
            key={card.id}
            aria-label={card.title}
            title={card.title}
            value={card.valueThb == null ? "—" : baht(card.valueThb)}
            period={card.periodLabel}
            tone={KPI_TONES[card.tone ?? "lime"]}
          >
            {card.description && (
              <p className="mt-1 font-sans text-[10px] leading-snug text-[var(--jg-text-secondary)]">
                {card.description}
              </p>
            )}
            {card.channelBar && barTotal > 0 && (
              <div className="mt-2">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--jg-border)]">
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
                <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 font-sans text-[10px] text-[var(--jg-text-secondary)]">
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
              <p className="mt-1.5 truncate font-sans text-[10px] text-[var(--jg-text-secondary)]">{card.footer}</p>
            )}
          </JgKpiTile>
        );
      })}
    </div>
  );
}

/** Thumb-friendly quick actions (no POS — Center FAB owns sales). */
export function QuickActionsRow({
  onNavigate,
}: {
  onNavigate: (view: "ledger" | "stock" | "shift") => void;
}) {
  const actions: { view: "ledger" | "stock" | "shift"; label: string; tone: JgButtonTone }[] = [
    { view: "ledger", label: "ลงจ่าย", tone: "gold" },
    { view: "stock", label: "ซื้อของ", tone: "purple" },
    { view: "shift", label: "ปิดกะ", tone: "blue" },
  ];
  return (
    <div id="staff-quick-actions" className="grid grid-cols-3 gap-2">
      {actions.map((a) => (
        <JgButton
          key={a.view}
          tone={a.tone}
          onClick={() => onNavigate(a.view)}
          className="jg-btn--compact min-h-11 whitespace-nowrap px-1 text-xs"
        >
          {a.label}
        </JgButton>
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

export function BillTicketList({ bills, onViewAll }: { bills: BillTicketItem[]; onViewAll: () => void }) {
  return (
    <section id="staff-bill-ticket-list" aria-label="บิลล่าสุด">
      <JgSectionHeader
        title="บิลล่าสุด"
        action={
          <JgButton tone="ghost" onClick={onViewAll} className="jg-btn--compact min-h-8 px-2 text-xs">
            ดูทั้งหมด
          </JgButton>
        }
      />
      {bills.length === 0 ? (
        <JgCard className="jg-card--compact text-center font-sans text-xs text-[var(--jg-text-secondary)]">
          ยังไม่มีบิล
        </JgCard>
      ) : (
        <ul className="flex flex-col gap-2">
          {bills.map((bill) => {
            const channel = classifyOrderPayment(bill.area);
            return (
              <li key={bill.code} className="jg-ticket flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: CHANNEL_COLORS[channel] }}
                    aria-label={CHANNEL_LABEL[channel]}
                  />
                  <div className="min-w-0">
                    <p className="jg-num truncate text-xs font-bold">{bill.code}</p>
                    <p className="font-sans text-[10px] text-[var(--jg-text-secondary)]">
                      {CHANNEL_LABEL[channel]}
                    </p>
                  </div>
                </div>
                <p className="jg-num shrink-0 text-sm font-bold">{baht(bill.total)}</p>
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
  cashExpected: number;
}

export function ShiftCashReconcile(p: ShiftCashReconcileProps) {
  const expected = p.openingFloat + p.cashSalesIn - p.cashExpensesOut - p.counterWithdrawalsOut;
  const discrepancy = Math.round(expected - p.cashExpected);
  const rows: [string, string][] = [
    ["ยอดเปิดเก๊ะ", baht(p.openingFloat)],
    ["+ รับเงินสดหน้าร้าน", baht(p.cashSalesIn)],
    ["- รายจ่ายเงินสด", baht(p.cashExpensesOut)],
    ["- เบิกเงินสดเคาน์เตอร์", baht(p.counterWithdrawalsOut)],
  ];
  return (
    <JgCard id="staff-shift-cash-reconcile" className="jg-card--compact" aria-label="กระทบยอดเงินสดปิดกะ">
      <JgSectionHeader
        title="กระทบยอดเงินสดกะปัจจุบัน"
        action={<JgPill tone="slate">กะปัจจุบัน</JgPill>}
      />
      <dl className="flex flex-col gap-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="font-sans text-xs text-[var(--jg-text-secondary)]">{label}</dt>
            <dd className="jg-num text-xs font-bold">{value}</dd>
          </div>
        ))}
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--jg-border)] pt-2">
          <dt className="font-sans text-xs font-semibold">เงินสดตามระบบควรมี</dt>
          <dd className="jg-num text-sm font-bold text-[var(--jg-pos-emerald)]">{baht(expected)}</dd>
        </div>
      </dl>
      {discrepancy !== 0 && (
        <div
          role="alert"
          className="jg-card jg-card--compact mt-2 flex items-center gap-2 font-sans text-[11px] font-semibold text-[var(--jg-danger-coral)]"
        >
          <TriangleAlert size={15} />
          <span>
            ยอดไม่ตรงกับเซิร์ฟเวอร์ {discrepancy > 0 ? "+" : ""}
            {discrepancy.toLocaleString("th-TH")} บาท — กรุณาตรวจสอบ
          </span>
        </div>
      )}
    </JgCard>
  );
}
