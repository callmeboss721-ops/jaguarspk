import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Download,
  Lock,
  Plus,
  ShoppingBag,
  Stamp,
  Users,
  Vault,
  Wallet,
} from "lucide-react";
import { useShop } from "@/lib/loyalty";
import type { OrderView, StaffDashboardData } from "@/lib/ops-api";
import type { FeedItem } from "@/lib/ledger-api";
import type { LegacyOwnerView } from "@/lib/staff-views";
import { playSfx } from "@/lib/sfx";
import { readStaffSession, STAFF_EVENT } from "@/components/staff-gate";
import { TransactionHistoryList, type TxEditPayload } from "@/components/ui/transaction-history";
import { JaguarVipRetentionRadar } from "@/components/ui/jaguar-vip-retention-radar";
import { JaguarPeakHeatmap } from "@/components/ui/jaguar-peak-heatmap";
import {
  CorbelSalesDashboard,
  type CorbelLiveOrder,
  type CorbelLiveProduct,
  type CorbelTheme,
} from "@/components/ui/corbel-sales-dashboard";
import {
  BrandPngButton,
  brandCardStyle,
} from "@/components/ui/brand-locked-assets";

export type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerExecutiveProps {
  isOwner?: boolean;
  theme?: CorbelTheme;
  dash: StaffDashboardData | null;
  orders: OrderView[];
  completionPct: number;
  maxBar: number;
  onViewChange: (v: LegacyOwnerView) => void;
  onPickMember: (code: string) => void;
  onExportCsv: () => void;
  onRequestOwnerUnlock?: () => void;
  onEditOrder?: (payload: TxEditPayload) => Promise<void>;
  token?: string;
  setToast?: (t: StaffToast) => void;
  onError?: (e: unknown) => void;
}

const CAT_LABEL: Record<string, string> = {
  bottle: "น้ำสมุนไพร 1L",
  flower: "ดอกคัดเกรด",
  smoke: "บุหรี่",
  addon: "มิกเซอร์ & เสริม",
};

type HeroCardVariant = "jaguar" | "crown" | "navy" | "crypto";

export function JaguarOwnerExecutive({
  isOwner = true,
  theme = "dark",
  dash,
  orders,
  completionPct,
  onViewChange,
  onPickMember,
  onExportCsv,
  onRequestOwnerUnlock,
  onEditOrder,
  token,
  setToast,
}: JaguarOwnerExecutiveProps) {
  const shop = useShop();
  const [fallbackToken, setFallbackToken] = useState<string>("");
  const [detailTab, setDetailTab] = useState<"tx" | "vip" | "members" | "heatmap">("tx");
  const [heroStyle, setHeroStyle] = useState<HeroCardVariant>(
    theme === "dark" ? "jaguar" : "navy",
  );

  useEffect(() => {
    setHeroStyle(theme === "dark" ? "jaguar" : "navy");
  }, [theme]);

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
    () =>
      validOrders.length > 0
        ? Math.round(validOrders.reduce((s, o) => s + o.total, 0) / validOrders.length)
        : 0,
    [validOrders],
  );

  // Build real 4x7 daypart heatmap from real order timestamps (Bangkok timezone)
  const liveHeatGrid = useMemo(() => {
    const grid = [
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ];
    if (validOrders.length === 0) return undefined;
    for (const o of validOrders) {
      const dt = new Date(o.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const bkk = new Date(dt.getTime() + 7 * 3600_000);
      const dayIdx = (bkk.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
      const hr = bkk.getUTCHours();
      const partIdx = hr < 6 ? 0 : hr < 12 ? 1 : hr < 18 ? 2 : 3;
      grid[partIdx]![dayIdx]! += 1;
    }
    return grid;
  }, [validOrders]);

  // Build real category revenue split from orders & menu catalog
  const categorySplit = useMemo(() => {
    const sums: Record<string, number> = {
      "น้ำสมุนไพร 1L": 0,
      "ดอกคัดเกรด": 0,
      "มิกเซอร์ & เสริม": 0,
    };
    const catById = new Map(shop.menu.map((m) => [m.id, m.cat]));
    for (const o of validOrders) {
      for (const line of o.items) {
        const cat = catById.get(line.id);
        const amt = line.price * line.qty;
        if (cat === "flower") sums["ดอกคัดเกรด"]! += amt;
        else if (cat === "smoke" || cat === "addon") sums["มิกเซอร์ & เสริม"]! += amt;
        else sums["น้ำสมุนไพร 1L"]! += amt;
      }
    }
    const entries = Object.entries(sums)
      .map(([label, value]) => ({ label, value }))
      .filter((x) => x.value > 0);
    return entries.length > 0 ? entries : undefined;
  }, [shop.menu, validOrders]);

  const topProducts = useMemo<CorbelLiveProduct[]>(() => {
    const withSold = shop.menu.filter((m) => (m.soldCount ?? 0) > 0);
    const list =
      withSold.length > 0
        ? [...withSold].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0)).slice(0, 5)
        : shop.menu.slice(0, 5);
    return list.map((m) => ({
      id: m.id,
      name: m.name,
      price: m.price,
      soldCount: m.soldCount ?? 0,
      catLabel: CAT_LABEL[m.cat] ?? "สินค้า",
      image: m.image,
    }));
  }, [shop.menu]);

  const recentLiveOrders = useMemo<CorbelLiveOrder[]>(
    () =>
      validOrders.slice(0, 25).map((o) => {
        const isPos =
          (o.area ?? "").includes("หน้าร้าน") ||
          (o.area ?? "").toUpperCase().includes("POS");
        return {
          orderCode: o.orderCode,
          area: o.area ?? "เดลิเวอรี่",
          total: o.total,
          status: o.status,
          itemsSummary: o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", "),
          createdAt: o.createdAt,
          channel: isPos ? "store" : "online",
        };
      }),
    [validOrders],
  );

  const navigate = (view: LegacyOwnerView) => {
    playSfx("tap");
    onViewChange(view);
  };

  const isBrandHero = heroStyle === "jaguar" || heroStyle === "crown";
  const heroClass = isBrandHero
    ? "rounded-[20px] border border-white/15 text-white shadow-lg"
    : heroStyle === "crypto"
      ? "ft-hero-crypto"
      : "ft-hero-navy";
  const heroInlineStyle =
    heroStyle === "jaguar"
      ? brandCardStyle("jaguar-green")
      : heroStyle === "crown"
        ? brandCardStyle("crown-gold")
        : undefined;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5" id="staff-dash-panel">
      {!isOwner && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fintech-cobalt)]/25 bg-[var(--fintech-cobalt)]/8 px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--fintech-cobalt)]">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูสถิติยอดขายสดได้ครบทุกหมวด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 opacity-70">
              <Lock size={11} /> แก้ไขยอดบิลเฉพาะเจ้าของร้าน
            </span>
            {onRequestOwnerUnlock && (
              <BrandPngButton
                id="dash-enable-write-btn"
                asset="enable-write"
                size="xs"
                ariaLabel="ปลดล็อกสิทธิ์เจ้าของร้าน (ENABLE WRITE)"
                onClick={onRequestOwnerUnlock}
              />
            )}
          </div>
        </div>
      )}

      {/* Fintech Balance & Portfolio Hero Card + Circular Quick Action Dock (Refs 753, 751, 749) */}
      <section className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-12" id="fintech-portfolio-hero">
        <div
          className={`${heroClass} flex flex-col justify-between p-5 sm:p-6 lg:col-span-7`}
          style={heroInlineStyle}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                PORTFOLIO BALANCE · ยอดขายวันนี้
              </span>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-black/35 p-1 backdrop-blur-xs">
              {(
                [
                  { id: "jaguar", label: "Jaguar" },
                  { id: "crown", label: "Crown" },
                  { id: "navy", label: "Navy" },
                  { id: "crypto", label: "X-Wallet" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setHeroStyle(v.id);
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition ${
                    heroStyle === v.id
                      ? "bg-[#A6FF00] text-[#090D0B]"
                      : "text-white/80 hover:text-white"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="my-4 flex flex-wrap items-baseline gap-3">
            <p className="font-mono text-3xl font-extrabold tracking-tight tabular-nums text-white sm:text-4xl">
              ฿{Math.round(todayRev).toLocaleString("th-TH")}
            </p>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#10B981]/25 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#A6FF00]">
              <ArrowUpRight size={13} /> สำเร็จ {completionPct}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 border-t border-white/15 pt-3.5 text-xs">
            <div>
              <span className="block text-[10px] text-white/70">ยอดสะสม 7 วัน</span>
              <b className="font-mono text-sm font-bold tabular-nums text-white">
                ฿{Math.round(weekRev).toLocaleString("th-TH")}
              </b>
            </div>
            <div>
              <span className="block text-[10px] text-white/70">เฉลี่ยต่อบิล</span>
              <b className="font-mono text-sm font-bold tabular-nums text-white">
                ฿{avgBill.toLocaleString("th-TH")}
              </b>
            </div>
            <div>
              <span className="block text-[10px] text-white/70">ส่งสำเร็จวันนี้</span>
              <b className="font-mono text-sm font-bold tabular-nums text-white">
                {dash?.todayDelivered ?? 0} บิล
              </b>
            </div>
          </div>
        </div>

        {/* Circular Fintech Quick Services Card (Ref 749 Nefo / Ref 753 Personal Banking) */}
        <div className="fy-card flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-[var(--fy-fg)]">
                เมนูลัดการเงิน &amp; ปฏิบัติการ
              </h2>
              <p className="text-[11px] text-[var(--fy-fg-m)]">
                แตะปุ่มกลมเพื่อเข้าหน้าขาย บัญชี เซฟ หรือปิดกะทันที
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <BrandPngButton
                id="dash-quick-close-shift"
                asset="close-shift"
                size="xs"
                ariaLabel="ปิดกะและสรุปยอด"
                onClick={() => navigate("shift")}
              />
              <BrandPngButton
                id="dash-export-csv"
                asset="export-csv"
                size="xs"
                ariaLabel="ส่งออกไฟล์ยอดขาย CSV"
                onClick={() => {
                  playSfx("save");
                  onExportCsv();
                }}
              />
            </div>
          </div>

          <div className="my-3 grid grid-cols-3 gap-2.5 text-center sm:grid-cols-6 sm:gap-2">
            {(
              [
                { id: "pos", label: "เปิดบิล", img: "/brand/pos-ui/action-pos.png" },
                { id: "orders", label: "ออเดอร์", img: "/brand/pos-ui/action-orders.png" },
                { id: "stamp", label: "สมาชิก", img: "/brand/pos-ui/action-stamp.png" },
                { id: "stock", label: "สต็อก", img: "/brand/pos-ui/action-stock.png" },
                { id: "ledger", label: "บัญชีเงิน", img: "/brand/pos-ui/action-account.png" },
                { id: "vault", label: "ตู้เซฟ", img: "/brand/pos-ui/action-vault.png" },
              ] as const
            ).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => navigate(act.id)}
                className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 transition active:scale-95"
              >
                <img
                  src={act.img}
                  alt={act.label}
                  width={44}
                  height={44}
                  decoding="async"
                  className="size-11 shrink-0 select-none object-contain drop-shadow-xs transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                />
                <span className="truncate text-[11px] font-semibold text-[var(--fy-fg)] group-hover:text-[var(--fintech-cobalt)]">
                  {act.label}
                </span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-[var(--fy-border)] pt-3 text-xs">
            <div className="rounded-xl bg-[var(--fy-muted)] px-3 py-2">
              <span className="block text-[10px] text-[var(--fy-fg-m)]">ออเดอร์กำลังดำเนินการ</span>
              <b className="font-mono text-sm font-bold tabular-nums text-[var(--fy-fg)]">
                {dash?.activeOrders ?? 0} รายการ
              </b>
            </div>
            <div className="rounded-xl bg-[var(--fy-muted)] px-3 py-2">
              <span className="block text-[10px] text-[var(--fy-fg-m)]">สมาชิกสะสมแต้ม</span>
              <b className="font-mono text-sm font-bold tabular-nums text-[var(--fy-fg)]">
                {(dash?.totalMembers ?? 0).toLocaleString("th-TH")} คน
              </b>
            </div>
          </div>
        </div>
      </section>

      {/* Fintech Analytics Charts & Breakdown */}
      <CorbelSalesDashboard
        embedded
        theme={theme}
        palette="fintech"
        storeName="JAGUAR SPK"
        liveShop={{
          currencySymbol: "฿",
          todayRevenue: todayRev,
          weekRevenue: weekRev,
          todayDelivered: dash?.todayDelivered ?? 0,
          activeOrders: dash?.activeOrders ?? 0,
          completionPct,
          totalMembers: dash?.totalMembers ?? 0,
          todayStamps: dash?.todayStamps ?? 0,
          todayRedeems: dash?.todayRedeems ?? 0,
          avgBill,
          bars: (dash?.weeklyBars ?? []).map((b) => ({
            label: b.day,
            fullLabel: b.full,
            revenue: b.revenue,
            orders: b.orders,
          })),
          heatGrid: liveHeatGrid,
          categorySplit,
          topProducts,
          recentOrders: recentLiveOrders,
          onExportCsv: () => {
            playSfx("save");
            onExportCsv();
          },
          onQuickAction: (target) => navigate(target),
        }}
      />

      {/* Clean Fintech Segmented Detail Switcher */}
      <div className="grid min-w-0 gap-3.5">
        <div
          role="tablist"
          aria-label="ข้อมูลเชิงลึกเพิ่มเติม"
          className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 shadow-[var(--fy-shadow)]"
        >
          {(
            [
              { id: "tx", label: "ประวัติบิลล่าสุด" },
              { id: "vip", label: "เรดาร์ลูกค้า VIP" },
              { id: "members", label: "อันดับสมาชิก & แต้ม" },
              { id: "heatmap", label: "ตารางเวลา 24 ชม." },
            ] as const
          ).map((t) => {
            const on = detailTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  playSfx("tap");
                  setDetailTab(t.id);
                }}
                className={`min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition ${
                  on
                    ? "bg-[var(--fintech-cobalt)] text-white shadow-xs"
                    : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {detailTab === "tx" && (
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
        )}

        {detailTab === "vip" && effectiveToken && (
          <JaguarVipRetentionRadar
            token={effectiveToken}
            onPickMember={onPickMember}
            setToast={setToast}
          />
        )}

        {detailTab === "heatmap" && effectiveToken && (
          <JaguarPeakHeatmap token={effectiveToken} />
        )}

        {detailTab === "members" && (
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="fy-card min-w-0 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                  <Users size={15} className="text-emerald-500" /> สมาชิกสะสมแต้มสูงสุด 10 อันดับ
                </h3>
                <span className="text-xs text-[var(--fy-fg-m)]">แตะชื่อเพื่อปั๊มแต้ม</span>
              </div>
              {!dash?.topMembers.length ? (
                <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีสมาชิกในระบบ</p>
              ) : (
                <ul
                  className="mt-3 divide-y divide-[var(--fy-border)] overflow-hidden rounded-xl border border-[var(--fy-border)]"
                  id="dash-top-members"
                >
                  {dash.topMembers.slice(0, 10).map((m, i) => (
                    <li key={`${m.memberCode}-${i}`}>
                      <button
                        type="button"
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left transition hover:bg-[var(--fy-muted)]"
                        onClick={() => {
                          playSfx("tap");
                          onPickMember(m.memberCode);
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">
                            #{i + 1} {m.memberCode}
                          </p>
                          <p className="text-[11px] text-[var(--fy-fg-m)]">
                            กระท่อม {m.kratomPoints}/10 · กัญชา {m.cannabisPoints}/10
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                          {m.totalStamps} แต้ม
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="fy-card min-w-0 p-4 sm:p-5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <ClipboardList size={15} className="text-amber-500" /> ประวัติปั๊มแต้ม &amp; แลกฟรีล่าสุด
              </h3>
              {!dash?.recentEvents.length ? (
                <p className="mt-3 text-xs text-[var(--fy-fg-m)]">ยังไม่มีรายการปั๊มแต้ม</p>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--fy-border)] rounded-xl border border-[var(--fy-border)] text-xs">
                  {dash.recentEvents.slice(0, 10).map((ev) => {
                    const isRedeem = ev.action === "redeem" || ev.delta <= -10;
                    return (
                      <li
                        key={ev.id}
                        className="flex min-h-[44px] items-center justify-between gap-2 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {ev.memberCode} ·{" "}
                            <span
                              className={
                                isRedeem
                                  ? "text-amber-500"
                                  : "text-emerald-600 dark:text-emerald-300"
                              }
                            >
                              {isRedeem
                                ? "แลกฟรี"
                                : ev.delta > 0
                                  ? `+${ev.delta} แต้ม`
                                  : `${ev.delta} แต้ม`}
                            </span>
                          </p>
                          <p className="text-[11px] text-[var(--fy-fg-m)]">
                            {ev.kind === "kratom" ? "บัตรน้ำกระท่อม" : "บัตรดอกกัญชา"} · คงเหลือ{" "}
                            {ev.pointsAfter}/10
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
        )}
      </div>
    </div>
  );
}
