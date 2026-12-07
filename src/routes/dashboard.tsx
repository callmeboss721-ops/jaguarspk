import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Bot,
  ClipboardList,
  Database,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Stamp,
  TriangleAlert,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import {
  AdminCard,
  BarChart,
  EmptyState,
  InlineError,
  PageHeader,
  Pill,
  Spinner,
  StatCard,
  StatusDot,
  TrendChart,
  formatBaht,
  formatNumber,
  formatTime,
  relativeTime,
} from "@/components/admin/admin-ui";
import { readStaffSession } from "@/components/staff-gate";
import {
  staffDashboard,
  staffListOrders,
  staffOrderTrend,
  staffRecentOrders,
  type OrderStatus,
  type OrderTrendPoint,
  type OrderView,
  type StaffDashboardData,
} from "@/lib/ops-api";
import { staffStockOverview, type StockOverview } from "@/lib/stock-api";
import { staffBotStatus, type BotStatus } from "@/lib/admin-api";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "แดชบอร์ดร้าน · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: DashboardPage,
});

const STATUS_META: Record<OrderStatus, { label: string; tone: "gold" | "sky" | "emerald" | "rose" }> = {
  received: { label: "รอจัดส่ง", tone: "gold" },
  delivering: { label: "กำลังส่ง", tone: "sky" },
  delivered: { label: "ส่งถึงแล้ว", tone: "emerald" },
  cancelled: { label: "ยกเลิก", tone: "rose" },
};

function DashboardPage() {
  const token = readStaffSession()?.token ?? "";
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [recentOrders, setRecentOrders] = useState<OrderView[]>([]);
  const [trend, setTrend] = useState<OrderTrendPoint[]>([]);
  const [stock, setStock] = useState<StockOverview | null>(null);
  const [bot, setBot] = useState<BotStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        staffDashboard({ data: { token } }),
        staffListOrders({ data: { token } }),
        staffRecentOrders({ data: { token, limit: 6 } }),
        staffStockOverview({ data: { token } }),
        staffBotStatus({ data: { token } }),
        staffOrderTrend({ data: { token, days: 14 } }),
      ]);
      const [d, o, r, s, b, t] = results;
      if (d.status === "fulfilled") setDash(d.value);
      if (o.status === "fulfilled") setOrders(o.value);
      if (r.status === "fulfilled") setRecentOrders(r.value);
      if (s.status === "fulfilled") setStock(s.value);
      if (b.status === "fulfilled") setBot(b.value);
      if (t.status === "fulfilled") setTrend(t.value);

      const failed = results.filter((x) => x.status === "rejected");
      if (failed.length === results.length) {
        setError("โหลดข้อมูลไม่สำเร็จ — กดรีเฟรชอีกครั้ง");
      } else if (failed.length > 0) {
        setError("โหลดข้อมูลบางส่วนไม่สำเร็จ — กดรีเฟรชอีกครั้ง");
      }
      if (failed.length < results.length) setUpdatedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const recent = useMemo(
    () => [...recentOrders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 6),
    [recentOrders],
  );
  const lowStock = useMemo(() => (stock?.items ?? []).filter((i) => i.tracked && i.qty <= i.low), [stock]);
  const activeCount = useMemo(
    () => dash?.activeOrders ?? orders.filter((o) => o.status === "received" || o.status === "delivering").length,
    [dash, orders],
  );

  const bars = (dash?.weeklyBars ?? []).map((b) => ({ label: b.day, value: b.revenue, hint: b.full }));

  const trendPoints = useMemo(
    () => trend.map((p) => ({ label: p.day, value: p.orders, hint: p.full })),
    [trend],
  );
  const trendTotal = useMemo(() => trend.reduce((s, p) => s + p.orders, 0), [trend]);
  const trendAvg = trend.length ? trendTotal / trend.length : 0;
  const trendPeak = useMemo(
    () => trend.reduce<OrderTrendPoint | null>((best, p) => (!best || p.orders > best.orders ? p : best), null),
    [trend],
  );

  return (
    <AdminShell>
      <PageHeader
        kicker="ภาพรวมร้าน"
        title="แดชบอร์ดร้าน"
        description="สรุปยอดขาย ออเดอร์ล่าสุด และสถานะระบบหลังบ้านแบบเรียลไทม์"
        actions={
          <button
            type="button"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              void load();
            }}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-bold text-ink transition hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรช
          </button>
        }
      />

      {error && <div className="mb-4"><InlineError message={error} /></div>}

      {loading && !dash ? (
        <Spinner />
      ) : (
        <div className="grid grid-cols-1 min-w-0 gap-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
            <StatCard
              label="ยอดขายวันนี้"
              value={formatBaht(dash?.todayRevenue ?? 0)}
              hint={`ส่งสำเร็จ ${formatNumber(dash?.todayDelivered ?? 0)} ออเดอร์`}
              icon={Wallet}
              tone="emerald"
            />
            <StatCard
              label="ออเดอร์รอจัดส่ง"
              value={formatNumber(activeCount)}
              hint={`รับเข้าใหม่ ${formatNumber(orders.filter((o) => o.status === "received").length)} รายการ`}
              icon={ClipboardList}
              tone="gold"
            />
            <StatCard
              label="สมาชิกทั้งหมด"
              value={formatNumber(dash?.totalMembers ?? 0)}
              hint={`แลกรางวัลวันนี้ ${formatNumber(dash?.todayRedeems ?? 0)} ครั้ง`}
              icon={Users}
              tone="sky"
            />
            <StatCard
              label="แต้มที่ปั๊มวันนี้"
              value={formatNumber(dash?.todayStamps ?? 0)}
              hint="รวมบัตรน้ำกระท่อม + กัญชา"
              icon={Stamp}
              tone="violet"
            />
          </div>

          <AdminCard className="p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-ink">แนวโน้มออเดอร์</h2>
                <p className="text-[11px] text-muted">ออเดอร์ใหม่ 14 วันล่าสุด · ไม่รวมออเดอร์ยกเลิก</p>
              </div>
              <Pill tone="emerald">
                <ShoppingBag size={10} /> {formatNumber(trendTotal)} ออเดอร์
              </Pill>
            </div>
            {loading && trend.length === 0 ? (
              <Spinner label="กำลังโหลดแนวโน้ม..." />
            ) : (
              <TrendChart data={trendPoints} formatValue={(n) => `${formatNumber(n)} ออเดอร์`} />
            )}
            <ul className="mt-3 grid grid-cols-3 gap-2">
              <li className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                <p className="text-[10px] text-muted">เฉลี่ยต่อวัน</p>
                <p className="font-mono text-sm font-bold text-ink">{trendAvg.toFixed(1)}</p>
              </li>
              <li className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                <p className="text-[10px] text-muted">วันที่มากสุด</p>
                <p className="truncate font-mono text-sm font-bold text-ink">
                  {trendPeak && trendPeak.orders > 0 ? `${formatNumber(trendPeak.orders)} · ${trendPeak.day}` : "—"}
                </p>
              </li>
              <li className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
                <p className="text-[10px] text-muted">วันนี้</p>
                <p className="font-mono text-sm font-bold text-ink">
                  {formatNumber(trend[trend.length - 1]?.orders ?? 0)}
                </p>
              </li>
            </ul>
          </AdminCard>

          <div className="grid grid-cols-1 min-w-0 gap-4 xl:grid-cols-[1.45fr_1fr]">
            <div className="grid grid-cols-1 min-w-0 gap-4">
              <AdminCard className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-ink">ออเดอร์ล่าสุด</h2>
                    <p className="text-[11px] text-muted">6 รายการล่าสุดจากทุกช่องทาง</p>
                  </div>
                  <Link
                    to="/orders"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-bold text-em-hi no-underline"
                  >
                    ดูทั้งหมด <ArrowUpRight size={13} />
                  </Link>
                </div>
                {loading && recent.length === 0 ? (
                  <Spinner label="กำลังโหลดออเดอร์..." />
                ) : recent.length === 0 ? (
                  <EmptyState title="ยังไม่มีออเดอร์" hint="ออเดอร์ใหม่จากหน้าร้านและ Telegram จะแสดงที่นี่" icon={ShoppingBag} />
                ) : (
                  <ul className="grid grid-cols-1 min-w-0 gap-2">
                    {recent.map((o) => {
                      const meta = STATUS_META[o.status];
                      return (
                        <li
                          key={o.orderCode}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-500/10 font-mono text-[10px] font-black text-em-hi">
                              {o.orderCode.replace(/^SPK-/, "")}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-ink">
                                {o.items.reduce((s, i) => s + i.qty, 0)} ชิ้น · {o.area || "เดลิเวอรี่"}
                              </p>
                              <p className="font-mono text-[10px] text-muted">
                                {formatTime(o.createdAt)} · {o.orderCode}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="font-mono text-xs font-bold text-ink">{formatBaht(o.total)}</span>
                            <Pill tone={meta.tone}>{meta.label}</Pill>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </AdminCard>

              <AdminCard className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-ink">ยอดขาย 7 วัน</h2>
                    <p className="text-[11px] text-muted">รายได้รวมต่อวัน (ไม่รวมออเดอร์ยกเลิก)</p>
                  </div>
                  <Pill tone="emerald">
                    <Activity size={10} /> {formatBaht(bars.reduce((s, b) => s + b.value, 0))}
                  </Pill>
                </div>
                <BarChart data={bars} formatValue={(n) => formatBaht(n)} />
              </AdminCard>
            </div>

            <div className="grid grid-cols-1 min-w-0 gap-4">
              <AdminCard className="p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-ink">สถานะระบบ</h2>
                    <p className="text-[11px] text-muted">ตรวจสอบบริการที่หน้าเว็บพึ่งพา</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-muted">
                    {updatedAt ? `อัปเดต ${formatTime(updatedAt.toISOString())}` : "กำลังเชื่อมต่อ"}
                  </span>
                </div>
                <ul className="grid grid-cols-1 min-w-0 gap-2">
                  <SystemRow
                    icon={Database}
                    label="ฐานข้อมูลร้าน"
                    on={Boolean(dash)}
                    detail={dash ? "เชื่อมต่อและตอบสนองปกติ" : "กำลังตรวจสอบ"}
                  />
                  <SystemRow
                    icon={Bot}
                    label="บอท Telegram"
                    on={bot ? bot.configured : false}
                    detail={
                      !bot
                        ? "กำลังตรวจสอบ"
                        : bot.configured
                          ? `ผูกแชทแล้ว ${bot.chats.total} แชท · แจ้งเตือนเปิด ${bot.chats.notifyOn}`
                          : "ยังไม่ได้ตั้งค่าโทเคนบอท Telegram"
                    }
                  />
                  <SystemRow
                    icon={PackageCheck}
                    label="สต๊อกสินค้า"
                    on={stock ? lowStock.length === 0 : false}
                    tone={lowStock.length > 0 ? "gold" : "emerald"}
                    detail={
                      !stock
                        ? "กำลังตรวจสอบ"
                        : lowStock.length === 0
                          ? `${stock.items.filter((i) => i.tracked).length} รายการติดตามอยู่`
                          : `ใกล้หมด ${lowStock.length} รายการ · ควรเติมสต๊อก`
                    }
                  />
                  <SystemRow
                    icon={TriangleAlert}
                    label="ออเดอร์ค้าง"
                    on={dash ? activeCount === 0 : false}
                    tone={activeCount > 0 ? "gold" : "emerald"}
                    detail={
                      !dash
                        ? "กำลังตรวจสอบ"
                        : activeCount > 0
                          ? `${activeCount} รายการรอจัดส่ง/กำลังส่ง`
                          : "ไม่มีออเดอร์ค้าง"
                    }
                  />
                  <SystemRow
                    icon={Bot}
                    label="รหัสลับเชื่อมต่อ Webhook"
                    on={bot ? bot.webhookSecretSet : false}
                    detail={
                      !bot
                        ? "กำลังตรวจสอบ"
                        : bot.webhookSecretSet
                          ? "ตั้งค่ารหัสลับแล้ว"
                          : "ยังไม่ได้ตั้งค่ารหัสลับ"
                    }
                  />
                </ul>
                {lowStock.length > 0 && (
                  <Link
                    to="/inventory"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                    }}
                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 text-xs font-bold text-gold no-underline"
                  >
                    <TriangleAlert size={13} /> เติมสต๊อกที่ใกล้หมด
                  </Link>
                )}
              </AdminCard>

              <AdminCard className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-ink">ทางลัด</h2>
                  <span className="text-[11px] font-semibold text-muted">ลัดไปใช้งาน</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { to: "/orders", label: "จัดการออเดอร์", icon: ClipboardList },
                    { to: "/products", label: "สินค้า & ราคา", icon: ShoppingBag },
                    { to: "/inventory", label: "คลังสินค้า", icon: PackageCheck },
                    { to: "/reports", label: "วิเคราะห์ยอดขาย", icon: Activity },
                  ].map((q) => (
                    <Link
                      key={q.to}
                      to={q.to}
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                      }}
                      className="flex min-h-16 flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-2.5 no-underline transition hover:border-emerald-400/30 hover:bg-emerald-500/10"
                    >
                      <q.icon size={16} className="text-em-hi" />
                      <span className="text-[11px] font-bold text-ink">{q.label}</span>
                    </Link>
                  ))}
                </div>
              </AdminCard>

              {(dash?.topMembers?.length ?? 0) > 0 && (
                <AdminCard className="p-4">
                  <h2 className="mb-2 font-display text-base font-extrabold text-ink">สมาชิกแต้มสูงสุด</h2>
                  <ul className="grid grid-cols-1 min-w-0 gap-1.5">
                    {dash!.topMembers.slice(0, 4).map((m) => (
                      <li key={m.memberCode} className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate font-semibold text-ink">{m.memberCode}</span>
                        <span className="shrink-0 font-mono text-[11px] text-muted">
                          {formatNumber(m.totalStamps)} แต้ม · {relativeTime(m.lastAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </AdminCard>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

function SystemRow({
  icon: Icon,
  label,
  on,
  detail,
  tone = "emerald",
}: {
  icon: LucideIcon;
  label: string;
  on: boolean;
  detail: string;
  tone?: "emerald" | "gold" | "rose";
}) {
  return (
    <li className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-muted">
        <Icon size={14} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
          <StatusDot on={on} tone={tone} /> {label}
        </p>
        <p className="truncate text-[10px] text-muted">{detail}</p>
      </div>
    </li>
  );
}
