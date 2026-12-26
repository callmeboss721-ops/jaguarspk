import React from "react";
import { classifyOrderPayment } from "@/lib/sales-totals";
import { TriangleAlert } from "@/components/staff/StaffLucide3DBridge";
import {
  JgButton,
  JgCard,
  JgKpiTile,
  JgPill,
  JgSectionHeader,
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
            className="jg-staff-kpi"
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
              <p className="mt-1.5 font-sans text-[10px] leading-snug text-[var(--jg-text-secondary)]">{card.footer}</p>
            )}
          </JgKpiTile>
        );
      })}
    </div>
  );
}

export interface SalesBreakdownData {
  total: number;
  orderCount: number;
  avgBill: number;
  channels: { cash: number; qr: number; delivery: number };
}

const BREAKDOWN_CHANNELS = [
  { key: "cash", label: "เงินสด", color: "var(--jg-pos-emerald)" },
  { key: "qr", label: "โอน QR", color: "var(--jg-qr-blue)" },
  { key: "delivery", label: "เดลิเวอรี่", color: "var(--jg-amber-tea)" },
] as const;

export function SalesBreakdownDonut({ data }: { data: SalesBreakdownData | null }) {
  const total = data?.total ?? 0;
  const parts = data
    ? BREAKDOWN_CHANNELS.map((c) => ({ ...c, value: Math.max(0, data.channels[c.key]) }))
    : [];
  const sum = parts.reduce((acc, p) => acc + p.value, 0);
  let offset = 0;
  return (
    <JgCard id="staff-sales-breakdown" className="jg-staff-panel jg-card--compact" aria-label="สรุปสัดส่วนรายรับ">
      <JgSectionHeader
        title="สรุปสัดส่วนรายรับ (Sales Breakdown)"
        action={<JgPill tone="slate">24 ชม.</JgPill>}
      />
      {!data || sum <= 0 ? (
        <p className="py-4 text-center font-sans text-xs text-[var(--jg-text-secondary)]">
          ยังไม่มีข้อมูลยอดขายในช่วงนี้
        </p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <div className="relative size-28 shrink-0">
              <svg viewBox="0 0 42 42" className="size-full -rotate-90" aria-hidden="true">
                <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--jg-border)" strokeWidth="6" />
                {parts.map((p) => {
                  const pct = (p.value / sum) * 100;
                  const dash = `${pct} ${100 - pct}`;
                  const dashoffset = 100 - offset;
                  offset += pct;
                  if (pct <= 0) return null;
                  return (
                    <circle
                      key={p.key}
                      cx="21"
                      cy="21"
                      r="15.9155"
                      fill="none"
                      stroke={p.color}
                      strokeWidth="6"
                      strokeDasharray={dash}
                      strokeDashoffset={dashoffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="jg-num text-sm font-bold text-[var(--jg-text-primary)]">{baht(total)}</span>
                <span className="font-sans text-[9px] text-[var(--jg-text-secondary)]">ยอดขายรวม</span>
              </div>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
              {parts.map((p) => {
                const pct = sum > 0 ? Math.round((p.value / sum) * 100) : 0;
                return (
                  <li key={p.key} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="truncate font-sans text-[var(--jg-text-secondary)]">{p.label}</span>
                    </span>
                    <span className="jg-num shrink-0 font-bold text-[var(--jg-text-primary)]">
                      {baht(p.value)} <span className="font-sans font-normal text-[var(--jg-text-secondary)]">({pct}%)</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="mt-2 border-t border-[var(--jg-border)] pt-2 text-right font-sans text-[11px] text-[var(--jg-text-secondary)]">
            บิลทั้งหมด <span className="jg-num font-bold text-[var(--jg-text-primary)]">{data.orderCount}</span> บิล
            <span className="mx-1.5">•</span>
            เฉลี่ย/บิล <span className="jg-num font-bold text-[var(--jg-text-primary)]">{baht(data.avgBill)}</span>
          </p>
        </>
      )}
    </JgCard>
  );
}

export function QuickActionsRow({
  onNavigate,
}: {
  onNavigate: (view: "pos" | "ledger" | "stock" | "shift") => void;
}) {
  const actions: { view: "pos" | "ledger" | "stock" | "shift"; label: string; accent: string }[] = [
    { view: "pos", label: "ขาย/POS", accent: "var(--jg-pos-emerald)" },
    { view: "ledger", label: "ลงจ่าย (รายจ่าย)", accent: "var(--jg-danger-coral)" },
    { view: "stock", label: "ซื้อของ / สต็อก", accent: "var(--jg-system-silver)" },
    { view: "shift", label: "ปิดกะ / สรุป", accent: "var(--jg-safe-gold)" },
  ];
  return (
    <div id="staff-quick-actions" className="grid grid-cols-4 gap-2">
      {actions.map((a) => (
        <JgButton
          key={a.view}
          tone="ghost"
          onClick={() => onNavigate(a.view)}
          style={{ "--jg-staff-accent": a.accent } as React.CSSProperties}
          className="jg-staff-btn jg-btn--compact min-h-12 whitespace-normal px-1 text-center text-[11px] font-bold leading-snug"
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
const TICKET_CHANNEL_COLORS = { cash: "#00A651", transfer: "#0088FF", other: "#EF4444" } as const;

export function BillTicketList({ bills, onViewAll }: { bills: BillTicketItem[]; onViewAll: () => void }) {
  return (
    <section id="staff-bill-ticket-list" aria-label="บิลล่าสุด">
      <JgSectionHeader
        title="บิลล่าสุด"
        action={
          <JgButton tone="ghost" onClick={onViewAll} className="jg-staff-btn jg-btn--compact min-h-8 px-2 text-xs">
            ดูทั้งหมด
          </JgButton>
        }
      />
      {bills.length === 0 ? (
        <JgCard className="jg-staff-panel jg-card--compact text-center font-sans text-xs text-[var(--jg-text-secondary)]">
          ยังไม่มีบิล
        </JgCard>
      ) : (
        <ul className="flex flex-col gap-2">
          {bills.map((bill) => {
            const channel = classifyOrderPayment(bill.area);
            return (
              <li
                key={bill.code}
                className="jg-staff-ticket jg-ticket flex items-center justify-between gap-2 px-3 py-2.5"
                style={{ "--ticket-accent": TICKET_CHANNEL_COLORS[channel] } as React.CSSProperties}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: TICKET_CHANNEL_COLORS[channel] }}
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
  const matched = discrepancy === 0;
  const equation: [string, string][] = [
    ["เงินทอนเริ่มต้น", baht(p.openingFloat)],
    ["+ รับเงินสด", baht(p.cashSalesIn)],
    ["− รายจ่าย", baht(p.cashExpensesOut)],
    ["− เบิกเคาน์เตอร์", baht(p.counterWithdrawalsOut)],
  ];
  return (
    <JgCard id="staff-shift-cash-reconcile" className="jg-staff-panel jg-card--compact" aria-label="กระทบยอดเงินสดปิดกะ">
      <JgSectionHeader
        title="ตรวจสอบสถานะการการเงิน (Reconciliation)"
        action={
          <JgPill tone={matched ? "emerald" : "coral"}>{matched ? "ตรงระบบ" : "ไม่ตรง"}</JgPill>
        }
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {equation.map(([label, value]) => (
          <span key={label} className="inline-flex items-baseline gap-1 font-sans text-[11px]">
            <span className="text-[var(--jg-text-secondary)]">{label}</span>
            <span className="jg-num font-bold text-[var(--jg-text-primary)]">{value}</span>
          </span>
        ))}
        <span className="inline-flex items-baseline gap-1 font-sans text-[11px]">
          <span className="font-bold">=</span>
          <span className="text-[var(--jg-text-secondary)]">ยอดเงินในระบบ</span>
          <span className="jg-num font-bold text-[var(--jg-pos-emerald)]">{baht(expected)}</span>
        </span>
      </div>
      <p className="mt-1 font-sans text-[11px] text-[var(--jg-text-secondary)]">
        เงินสดตามเซิร์ฟเวอร์ <span className="jg-num font-bold text-[var(--jg-text-primary)]">{baht(p.cashExpected)}</span>
      </p>
      {matched ? (
        <p className="mt-2 flex items-center gap-1.5 font-sans text-[11px] font-semibold text-[var(--jg-pos-emerald)]">
          <span aria-hidden="true">✓</span>
          <span>เงินสดจริงในเก๊ะ &amp; เซฟ: ครบถ้วน (ตรงระบบ)</span>
        </p>
      ) : (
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
