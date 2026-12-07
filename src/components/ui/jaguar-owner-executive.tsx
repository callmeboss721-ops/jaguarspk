import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Lock,
  Plus,
  Stamp,
  Users,
} from "lucide-react";
import { useShop } from "@/lib/loyalty";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { FeedItem } from "@/lib/ledger-api";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { playSfx } from "@/lib/sfx";
import { readStaffSession, STAFF_EVENT } from "@/components/staff-gate";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { JaguarVipRetentionRadar } from "@/components/ui/jaguar-vip-retention-radar";
import { JaguarPeakHeatmap } from "@/components/ui/jaguar-peak-heatmap";

export type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  setToast?: (t: StaffToast) => void;
  onError?: (e: unknown) => void;
}

export function JaguarOwnerExecutive({
  isOwner = true,
  dash,
  orders,
  completionPct,
  maxBar,
  onViewChange,
  onPickMember,
  onExportCsv,
  onEditOrder,
  token,
  setToast,
}: JaguarOwnerExecutiveProps) {
  const shop = useShop();
  const [hoverBar, setHoverBar] = useState<number | null>(null);
  const [fallbackToken, setFallbackToken] = useState<string>("");

  // Client-only session token fallback when `token` prop is omitted (pre-M2 compatibility).
  useEffect(() => {
    if (token !== undefined) return;
    const sync = () => setFallbackToken(readStaffSession()?.token ?? "");
    sync();
    window.addEventListener(STAFF_EVENT, sync);
    return () => window.removeEventListener(STAFF_EVENT, sync);
  }, [token]);

  const effectiveToken = token !== undefined ? token : fallbackToken;

  const todayRev = dash?.todayRevenue ?? 0;
  const weekRev = useMemo(
    () => (dash?.weeklyBars ?? []).reduce((s, b) => s + b.revenue, 0),
    [dash?.weeklyBars],
  );
  const validOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders],
  );
  const avgBill = useMemo(
    () => (validOrders.length > 0 ? Math.round(validOrders.reduce((s, o) => s + o.total, 0) / validOrders.length) : 0),
    [validOrders],
  );

  const hotTop = useMemo(() => {
    const withSold = shop.menu.filter((m) => (m.soldCount ?? 0) > 0);
    if (withSold.length > 0) {
      return [...withSold].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0)).slice(0, 5);
    }
    return shop.menu.slice(0, 5);
  }, [shop.menu]);

  const activeBar = hoverBar != null ? dash?.weeklyBars?.[hoverBar] : dash?.weeklyBars?.[dash.weeklyBars.length - 1];

  const navigate = (view: LegacyOwnerView) => {
    playSfx("tap");
    onViewChange(view);
  };

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="staff-dash-panel">
      <MedallionSectionHeader
        icon="/brand/staff/nav-png/dash.png"
        title="ภาพรวมร้าน · แดชบอร์ดเจ้าของ"
        subtitle="JAGUAR SPK · สถิติยอดขายสด 24 ชม."
        badge="สด 24 ชม."
      />
      {/* Staff Read-Only Notice */}
      {!isOwner && (
        <div
          className="fy-card flex flex-wrap items-center justify-between gap-2 border-emerald-500/30 bg-emerald-500/8 px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูรายงานยอดขายและสินค้าได้ครบทุกส่วน
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--fy-fg-m)]">
            <Lock size={11} /> แก้ไขยอดบิล/ราคา/สต๊อก เฉพาะเจ้าของร้าน
          </span>
        </div>
      )}

      {/* ── 1. 4 KPI Stat Cards ── */}
      <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4" id="owner-bento-grid">
        {/* Card 1: Total Sales Today */}
        <div
          className="fy-card relative flex min-w-0 flex-col justify-between overflow-hidden border-emerald-500/30 p-3.5 sm:p-4"
          id="bento-hero-revenue"
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/75 bg-gradient-to-br from-[#071f13] to-[#1a1507] p-1 shadow-sm">
                <img src="/brand/pos/pos-total-2026.webp" alt="" className="h-full w-full object-contain" />
              </span>
              <span className="truncate text-xs font-bold text-[var(--fy-fg-m)]">ยอดขายวันนี้</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("ledger")}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 -my-2 -mr-1.5 text-[11px] font-bold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              บัญชี →
            </button>
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl font-black tracking-tight text-emerald-700 sm:text-3xl dark:text-emerald-300" id="dash-revenue-today">
              ฿{todayRev.toLocaleString("th-TH")}
            </p>
            {todayRev > 0 && <ThaiCashBreakdownStrip amount={todayRev} maxChips={3} size="xs" className="mt-1.5" />}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[11px]">
            <span className="text-[var(--fy-fg-m)]">รวม 7 วัน</span>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono font-bold text-emerald-700 dark:text-emerald-300">
              ฿{weekRev.toLocaleString("th-TH")}
            </span>
          </div>
        </div>

        {/* Card 2: Total Orders Delivered */}
        <div className="fy-card relative flex min-w-0 flex-col justify-between overflow-hidden border-sky-500/30 p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-blue-600" />
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/75 bg-gradient-to-br from-[#071f13] to-[#1a1507] p-1 shadow-sm">
                <img src="/brand/staff/nav-png/orders.png" alt="" className="h-full w-full object-contain" />
              </span>
              <span className="truncate text-xs font-bold text-[var(--fy-fg-m)]">จำนวนบิลวันนี้</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("orders")}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 -my-2 -mr-1.5 text-[11px] font-bold text-sky-600 hover:underline dark:text-sky-400"
            >
              ดูบิล →
            </button>
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl font-black tracking-tight text-sky-700 sm:text-3xl dark:text-sky-300">
              {dash?.todayDelivered ?? 0}{" "}
              <span className="font-sans text-xs font-semibold text-[var(--fy-fg-m)]">บิล</span>
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[11px]">
            <span className="text-[var(--fy-fg-m)]">ค้างส่ง {dash?.activeOrders ?? 0} บิล</span>
            <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono font-bold text-sky-700 dark:text-sky-300">
              สำเร็จ {completionPct}%
            </span>
          </div>
        </div>

        {/* Card 3: Total Members */}
        <div className="fy-card relative flex min-w-0 flex-col justify-between overflow-hidden border-amber-500/30 p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-600" />
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/75 bg-gradient-to-br from-[#071f13] to-[#1a1507] p-1 shadow-sm">
                <img src="/brand/staff/nav-png/stamp.png" alt="" className="h-full w-full object-contain" />
              </span>
              <span className="truncate text-xs font-bold text-[var(--fy-fg-m)]">สมาชิกสะสมแต้ม</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("stamp")}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 -my-2 -mr-1.5 text-[11px] font-bold text-amber-600 hover:underline dark:text-amber-400"
            >
              ปั๊มแต้ม →
            </button>
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl font-black tracking-tight text-amber-700 sm:text-3xl dark:text-amber-300">
              {dash?.totalMembers ?? 0}{" "}
              <span className="font-sans text-xs font-semibold text-[var(--fy-fg-m)]">คน</span>
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--fy-border)] pt-2 text-[11px]">
            <span className="text-[var(--fy-fg-m)]">ปั๊มวันนี้ +{dash?.todayStamps ?? 0}</span>
            <span
              className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono font-bold text-amber-800 dark:text-amber-300"
              id="dash-stamps-today"
            >
              แลกฟรี {dash?.todayRedeems ?? 0}
            </span>
          </div>
        </div>

        {/* Card 4: Average Ticket */}
        <div className="fy-card relative flex min-w-0 flex-col justify-between overflow-hidden border-violet-500/30 p-3.5 sm:p-4">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-indigo-600" />
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/75 bg-gradient-to-br from-[#071f13] to-[#1a1507] p-1 shadow-sm">
                <img src="/brand/pos/pos-pay-cash-2026.webp" alt="" className="h-full w-full object-contain" />
              </span>
              <span className="truncate text-xs font-bold text-[var(--fy-fg-m)]">ยอดเฉลี่ยต่อบิล</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("vault")}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 -my-2 -mr-1.5 text-[11px] font-bold text-violet-600 hover:underline dark:text-violet-400"
              id="dash-goto-vault"
            >
              โอนเก็บกำไร →
            </button>
          </div>
          <div className="mt-3">
            <p className="font-mono text-2xl font-black tracking-tight text-violet-700 sm:text-3xl dark:text-violet-300">
              ฿{avgBill.toLocaleString("th-TH")}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--fy-border)] pt-2 text-[11px]">
            <span className="text-[var(--fy-fg-m)]">รวม {validOrders.length} บิลล่าสุด</span>
            <button
              type="button"
              onClick={() => navigate("pos")}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 text-xs font-bold text-white shadow-2xs transition hover:brightness-110 active:scale-95"
              id="owner-quick-pos"
            >
              <Plus size={13} /> ขาย POS
            </button>
          </div>
        </div>
      </div>

      {/* ── 2. 7-Day Pill-Bar Chart (Left) + Favorite Products Table (Right) ── */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left (7 cols): 7-Day Sales Pill Chart */}
        <section className="fy-card flex min-w-0 flex-col justify-between p-4 sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold">สถิติยอดขาย 7 วันย้อนหลัง</h2>
              <p className="text-xs text-[var(--fy-fg-m)]">
                {activeBar ? `${activeBar.full} · ฿${activeBar.revenue.toLocaleString("th-TH")} (${activeBar.orders} บิล)` : "แตะแท่งกราฟเพื่อดูยอดรายวัน"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx("save");
                onExportCsv();
              }}
              className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
              id="dash-export-csv"
            >
              <Download size={14} /> ส่งออก CSV
            </button>
          </div>

          {/* Rounded Pill Track Bars */}
          <div className="my-5 grid h-44 grid-cols-7 items-end gap-2 sm:gap-4">
            {(dash?.weeklyBars ?? []).map((bar, idx) => {
              const score = bar.revenue > 0 ? bar.revenue : bar.orders * 80;
              const pct = score > 0 ? Math.max(16, Math.round((score / Math.max(1, maxBar)) * 100)) : 8;
              const isSelected = hoverBar != null ? hoverBar === idx : idx === (dash?.weeklyBars.length ?? 7) - 1;
              return (
                <button
                  key={bar.full}
                  type="button"
                  onMouseEnter={() => setHoverBar(idx)}
                  onMouseLeave={() => setHoverBar(null)}
                  onClick={() => {
                    playSfx("tap");
                    setHoverBar(idx);
                  }}
                  className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
                >
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                      isSelected && bar.revenue > 0
                        ? "bg-gradient-to-r from-indigo-600 to-emerald-600 text-white shadow-xs"
                        : "text-[var(--fy-fg-m)]"
                    }`}
                  >
                    {bar.revenue > 0 ? `฿${bar.revenue}` : "–"}
                  </span>
                  <div className="relative flex h-32 w-full max-w-[38px] items-end overflow-hidden rounded-2xl bg-[var(--fy-muted)] p-1 ring-1 ring-[var(--fy-border)]">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-xl transition-all duration-300 ${
                        isSelected
                          ? "bg-gradient-to-t from-emerald-600 via-teal-500 to-emerald-400 shadow-[0_4px_14px_rgb(5_150_105/0.45)]"
                          : score > 0
                            ? "bg-gradient-to-t from-indigo-500/45 to-sky-400/55 group-hover:from-emerald-500/65 group-hover:to-teal-400/75"
                            : "bg-slate-300/40 dark:bg-white/5"
                      }`}
                    />
                  </div>
                  <span className={`text-xs font-bold ${isSelected ? "text-emerald-600 dark:text-emerald-400" : "text-[var(--fy-fg-m)]"}`}>
                    {bar.day}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bottom Summary Metrics Row */}
          <div className="grid grid-cols-3 gap-3 border-t border-[var(--fy-border)] pt-3">
            <div>
              <p className="text-[11px] text-[var(--fy-fg-m)]">ยอดรวม 7 วัน</p>
              <p className="font-mono text-base font-black sm:text-lg">฿{weekRev.toLocaleString("th-TH")}</p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--fy-fg-m)]">ยอดวันนี้</p>
              <p className="font-mono text-base font-black text-emerald-600 dark:text-emerald-400 sm:text-lg">
                +฿{todayRev.toLocaleString("th-TH")}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--fy-fg-m)]">อัตราจัดส่งสำเร็จ</p>
              <p className="font-mono text-base font-black sm:text-lg">{completionPct}%</p>
            </div>
          </div>
        </section>

        {/* Right (5 cols): Favorite Products Table */}
        <section className="fy-card flex min-w-0 flex-col justify-between p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-extrabold">สินค้าขายดีประจำร้าน</h2>
              <p className="text-xs text-[var(--fy-fg-m)]">เรียงตามจำนวนที่สั่งจริง</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("menu")}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1.5 -my-2 -mr-1.5 text-xs font-bold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              จัดการเมนู →
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-[var(--fy-border)]">
            <div className="grid grid-cols-[1fr_auto] bg-[var(--fy-muted)] px-3 py-2 text-[11px] font-bold text-[var(--fy-fg-m)]">
              <span>ชื่อสินค้า</span>
              <span>ยอดขาย</span>
            </div>
            <ul className="divide-y divide-[var(--fy-border)]">
              {hotTop.map((item) => {
                const catBadge =
                  item.cat === "flower"
                    ? "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300"
                    : item.cat === "smoke"
                      ? "bg-sky-500/12 text-sky-700 dark:text-sky-300"
                      : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
                return (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img
                        src={item.image}
                        alt=""
                        className="size-9 shrink-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-muted)] p-0.5 object-contain"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">{item.name}</p>
                        <span className={`inline-block rounded px-1.5 py-0.2 font-mono text-[10px] font-bold ${catBadge}`}>
                          ฿{item.price}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-bold text-[var(--fy-fg-m)]">
                      {item.soldCount && item.soldCount > 0 ? `${item.soldCount} ชิ้น` : "ยอดนิยม"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      {/* ── 3. VIP Retention Radar ("เรดาร์ลูกค้า VIP · แต้มใกล้ครบ 10") ── */}
      {effectiveToken && (
        <JaguarVipRetentionRadar token={effectiveToken} onPickMember={onPickMember} setToast={setToast} />
      )}

      {/* ── 4. Peak Hour Heatmap ("กราฟช่วงเวลาทอง · 24 ชม.") ── */}
      {effectiveToken && <JaguarPeakHeatmap token={effectiveToken} />}

      {/* ── 5. Top 10 Members & Recent Stamp Activity ── */}
      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
        <section className="fy-card min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-extrabold">
              <Users size={16} className="text-emerald-600" /> ลูกค้าประจำสะสมแต้มสูงสุด (10 อันดับ)
            </h3>
            <span className="text-xs text-[var(--fy-fg-m)]">แตะชื่อเพื่อปั๊มแต้ม</span>
          </div>
          {!dash?.topMembers.length ? (
            <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--fy-border)] overflow-hidden rounded-xl border border-[var(--fy-border)]" id="dash-top-members">
              {dash.topMembers.slice(0, 10).map((m, i) => (
                <li key={`${m.memberCode}-${i}`}>
                  <button
                    type="button"
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-[var(--fy-muted)] active:scale-[0.99]"
                    onClick={() => {
                      playSfx("tap");
                      onPickMember(m.memberCode);
                    }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">
                        #{i + 1} {m.memberCode}
                      </p>
                      <p className="text-[11px] text-[var(--fy-fg-m)]">
                        กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-emerald-500/12 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {m.totalStamps} แต้ม
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="fy-card min-w-0 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-extrabold">
            <ClipboardList size={16} className="text-amber-600" /> ประวัติปั๊มแต้ม &amp; แลกฟรีล่าสุด (10 รายการ)
          </h3>
          {!dash?.recentEvents.length ? (
            <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีรายการปั๊มแต้ม</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--fy-border)] rounded-xl border border-[var(--fy-border)] text-xs">
              {dash.recentEvents.slice(0, 10).map((ev) => {
                const isRedeem = ev.action === "redeem" || ev.delta <= -10;
                return (
                  <li key={ev.id} className="flex min-h-[44px] items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-bold">
                        {ev.memberCode} ·{" "}
                        <span className={isRedeem ? "text-amber-600 dark:text-amber-300" : "text-emerald-600 dark:text-emerald-300"}>
                          {isRedeem ? "แลกฟรี" : ev.delta > 0 ? `+${ev.delta} แต้ม` : `${ev.delta} แต้ม`}
                        </span>
                      </p>
                      <p className="text-[11px] text-[var(--fy-fg-m)]">
                        {ev.kind === "kratom" ? "บัตรน้ำกระท่อม" : "บัตรดอกกัญชา"} · คงเหลือ {ev.pointsAfter}/10
                      </p>
                    </div>
                    <Stamp size={14} className="shrink-0 text-[var(--fy-fg-m)]" />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── 6. Live Order & Transaction Table/List ── */}
      <TransactionHistoryList
        title="ประวัติบิลขาย & ธุรกรรมล่าสุด"
        emptyText="ยังไม่มีรายการบิลขายในระบบ"
        canEdit={isOwner}
        onEdit={isOwner ? onEditOrder : undefined}
        items={validOrders.slice(0, 30).map<FeedItem>((o) => ({
          key: `exec-o-${o.id}`,
          id: null,
          orderCode: o.orderCode,
          kind: "income",
          src: "order",
          amount: o.total,
          area: o.area,
          note: o.note,
          label: `บิล ${o.orderCode}`,
          sub: [
            o.area ?? "เดลิเวอรี่",
            o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", "),
            o.note ?? null,
            o.staffLabel ? `โดย ${o.staffLabel}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          at: o.createdAt,
          counted: true,
        }))}
      />
    </div>
  );
}
