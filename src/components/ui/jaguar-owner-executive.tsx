import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BarChart3,
  Bike,
  ClipboardList,
  Crown,
  Download,
  Flame,
  Stamp,
  TrendingUp,
  Users,
} from "lucide-react";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";
import { useShop } from "@/lib/loyalty";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { TransactionHistoryList } from "@/components/ui/transaction-history";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import type { FeedItem } from "@/lib/ledger-api";

const E_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

function fmtTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Bangkok",
    }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

export function JaguarOwnerExecutive({
  dash,
  orders,
  completionPct,
  maxBar,
  onViewChange,
  onPickMember,
  onExportCsv,
}: {
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  onViewChange: (v: OwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
}) {
  const shop = useShop();
  const [hoverBar, setHoverBar] = useState<number | null>(null);

  const todayRev = dash?.todayRevenue ?? 0;
  const weekRev = (dash?.weeklyBars ?? []).reduce((s, b) => s + (b.revenue || 0), 0);
  const weekOrders = (dash?.weeklyBars ?? []).reduce((s, b) => s + (b.orders || 0), 0);
  const avgBill = weekOrders > 0 ? Math.round(weekRev / weekOrders) : 0;

  const hotTop = shop.menu
    .filter((m) => Boolean(m.hotRank && m.hotRank <= 4))
    .sort((a, b) => (a.hotRank ?? 99) - (b.hotRank ?? 99));

  const lowStockItems = shop.menu.filter(
    (m) => m.stockQty !== undefined && m.stockQty <= (m.stockLow ?? 5),
  );

  return (
    <div className="grid gap-4" id="staff-dash-panel">
      {/* ── 1. Royal Emerald-Gold Owner Hero Banner ── */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/50 bg-gradient-to-br from-[#062b17] via-[#04190d] to-[#1a1303] p-4 shadow-[0_18px_38px_rgb(0_0_0/0.65)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-amber-400/10 blur-2xl"
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 w-full flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <BrandEyebrow tone="gold" icon={<Crown size={12} />} className="whitespace-nowrap">
                Owner Executive Suite
              </BrandEyebrow>
              {lowStockItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => onViewChange("stock")}
                  className="rounded-full border border-red-400/50 bg-red-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-red-200"
                >
                  ⚠️ สต๊อกใกล้หมด {lowStockItems.length} รายการ →
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <div>
                <p className="text-xs font-semibold text-emerald-200/80">ยอดขายวันนี้ (รับจริง)</p>
                <div id="dash-revenue-today">
                  <BrandPrice amount={todayRev} size="xl" />
                </div>
                {todayRev > 0 && <ThaiCashBreakdownStrip amount={todayRev} maxChips={4} size="xs" className="mt-1" />}
              </div>
              <div className="border-l border-white/15 pl-4">
                <p className="text-[11px] font-semibold text-amber-200/75">สะสม 7 วัน</p>
                <p className="font-display text-lg font-extrabold text-emerald-200">
                  ฿{weekRev.toLocaleString("th-TH")}
                </p>
              </div>
              {avgBill > 0 && (
                <div className="border-l border-white/15 pl-4">
                  <p className="text-[11px] font-semibold text-amber-200/75">เฉลี่ย/บิล</p>
                  <p className="font-display text-lg font-extrabold text-white">฿{avgBill}</p>
                </div>
              )}
            </div>
          </div>

          <JaguarMascot
            variant="jaguar"
            pose="idle"
            autoNightChill
            className="h-28 w-20 shrink-0 sm:h-32 sm:w-24"
            tapLine="กิจการรุ่งเรืองครับบอส! 👑"
          />
        </div>

        {/* 4 One-Tap Owner Command Shortcuts (full banner width) */}
        <div className="mt-4 grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { id: "pos" as OwnerView, label: "ขาย POS", full: "ขายหน้าร้าน POS", img: "/brand/pos/pos-counter-badge.webp" },
            { id: "ledger" as OwnerView, label: "บัญชีร้าน", full: "บัญชี รายรับ-จ่าย", img: "/brand/staff/staff-nav-dash.webp" },
            { id: "stock" as OwnerView, label: "เช็กสต๊อก", full: "สต๊อก & รับของ", img: "/brand/staff/staff-nav-orders.webp" },
            { id: "menu" as OwnerView, label: "แก้ราคา", full: "แก้ราคา / ของหมด", img: "/brand/staff/staff-nav-menu.webp" },
          ].map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => onViewChange(q.id)}
              className="flex min-w-0 items-center gap-2 rounded-2xl border border-amber-400/30 bg-black/45 px-3 py-2.5 text-left text-xs font-extrabold text-amber-100 transition hover:border-amber-400/70 active:scale-95"
              id={`owner-quick-${q.id}`}
            >
              <img src={q.img} alt="" className="size-6 shrink-0 object-contain" />
              <span className="truncate sm:hidden">{q.label}</span>
              <span className="hidden truncate sm:inline">{q.full}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── 2. 4 Core KPI Tiles ── */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="fy-card border-emerald-400/35 p-4">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="text-xs font-bold">ส่งสำเร็จวันนี้</span>
            <TrendingUp size={15} />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-white">
            {dash?.todayDelivered ?? 0} <span className="text-sm font-semibold text-[var(--fy-fg-m)]">บิล</span>
          </p>
          <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">อัตราสำเร็จรวม {completionPct}%</p>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-amber-300">
            <span className="text-xs font-bold">แต้มที่ปั๊มวันนี้</span>
            <Stamp size={15} />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-[var(--fy-600)]" id="dash-stamps-today">
            +{dash?.todayStamps ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">แลกฟรีวันนี้ {dash?.todayRedeems ?? 0} ครั้ง</p>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-[var(--fy-fg-m)]">
            <span className="text-xs font-bold">ออเดอร์ค้างส่ง</span>
            <Bike size={15} className="text-amber-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold">{dash?.activeOrders ?? 0}</p>
          <button
            type="button"
            onClick={() => onViewChange("orders")}
            className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--fy-600)] hover:underline"
          >
            เปิดบอร์ดออเดอร์ <ArrowUpRight size={12} />
          </button>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between text-[var(--fy-fg-m)]">
            <span className="text-xs font-bold">สมาชิก VIP ทั้งหมด</span>
            <Users size={15} className="text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold">{dash?.totalMembers ?? 0}</p>
          <p className="mt-1 text-[11px] text-[var(--fy-fg-m)]">ระบบสะสม 10 แถม 1</p>
        </div>
      </div>

      {/* ── 3. 7-Day Revenue Chart + Live Best-Sellers Leaderboard ── */}
      <div className="grid gap-3 xl:grid-cols-12">
        <section className="fy-card p-4 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <BarChart3 size={14} /> กราฟยอดขาย 7 วันล่าสุด
              </p>
              <p className="mt-0.5 text-xs text-[var(--fy-fg-m)]">
                {hoverBar !== null && dash?.weeklyBars[hoverBar]
                  ? `${dash.weeklyBars[hoverBar].full}: ยอด ฿${dash.weeklyBars[hoverBar].revenue.toLocaleString("th-TH")} · ${dash.weeklyBars[hoverBar].orders} ออเดอร์ · +${dash.weeklyBars[hoverBar].stamps} แต้ม`
                  : "แตะที่แท่งกราฟเพื่อดูยอดรายวัน"}
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="fy-ghost-btn shrink-0 !min-h-9 !px-3 !text-xs"
              id="dash-export-csv"
            >
              <Download size={13} /> CSV
            </button>
          </div>

          <div className="mt-4 grid h-40 grid-cols-7 items-end gap-2 pt-2">
            {(dash?.weeklyBars ?? []).map((bar, idx) => {
              const score = bar.revenue || bar.stamps * 50;
              const pct = score > 0 ? Math.max(18, Math.round((score / maxBar) * 100)) : 14;
              const isToday = idx === 6;
              return (
                <button
                  key={`${bar.day}-${idx}`}
                  type="button"
                  onMouseEnter={() => setHoverBar(idx)}
                  onMouseLeave={() => setHoverBar(null)}
                  onClick={() => setHoverBar(idx)}
                  className="flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
                >
                  <span className="font-mono text-[10px] font-bold text-amber-300/90">
                    {bar.revenue > 0 ? `฿${bar.revenue}` : ""}
                  </span>
                  <motion.div
                    initial={{ height: "10%" }}
                    animate={{ height: `${pct}%` }}
                    transition={{ duration: 0.4, delay: idx * 0.035, ease: E_OUT }}
                    className={`w-full max-w-[34px] rounded-full ${
                      isToday
                        ? "bg-gradient-to-t from-emerald-600 via-emerald-400 to-amber-300 shadow-[0_0_14px_rgb(250_204_21/0.35)]"
                        : score > 0
                          ? "bg-[var(--fy-700)]/85"
                          : "fy-hatch"
                    }`}
                  />
                  <span className={`text-[11px] font-bold ${isToday ? "text-amber-300" : "text-[var(--fy-fg-m)]"}`}>
                    {bar.day}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Best-Sellers Leaderboard */}
        <section className="fy-card flex flex-col justify-between p-4 xl:col-span-5">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Flame size={14} className="text-orange-400" /> สินค้าขายดี (Top Sellers)
            </p>
            <button
              type="button"
              onClick={() => onViewChange("menu")}
              className="text-[11px] font-bold text-[var(--fy-600)] hover:underline"
            >
              จัดการเมนู →
            </button>
          </div>

          <ul className="my-3 grid gap-2">
            {hotTop.slice(0, 4).map((item, i) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-black ${
                      i === 0 ? "bg-amber-400 text-[#052e16]" : "bg-white/10 text-amber-200"
                    }`}
                  >
                    #{i + 1}
                  </span>
                  <img src={item.image} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{item.name}</p>
                    <p className="text-[10px] text-[var(--fy-fg-m)]">฿{item.price}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-orange-500/15 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-300">
                  {item.soldCount && item.soldCount > 0 ? `ออก ${item.soldCount}` : "🔥 ฮอต"}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between border-t border-[var(--fy-border)] pt-2.5 text-xs">
            <span className="text-[var(--fy-fg-m)]">
              ส่งถึงแล้ว {orders.filter((o) => o.status === "delivered").length}/{orders.filter((o) => o.status !== "cancelled").length} ออเดอร์
            </span>
            <BrandDisplay as="p" gradient="gold" className="text-base">
              สำเร็จ {completionPct}%
            </BrandDisplay>
          </div>
        </section>
      </div>

      {/* ── 4. Top Regular VIPs + Recent Stamp Audit Feed ── */}
      <div className="grid gap-3 xl:grid-cols-2">
        <section className="fy-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            <Users size={14} /> ลูกค้าประจำ VIP (Top Members)
          </p>
          {!dash?.topMembers.length ? (
            <p className="mt-3 text-sm text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
          ) : (
            <ul className="mt-2.5 divide-y divide-[var(--fy-border)]" id="dash-top-members">
              {dash.topMembers.map((m, i) => (
                <li key={m.memberCode} className="flex items-center justify-between gap-2 py-2">
                  <button
                    type="button"
                    className="min-h-10 text-left hover:underline"
                    onClick={() => onPickMember(m.memberCode)}
                  >
                    <p className="font-mono text-sm font-bold text-amber-200">
                      #{i + 1} {m.memberCode}
                    </p>
                    <p className="text-xs text-[var(--fy-fg-m)]">
                      กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                    </p>
                  </button>
                  <span className="rounded-full bg-[var(--fy-soft)] px-2.5 py-1 text-xs font-bold text-emerald-300">
                    รวม {m.totalStamps} แต้ม
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="fy-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            <ClipboardList size={14} /> ประวัติปั๊มแต้ม &amp; แลกฟรีล่าสุด
          </p>
          {!dash?.recentEvents.length ? (
            <p className="mt-3 text-sm text-[var(--fy-fg-m)]">ยังไม่มีรายการปั๊มแต้ม</p>
          ) : (
            <ul className="mt-2.5 grid gap-2 text-sm">
              {dash.recentEvents.map((ev) => {
                const isRedeem = ev.action === "redeem" || ev.delta <= -10;
                return (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <b className="font-mono text-xs text-amber-200">{ev.memberCode}</b>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            isRedeem
                              ? "bg-amber-400/20 text-amber-300"
                              : ev.delta > 0
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {isRedeem ? "🎁 แลกฟรี" : ev.delta > 0 ? `+${ev.delta} แต้ม` : `${ev.delta} แต้ม`}
                        </span>
                        <span className="text-[11px] text-[var(--fy-fg-m)]">
                          {ev.kind === "kratom" ? "🌿 น้ำกระท่อม" : "🌸 กัญชา"} · ยอดคงเหลือ {ev.pointsAfter}/10
                        </span>
                      </div>
                      {ev.staffLabel && (
                        <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">พนักงานผู้ทำรายการ: {ev.staffLabel}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[var(--fy-fg-m)]">{fmtTime(ev.createdAt)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── 5. Detailed Live Order Transaction History with Thai Banknote Icons ── */}
      <TransactionHistoryList
        title="ประวัติบิลขาย & ธุรกรรมล่าสุด (Live Transaction History)"
        emptyText="ยังไม่มีรายการบิลขายในระบบ"
        items={orders
          .filter((o) => o.status !== "cancelled")
          .slice(0, 25)
          .map<FeedItem>((o) => ({
            key: `exec-o-${o.id}`,
            id: null,
            kind: "income",
            src: "order",
            amount: o.total,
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
