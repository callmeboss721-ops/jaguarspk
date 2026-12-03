import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  BarChart3,
  Bike,
  ClipboardList,
  Crown,
  Download,
  Flame,
  Lock,
  PieChart as PieIcon,
  ShieldCheck,
  Stamp,
  TrendingUp,
  Users,
} from "lucide-react";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";
import { useShop } from "@/lib/loyalty";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { ThaiCashBreakdownStrip } from "@/components/ui/thai-cash";
import { BentoGrid, BentoTile } from "@/components/ui/bento-grid";
import { JaguarDonutChart } from "@/components/ui/jaguar-donut-chart";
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
  isOwner = true,
  dash,
  orders,
  completionPct,
  maxBar,
  onViewChange,
  onPickMember,
  onExportCsv,
  onEditOrder,
}: {
  isOwner?: boolean;
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  onViewChange: (v: OwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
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

  // Channel Revenue Breakdown for 2D Donut Chart
  const channelSlices = useMemo(() => {
    let cash = 0;
    let qr = 0;
    let delivery = 0;
    for (const o of orders) {
      if (o.status === "cancelled") continue;
      const a = (o.area ?? "").toLowerCase();
      if (a.includes("เงินสด")) cash += o.total;
      else if (a.includes("qr") || a.includes("โอน")) qr += o.total;
      else delivery += o.total;
    }
    return [
      { id: "cash", label: "เงินสดหน้าร้าน", value: cash, color: "#10b981" },
      { id: "qr", label: "โอน / QR", value: qr, color: "#06b6d4" },
      { id: "delivery", label: "เดลิเวอรี่ออนไลน์", value: delivery, color: "#f59e0b" },
    ];
  }, [orders]);

  return (
    <div className="grid gap-4" id="staff-dash-panel">
      {/* Staff Read-Only Notice Banner when unlocked with Staff PIN */}
      {!isOwner && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-100"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-300">
            <ShieldCheck size={14} /> มุมมองพนักงาน: เห็นภาพรวมร้านเหมือนเจ้าของ 100%
          </span>
          <span className="inline-flex items-center gap-1 text-white/70">
            <Lock size={11} /> แก้ไขบิล/ราคา/สต๊อก สงวนสิทธิ์เฉพาะรหัสเจ้าของร้าน
          </span>
        </div>
      )}

      {/* ── 1. NameThatUI Bento Grid (`grid-cols-2 lg:grid-cols-4`, uniform gap, spanning cells) ── */}
      <BentoGrid id="owner-bento-grid">
        {/* Hero Tile (2x2): Today Revenue + Mascot + 4 Color-Coded Command Shortcuts */}
        <BentoTile span="hero" tone="emerald" className="border-amber-400/45 sm:p-5" id="bento-hero-revenue">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BrandEyebrow tone="gold" icon={<Crown size={12} />} className="whitespace-nowrap">
                    {isOwner ? "Owner Executive Suite" : "Store Live Overview"}
                  </BrandEyebrow>
                  {lowStockItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onViewChange("stock")}
                      className="rounded-full border border-rose-400/50 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-200"
                    >
                      ⚠️ ของใกล้หมด {lowStockItems.length} →
                    </button>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <div>
                    <p className="text-xs font-semibold text-emerald-200/80">ยอดขายวันนี้ (รับจริง)</p>
                    <div id="dash-revenue-today">
                      <BrandPrice amount={todayRev} size="xl" />
                    </div>
                    {todayRev > 0 && <ThaiCashBreakdownStrip amount={todayRev} maxChips={4} size="xs" className="mt-1" />}
                  </div>
                  <div className="border-l border-white/15 pl-3.5">
                    <p className="text-[11px] font-semibold text-amber-200/75">สะสม 7 วัน</p>
                    <p className="font-mono text-lg font-black text-emerald-300">
                      ฿{weekRev.toLocaleString("th-TH")}
                    </p>
                  </div>
                  {avgBill > 0 && (
                    <div className="border-l border-white/15 pl-3.5">
                      <p className="text-[11px] font-semibold text-amber-200/75">เฉลี่ย/บิล</p>
                      <p className="font-mono text-lg font-black text-white">฿{avgBill}</p>
                    </div>
                  )}
                </div>
              </div>

              <JaguarMascot
                variant="jaguar"
                pose="idle"
                autoNightChill
                className="h-24 w-18 shrink-0 sm:h-28 sm:w-22"
                tapLine="กิจการรุ่งเรืองครับบอส! 👑"
              />
            </div>
          </div>

          {/* 4 Color-Coded Department Shortcuts */}
          <div className="mt-4 grid w-full grid-cols-2 gap-2">
            {[
              { id: "pos" as OwnerView, label: "ขาย POS", cls: "border-emerald-400/40 bg-emerald-500/15 text-emerald-100", img: "/brand/pos/pos-counter-badge.webp" },
              { id: "ledger" as OwnerView, label: "บัญชีร้าน", cls: "border-cyan-400/40 bg-cyan-500/15 text-cyan-100", img: "/brand/staff/staff-nav-dash.webp" },
              { id: "stock" as OwnerView, label: "เช็กสต๊อก", cls: "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-100", img: "/brand/staff/staff-nav-orders.webp" },
              { id: "menu" as OwnerView, label: "เมนู/ราคา", cls: "border-amber-400/40 bg-amber-400/15 text-amber-100", img: "/brand/staff/staff-nav-menu.webp" },
            ].map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => onViewChange(q.id)}
                className={`flex min-w-0 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-extrabold transition hover:brightness-110 active:scale-95 ${q.cls}`}
                id={`owner-quick-${q.id}`}
              >
                <img src={q.img} alt="" className="size-6 shrink-0 object-contain" />
                <span className="truncate">{q.label}</span>
              </button>
            ))}
          </div>
        </BentoTile>

        {/* Wide Tile (2x1): NameThatUI 2D Donut Chart — Revenue Share by Channel */}
        <BentoTile span="wide" tone="sky" id="bento-donut-channels">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-cyan-300">
              <PieIcon size={14} /> สัดส่วนรายได้แยกช่องทาง (บิลล่าสุด)
            </span>
            <button
              type="button"
              onClick={() => onViewChange("ledger")}
              className="text-[11px] font-bold text-amber-300 hover:underline"
            >
              ดูบัญชีเต็ม →
            </button>
          </div>
          <JaguarDonutChart
            id="owner-channel-donut"
            centerTitle="รวมบิลล่าสุด"
            emptyText="ยังไม่มีบิลขายล่าสุด"
            slices={channelSlices}
          />
        </BentoTile>

        {/* Small Tile 1 (1x1): Today Delivered */}
        <BentoTile span="sm" tone="default">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="text-xs font-bold">ส่งสำเร็จวันนี้</span>
            <TrendingUp size={15} />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-white">
            {dash?.todayDelivered ?? 0} <span className="text-xs font-semibold text-white/60">บิล</span>
          </p>
          <p className="mt-1 text-[11px] text-emerald-300/80">อัตราสำเร็จรวม {completionPct}%</p>
        </BentoTile>

        {/* Small Tile 2 (1x1): Stamps & Active Orders */}
        <BentoTile span="sm" tone="gold">
          <div className="flex items-center justify-between text-amber-300">
            <span className="text-xs font-bold">ปั๊มแต้มวันนี้</span>
            <Stamp size={15} />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-amber-300" id="dash-stamps-today">
            +{dash?.todayStamps ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-amber-100/75">
            แลกฟรี {dash?.todayRedeems ?? 0} · ค้างส่ง {dash?.activeOrders ?? 0}
          </p>
        </BentoTile>
      </BentoGrid>

      {/* ── 2. 7-Day Revenue Chart + Top Sellers Leaderboard ── */}
      <div className="grid gap-3 xl:grid-cols-12">
        <section className="fy-card p-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                <BarChart3 size={14} /> ยอดขาย 7 วันย้อนหลัง (เวลาไทย)
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">
                {hoverBar != null && dash?.weeklyBars[hoverBar]
                  ? `${dash.weeklyBars[hoverBar].full}: ฿${dash.weeklyBars[hoverBar].revenue.toLocaleString("th-TH")} (${dash.weeklyBars[hoverBar].orders} บิล · +${dash.weeklyBars[hoverBar].stamps} แต้ม)`
                  : `สมาชิกสะสมทั้งหมด ${dash?.totalMembers ?? 0} คน · แตะแท่งกราฟเพื่อดูรายวัน`}
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="fy-ghost-btn !min-h-8 !px-3 !text-xs"
              id="dash-export-csv"
            >
              <Download size={13} /> ส่งออก CSV
            </button>
          </div>

          <div className="mt-4 grid h-40 grid-cols-7 items-end gap-2 pt-4">
            {(dash?.weeklyBars ?? []).map((bar, idx) => {
              const score = bar.revenue > 0 ? bar.revenue : bar.orders * 100;
              const pct = Math.max(12, Math.round((score / Math.max(1, maxBar)) * 100));
              const isToday = idx === (dash?.weeklyBars.length ?? 7) - 1;
              return (
                <button
                  key={bar.full}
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

        {/* Live Best-Sellers Leaderboard (Color-coded by Category) */}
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
              ดูเมนู/ราคา →
            </button>
          </div>

          <ul className="my-3 grid gap-2">
            {hotTop.slice(0, 4).map((item, i) => {
              const catTone =
                item.cat === "flower"
                  ? "border-fuchsia-400/30 bg-[#1c1024] text-fuchsia-100"
                  : item.cat === "smoke"
                    ? "border-sky-400/30 bg-[#0c1a26] text-sky-100"
                    : "border-emerald-400/30 bg-[#0b1f15] text-emerald-100";
              return (
                <li
                  key={item.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 ${catTone}`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-black ${
                        i === 0 ? "bg-amber-400 text-[#052e16]" : "bg-white/10 text-amber-200"
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <img src={item.image} alt="" className="size-8 shrink-0 rounded-lg bg-black/40 object-contain" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{item.name}</p>
                      <p className="font-mono text-[10px] text-amber-300">฿{item.price}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-black/45 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-300">
                    {item.soldCount && item.soldCount > 0 ? `ออก ${item.soldCount}` : "🔥 ฮอต"}
                  </span>
                </li>
              );
            })}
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

      {/* ── 3. Top Regular VIPs + Recent Stamp Audit Feed ── */}
      <div className="grid gap-3 xl:grid-cols-2">
        <section className="fy-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            <Users size={14} /> ลูกค้าประจำ VIP (Top Members)
          </p>
          {!dash?.topMembers.length ? (
            <p className="mt-3 text-sm text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
          ) : (
            <ul className="mt-2.5 grid gap-1.5" id="dash-top-members">
              {dash.topMembers.map((m, i) => (
                <li
                  key={m.memberCode}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2"
                >
                  <button
                    type="button"
                    className="min-h-9 text-left hover:underline"
                    onClick={() => onPickMember(m.memberCode)}
                  >
                    <p className="font-mono text-sm font-bold text-amber-200">
                      #{i + 1} {m.memberCode}
                    </p>
                    <p className="text-xs">
                      <span className="font-semibold text-emerald-300">🌿 กระท่อม {m.kratomPoints}/10</span>
                      <span className="mx-1.5 text-white/30">·</span>
                      <span className="font-semibold text-fuchsia-300">🌸 กัญชา {m.cannabisPoints}/10</span>
                    </p>
                  </button>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-200">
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
                const isKratom = ev.kind === "kratom";
                return (
                  <li
                    key={ev.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                      isKratom
                        ? "border-emerald-400/25 bg-[#0b1f15]/80"
                        : "border-fuchsia-400/25 bg-[#1d1026]/80"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <b className="font-mono text-xs text-amber-200">{ev.memberCode}</b>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            isRedeem
                              ? "bg-amber-400/25 text-amber-200"
                              : ev.delta > 0
                                ? "bg-emerald-500/25 text-emerald-200"
                                : "bg-rose-500/25 text-rose-200"
                          }`}
                        >
                          {isRedeem ? "🎁 แลกฟรี" : ev.delta > 0 ? `+${ev.delta} แต้ม` : `${ev.delta} แต้ม`}
                        </span>
                        <span className={`text-[11px] font-bold ${isKratom ? "text-emerald-200" : "text-fuchsia-200"}`}>
                          {isKratom ? "🌿 น้ำกระท่อม" : "🌸 กัญชา"} · คงเหลือ {ev.pointsAfter}/10
                        </span>
                      </div>
                      {ev.staffLabel && (
                        <p className="mt-0.5 text-[11px] text-white/55">พนักงานผู้ทำรายการ: {ev.staffLabel}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-white/60">{fmtTime(ev.createdAt)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* ── 4. Detailed Live Order Transaction History (Editable for Owner, Read-Only for Staff) ── */}
      <TransactionHistoryList
        title="ประวัติบิลขาย & ธุรกรรมล่าสุด (Live Transaction History)"
        emptyText="ยังไม่มีรายการบิลขายในระบบ"
        canEdit={isOwner}
        onEdit={isOwner ? onEditOrder : undefined}
        items={orders
          .filter((o) => o.status !== "cancelled")
          .slice(0, 30)
          .map<FeedItem>((o) => ({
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
