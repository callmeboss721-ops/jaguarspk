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
import { BadgeIcon, badgeIconSrc, productBadgeIconName } from "@/components/ui/badge-icon";
import { staffStockOverview, type StockRow } from "@/lib/stock-api";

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
  const [stockRows, setStockRows] = useState<StockRow[]>([]);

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

  useEffect(() => {
    if (!effectiveToken) return;
    let cancelled = false;
    void staffStockOverview({ data: { token: effectiveToken } })
      .then((ov) => {
        if (!cancelled) setStockRows(ov.items);
      })
      .catch(() => {
        /* non-fatal */
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveToken]);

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

  // Symmetric 2-column KPI reconciliation (เงินสด=#00A651, โอน/QR=#38BDF8, ยอดรวม/กำไร=#FFC400)
  const kpiSummary = useMemo(() => {
    const bkkToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date());
    let cashToday = 0;
    let qrToday = 0;
    let otherToday = 0;
    const costById = new Map(stockRows.map((r) => [r.id, r.packCost ?? r.cost ?? 0]));
    let estimatedCogsToday = 0;

    for (const o of validOrders) {
      let oDay = "";
      try {
        oDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(o.createdAt));
      } catch {
        oDay = o.createdAt.slice(0, 10);
      }
      if (oDay !== bkkToday) continue;
      const a = o.area || "";
      if (/qr|โอน/i.test(a)) qrToday += o.total;
      else if (/เงินสด|cash/i.test(a)) cashToday += o.total;
      else otherToday += o.total;

      for (const line of o.items) {
        const unitCost = costById.get(line.id) ?? 0;
        estimatedCogsToday += unitCost * line.qty;
      }
    }

    const totalToday = Math.max(todayRev, cashToday + qrToday + otherToday);
    const seenPool = new Set<string>();
    let totalStockCost = 0;
    let totalRetailValue = 0;
    for (const r of stockRows) {
      if (!r.tracked) continue;
      const poolKey = r.sharedPoolId ?? r.id;
      if (seenPool.has(poolKey)) continue;
      seenPool.add(poolKey);
      totalStockCost += Math.max(0, r.qty) * Math.max(0, r.cost);
      const packPrice = r.packGrams > 1 ? r.price / r.packGrams : r.price;
      totalRetailValue += Math.max(0, r.qty) * Math.max(0, packPrice);
    }

    const projectedProfitToday = Math.max(0, totalToday - estimatedCogsToday);
    const projectedInventoryProfit = Math.max(0, totalRetailValue - totalStockCost);
    return {
      cashToday,
      qrToday,
      totalToday,
      totalStockCost: Math.round(totalStockCost),
      projectedProfit: Math.round(totalToday > 0 ? projectedProfitToday : projectedInventoryProfit),
      profitMode: totalToday > 0 ? "กำไรคาดการณ์วันนี้" : "กำไรคาดการณ์จากสต็อก",
    };
  }, [validOrders, stockRows, todayRev]);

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
    return list.map((m) => {
      const iconName = productBadgeIconName(m.id, m.cat);
      return {
        id: m.id,
        name: m.name,
        price: m.price,
        soldCount: m.soldCount ?? 0,
        catLabel: CAT_LABEL[m.cat] ?? "สินค้า",
        image: iconName ? badgeIconSrc(iconName) : m.image,
      };
    });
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
    ? "rounded-[20px] border border-[#00A651]/35 bg-[#0D1F10] text-white"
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
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFC400]/30 bg-[#0C1510] px-4 py-2.5 text-xs"
          id="dash-staff-readonly-banner"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFC400]">
            <CheckCircle2 size={14} /> โหมดพนักงาน · ดูสถิติยอดขายสดได้ครบทุกหมวด
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#94A3B8]">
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

      {/* Symmetric 2-Column KPI Cards (เงินสด=#00A651, โอน/QR=#38BDF8, ยอดรวม/กำไร=#FFC400) */}
      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-3"
        id="dash-kpi-grid"
        aria-label="สรุปตัวชี้วัดหลักประจำวัน"
      >
        <div className="fy-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#94A3B8]">รับเงินสดวันนี้</span>
            <BadgeIcon name="ui-ledger" size="sm" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#00A651]">
            ฿{kpiSummary.cashToday.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#94A3B8]">โอน / QR วันนี้</span>
            <BadgeIcon name="ui-qr-scan" size="sm" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#38BDF8]">
            ฿{kpiSummary.qrToday.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="fy-card !border-[#FFC400]/35 bg-[#0D1F10] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#94A3B8]">ยอดรวมสุทธิวันนี้</span>
            <BadgeIcon name="ui-crown" size="sm" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-[#FFC400]">
            ฿{kpiSummary.totalToday.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="fy-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#94A3B8]">มูลค่าต้นทุนในร้าน</span>
            <BadgeIcon name="pot-boil" size="sm" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold tabular-nums text-white">
            ฿{kpiSummary.totalStockCost.toLocaleString("th-TH")}
          </p>
        </div>

        <div className="fy-card !border-[#FFC400]/35 bg-[#0D1F10] p-4 col-span-2 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#94A3B8]">{kpiSummary.profitMode}</span>
            <BadgeIcon name="ui-verify" size="sm" />
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-2xl font-extrabold tabular-nums text-[#FFC400]">
              ฿{kpiSummary.projectedProfit.toLocaleString("th-TH")}
            </p>
            <button
              type="button"
              onClick={() => navigate("shift")}
              className="jg-clean-btn !min-h-[36px] !border-[#A6FF00]/50 px-3 !text-xs !text-[#A6FF00]"
            >
              <BadgeIcon name="ui-shift" size="xs" />
              <span>สรุปปิดกะ &amp; ส่ง Telegram</span>
            </button>
          </div>
        </div>
      </section>

      {/* Balance & Portfolio Hero Card + Quick Action Dock */}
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
                  { id: "crypto", label: "Obsidian" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    playSfx("tap");
                    setHeroStyle(v.id);
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                    heroStyle === v.id
                      ? "bg-[#A6FF00] text-[#050816]"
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
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#00A651]/25 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#A6FF00]">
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

        {/* Quick Services Card with 3D Gold-Emerald Medallions */}
        <div className="fy-card flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                เมนูลัดการเงิน &amp; ปฏิบัติการ
              </h2>
              <p className="text-[11px] text-[#94A3B8]">
                แตะเหรียญ 3D เพื่อเข้าหน้าขาย สต็อก บัญชี หรือปิดกะทันที
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                id="dash-quick-close-shift"
                onClick={() => navigate("shift")}
                className="jg-clean-btn !min-h-[38px] px-3 !text-xs"
              >
                <BadgeIcon name="ui-shift" size="xs" />
                <span>ปิดกะ</span>
              </button>
              <button
                type="button"
                id="dash-export-csv"
                onClick={() => {
                  playSfx("save");
                  onExportCsv();
                }}
                className="jg-clean-btn !min-h-[38px] px-3 !text-xs"
              >
                <BadgeIcon name="ui-export" size="xs" />
                <span>ส่งออก CSV</span>
              </button>
            </div>
          </div>

          <div className="my-3 grid grid-cols-3 gap-2.5 text-center sm:grid-cols-6 sm:gap-2">
            {(
              [
                { id: "pos", label: "เปิดบิล", icon: "ui-plus" },
                { id: "orders", label: "ออเดอร์", icon: "ui-list" },
                { id: "stamp", label: "สมาชิก", icon: "ui-stamp" },
                { id: "stock", label: "สต็อก", icon: "pot-boil" },
                { id: "ledger", label: "บัญชีเงิน", icon: "ui-ledger" },
                { id: "shift", label: "ปิดกะ", icon: "ui-shift" },
              ] as const
            ).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => navigate(act.id)}
                className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 transition active:scale-95"
              >
                <BadgeIcon
                  name={act.icon}
                  size="lg"
                  className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                />
                <span className="truncate text-[11px] font-semibold text-white group-hover:text-[#A6FF00]">
                  {act.label}
                </span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 border-t border-[var(--fy-border)] pt-3 text-xs">
            <div className="rounded-xl bg-[#060B08] px-3 py-2">
              <span className="block text-[10px] text-[#94A3B8]">ออเดอร์กำลังดำเนินการ</span>
              <b className="font-mono text-sm font-bold tabular-nums text-white">
                {dash?.activeOrders ?? 0} รายการ
              </b>
            </div>
            <div className="rounded-xl bg-[#060B08] px-3 py-2">
              <span className="block text-[10px] text-[#94A3B8]">สมาชิกสะสมแต้ม</span>
              <b className="font-mono text-sm font-bold tabular-nums text-[#FFC400]">
                {(dash?.totalMembers ?? 0).toLocaleString("th-TH")} คน
              </b>
            </div>
          </div>
        </div>
      </section>

      {/* Analytics Charts & Breakdown */}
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

      {/* Clean Segmented Detail Switcher */}
      <div className="grid min-w-0 gap-3.5">
        <div
          role="tablist"
          aria-label="ข้อมูลเชิงลึกเพิ่มเติม"
          className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[#0C1510] p-1"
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
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition ${
                  on
                    ? "bg-[#A6FF00] text-[#050816]"
                    : "text-[#94A3B8] hover:text-white"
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
