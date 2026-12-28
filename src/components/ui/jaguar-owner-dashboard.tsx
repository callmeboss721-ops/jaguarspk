/**
 * JAGUAR SPK — Owner & Staff Command Dashboard
 * Direct 1-tap 11-workspace command center wired directly to Postgres & server functions.
 */
import "@/styles/backoffice-fy.css";
import "@/styles/backoffice-eye.css";
import "@/styles/backoffice-cyber.css";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";

const KeepAliveFreeze = memo(
  function KeepAliveFreeze({
    children,
  }: {
    active: boolean;
    deps: readonly unknown[];
    children: ReactNode;
  }) {
    return <>{children}</>;
  },
  (prev, next) => {
    if (!next.active) return true;
    if (prev.deps.length !== next.deps.length) return false;
    for (let i = 0; i < prev.deps.length; i++) {
      if (!Object.is(prev.deps[i], next.deps[i])) return false;
    }
    return true;
  },
);
import {
  Bot,
  CheckCircle2,
  ClipboardList,
  Crown,
  Landmark,
  Loader2,
  Save,
  ScrollText,
  Search,
  ShoppingCart,
  Stamp,
  Store,
  TriangleAlert,
  UserCheck,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
  Warehouse,
  type LucideIcon,
} from "@/components/staff/StaffLucide3DBridge";
import { JaguarIcon3D } from "@/components/ui/jaguar-icon-3d";
import { MoneyBagMiniIcon } from "@/components/ui/transaction-history";
import { resolveMiniIconForName, shortenBillItemName } from "@/lib/bill-format";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  staffUpdateOrder,
  staffUpdateOrderStatus,
  type OrderStatus,
  type OrderView,
  type StaffDashboardData,
} from "@/lib/ops-api";
import {
  staffSystemLogs,
  type LogEntry,
  type LogLevel,
  type LogType,
} from "@/lib/admin-api";
import {
  consolidateStaffView,
  resolveStaffView,
  type LedgerSubTab,
  type LegacyOwnerView,
  type OwnerView,
  type PosSaleMode,
  type PosSubTab,
  type PrimaryStaffTab,
  type SettingsSubTab,
  type StockSubTab,
} from "@/lib/staff-views";
import { SFX_CATALOG, playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import { VOICE_PREVIEW_LIST, announceVoice, useVoiceAnnouncer } from "@/lib/voice";
import { playStaffSound } from "@/lib/staffSound";
import { formatDateTime, formatNumber, relativeTime } from "@/components/admin/admin-ui";
import { StaffLayout } from "@/components/staff-layout";
import { JaguarFixedStaffBackdrop, JaguarStaffActionFxStage } from "@/components/staff/JaguarStaffActionFxStage";
import { JaguarSafeSparklineCard } from "@/components/ui/JaguarSafeSparklineCard";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { BrandPngButton, BrandStatusBadge } from "@/components/ui/brand-locked-assets";
import { BadgeIcon, badgeIconSrc, productBadgeIconName, type BadgeIconName } from "@/components/ui/badge-icon";
import { QuickWorkingCapitalDrawer } from "@/components/ui/quick-working-capital-drawer";
import { FinanceControlModal, type FinanceControlTab } from "@/components/ui/lazy-staff-modules";
import type { PocketBalances } from "@/lib/batch-constants";
import { MENU } from "@/lib/catalog";
import { ORDER_FILTER_COLORS } from "@/lib/domain-colors";
import { classifyOrderPayment, paymentChannelLabel, summarizeOrderTotals } from "@/lib/sales-totals";
import {
  fetchStaffDashboard,
  fetchStaffOrders,
  fetchStaffPockets,
  fetchStaffShift,
  getCachedStaffStock,
  invalidateStaffGroups,
  prefetchAllStaffCoreTabs,
  prefetchStaffTab,
  STAFF_QUERY_KEYS,
  staffQueryClient,
} from "@/lib/staff-query";
import { JaguarOwnerExecutive } from "@/components/ui/jaguar-owner-executive";
import { OpenUnifiedHistoryButton } from "@/components/ui/open-unified-history-button";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { STAFF_NAVIGATE_VIEW_EVENT } from "@/lib/history-hub";
import { staffVaultSummary } from "@/lib/vault-api";
import { StaffAlertStrip } from "@/components/staff/staff-finance-widgets";
import { StaffOverviewRadial } from "@/components/StaffOverviewRadial";

function getProductMiniImage(id: string, name: string): string | null {
  const byId = MENU.find((m) => m.id === id);
  const resolved = byId ?? MENU.find((m) => m.name === name || name.includes(m.name));
  return getModernProductIcon(resolved?.id ?? id, resolved?.cat);
}

const preloadBackofficeChunks = () =>
  Promise.allSettled([
    import("@/components/ui/jaguar-pos-counter"),
    import("@/components/ledger-panel"),
    import("@/components/stock-panel"),
    import("@/components/ui/jaguar-shift-close"),
    import("@/components/vault-panel"),
    import("@/components/boil-panel"),
    import("@/components/staff-panels"),
    import("@/components/perks-panel"),
    import("@/components/staff-buy-panel"),
    import("@/routes/bot-settings"),
  ]);

function PanelLoader() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าจอทำงาน"
      className="flex justify-center py-12 text-[var(--fy-fg-m)]"
    >
      <Loader2 className="animate-spin" />
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyPanel<T extends ComponentType<any>>(loader: () => Promise<{ default: T }>) {
  const LazyComp = lazy(loader);
  return function SuspendedPanel(props: ComponentProps<T>) {
    return (
      <Suspense fallback={<PanelLoader />}>
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        <LazyComp {...(props as any)} />
      </Suspense>
    );
  };
}

const JaguarPosCounter = lazyPanel(() =>
  import("@/components/ui/jaguar-pos-counter").then((m) => ({ default: m.JaguarPosCounter })),
);
const StaffMenuPanel = lazyPanel(() =>
  import("@/components/staff-panels").then((m) => ({ default: m.StaffMenuPanel })),
);
const StaffStockPanel = lazyPanel(() =>
  import("@/components/stock-panel").then((m) => ({ default: m.StaffStockPanel })),
);
const StaffBoilPanel = lazyPanel(() =>
  import("@/components/boil-panel").then((m) => ({ default: m.StaffBoilPanel })),
);
const StaffPerksPanel = lazyPanel(() =>
  import("@/components/perks-panel").then((m) => ({ default: m.StaffPerksPanel })),
);
const StaffBuyPanel = lazyPanel(() =>
  import("@/components/staff-buy-panel").then((m) => ({ default: m.StaffBuyPanel })),
);
const StaffLedgerPanel = lazyPanel(() =>
  import("@/components/ledger-panel").then((m) => ({ default: m.StaffLedgerPanel })),
);
const StaffVaultPanel = lazyPanel(() =>
  import("@/components/vault-panel").then((m) => ({ default: m.StaffVaultPanel })),
);
const JaguarShiftClose = lazyPanel(() =>
  import("@/components/ui/jaguar-shift-close").then((m) => ({ default: m.JaguarShiftClose })),
);
const BotSettingsWorkspace = lazyPanel(() =>
  import("@/routes/bot-settings").then((m) => ({ default: m.BotSettingsWorkspace })),
);
const UnifiedHistoryWorkspace = lazyPanel(() =>
  import("@/components/ui/unified-history-hub").then((m) => ({ default: m.UnifiedHistoryWorkspace })),
);

export type { OwnerView, LegacyOwnerView };
type Theme = "dark" | "light";
type StaffToast = { msg: string; error?: boolean } | null;

export interface JaguarOwnerDashboardProps {
  token: string;
  staffName: string;
  onStaffNameChange: (name: string) => void;
  onLogout: () => void;
  onError: (e: unknown) => void;
  setToast: (t: StaffToast) => void;
  onPickMember: (code: string) => void;
  stampConsole: ReactNode;
  activeView: LegacyOwnerView;
  onViewChange: (v: LegacyOwnerView) => void;
}

/**
 * Fixed fintech accent for the fy-* palette. Colour choice is now owned by the
 * eye-comfort templates (Settings › เทมเพลตสี), so the old accent picker and the
 * never-rendered brand backdrop picker were removed to keep ONE colour control.
 */
const FY_ACCENT = "#2a67e8";

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "รับออเดอร์หน้าร้าน",
  delivering: "กำลังเตรียมของ",
  delivered: "รับของแล้ว",
  cancelled: "ยกเลิก",
};

const LOG_TYPE_META: Record<LogType, { label: string; icon: LucideIcon; cls: string }> = {
  order: { label: "บิลขาย", icon: ClipboardList, cls: "bg-amber-500/15 text-amber-800" },
  stock: { label: "สต๊อก", icon: Warehouse, cls: "bg-sky-500/15 text-sky-800" },
  stamp: { label: "แต้ม", icon: Stamp, cls: "bg-emerald-500/15 text-emerald-800" },
  ledger: { label: "บัญชี", icon: Wallet, cls: "bg-emerald-500/15 text-emerald-800" },
  shift: { label: "ปิดกะ", icon: Store, cls: "bg-amber-500/15 text-amber-800" },
  bot: { label: "บอท", icon: Bot, cls: "bg-cyan-500/15 text-cyan-800" },
};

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

function SubTabBar<T extends string>({
  ariaLabel,
  value,
  onChange,
  options,
  onHover,
}: {
  ariaLabel: string;
  value: T;
  onChange: (next: T) => void;
  options: { id: T; label: string; icon?: BadgeIconName; badge?: number }[];
  onHover?: (id: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 shadow-2xs"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onMouseEnter={() => onHover?.(opt.id)}
            onTouchStart={() => onHover?.(opt.id)}
            onClick={() => {
              unlockSfx();
              playSfx("filter");
              onChange(opt.id);
            }}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition active:scale-[0.98] ${
              active
                ? "border border-[#10B981]/50 bg-[#A6FF00] text-[#0B1114]"
                : "text-[var(--fy-fg-m)] hover:bg-[var(--fy-surface-2)] hover:text-[var(--fy-fg)]"
            }`}
          >
            {opt.icon && <BadgeIcon name={opt.icon} size="xs" />}
            <span>{opt.label}</span>
            {opt.badge !== undefined && opt.badge > 0 && (
              <span className="ml-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function SettingsLogsSubTab({ token }: { token: string }) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | LogType>("all");
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setEntries(await staffSystemLogs({ data: { token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "โหลดบันทึกระบบไม่สำเร็จ");
      playSfx("error");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<"all" | LogType, number> = {
      all: entries.length,
      order: 0,
      stock: 0,
      stamp: 0,
      ledger: 0,
      shift: 0,
      bot: 0,
    };
    for (const e of entries) c[e.type] += 1;
    return c;
  }, [entries]);

  const issues = useMemo(() => entries.filter((e) => e.level !== "info").length, [entries]);
  const errors = useMemo(() => entries.filter((e) => e.level === "error").length, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== "all" && e.type !== typeFilter) return false;
      if (levelFilter !== "all" && e.level !== levelFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        (e.actor ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, typeFilter, levelFilter, query]);

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" id="settings-logs-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold text-[var(--fy-fg)] sm:text-base">
            บันทึกระบบ &amp; ประวัติการทำงาน
          </h2>
          <p className="text-xs text-[var(--fy-fg-m)]">
            กิจกรรมล่าสุดจากออเดอร์ สต๊อก แต้ม บัญชี ปิดกะ และบอท Telegram (สูงสุด 120 รายการ)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            unlockSfx();
            playSfx("refresh");
            void load();
          }}
          disabled={loading}
          className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
        >
          <JaguarIcon3D name="data-refresh-sync" size="xs" alt="รีเฟรชบันทึก" className={loading ? "animate-spin" : ""} /> รีเฟรชบันทึก
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200"
        >
          <TriangleAlert size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">กิจกรรมที่บันทึก</span>
            <ScrollText size={15} className="text-[var(--fintech-cobalt)]" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black tabular-nums text-[var(--fy-fg)]">
            {formatNumber(entries.length)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">120 รายการล่าสุด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">ต้องตรวจสอบ</span>
            <TriangleAlert size={15} className="text-amber-500" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black tabular-nums text-[var(--fy-fg)]">
            {formatNumber(issues)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">ระดับเตือนและผิดพลาด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">ข้อผิดพลาด</span>
            <TriangleAlert size={15} className="text-rose-500" />
          </div>
          <p className="mt-1 truncate font-mono text-base font-black tabular-nums text-[var(--fy-fg)]">
            {formatNumber(errors)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--fy-fg-m)]">เช่น เงินสดในกะขาด</p>
        </div>
        <div className="fy-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">กิจกรรมล่าสุด</span>
            <Bot size={15} className="text-sky-500" />
          </div>
          <p className="mt-1 truncate font-display text-base font-black text-[var(--fy-fg)]">
            {relativeTime(entries[0]?.at)}
          </p>
          <p className="mt-0.5 truncate text-[11px] tabular-nums text-[var(--fy-fg-m)]">
            {entries[0] ? formatDateTime(entries[0].at) : "ยังไม่มีข้อมูล"}
          </p>
        </div>
      </div>

      {/* Filters & Feed */}
      <section className="fy-card p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหากิจกรรม รหัสออเดอร์ หรือพนักงาน..."
              className="min-h-[44px] w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-base text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-[var(--fintech-cobalt)] md:text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "ทั้งหมด" },
                { id: "warn", label: "เตือน" },
                { id: "error", label: "ผิดพลาด" },
              ] as { id: "all" | LogLevel; label: string }[]
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={levelFilter === l.id}
                onClick={() => {
                  unlockSfx();
                  playSfx("filter");
                  setLevelFilter(l.id);
                }}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                  levelFilter === l.id
                    ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-xs"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "ทั้งหมด" },
              { id: "order", label: LOG_TYPE_META.order.label },
              { id: "stock", label: LOG_TYPE_META.stock.label },
              { id: "stamp", label: LOG_TYPE_META.stamp.label },
              { id: "ledger", label: LOG_TYPE_META.ledger.label },
              { id: "shift", label: LOG_TYPE_META.shift.label },
              { id: "bot", label: LOG_TYPE_META.bot.label },
            ] as { id: "all" | LogType; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={typeFilter === t.id}
              onClick={() => {
                unlockSfx();
                playSfx("filter");
                setTypeFilter(t.id);
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                typeFilter === t.id
                  ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)] text-white shadow-xs"
                  : "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg)]"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] tabular-nums ${
                  typeFilter === t.id ? "bg-white/20 text-white" : "bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                }`}
              >
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-3">
          {loading && entries.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--fy-fg-m)]">
              <Loader2 size={16} className="animate-spin text-[var(--fintech-cobalt)]" />
              กำลังโหลดบันทึกระบบ...
            </div>
          ) : filtered.length === 0 ? (
            <p className="rounded-xl bg-[var(--fy-muted)] px-3 py-8 text-center text-xs text-[var(--fy-fg-m)]">
              {query || typeFilter !== "all" || levelFilter !== "all"
                ? "ไม่พบรายการบันทึกตามเงื่อนไขที่เลือก"
                : "ยังไม่มีบันทึกกิจกรรมในระบบ"}
            </p>
          ) : (
            <ul className="grid grid-cols-1 min-w-0 max-h-[540px] gap-2 overflow-y-auto pr-0.5">
              {filtered.map((e) => {
                const meta = LOG_TYPE_META[e.type];
                const Icon = meta.icon;
                const border =
                  e.level === "error"
                    ? "border-l-rose-500"
                    : e.level === "warn"
                      ? "border-l-amber-500"
                      : "border-l-[var(--fintech-cobalt)]/55";
                return (
                  <li
                    key={e.id}
                    className={`flex items-start gap-2.5 rounded-xl border border-[var(--fy-border)] border-l-2 ${border} bg-[var(--fy-muted)] px-3 py-2.5`}
                  >
                    <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${meta.cls}`}>
                      <Icon size={13} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="min-w-0 truncate text-xs font-bold text-[var(--fy-fg)]">{e.title}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            e.level === "error"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : e.level === "warn"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                          }`}
                        >
                          {e.level === "error" ? "ผิดพลาด" : e.level === "warn" ? "เตือน" : meta.label}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[var(--fy-fg-m)]">{e.detail}</p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-[var(--fy-fg-m)]">
                        {formatDateTime(e.at)}
                        {e.actor ? ` · โดย ${e.actor}` : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function JaguarOwnerDashboardInner({
  token,
  staffName,
  onStaffNameChange,
  onLogout,
  onError,
  setToast,
  onPickMember,
  stampConsole,
  activeView,
  onViewChange,
}: JaguarOwnerDashboardProps) {
  const isOwner = token.startsWith("owner.");
  const resolved = resolveStaffView(activeView);
  const canonicalView: OwnerView = resolved.view;
  const route = useMemo(() => consolidateStaffView(activeView), [activeView]);

  const [mountedTabs, setMountedTabs] = useState<Set<PrimaryStaffTab>>(() => new Set([route.primaryTab]));
  const [mountedBotDrawer, setMountedBotDrawer] = useState<boolean>(() => route.drawerView === "bot");
  const [mountedLogsDrawer, setMountedLogsDrawer] = useState<boolean>(() => route.drawerView === "logs");
  const [mountedPosSub, setMountedPosSub] = useState<Set<string>>(
    () => new Set([route.primaryTab === "pos" ? `${route.posSub}:${route.posMode}` : "sale:normal"]),
  );
  const [mountedLedgerSub, setMountedLedgerSub] = useState<Set<LedgerSubTab>>(
    () => new Set([route.ledgerSub]),
  );
  const [mountedStockSub, setMountedStockSub] = useState<Set<StockSubTab>>(
    () => new Set([route.stockSub]),
  );

  useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const target = (ev as CustomEvent<LegacyOwnerView>).detail;
      if (target) onViewChange(target);
    };
    window.addEventListener(STAFF_NAVIGATE_VIEW_EVENT, onGlobalNav);
    return () => window.removeEventListener(STAFF_NAVIGATE_VIEW_EVENT, onGlobalNav);
  }, [onViewChange]);

  useEffect(() => {
    if (route.drawerView === "bot") {
      setMountedBotDrawer(true);
    }
    if (route.drawerView === "logs") {
      setMountedLogsDrawer(true);
    }
    if (route.drawerView) return;
    setMountedTabs((prev) => {
      if (prev.has(route.primaryTab)) return prev;
      const next = new Set(prev);
      next.add(route.primaryTab);
      return next;
    });
    if (route.primaryTab === "pos") {
      const k = `${route.posSub}:${route.posMode}`;
      setMountedPosSub((prev) => {
        if (prev.has(k)) return prev;
        const next = new Set(prev);
        next.add(k);
        return next;
      });
    } else if (route.primaryTab === "ledger") {
      setMountedLedgerSub((prev) => {
        if (prev.has(route.ledgerSub)) return prev;
        const next = new Set(prev);
        next.add(route.ledgerSub);
        return next;
      });
    } else if (route.primaryTab === "stock") {
      setMountedStockSub((prev) => {
        if (prev.has(route.stockSub)) return prev;
        const next = new Set(prev);
        next.add(route.stockSub);
        return next;
      });
    }
  }, [route]);

  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>(
    resolved.view === "settings" && resolved.subTab === "logs" ? "logs" : "general",
  );
  const [perksInitialTab, setPerksInitialTab] = useState<"giveaway" | "quota">("giveaway");

  useEffect(() => {
    const r = resolveStaffView(activeView);
    if (r.view === "settings" && r.subTab === "logs") {
      setSettingsTab("logs");
    }
  }, [activeView]);

  const [sfxMuted, toggleSfxMuted] = useSfxMuted();
  const { voiceMuted, toggleVoice } = useVoiceAnnouncer();
  useEffect(() => {
    unlockSfx();
  }, []);

  const handleToggleSound = useCallback(() => {
    const willUnmute = sfxMuted;
    toggleSfxMuted();
    setToast({
      msg: willUnmute ? "เปิดเสียงเอฟเฟกต์และแจ้งเตือนออเดอร์แล้ว" : "ปิดเสียงเอฟเฟกต์และแจ้งเตือนแล้ว",
    });
  }, [sfxMuted, toggleSfxMuted, setToast]);

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return window.localStorage.getItem("jg-staff-theme:v1") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const handleToggleTheme = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      window.localStorage.setItem("jg-staff-theme:v1", next);
    } catch {
      /* ignore storage errors */
    }
    setToast({
      msg: next === "dark" ? "เปลี่ยนเป็นโหมดมืดด้าน (Matte Dark #0B1114)" : "เปลี่ยนเป็นโหมดสว่าง (Daylight Paper #F6FAF7)",
    });
  }, [theme, setToast]);

  const [financeModalTab, setFinanceModalTab] = useState<FinanceControlTab | null>(null);
  const [orderFilter, setOrderFilter] = useState<
    "all" | "received" | "delivering" | "delivered" | "cancelled" | "cash" | "qr"
  >("all");
  /** Payment row filter — combined (AND) with the status row above. */
  const [payFilter, setPayFilter] = useState<"all" | "cash" | "qr">("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [dash, setDash] = useState<StaffDashboardData | null>(
    () => staffQueryClient.getQueryData<StaffDashboardData>(STAFF_QUERY_KEYS.dashboard()) ?? null,
  );
  const [orders, setOrders] = useState<OrderView[]>(
    () => staffQueryClient.getQueryData<OrderView[]>(STAFF_QUERY_KEYS.orders()) ?? [],
  );
  const [quickPockets, setQuickPockets] = useState<PocketBalances | null>(
    () => staffQueryClient.getQueryData<{ pockets?: PocketBalances }>(STAFF_QUERY_KEYS.pockets())?.pockets ?? null,
  );
  const [lowStockCount, setLowStockCount] = useState<number>(
    () => getCachedStaffStock()?.items.filter((i) => i.qty <= i.low).length ?? 0,
  );
  const [quickWcOpen, setQuickWcOpen] = useState(false);
  const [vaultSummary, setVaultSummary] = useState<Awaited<ReturnType<typeof staffVaultSummary>> | null>(null);
  const [shiftSummary, setShiftSummary] = useState<Awaited<ReturnType<typeof fetchStaffShift>> | null>(null);

  useEffect(() => {
    let active = true;
    void staffVaultSummary({ data: { token, range: "all" } })
      .then((r) => {
        if (active) setVaultSummary(r);
      })
      .catch(() => {});
    void fetchStaffShift(token)
      .then((r) => {
        if (active) setShiftSummary(r);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);
  const [loading, setLoading] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<{
    code: string;
    total: string;
    area: string;
    note: string;
    status: OrderStatus;
  } | null>(null);
  const seenOrderIds = useRef<Set<string> | null>(null);
  const lastFetchRef = useRef<number>(0);
  const inFlightRef = useRef(false);
  const reqSeqRef = useRef(0);

  const canManageFinance = isOwner || (quickPockets?.config?.staffCanManageFinance ?? true);

  const requestOwnerUnlock = useCallback(() => {
    unlockSfx();
    playSfx("tap");
    setToast({ msg: "กรุณาใส่รหัส PIN เจ้าของร้านเพื่อเปิดโหมดแก้ไข (ENABLE WRITE)" });
    onLogout();
  }, [onLogout, setToast]);

  useEffect(() => {
    let active = true;
    const unsub = staffQueryClient.getQueryCache().subscribe((event) => {
      if (event?.type !== "updated" || event?.action?.type !== "success") return;
      queueMicrotask(() => {
        if (!active) return;
        const stockSnap = getCachedStaffStock();
        if (stockSnap?.items) {
          const lowCnt = stockSnap.items.filter((i) => i.qty <= i.low).length;
          setLowStockCount((prev) => (prev === lowCnt ? prev : lowCnt));
        }
        const pktSnap = staffQueryClient.getQueryData<{ pockets?: PocketBalances }>(STAFF_QUERY_KEYS.pockets());
        if (pktSnap?.pockets) {
          const nextSig = JSON.stringify(pktSnap.pockets);
          setQuickPockets((prev) => (prev && JSON.stringify(prev) === nextSig ? prev : pktSnap.pockets!));
        }
      });
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const [newOrdersHi, setNewOrdersHi] = useState(false);
  const newOrdersHiTimer = useRef<number | null>(null);

  const loadData = useCallback(
    async (silent = false, force = !silent) => {
      if (silent && inFlightRef.current) return;
      const seq = ++reqSeqRef.current;
      inFlightRef.current = true;
      if (!silent) setLoading(true);
      try {
        const [d, o, pkt] = await Promise.all([
          fetchStaffDashboard(token, force),
          fetchStaffOrders(token, force),
          fetchStaffPockets(token, force).catch(() => null),
        ]);
        if (seq !== reqSeqRef.current) return;
        lastFetchRef.current = Date.now();
        const incoming = o.filter((x) => x.status === "received");
        if (seenOrderIds.current) {
          const fresh = incoming.filter((x) => !seenOrderIds.current!.has(x.orderCode));
          if (fresh.length > 0) {
            playSfx("newOrder");
            announceVoice("order_new", { delayMs: 220 });
            playStaffSound("lounge_order");
            setNewOrdersHi(true);
            if (newOrdersHiTimer.current) window.clearTimeout(newOrdersHiTimer.current);
            newOrdersHiTimer.current = window.setTimeout(() => setNewOrdersHi(false), 2600);
            setToast({ msg: `บิลสั่งจองหน้าร้านใหม่! ${fresh[0].orderCode} (฿${fresh[0].total})` });
          }
        }
        seenOrderIds.current = new Set(incoming.map((x) => x.orderCode));
        if (d) {
          const dashSig = JSON.stringify(d);
          setDash((prev) => (prev && JSON.stringify(prev) === dashSig ? prev : d));
        }
        if (pkt?.pockets) {
          const pktSig = JSON.stringify(pkt.pockets);
          setQuickPockets((prev) => (prev && JSON.stringify(prev) === pktSig ? prev : pkt.pockets));
        }
        const ordersSig = JSON.stringify(o);
        setOrders((prev) => (JSON.stringify(prev) === ordersSig ? prev : o));
      } catch (e) {
        if (seq !== reqSeqRef.current) return;
        const msg = e instanceof Error ? e.message : "";
        if (!silent || msg.includes("PIN ใหม่")) onError(e);
      } finally {
        if (seq === reqSeqRef.current) inFlightRef.current = false;
        if (!silent) setLoading(false);
      }
    },
    [token, onError, setToast],
  );

  // Trigger Promise.all background prefetch + lazy chunk preloading of all 5 primary tabs after mount/unlock
  useEffect(() => {
    void preloadBackofficeChunks();
    if (!token) return;
    void prefetchAllStaffCoreTabs(token, false);
  }, [token]);

  // Visibility-aware 15s polling + instant refresh on tab return if >10s elapsed
  useEffect(() => {
    void loadData(false, false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadData(true, true);
      }
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > 10_000) {
        void loadData(true, true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadData]);

  const exportSalesCsv = () => {
    unlockSfx();
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["รหัสบิล", "เวลา", "สถานะ", "วิธีชำระหน้าร้าน", "รายการสินค้า", "ยอดรวม (บาท)", "พนักงาน"];
    const rows = orders.map((o) => [
      o.orderCode,
      o.createdAt,
      STATUS_LABEL[o.status],
      o.area ?? "หน้าร้าน · เงินสด",
      o.items.map((i) => `${i.name} x${i.qty}`).join(" | "),
      o.total,
      o.staffLabel ?? "",
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jaguar-spk-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setToast({ msg: `ส่งออกไฟล์ CSV (${orders.length} รายการ) แล้ว` });
  };

  const setOrderStatus = async (orderCode: string, status: OrderStatus) => {
    unlockSfx();
    setBusyCode(orderCode);
    try {
      const updated = await staffUpdateOrderStatus({
        data: { token, orderCode, status, staffLabel: staffName },
      });
      setOrders((prev) => prev.map((o) => (o.orderCode === orderCode ? updated : o)));
      playSfx(status === "delivered" ? "cashier" : status === "cancelled" ? "remove" : "stamp");
      announceVoice(
        status === "delivered"
          ? "order_delivered"
          : status === "cancelled"
            ? "tx_cancelled"
            : "order_updated",
      );
      setToast({ msg: `${orderCode} → ${STATUS_LABEL[status]}` });
      void invalidateStaffGroups(["orders", "dashboard", "salesAnalysis", "ledger", "pockets", "shift"]);
      void fetchStaffDashboard(token, true).then(setDash).catch(() => {});
    } catch (e) {
      onError(e);
    } finally {
      setBusyCode(null);
    }
  };

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === "received" || o.status === "delivering"),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        (o.area ?? "").toLowerCase().includes(q) ||
        o.items.some((i) => i.name.toLowerCase().includes(q)),
    );
  }, [orders, deferredSearch]);

  const salesTotals = useMemo(() => summarizeOrderTotals(orders), [orders]);
  const recentBills = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "cancelled")
        .slice(0, 8)
        .map((o) => ({ code: o.orderCode, total: o.total, area: o.area, at: o.createdAt })),
    [orders],
  );

  const radialSafeSparkline = useMemo(
    () => (dash?.weeklyBars ?? []).map((bar) => bar.revenue),
    [dash?.weeklyBars],
  );
  const radialLatestBill = useMemo(
    () =>
      recentBills[0]
        ? { id: recentBills[0].code, amount: recentBills[0].total }
        : null,
    [recentBills],
  );
  const onRadialPurchase = useCallback(() => onViewChange("stock"), [onViewChange]);
  const onRadialCloseShift = useCallback(() => onViewChange("shift"), [onViewChange]);
  const onRadialViewAllBills = useCallback(() => onViewChange("orders"), [onViewChange]);
  const staffAlertItems = useMemo(() => {
    const items: { severity: "error" | "warn"; text: string }[] = [];
    const counter = quickPockets?.counterCash.available;
    const working = quickPockets?.workingCapital.available;
    const safe = quickPockets?.safe?.available;
    if (counter != null && counter < 0)
      items.push({ severity: "error", text: `เงินสดในเก๊ะติดลบ ${Math.round(counter).toLocaleString("th-TH")} บาท — กรุณาตรวจสอบ` });
    if (working != null && working < 0)
      items.push({ severity: "warn", text: `ทุนหมุนเวียนติดลบ ${Math.round(working).toLocaleString("th-TH")} บาท` });
    if (safe != null && safe < 0)
      items.push({ severity: "warn", text: `ตู้เซฟติดลบ ${Math.round(safe).toLocaleString("th-TH")} บาท` });
    return items;
  }, [quickPockets]);

  const completionPct = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    if (valid.length === 0) return 100;
    const done = valid.filter((o) => o.status === "delivered").length;
    return Math.round((done / valid.length) * 100);
  }, [orders]);

  const maxBar = useMemo(() => {
    if (!dash?.weeklyBars?.length) return 1;
    return Math.max(1, ...dash.weeklyBars.map((b) => b.revenue || b.stamps * 50 || 1));
  }, [dash]);

  return (
    <div
      className={`fy-root jg-app min-h-dvh overflow-x-clip ${theme === "dark" ? "fy-dark" : ""}`}
      style={{ "--fy-a": FY_ACCENT, backgroundColor: "var(--jg-canvas, #090D12)" } as CSSProperties}
      data-eye="jaguar"
      data-staff-theme={theme}
      data-v43-backdrop={theme === "dark" ? "true" : undefined}
      id="owner-dashboard"
    >
      <JaguarFixedStaffBackdrop activeView={activeView} theme={theme} />
      <JaguarStaffActionFxStage />
      <StaffLayout
        isOwner={isOwner}
        activeView={activeView}
        onViewChange={onViewChange}
        staffName={staffName}
        onStaffNameChange={onStaffNameChange}
        shiftRunning
        writeEnabled={canManageFinance}
        search={search}
        onSearchChange={setSearch}
        loading={loading}
        onRefresh={() => void loadData(false, true)}
        soundOn={!sfxMuted}
        onToggleSound={handleToggleSound}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        token={token}
        activeOrders={activeOrders.length}
        lowStockCount={lowStockCount}
        todayRevenue={dash?.todayRevenue}
        todayStamps={dash?.todayStamps}
        counterCashBalance={quickPockets?.counterCash.available}
        workingCapitalBalance={quickPockets?.workingCapital.available}
        safeBalance={quickPockets?.safe?.available}
        onOpenQuickWorkingCapital={() => setQuickWcOpen(true)}
        onLogout={onLogout}
      >
        {/* Mobile-only finance overview: Radial Money Ring (de-overlapped vs FAB/header) */}
        {resolved.view === "dash" && (
          <div id="staff-mobile-finance-overview" className="mb-4 flex flex-col gap-3 md:hidden">
            <StaffAlertStrip items={staffAlertItems} />
            <StaffOverviewRadial
              writeEnabled={canManageFinance}
              onPurchase={onRadialPurchase}
              onCloseShift={onRadialCloseShift}
              onViewAllBills={onRadialViewAllBills}
              totalSales={salesTotals.net}
              cashSales={salesTotals.cash}
              transferSales={salesTotals.transfer}
              billCount={salesTotals.count}
              netProfit={vaultSummary?.allTime.netProfit ?? null}
              salesPeriodLabel="ออเดอร์ที่โหลด"
              profitPeriodLabel="กำไรสะสมร้าน (หัก COGS+opex)"
              drawerTotal={quickPockets?.counterCash.available ?? null}
              openFloat={shiftSummary?.openingFloat ?? 0}
              cashIn={shiftSummary?.cashSalesIn ?? 0}
              expenseOut={shiftSummary?.cashExpensesOut ?? 0}
              withdrawOut={shiftSummary?.counterWithdrawalsOut ?? 0}
              cashExpected={shiftSummary?.cashExpected ?? null}
              safeTotal={quickPockets?.safe?.available ?? null}
              safeSparkline={radialSafeSparkline}
              latestBill={radialLatestBill}
              loading={loading}
            />
          </div>
        )}
        {/* Calm Incoming Order Notification Bar */}
        {!(!route.drawerView && route.primaryTab === "pos" && route.posSub === "orders") &&
          (() => {
            const receivedOrders = orders.filter((o) => o.status === "received");
            const first = receivedOrders[0];
            if (!first) return null;
            return (
              <div
                id="staff-incoming-order-banner"
                className={`fy-card mb-4 flex flex-wrap items-center justify-between gap-3 border-amber-500/35 px-4 py-3 ${newOrdersHi ? "staff-new-bill" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <BrandStatusBadge kind="pending" size="sm" />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--fy-fg)] sm:text-sm">
                      <span>ออเดอร์ใหม่รอจัดส่ง {receivedOrders.length} บิล</span>
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                        {first.orderCode}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[var(--fy-fg-m)]">
                      ฿{first.total.toLocaleString("th-TH")} ·{" "}
                      {first.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <BrandPngButton
                    id="incoming-banner-accept"
                    asset="approve-neon"
                    size="sm"
                    loading={busyCode === first.orderCode}
                    ariaLabel={`อนุมัติออเดอร์ ${first.orderCode} และออกส่ง`}
                    onClick={() => void setOrderStatus(first.orderCode, "delivering")}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      onViewChange("orders");
                    }}
                    className="fy-ghost-btn !min-h-[36px] !px-3.5 !text-xs"
                  >
                    ดูบิล
                  </button>
                </div>
              </div>
            );
          })()}

        {/* Keep-Alive Consolidated 5-Tab Workspace Switcher */}
          <div className="min-w-0">
            {/* TAB 1: ภาพรวม (Overview Executive) */}
            {mountedTabs.has("dash") && (
              <div
                className={!route.drawerView && route.primaryTab === "dash" ? "block min-w-0" : "hidden"}
                aria-hidden={!(!route.drawerView && route.primaryTab === "dash")}
                data-keepalive-tab="dash"
              >
                <KeepAliveFreeze
                  active={!route.drawerView && route.primaryTab === "dash"}
                  deps={[isOwner, theme, dash, orders, completionPct, maxBar, quickPockets, token, staffName]}
                >
                  <JaguarOwnerExecutive
                    isOwner={isOwner}
                    theme={theme}
                    dash={dash}
                    orders={orders}
                    completionPct={completionPct}
                    maxBar={maxBar}
                    pockets={quickPockets}
                    onOpenQuickWorkingCapital={() => setQuickWcOpen(true)}
                    onPocketsUpdated={() => void loadData(true, true)}
                    onViewChange={onViewChange}
                    onPickMember={onPickMember}
                    onExportCsv={exportSalesCsv}
                    onRequestOwnerUnlock={requestOwnerUnlock}
                    token={token}
                    staffName={staffName}
                    setToast={setToast}
                    onError={onError}
                    onEditOrder={
                      isOwner
                        ? async (payload) => {
                            if (!payload.item.orderCode) return;
                            unlockSfx();
                            try {
                              const updated = await staffUpdateOrder({
                                data: {
                                  token,
                                  orderCode: payload.item.orderCode,
                                  total: payload.amount,
                                  area: payload.area,
                                  note: payload.note,
                                  staffLabel: staffName || undefined,
                                },
                              });
                              setOrders((prev) =>
                                prev.map((x) => (x.orderCode === updated.orderCode ? updated : x)),
                              );
                              playSfx("save");
                              setToast({ msg: `แก้ไขบิล ${updated.orderCode} แล้ว` });
                              void invalidateStaffGroups(["orders", "dashboard", "salesAnalysis", "ledger", "pockets", "shift"]);
                              void loadData(true, true);
                            } catch (e) {
                              onError(e);
                              throw e;
                            }
                          }
                        : undefined
                    }
                  />
                </KeepAliveFreeze>
              </div>
            )}

            {/* TAB 2: ขาย POS (POS + รายการบิล + โหมด ปกติ / แจก-แถม / พนงซื้อทุน) */}
            {mountedTabs.has("pos") && (
              <div
                className={!route.drawerView && route.primaryTab === "pos" ? "grid min-w-0 grid-cols-1 gap-4" : "hidden"}
                aria-hidden={!(!route.drawerView && route.primaryTab === "pos")}
                data-keepalive-tab="pos"
              >
                <div
                  id="pos-workspace-header"
                  className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5"
                >

                  {route.posSub === "orders" && (
                    <OpenUnifiedHistoryButton
                      id="orders-open-unified-history"
                      category="orders"
                      label="ดูในเมนูประวัติรวม (9 หมวด)"
                      onViewChange={onViewChange}
                    />
                  )}

                  {route.posSub === "sale" && (
                    <div
                      id="pos-mode-switcher"
                      role="tablist"
                      aria-label="โหมดการขาย POS"
                      className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-1"
                    >
                      {(
                        [
                          { key: "normal", mode: "normal" as PosSaleMode, label: "ปกติ", view: "pos" as OwnerView },
                          {
                            key: "quota",
                            mode: "perks" as PosSaleMode,
                            label: "โควต้า พนง",
                            view: "perks" as OwnerView,
                            perksTab: "quota" as const,
                          },
                          {
                            key: "perks",
                            mode: "perks" as PosSaleMode,
                            label: "แจก-แถม",
                            view: "perks" as OwnerView,
                            perksTab: "giveaway" as const,
                          },
                          { key: "staffbuy", mode: "staffbuy" as PosSaleMode, label: "พนงซื้อทุน", view: "staffbuy" as OwnerView },
                        ]
                      ).map((m) => {
                        const on =
                          m.mode === "perks"
                            ? route.posMode === "perks" && perksInitialTab === m.perksTab
                            : route.posMode === m.mode;
                        return (
                          <button
                            key={m.key}
                            id={`pos-mode-${m.key}`}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            onMouseEnter={() => prefetchStaffTab(m.view, token)}
                            onTouchStart={() => prefetchStaffTab(m.view, token)}
                            onClick={() => {
                              unlockSfx();
                              playSfx("filter");
                              if (m.perksTab) setPerksInitialTab(m.perksTab);
                              onViewChange(m.view);
                            }}
                            className={`min-h-[34px] rounded-lg px-3 text-xs font-extrabold transition active:scale-95 ${
                              on
                                ? m.key === "quota"
                                  ? "bg-[#B266FF] text-white"
                                  : "bg-[#FFC400] text-[#0B1114]"
                                : "text-[var(--fy-fg-m)] hover:text-[var(--fy-fg)]"
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {mountedPosSub.has("sale:normal") && (
                  <div className={route.posSub === "sale" && route.posMode === "normal" ? "block min-w-0" : "hidden"}>
                    <KeepAliveFreeze
                      active={!route.drawerView && route.primaryTab === "pos" && route.posSub === "sale" && route.posMode === "normal"}
                      deps={[token, staffName, deferredSearch, orders, quickPockets?.workingCapital.available, theme]}
                    >
                      <JaguarPosCounter
                        token={token}
                        staffName={staffName}
                        search={deferredSearch}
                        recentOrders={orders}
                        workingCapitalBalance={quickPockets?.workingCapital.available}
                        onOpenShift={() => onViewChange("shift")}
                        onOpenQuickWorkingCapital={() => setQuickWcOpen(true)}
                        onOpenLedger={() => onViewChange("ledger")}
                        onManageMenu={() => onViewChange("menu")}
                        onSaleRecorded={() => void loadData(true, true)}
                        onError={onError}
                        setToast={setToast}
                        onGoStamp={onPickMember}
                      />
                    </KeepAliveFreeze>
                  </div>
                )}

                {mountedPosSub.has("sale:perks") && (
                  <div className={route.posSub === "sale" && route.posMode === "perks" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-perks-panel">
                    <MedallionSectionHeader
                      domain="people"
                      icon="/icons/3d/pt-plus-gold.webp"
                      title="แจก + แถม + โควต้า พนง (เลือกยอดจ่ายเองได้)"
                      subtitle="JAGUAR SPK · แยกหมวดแจก แถมลูกค้า และโควต้าพนักงาน (เลือกจ่าย ฿0 หรือจ่ายตามต้องการ)"
                      badge={perksInitialTab === "quota" ? "โควต้า พนง" : "โหมดแจก-แถม"}
                    />
                    <StaffPerksPanel
                      token={token}
                      staffName={staffName}
                      initialTab={perksInitialTab}
                      canEdit={true}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {mountedPosSub.has("sale:staffbuy") && (
                  <div className={route.posSub === "sale" && route.posMode === "staffbuy" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-staffbuy-panel">
                    <MedallionSectionHeader
                      domain="people"
                      icon="/icons/3d/ui-store.webp"
                      title="พนงซื้อราคาทุน"
                      subtitle="JAGUAR SPK · กรอกจำนวนและยอดเงินเองได้ตอนทำรายการ พร้อมแก้ไขย้อนหลัง"
                      badge="โหมด พนงซื้อทุน"
                    />
                    <StaffBuyPanel
                      token={token}
                      staffName={staffName}
                      canEdit={true}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {mountedPosSub.has("orders:normal") && (
                  <div className={route.posSub === "orders" ? "grid min-w-0 grid-cols-1 gap-4" : "hidden"} id="staff-orders-panel">
                    <KeepAliveFreeze
                      active={!route.drawerView && route.primaryTab === "pos" && route.posSub === "orders"}
                      deps={[filteredOrders, activeOrders.length, orderFilter, payFilter, sfxMuted, loading, busyCode, editingOrder, isOwner, theme]}
                    >
                    <MedallionSectionHeader
                      domain="ops"
                      icon={BRAND_ASSETS.ops_modern.orders_list}
                      title="รายการบิลขายหน้าร้าน & สั่งจอง"
                      subtitle="ตรวจสอบบิลขายหน้าร้าน กระทบยอดเงินสด / โอน QR และจัดการคิวรับสินค้า"
                      badge={`${filteredOrders.filter((o) => o.status !== "cancelled").length} บิล`}
                      actions={
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#00E676]/40 bg-[#00E676]/12 px-3 text-xs font-extrabold text-[#00E676]">
                            <img
                              src={BRAND_ASSETS.extra_ops.live_status}
                              alt=""
                              aria-hidden="true"
                              width={16}
                              height={16}
                              loading="lazy"
                              decoding="async"
                              className="size-4 shrink-0 object-contain"
                            />
                            <span>คิวสด LIVE</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              unlockSfx();
                              playSfx("tap");
                              onViewChange("shift");
                            }}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3.5 text-xs font-extrabold text-[var(--jg-gold)] transition hover:bg-amber-500/25 active:scale-95"
                          >
                            <img
                              src={BRAND_ASSETS.ops_modern.shift_safe}
                              alt=""
                              aria-hidden="true"
                              width={16}
                              height={16}
                              loading="lazy"
                              decoding="async"
                              className="size-4 shrink-0 object-contain"
                            />
                            <span>สรุปปิดกะ</span>
                          </button>
                        </div>
                      }
                    />

                    {/* Symmetric Semantic-Colored KPI Summary Strip */}
                    {(() => {
                      const tot = summarizeOrderTotals(filteredOrders);
                      const cashSum = tot.cash;
                      const qrSum = tot.transfer;
                      const otherSum = tot.other;
                      const totalSum = tot.net;
                      const nonCancelled = { length: tot.count };
                      return (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3" id="orders-live-cash-strip">
                          <div className="fy-card relative overflow-hidden !border-emerald-500/30 p-3.5 sm:p-4">
                            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-emerald-400/90 via-[#A6FF00]/80 to-emerald-500/40" />
                            <div className="flex items-center justify-between gap-1">
                              <p className="whitespace-nowrap text-xs font-bold text-[var(--fy-fg-m)]">รับเงินสด</p>
                              <BadgeIcon name="ui-cash" size="sm" />
                            </div>
                            <p className="mt-1.5 truncate font-sans text-xl font-extrabold tabular-nums text-[var(--jg-emerald)] sm:text-2xl">
                              ฿{cashSum.toLocaleString("th-TH")}
                            </p>
                          </div>
                          <div className="fy-card relative overflow-hidden !border-sky-400/30 p-3.5 sm:p-4">
                            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-sky-400/90 via-cyan-300/80 to-sky-500/40" />
                            <div className="flex items-center justify-between gap-1">
                              <p className="whitespace-nowrap text-xs font-bold text-[var(--fy-fg-m)]">โอน / QR</p>
                              <BadgeIcon name="ui-qr-scan" size="sm" />
                            </div>
                            <p className="mt-1.5 truncate font-sans text-xl font-extrabold tabular-nums text-[#0284C7] dark:text-[#38BDF8] sm:text-2xl">
                              ฿{qrSum.toLocaleString("th-TH")}
                            </p>
                          </div>
                          <div className="fy-card relative overflow-hidden !border-orange-400/30 p-3.5 sm:p-4">
                            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-orange-400/95 via-amber-400/80 to-orange-500/40" />
                            <div className="flex items-center justify-between gap-1">
                              <p className="whitespace-nowrap text-xs font-bold text-[var(--fy-fg-m)]">คิวรอจัดส่ง</p>
                              <BadgeIcon name="ui-verify" size="sm" />
                            </div>
                            <p className="mt-1.5 truncate font-sans text-xl font-extrabold tabular-nums text-orange-500 dark:text-orange-300 sm:text-2xl">
                              {activeOrders.length} บิล
                            </p>
                          </div>
                          <div className="fy-card relative overflow-hidden !border-[#FFC400]/40 p-3.5 sm:p-4">
                            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#FFC400]/95 via-amber-300/80 to-amber-500/40" />
                            <div className="flex items-center justify-between gap-1">
                              <p className="truncate text-xs font-bold text-[var(--fy-fg-m)]">
                                ยอดรวมสุทธิ ({nonCancelled.length})
                              </p>
                              <BadgeIcon name="ui-crown" size="sm" />
                            </div>
                            <p className="mt-1.5 truncate font-sans text-xl font-extrabold tabular-nums text-[var(--jg-gold)] sm:text-2xl">
                              ฿{totalSum.toLocaleString("th-TH")}
                            </p>
                            <p
                              className="mt-0.5 text-[10px] font-semibold leading-tight tabular-nums text-[var(--fy-fg-m)]"
                              id="orders-net-breakdown"
                            >
                              สด ฿{cashSum.toLocaleString("th-TH")} + โอน ฿{qrSum.toLocaleString("th-TH")}
                              {otherSum > 0 ? ` + อื่นๆ/โควต้า ฿${otherSum.toLocaleString("th-TH")}` : ""}
                              {tot.cancelledCount > 0 ? ` · ยกเลิก ${tot.cancelledCount} บิล (ไม่นับ)` : ""}
                            </p>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Row 1 — fulfilment status filter */}
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div
                        id="orders-status-filter"
                        role="tablist"
                        aria-label="กรองตามสถานะ"
                        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 sm:w-fit sm:flex-initial [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      >
                        {(
                          [
                            { id: "all", label: "ทั้งหมด", icon: "ui-list" },
                            { id: "received", label: "รอยืนยัน", icon: "ui-hourglass" },
                            { id: "delivering", label: "กำลังเตรียม", icon: "pot-boil" },
                            { id: "delivered", label: "สำเร็จ", icon: "ui-delivery" },
                            { id: "cancelled", label: "ยกเลิก", icon: "ui-cancel" },
                          ] as const
                        ).map((f) => {
                          const on = orderFilter === f.id;
                          const fc = ORDER_FILTER_COLORS[f.id] ?? ORDER_FILTER_COLORS.all;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              role="tab"
                              aria-selected={on}
                              id={`orders-status-${f.id}`}
                              onClick={() => {
                                unlockSfx();
                                playSfx("filter");
                                setOrderFilter(f.id);
                              }}
                              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition active:scale-95 ${
                                on ? fc.activeCls : fc.idleCls
                              }`}
                            >
                              <BadgeIcon name={f.icon} size="xs" />
                              {f.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={sfxMuted ? "เปิดเสียงแจ้งเตือนออเดอร์" : "ปิดเสียงแจ้งเตือนออเดอร์"}
                          title={sfxMuted ? "เปิดเสียงแจ้งเตือน" : "เสียงแจ้งเตือนเปิดอยู่"}
                          onClick={handleToggleSound}
                          className={`jg-medallion-btn ${sfxMuted ? "opacity-45 grayscale" : ""}`}
                        >
                          <BadgeIcon name="ui-sound" size="lg" />
                        </button>
                        <button
                          type="button"
                          aria-label="รีเฟรชรายการออเดอร์"
                          title="รีเฟรชรายการออเดอร์"
                          className="jg-medallion-btn disabled:opacity-50"
                          onClick={() => {
                            unlockSfx();
                            playSfx("refresh");
                            void loadData(false, true);
                          }}
                          disabled={loading}
                          id="staff-orders-refresh"
                        >
                          <BadgeIcon name="ui-refresh" size="lg" className={loading ? "animate-spin" : ""} />
                        </button>
                      </div>
                    </div>

                    {/* Row 2 — payment channel filter (AND with status) */}
                    <div
                      id="orders-pay-filter"
                      role="tablist"
                      aria-label="กรองตามช่องทางชำระ"
                      className="-mt-1 flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {(
                        [
                          { id: "all", label: "ทุกช่องทาง", icon: "ui-list", color: "all" },
                          { id: "cash", label: "เงินสด", icon: "ui-cash", color: "cash" },
                          { id: "qr", label: "โอน / QR", icon: "ui-qr-scan", color: "qr" },
                        ] as const
                      ).map((f) => {
                        const on = payFilter === f.id;
                        const fc = ORDER_FILTER_COLORS[f.color] ?? ORDER_FILTER_COLORS.all;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            id={`orders-pay-${f.id}`}
                            onClick={() => {
                              unlockSfx();
                              playSfx("filter");
                              setPayFilter(f.id);
                            }}
                            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition active:scale-95 ${
                              on ? fc.activeCls : fc.idleCls
                            }`}
                          >
                            <BadgeIcon name={f.icon} size="xs" />
                            {f.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Order Cards Grid */}
                    {loading && orders.length === 0 ? (
                      <div className="flex justify-center py-10 text-[var(--fy-fg-m)]">
                        <Loader2 className="animate-spin text-[var(--jg-emerald)]" />
                      </div>
                    ) : (
                      (() => {
                        const seqByCode = new Map<string, number>();
                        const byDay = new Map<string, OrderView[]>();
                        for (const ord of orders) {
                          let dayKey = ord.createdAt.slice(0, 10);
                          try {
                            dayKey = new Intl.DateTimeFormat("en-CA", {
                              timeZone: "Asia/Bangkok",
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                            }).format(new Date(ord.createdAt));
                          } catch {
                            // fallback ISO slice
                          }
                          const arr = byDay.get(dayKey);
                          if (arr) arr.push(ord);
                          else byDay.set(dayKey, [ord]);
                        }
                        for (const [, arr] of byDay) {
                          const asc = [...arr].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
                          asc.forEach((ord, idx) => seqByCode.set(ord.orderCode, idx + 1));
                        }

                        const visibleList = filteredOrders.filter((o) => {
                          const ch = classifyOrderPayment(o.area);
                          if (payFilter === "cash" && ch !== "cash") return false;
                          if (payFilter === "qr" && ch !== "transfer") return false;
                          if (orderFilter === "cancelled") return o.status === "cancelled";
                          if (o.status === "cancelled") return false;
                          if (orderFilter === "all") return true;
                          if (orderFilter === "received") return o.status === "received";
                          if (orderFilter === "delivering") return o.status === "delivering";
                          if (orderFilter === "delivered") return o.status === "delivered";
                          if (orderFilter === "cash") return ch === "cash";
                          if (orderFilter === "qr") return ch === "transfer";
                          return true;
                        });

                        if (visibleList.length === 0) {
                          return (
                            <div className="fy-card flex flex-col items-center justify-center gap-2.5 p-10 text-center text-xs text-[var(--fy-fg-m)]">
                              <img
                                src="/brand/mascot/3064.webp"
                                alt="ยังไม่มีรายการออเดอร์"
                                className="h-24 w-24 object-contain"
                              />
                              <p className="text-sm font-bold text-[var(--fy-fg)]">ไม่มีรายการบิลในหมวดที่เลือก</p>
                              <p className="text-xs text-[var(--fy-fg-m)]">เมื่อมีบิลใหม่จากหน้าร้านหรือ POS จะแสดงที่นี่ทันที</p>
                            </div>
                          );
                        }

                        return (
                          <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                            {visibleList.map((o, idx) => {
                              const seqNo = seqByCode.get(o.orderCode) ?? visibleList.length - idx;
                              const isBusy = busyCode === o.orderCode;
                              const isEditingThis = editingOrder?.code === o.orderCode;
                              const areaStr = o.area || "เดลิเวอรี่";
                              const paymentChannel = classifyOrderPayment(o.area);
                              const isTransfer = paymentChannel === "transfer";
                              const isPosOrPaid =
                                isTransfer || /หน้าร้าน|pos|เงินสด|cash/i.test(areaStr) || o.status === "delivered";
                              const payShortLabel = paymentChannelLabel(paymentChannel);
                              const paySubChannel = /หน้าร้าน|เคาน์เตอร์|pos/i.test(areaStr)
                                ? isTransfer
                                  ? "QR / ธนาคาร"
                                  : paymentChannel === "cash"
                                    ? "รับสดเคาน์เตอร์"
                                    : paymentChannelLabel(paymentChannel)
                                : shortenBillItemName(areaStr.replace(/\s*\(.*?\)\s*/g, "").trim() || "เดลิเวอรี่");
                              const actorName = o.staffLabel?.trim() || "พนักงานกะ";

                              // Extract member & clean remark from note
                              let memberName: string | null = null;
                              let priceOverrideNote: string | null = null;
                              const cleanNoteParts: string[] = [];
                              if (o.note) {
                                for (const seg of o.note.split("·").map((s) => s.trim()).filter(Boolean)) {
                                  const mm = seg.match(/^สมาชิก\s+(.+)$/);
                                  if (mm) {
                                    memberName = mm[1].trim();
                                    continue;
                                  }
                                  if (/ราคาป้าย.*→.*รับจริง/.test(seg)) {
                                    priceOverrideNote = seg
                                      .replace("ราคาป้าย", "ป้าย")
                                      .replace("รับจริง", "รับ")
                                      .trim();
                                    continue;
                                  }
                                  cleanNoteParts.push(seg);
                                }
                              }
                              const cleanNote = cleanNoteParts.join(" · ") || null;
                              const totalQty = o.items.reduce((s, i) => s + i.qty, 0);

                              const fulfilmentKind =
                                o.status === "cancelled"
                                  ? "cancelled"
                                  : o.status === "received"
                                    ? "pending"
                                    : o.status === "delivering"
                                      ? "preparing"
                                      : "ready";
                              const paymentKind =
                                o.status === "cancelled"
                                  ? null
                                  : isPosOrPaid
                                    ? "paid"
                                    : "unpaid";
                              const stepIdx = o.status === "delivered" ? 2 : o.status === "delivering" ? 1 : 0;

                              return (
                                <article
                                  key={o.orderCode}
                                  className={`fy-card relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3 pl-4 shadow-sm transition sm:p-3.5 sm:pl-4.5 ${
                                    o.status === "cancelled"
                                      ? "border-rose-500/30 opacity-80"
                                      : o.status === "received"
                                        ? "jg-step-active-glow border-emerald-400/50"
                                        : isTransfer
                                          ? "border-sky-500/30 hover:border-sky-400/55"
                                          : "border-emerald-500/30 hover:border-emerald-400/55"
                                  }`}
                                  id={`staff-order-${o.orderCode}`}
                                >
                                  {/* Left Dimensional Payment Color Stripe */}
                                  <span
                                    aria-hidden="true"
                                    className={`pointer-events-none absolute inset-y-0 left-0 w-1.5 ${
                                      o.status === "cancelled"
                                        ? "bg-gradient-to-b from-rose-400 via-rose-500 to-rose-700"
                                        : isTransfer
                                          ? "bg-gradient-to-b from-cyan-300 via-sky-400 to-blue-600 shadow-[0_0_12px_rgba(56,189,248,0.4)]"
                                          : "bg-gradient-to-b from-[#A6FF00] via-emerald-400 to-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                                    }`}
                                  />

                                  <div className="space-y-2">
                                    {/* TIER 1: Prominent "รายการที่ #" + Short Code & Time + Separated "ผู้ทำรายการ" */}
                                    <div className="space-y-1.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                          <span
                                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-black tracking-tight shadow-xs ${
                                              isTransfer
                                                ? "border-sky-400/45 bg-sky-500/16 text-sky-600 dark:text-sky-200"
                                                : "border-emerald-400/45 bg-emerald-500/16 text-emerald-700 dark:text-[#A6FF00]"
                                            }`}
                                          >
                                            <span>รายการที่</span>
                                            <span className="font-mono text-xs tabular-nums">#{seqNo}</span>
                                          </span>
                                          <span className="font-mono text-xs font-extrabold tabular-nums text-[var(--fy-fg)]">
                                            {o.orderCode}
                                          </span>
                                          <span className="font-mono text-[11px] tabular-nums text-[var(--fy-fg-m)]">
                                            · {fmtTime(o.createdAt)}
                                          </span>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5">
                                          <BrandStatusBadge kind={fulfilmentKind} size="xs" />
                                          {isOwner && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                unlockSfx();
                                                playSfx("tap");
                                                setEditingOrder(
                                                  isEditingThis
                                                    ? null
                                                    : {
                                                        code: o.orderCode,
                                                        total: String(o.total),
                                                        area: o.area ?? "",
                                                        note: o.note ?? "",
                                                        status: o.status,
                                                      },
                                                );
                                              }}
                                              className="jg-medallion-btn"
                                              aria-label={`แก้ไขบิล ${o.orderCode}`}
                                              title={`แก้ไขบิล ${o.orderCode}`}
                                              id={`order-edit-btn-${o.orderCode}`}
                                            >
                                              <BadgeIcon name="ui-edit" size="sm" />
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      {/* Distinct Operator ("ผู้ทำรายการ") & Member Capsules */}
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2 py-0.5 text-[10.5px]">
                                          <UserCheck size={11} className="shrink-0 text-amber-500 dark:text-[#FFC400]" />
                                          <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">ผู้ทำรายการ</span>
                                          <span className="font-extrabold text-[var(--fy-fg)]">{actorName}</span>
                                        </div>
                                        {memberName && (
                                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-600 dark:text-[#FFC400]">
                                            <Crown size={11} className="shrink-0" />
                                            <span>{memberName}</span>
                                          </span>
                                        )}
                                        {paymentKind && <BrandStatusBadge kind={paymentKind} size="xs" />}
                                      </div>
                                    </div>

                                    {/* TIER 2: Color-Grouped Payment Band ("เงินสด" vs "เงินโอน") + High-Contrast "จำนวนเงิน" */}
                                    <div
                                      className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${
                                        isTransfer
                                          ? "border-sky-400/35 bg-gradient-to-r from-sky-500/15 via-cyan-500/6 to-transparent"
                                          : "border-emerald-500/35 bg-gradient-to-r from-emerald-500/15 via-emerald-500/6 to-transparent"
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <span
                                          className={`jg-mini-icon-pod flex size-8 shrink-0 items-center justify-center rounded-lg border shadow-xs ${
                                            isTransfer
                                              ? "border-sky-400/45 bg-sky-500/20 text-sky-600 dark:text-sky-300"
                                              : "border-emerald-400/45 bg-emerald-500/20 text-emerald-700 dark:text-[#A6FF00]"
                                          }`}
                                        >
                                          {isTransfer ? <Landmark size={15} /> : <MoneyBagMiniIcon size={16} />}
                                        </span>
                                        <div className="min-w-0">
                                          <span
                                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-black ${
                                              isTransfer
                                                ? "border-sky-400/45 bg-sky-500/18 text-sky-700 dark:text-sky-200"
                                                : "border-emerald-400/45 bg-emerald-500/18 text-emerald-800 dark:text-[#A6FF00]"
                                            }`}
                                          >
                                            {payShortLabel}
                                          </span>
                                          <p className="mt-0.5 truncate text-[10px] font-semibold text-[var(--fy-fg-m)]">
                                            {paySubChannel}
                                          </p>
                                        </div>
                                      </div>

                                      <div
                                        className={`shrink-0 rounded-xl border px-2.5 py-1 text-right shadow-inner ${
                                          isTransfer
                                            ? "border-sky-400/40 bg-[#060C12]/90"
                                            : "border-emerald-400/40 bg-[#060F0B]/90"
                                        }`}
                                      >
                                        <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                                          จำนวนเงิน
                                        </p>
                                        <p
                                          className={`font-sans text-base leading-tight font-black tabular-nums sm:text-lg ${
                                            o.status === "cancelled"
                                              ? "text-rose-400 line-through"
                                              : isTransfer
                                                ? "text-sky-300"
                                                : "text-[#A6FF00]"
                                          }`}
                                        >
                                          ฿{o.total.toLocaleString("th-TH")}
                                        </p>
                                      </div>
                                    </div>

                                    {/* TIER 3: Airy Product Items Table + Framed Crystal-Clear Mini-Icons */}
                                    <div className="overflow-hidden rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)]/70">
                                      <div className="flex items-center justify-between border-b border-[var(--fy-border)] px-2.5 py-1 text-[10px] font-bold text-[var(--fy-fg-m)]">
                                        <span className="inline-flex items-center gap-1.5">
                                          <ShoppingCart size={11} className="text-[var(--jg-emerald)]" />
                                          <span>รายการสินค้า</span>
                                        </span>
                                        <span className="font-sans tabular-nums">รวม {totalQty} ชิ้น</span>
                                      </div>
                                      <div className="divide-y divide-[var(--fy-border)]/60">
                                        {o.items.map((it, itemIdx) => {
                                          const miniImg =
                                            getProductMiniImage(it.id, it.name) || resolveMiniIconForName(it.name, it.id);
                                          const shortName = shortenBillItemName(it.name, it.id);
                                          return (
                                            <div
                                              key={`${it.id}-${itemIdx}`}
                                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs"
                                            >
                                              <span className="flex min-w-0 items-center gap-2 font-bold text-[var(--fy-fg)]">
                                                {miniImg && (
                                                  <span className="jg-mini-icon-pod grid size-7 shrink-0 place-items-center rounded-lg border border-white/15 p-0.5">
                                                    <img
                                                      src={miniImg}
                                                      alt=""
                                                      width={24}
                                                      height={24}
                                                      loading="lazy"
                                                      decoding="async"
                                                      className="jg-mini-icon-img size-5.5 shrink-0 object-contain"
                                                    />
                                                  </span>
                                                )}
                                                <span className="truncate">{shortName}</span>
                                              </span>
                                              <div className="flex shrink-0 items-center gap-1.5">
                                                <span className="rounded-md border border-[var(--fy-border)] bg-[var(--fy-card)] px-1.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-[var(--fy-fg)]">
                                                  ×{it.qty}
                                                </span>
                                                <span className="min-w-[40px] text-right font-sans text-xs font-extrabold tabular-nums text-[var(--jg-gold)]">
                                                  ฿{(it.price * it.qty).toLocaleString("th-TH")}
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {o.status !== "cancelled" && (
                                      <div className="grid grid-cols-3 gap-1.5 pt-0.5" aria-label="ความคืบหน้าการจัดส่ง">
                                        {["รอยืนยัน", "กำลังเตรียม", "พร้อมส่ง"].map((lbl, sIdx) => {
                                          const done = sIdx <= stepIdx;
                                          return (
                                            <div key={lbl} className="grid gap-0.5">
                                              <span
                                                className={`h-1 rounded-full transition-colors ${
                                                  done
                                                    ? stepIdx === 2
                                                      ? "bg-[#10B981]"
                                                      : "bg-[#A6FF00]"
                                                    : "border border-[var(--fy-border)] bg-[var(--fy-surface-2)]"
                                                }`}
                                              />
                                              <span
                                                className={`text-[9.5px] font-medium ${
                                                  done ? "text-[var(--fy-fg)]" : "text-[var(--fy-fg-m)] opacity-65"
                                                }`}
                                              >
                                                {lbl}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {(priceOverrideNote || cleanNote) && (
                                      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] px-2.5 py-1 text-[11px] text-[var(--fy-fg-m)]">
                                        {priceOverrideNote && (
                                          <span className="rounded-md border border-amber-400/35 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-600 dark:text-[#FFC400]">
                                            {priceOverrideNote}
                                          </span>
                                        )}
                                        {cleanNote && <span className="text-[var(--fy-fg)]">{cleanNote}</span>}
                                      </div>
                                    )}
                                  </div>

                                  {/* Inline Edit Form (Owner Only) */}
                                  {isOwner && isEditingThis && editingOrder && (
                                    <form
                                      onSubmit={async (e) => {
                                        e.preventDefault();
                                        unlockSfx();
                                        setBusyCode(o.orderCode);
                                        try {
                                          const updated = await staffUpdateOrder({
                                            data: {
                                              token,
                                              orderCode: o.orderCode,
                                              total: Math.max(0, Number(editingOrder.total) || 0),
                                              area: editingOrder.area.trim() || null,
                                              note: editingOrder.note.trim() || null,
                                              status: editingOrder.status,
                                              staffLabel: staffName || undefined,
                                            },
                                          });
                                          setOrders((prev) =>
                                            prev.map((x) => (x.orderCode === updated.orderCode ? updated : x)),
                                          );
                                          playSfx(editingOrder.status === "cancelled" ? "remove" : "save");
                                          announceVoice(
                                            editingOrder.status === "cancelled"
                                              ? "tx_cancelled"
                                              : editingOrder.status === "delivered"
                                                ? "order_delivered"
                                                : "order_updated",
                                          );
                                          setEditingOrder(null);
                                          setToast({
                                            msg:
                                              editingOrder.status === "cancelled"
                                                ? `ยกเลิกบิล ${o.orderCode} และคืนสต๊อกเรียบร้อย`
                                                : `บันทึกการแก้ไขบิล ${o.orderCode} แล้ว`,
                                          });
                                          void invalidateStaffGroups(["orders", "dashboard", "salesAnalysis", "stock", "ledger", "pockets", "shift"]);
                                          void loadData(true, true);
                                        } catch (err) {
                                          onError(err);
                                        } finally {
                                          setBusyCode(null);
                                        }
                                      }}
                                      className="mt-2.5 grid gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-surface-2)] p-2.5 text-xs"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-[var(--fy-fg)]">แก้ไขบิล {o.orderCode}</span>
                                        <button
                                          type="button"
                                          aria-label="ปิดฟอร์มแก้ไข"
                                          onClick={() => {
                                            unlockSfx();
                                            playSfx("tap");
                                            setEditingOrder(null);
                                          }}
                                          className="jg-medallion-btn"
                                        >
                                          <BadgeIcon name="ui-close" size="sm" />
                                        </button>
                                      </div>

                                      <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                        สถานะออเดอร์
                                        <select
                                          name="status"
                                          aria-label="สถานะออเดอร์"
                                          value={editingOrder.status}
                                          onChange={(e) =>
                                            setEditingOrder({ ...editingOrder, status: e.target.value as OrderStatus })
                                          }
                                          className="min-h-[38px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-bg)] px-2.5 text-base font-semibold text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none sm:text-xs"
                                        >
                                          <option value="received">รับออเดอร์</option>
                                          <option value="delivering">กำลังส่ง</option>
                                          <option value="delivered">ส่งถึงแล้ว</option>
                                          <option value="cancelled">ยกเลิก (คืนสต๊อก)</option>
                                        </select>
                                      </label>

                                      <div className="grid grid-cols-2 gap-2">
                                        <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                          ยอดสุทธิ (฿)
                                          <input
                                            name="total"
                                            type="number"
                                            min={0}
                                            value={editingOrder.total}
                                            onChange={(e) => setEditingOrder({ ...editingOrder, total: e.target.value })}
                                            className="min-h-[38px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-bg)] px-2.5 font-mono text-base font-bold tabular-nums text-[var(--jg-gold)] focus:border-[#10B981] focus:outline-none sm:text-xs"
                                          />
                                        </label>
                                        <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                          ช่องทาง/โซนส่ง
                                          <input
                                            name="area"
                                            type="text"
                                            value={editingOrder.area}
                                            onChange={(e) => setEditingOrder({ ...editingOrder, area: e.target.value })}
                                            className="min-h-[38px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-bg)] px-2.5 text-base text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none sm:text-xs"
                                          />
                                        </label>
                                      </div>
                                      <label className="grid gap-1 text-[11px] font-semibold text-[var(--fy-fg-m)]">
                                        หมายเหตุ
                                        <input
                                          name="note"
                                          type="text"
                                          placeholder="หมายเหตุ..."
                                          value={editingOrder.note}
                                          onChange={(e) => setEditingOrder({ ...editingOrder, note: e.target.value })}
                                          className="min-h-[38px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-bg)] px-2.5 text-base text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none sm:text-xs"
                                        />
                                      </label>
                                      <button
                                        type="submit"
                                        disabled={isBusy}
                                        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#0B1114] transition hover:brightness-105 disabled:opacity-50"
                                      >
                                        {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                        บันทึกการแก้ไข
                                      </button>
                                    </form>
                                  )}

                                  {/* Footer: Step-Guided Glowing Fulfilment Action Buttons */}
                                  {(o.status === "received" || o.status === "delivering") && (
                                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--fy-border)] pt-2.5">
                                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#A6FF00]">
                                        <span className="jg-step-arrow-bob">➜</span>
                                        <span>{o.status === "received" ? "ขั้นถัดไป: กดรับออเดอร์" : "ขั้นถัดไป: กดส่งสำเร็จ"}</span>
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {o.status === "received" && (
                                          <button
                                            type="button"
                                            id={`order-ship-${o.orderCode}`}
                                            disabled={isBusy}
                                            onClick={() => void setOrderStatus(o.orderCode, "delivering")}
                                            className="jg-step-cta-beacon inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#10B981]/65 bg-[#10B981]/24 px-3 text-xs font-extrabold text-[var(--jg-emerald)] transition hover:bg-[#10B981]/32 active:scale-95 disabled:opacity-50"
                                          >
                                            {isBusy ? (
                                              <Loader2 size={13} className="animate-spin" />
                                            ) : (
                                              <BadgeIcon name="ui-verify" size="xs" />
                                            )}
                                            <span>รับออเดอร์</span>
                                          </button>
                                        )}
                                        {o.status === "delivering" && (
                                          <button
                                            type="button"
                                            className="jg-step-cta-beacon inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#0B1114] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                                            disabled={isBusy}
                                            onClick={() => void setOrderStatus(o.orderCode, "delivered")}
                                            id={`order-done-${o.orderCode}`}
                                          >
                                            {isBusy ? (
                                              <Loader2 size={13} className="animate-spin" />
                                            ) : (
                                              <BadgeIcon name="ui-verify" size="xs" />
                                            )}
                                            <span>ส่งสำเร็จ</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          id={`order-cancel-${o.orderCode}`}
                                          disabled={isBusy}
                                          aria-label={`ยกเลิกบิล ${o.orderCode}`}
                                          onClick={() => void setOrderStatus(o.orderCode, "cancelled")}
                                          className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/12 px-2.5 text-xs font-bold text-[var(--jg-crimson)] transition hover:border-rose-500/70 active:scale-95 disabled:opacity-50"
                                        >
                                          <BadgeIcon name="ui-trash-red" size="xs" />
                                          <span>ยกเลิก</span>
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </article>
                              );
                            })}
                          </div>
                        );
                      })()
                    )}
                    </KeepAliveFreeze>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: บัญชี (บัญชีรับ-จ่าย + ตู้เซฟ) */}
            {mountedTabs.has("ledger") && (
              <div
                className={!route.drawerView && route.primaryTab === "ledger" ? "grid min-w-0 grid-cols-1 gap-4" : "hidden"}
                aria-hidden={!(!route.drawerView && route.primaryTab === "ledger")}
                data-keepalive-tab="ledger"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5">
                  <SubTabBar<LedgerSubTab>
                    ariaLabel="หมวดย่อยบัญชีและการเงิน"
                    value={route.ledgerSub}
                    onHover={(sub) => prefetchStaffTab(sub, token)}
                    onChange={(sub) => onViewChange(sub)}
                    options={[
                      { id: "ledger", label: "บัญชีรับ-จ่าย", icon: "ui-ledger" },
                      { id: "vault", label: "ตู้เซฟ", icon: "exp-safe" },
                    ]}
                  />
                </div>

                {mountedLedgerSub.has("ledger") && (
                  <div className={route.ledgerSub === "ledger" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-ledger-panel">
                    <MedallionSectionHeader
                      domain="finance"
                      icon={BRAND_ASSETS.ops_modern.expense_out}
                      title="บัญชีรายรับ-รายจ่าย & สำรองทุน"
                      subtitle="JAGUAR SPK · สำรองทุนเชื่อมยอดโอนลูกค้าอัตโนมัติ รายจ่ายแยกหมวด และสำรองจ่าย นอต/หนอน"
                      badge="อัปเดตสด"
                    />
                    <StaffLedgerPanel
                      token={token}
                      staffName={staffName}
                      canEdit={canManageFinance}
                      onOpenBoil={() => onViewChange("boil")}
                      onOpenShift={() => onViewChange("shift")}
                      onRequestOwnerUnlock={requestOwnerUnlock}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {mountedLedgerSub.has("vault") && (
                  <div className={route.ledgerSub === "vault" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-vault-panel">
                    <MedallionSectionHeader
                      domain="finance"
                      icon={BRAND_ASSETS.ops_modern.shift_safe}
                      title="ตู้เซฟ & บริหารการเงินร้าน"
                      subtitle="JAGUAR SPK · แก้ไขยอดเงินในเซฟ เติม/เบิกเซฟ โยกเงินกับเก๊ะ และตัดยอดจากปิดกะ"
                      badge={canManageFinance ? "จัดการได้ทันที" : "ดูอย่างเดียว"}
                    />
                    <JaguarSafeSparklineCard
                      netSafeThb={quickPockets?.safe?.available ?? 0}
                      cashThb={quickPockets?.counterCash.available ?? 0}
                      qrThb={quickPockets?.workingCapital.sweepIn ?? 0}
                      expenseThb={quickPockets?.counterCash.todaySpent ?? 0}
                      points={(dash?.weeklyBars ?? []).map((bar) => bar.revenue)}
                    />
                    <StaffVaultPanel
                      token={token}
                      staffName={staffName}
                      canEdit={isOwner}
                      onRequestOwnerUnlock={requestOwnerUnlock}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: คลัง (สต็อก 18 SKU | หม้อต้ม | ราคา & เมนู) */}
            {mountedTabs.has("stock") && (
              <div
                className={!route.drawerView && route.primaryTab === "stock" ? "grid min-w-0 grid-cols-1 gap-4" : "hidden"}
                aria-hidden={!(!route.drawerView && route.primaryTab === "stock")}
                data-keepalive-tab="stock"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] p-2.5">
                  <SubTabBar<StockSubTab>
                    ariaLabel="หมวดย่อยคลังและการผลิต"
                    value={route.stockSub}
                    onHover={(sub) => prefetchStaffTab(sub, token)}
                    onChange={(sub) => onViewChange(sub)}
                    options={[
                      { id: "stock", label: "สต็อก 18 SKU", icon: "ui-box-in", badge: lowStockCount },
                      { id: "boil", label: "หม้อต้ม", icon: "pot-boil" },
                      { id: "menu", label: "ราคา & เมนู", icon: "pro-cat-gy" },
                    ]}
                  />
                </div>

                {mountedStockSub.has("stock") && (
                  <div className={route.stockSub === "stock" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-stock-panel">
                    <MedallionSectionHeader
                      domain="ops"
                      icon={BRAND_ASSETS.ops_modern.stock_crate}
                      title="คลังสต็อก (18 SKU)"
                      subtitle="JAGUAR SPK · ผูกสต็อกครบ 100% ตัดกรัมกัญชาและเซตโปรเขียว-เหลืองอัตโนมัติ"
                      badge="สต็อกสด 18 SKU"
                    />
                    <StaffStockPanel
                      token={token}
                      staffName={staffName}
                      search={search}
                      canEdit={true}
                      onOpenBoil={() => onViewChange("boil")}
                      onManageMenu={() => onViewChange("menu")}
                      onRequestOwnerUnlock={requestOwnerUnlock}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {mountedStockSub.has("boil") && (
                  <div className={route.stockSub === "boil" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-boil-panel">
                    <MedallionSectionHeader
                      domain="production"
                      icon={BRAND_ASSETS.ops_modern.herbal_boiler}
                      title="คำนวณหม้อต้ม & ต้นทุน"
                      subtitle="JAGUAR SPK · คำนวณต้นทุนต่อขวด วางแผนผลิต และนำเข้าสต็อกอัตโนมัติ"
                      badge="หม้อต้ม 1L"
                    />
                    <StaffBoilPanel
                      token={token}
                      staffName={staffName}
                      canEdit={true}
                      onOpenLedger={() => onViewChange("ledger")}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}

                {mountedStockSub.has("menu") && (
                  <div className={route.stockSub === "menu" ? "grid min-w-0 grid-cols-1 gap-3.5" : "hidden"} id="staff-menu-workspace">
                    <MedallionSectionHeader
                      domain="ops"
                      icon={BRAND_ASSETS.products_modern.pro_green_yellow}
                      title="จัดการเมนู & ราคา"
                      subtitle="JAGUAR SPK · เพิ่มสินค้า แก้ราคา พักของหมด หรือลบเมนูที่เลิกขายแล้วได้ทันที (อัปเดต 0ms)"
                      badge="แก้ไข & ลบได้ทันที"
                    />
                    <StaffMenuPanel
                      token={token}
                      canEdit={true}
                      canManageSubcats={isOwner}
                      onRequestOwnerUnlock={requestOwnerUnlock}
                      onError={onError}
                      setToast={setToast}
                    />
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: ปิดกะ */}
            {mountedTabs.has("shift") && (
              <div
                className={!route.drawerView && route.primaryTab === "shift" ? "block min-w-0" : "hidden"}
                aria-hidden={!(!route.drawerView && route.primaryTab === "shift")}
                data-keepalive-tab="shift"
              >
                <KeepAliveFreeze
                  active={!route.drawerView && route.primaryTab === "shift"}
                  deps={[token, staffName, theme]}
                >
                  <JaguarShiftClose
                    token={token}
                    staffName={staffName}
                    onError={onError}
                    setToast={setToast}
                    onClosed={() => void loadData(true, true)}
                  />
                </KeepAliveFreeze>
              </div>
            )}

            {/* KEEP-ALIVE TELEGRAM COMMAND CENTER */}
            {mountedBotDrawer && (
              <div
                className={route.drawerView === "bot" ? "grid min-w-0 grid-cols-1 gap-3" : "hidden"}
                aria-hidden={route.drawerView !== "bot"}
                data-drawer-workspace="bot"
              >
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2">
                  <button
                    type="button"
                    id="drawer-back-to-tabs-bot"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      onViewChange("dash");
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3 text-xs font-bold text-[var(--fy-fg)] transition hover:border-[#00D4FF]/50"
                  >
                    <BadgeIcon name="ui-back" size="2xs" />
                    <span>กลับหน้าภาพรวม 5 แท็บ</span>
                  </button>
                  <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">
                    เมนูระบบ ≡ · ศูนย์บัญชาการ Telegram Cyber-Chill
                  </span>
                </div>
                <KeepAliveFreeze
                  active={route.drawerView === "bot"}
                  deps={[token, isOwner, theme, staffName]}
                >
                  <BotSettingsWorkspace
                    token={token}
                    isOwner={isOwner}
                    theme={theme}
                    staffName={staffName}
                    onNavigateView={onViewChange}
                  />
                </KeepAliveFreeze>
              </div>
            )}

            {/* KEEP-ALIVE UNIFIED HISTORY HUB (1 MENU FOR ALL 9 CATEGORIES) */}
            {mountedLogsDrawer && (
              <div
                className={route.drawerView === "logs" ? "grid min-w-0 grid-cols-1 gap-3" : "hidden"}
                aria-hidden={route.drawerView !== "logs"}
                data-drawer-workspace="logs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2">
                  <button
                    type="button"
                    id="drawer-back-to-tabs-logs"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      onViewChange("dash");
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3 text-xs font-bold text-[var(--fy-fg)] transition hover:border-[#00D4FF]/50"
                  >
                    <BadgeIcon name="ui-back" size="2xs" />
                    <span>กลับหน้าภาพรวม 5 แท็บ</span>
                  </button>
                  <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">
                    ศูนย์รวมประวัติทั้งหมด · ดูแยก 9 ประเภทใน 1 เมนู
                  </span>
                </div>
                <KeepAliveFreeze active={route.drawerView === "logs"} deps={[token, theme]}>
                  <UnifiedHistoryWorkspace token={token} onNavigateView={onViewChange} />
                </KeepAliveFreeze>
              </div>
            )}

            {/* DRAWER OVERFLOW WORKSPACES: สมาชิก VIP / ตั้งค่า */}
            {route.drawerView && route.drawerView !== "bot" && route.drawerView !== "logs" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" data-drawer-workspace={route.drawerView}>
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-2">
                  <button
                    type="button"
                    id="drawer-back-to-tabs"
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      onViewChange("dash");
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3 text-xs font-bold text-[var(--fy-fg)] transition hover:border-[#10B981]/50"
                  >
                    <BadgeIcon name="ui-back" size="2xs" />
                    <span>กลับหน้าภาพรวม 5 แท็บ</span>
                  </button>
                  <span className="text-[11px] font-bold text-[var(--fy-fg-m)]">
                    เมนูระบบ ≡ ·{" "}
                    {route.drawerView === "stamp" ? "สมาชิก VIP & ปั๊มแต้ม" : "ตั้งค่าระบบ & ประวัติรวม"}
                  </span>
                </div>

                {route.drawerView === "stamp" && stampConsole}

                {route.drawerView === "settings" && (
                  <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-settings-panel">
                    <MedallionSectionHeader
                      domain="system"
                      icon={BRAND_ASSETS.extra_ops.settings}
                      title="ตั้งค่าระบบ & ศูนย์ตั้งต้นการเงิน"
                      subtitle="JAGUAR SPK · ตั้งต้นยอดเซฟ สำรองทุน แคชเชียร์ เสียงแจ้งเตือน และศูนย์รวมประวัติ"
                      badge={theme === "dark" ? "Matte Dark #0B1114" : "Daylight Paper #F6FAF7"}
                    />
                    <SubTabBar<SettingsSubTab>
                      ariaLabel="หมวดตั้งค่าระบบ"
                      value={settingsTab}
                      onChange={setSettingsTab}
                      options={[
                        { id: "general", label: "การเงิน / ทั่วไป", icon: "fin-setup" },
                        { id: "logs", label: "ประวัติรวม 9 หมวด", icon: "ui-ledger" },
                      ]}
                    />

                    {settingsTab === "general" && (
                      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-[1.25fr_1fr]">
                        <section className="fy-card p-4 sm:p-5" id="settings-finance-center">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <BadgeIcon name="fin-setup" size="md" />
                              <div>
                                <p className="font-display text-sm font-extrabold text-[var(--fy-fg)]">
                                  ศูนย์ตั้งต้น &amp; จัดการระบบการเงินด้วยตัวเอง
                                </p>
                                <p className="text-[11px] font-medium text-[var(--fy-fg-m)]">
                                  แก้ไขยอดเซฟ สำรองทุน แคชเชียร์ และกฎตั้งต้นได้เองตลอดเวลา ไม่ต้องพึ่งโปรแกรมเมอร์
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--jg-emerald)]">
                              <CheckCircle2 size={13} /> Cyber-Chill 2026
                            </span>
                          </div>

                          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-[var(--fy-fg)]">เงินในเซฟเจ้าของ</span>
                                <BadgeIcon name="fin-safe-edit" size="xs" />
                              </div>
                              <p className="mt-1 font-sans text-lg font-black tabular-nums text-[var(--jg-gold)]">
                                ฿{Math.round(quickPockets?.safe?.available ?? 0).toLocaleString("th-TH")}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-sky-500/35 bg-sky-500/10 p-3">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-[var(--fy-fg)]">สำรองทุน / พักทุนโอน</span>
                                <BadgeIcon name="fin-reserve" size="xs" />
                              </div>
                              <p className="mt-1 font-sans text-lg font-black tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                                ฿{Math.round(quickPockets?.workingCapital?.available ?? 0).toLocaleString("th-TH")}
                              </p>
                            </div>
                            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-[var(--fy-fg)]">เงินสดแคชเชียร์ (เก๊ะ)</span>
                                <BadgeIcon name="fin-cashier" size="xs" />
                              </div>
                              <p className="mt-1 font-sans text-lg font-black tabular-nums text-[var(--jg-emerald)]">
                                ฿{Math.round(quickPockets?.counterCash?.available ?? 0).toLocaleString("th-TH")}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <button
                              type="button"
                              id="settings-open-safe"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setFinanceModalTab("safe");
                              }}
                              className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-amber-500/35 bg-[var(--fy-surface-2)] px-3.5 py-2 text-left transition hover:border-amber-500 active:scale-[0.99]"
                            >
                              <BadgeIcon name="fin-safe-edit" size="md" />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-extrabold text-[var(--fy-fg)]">แก้ไขยอดเงินในเซฟ</span>
                                <span className="block truncate text-[11px] text-[var(--fy-fg-m)]">ตั้งยอดตรง · เติมเข้าเซฟ · เบิกออกเซฟ</span>
                              </span>
                            </button>
                            <button
                              type="button"
                              id="settings-open-reserve"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setFinanceModalTab("reserve");
                              }}
                              className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-sky-500/35 bg-[var(--fy-surface-2)] px-3.5 py-2 text-left transition hover:border-sky-500 active:scale-[0.99]"
                            >
                              <BadgeIcon name="fin-reserve" size="md" />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-extrabold text-[var(--fy-fg)]">จัดการสำรองทุน / พักทุน</span>
                                <span className="block truncate text-[11px] text-[var(--fy-fg-m)]">ตั้งเป้าสำรองทุน · ปรับยอดเงินโอนร้าน</span>
                              </span>
                            </button>
                            <button
                              type="button"
                              id="settings-open-cashier"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setFinanceModalTab("cashier");
                              }}
                              className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-emerald-500/35 bg-[var(--fy-surface-2)] px-3.5 py-2 text-left transition hover:border-emerald-500 active:scale-[0.99]"
                            >
                              <BadgeIcon name="fin-cashier" size="md" />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-extrabold text-[var(--fy-fg)]">จัดการแคชเชียร์ &amp; เงินทอน</span>
                                <span className="block truncate text-[11px] text-[var(--fy-fg-m)]">แก้ไขเงินสดในเก๊ะ · ตั้งเงินทอนเปิดกะ</span>
                              </span>
                            </button>
                            <button
                              type="button"
                              id="settings-open-transfer"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setFinanceModalTab("transfer");
                              }}
                              className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-[var(--fy-border-strong)] bg-[var(--fy-surface-2)] px-3.5 py-2 text-left transition hover:border-emerald-500 active:scale-[0.99]"
                            >
                              <BadgeIcon name="fin-transfer" size="md" />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-extrabold text-[var(--fy-fg)]">โยกเงินระหว่างกอง</span>
                                <span className="block truncate text-[11px] text-[var(--fy-fg-m)]">แคชเชียร์ ↔ สำรองทุน ↔ ตู้เซฟ</span>
                              </span>
                            </button>
                          </div>

                          <button
                            type="button"
                            id="settings-open-initial-setup"
                            onClick={() => {
                              unlockSfx();
                              playSfx("tap");
                              setFinanceModalTab("setup");
                            }}
                            className="mt-2.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#10B981]/45 bg-[#A6FF00] px-4 text-xs font-extrabold text-[#0B1114] transition hover:brightness-105 active:scale-[0.99]"
                          >
                            <BadgeIcon name="fin-setup" size="sm" />
                            <span>ตั้งต้นระบบการเงินครั้งแรก / รีเซ็ตยอดเริ่มต้นทั้ง 3 กองในคลิกเดียว</span>
                          </button>
                        </section>

                        <div className="grid grid-cols-1 min-w-0 content-start gap-4">
                          <section className="fy-card p-4 sm:p-5">
                            <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                              {sfxMuted ? (
                                <VolumeX size={16} className="text-rose-500" />
                              ) : (
                                <Volume2 size={16} className="text-[var(--jg-emerald)]" />
                              )}
                              เสียงเอฟเฟกต์ &amp; แจ้งเตือนทำรายการ
                            </p>
                            <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
                              ซิงก์สถานะเสียงร่วมกันทั้งหน้าร้าน หลังบ้าน และศูนย์จัดการร้าน
                            </p>
                            <div className="mt-3 grid gap-2">
                              <button
                                id="settings-sfx-toggle"
                                type="button"
                                role="switch"
                                aria-checked={!sfxMuted}
                                onClick={handleToggleSound}
                                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-extrabold transition ${
                                  sfxMuted
                                    ? "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                                    : "border-emerald-500/40 bg-emerald-500/12 text-[var(--jg-emerald)]"
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                                  <span>
                                    {sfxMuted
                                      ? "เสียงเอฟเฟกต์: ปิดเสียงอยู่ (แตะเพื่อเปิด)"
                                      : "เสียงเอฟเฟกต์: เปิดเสียงอยู่ (แตะเพื่อปิด)"}
                                  </span>
                                </span>
                                <span
                                  className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                                    sfxMuted ? "bg-slate-400/50" : "bg-[#10B981]"
                                  }`}
                                >
                                  <span
                                    className={`size-5 rounded-full bg-white shadow transition-transform ${
                                      sfxMuted ? "translate-x-0" : "translate-x-5"
                                    }`}
                                  />
                                </span>
                              </button>

                              <button
                                id="settings-voice-toggle"
                                type="button"
                                onClick={toggleVoice}
                                aria-pressed={!voiceMuted}
                                className={`mt-2 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-xs font-extrabold transition active:scale-[0.99] ${
                                  voiceMuted
                                    ? "border-[var(--fy-border)] bg-[var(--fy-muted)] text-[var(--fy-fg-m)]"
                                    : "border-[#00E676]/55 bg-[#00E676]/14 text-[#00E676]"
                                }`}
                              >
                                <span className="inline-flex items-center gap-2">
                                  {voiceMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                                  <span>
                                    {voiceMuted
                                      ? "เสียงผู้หญิงแจ้งเตือนรายการ: ปิดอยู่ (แตะเพื่อเปิด)"
                                      : "เสียงผู้หญิงแจ้งเตือนรายการ: เปิดอยู่ (พูดยืนยันทุกครั้งที่ทำรายการ)"}
                                  </span>
                                </span>
                                <span
                                  className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                                    voiceMuted ? "bg-slate-400/50" : "bg-[#00E676]"
                                  }`}
                                >
                                  <span
                                    className={`size-5 rounded-full bg-white shadow transition-transform ${
                                      voiceMuted ? "translate-x-0" : "translate-x-5"
                                    }`}
                                  />
                                </span>
                              </button>
                            </div>

                            <div id="settings-voice-preview" className="mt-3.5">
                              <p className="text-[11px] font-bold text-[#00E676]">
                                ทดลองเสียงผู้หญิงแจ้งเตือน (AI Female Voice) · แตะเพื่อฟังเสียงจริง
                              </p>
                              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {VOICE_PREVIEW_LIST.map((v) => (
                                  <button
                                    key={v.kind}
                                    id={`voice-preview-${v.kind}`}
                                    type="button"
                                    onClick={() => {
                                      unlockSfx();
                                      announceVoice(v.kind, { force: true, delayMs: 0 });
                                    }}
                                    className="jg-action-spring flex min-h-[50px] min-w-0 items-center justify-between gap-2 rounded-xl border border-[#00E676]/30 bg-[var(--fy-muted)] px-3 py-2 text-left hover:border-[#00E676]/70"
                                  >
                                    <span className="min-w-0">
                                      <span className="block truncate text-[11px] font-extrabold text-[var(--fy-fg)]">
                                        {v.label}
                                      </span>
                                      <span className="block truncate text-[10.5px] text-[var(--fy-fg-m)]">
                                        “{v.text}”
                                      </span>
                                    </span>
                                    <Volume2 size={14} className="shrink-0 text-[#00E676]" />
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div id="settings-sfx-preview" className="mt-3.5">
                              <p className="text-[11px] font-bold text-[var(--fy-fg-m)]">
                                ทดลองเสียง · แต่ละฟังก์ชันมีเสียงของตัวเอง แตะเพื่อฟัง
                              </p>
                              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                                {SFX_CATALOG.map((s) => (
                                  <button
                                    key={s.kind}
                                    id={`sfx-preview-${s.kind}`}
                                    type="button"
                                    disabled={sfxMuted}
                                    onClick={() => {
                                      unlockSfx();
                                      playSfx(s.kind);
                                    }}
                                    className="flex min-h-[48px] min-w-0 items-center gap-2 rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-2.5 py-1.5 text-left transition hover:border-[#10B981]/55 active:scale-[0.98] disabled:opacity-45"
                                  >
                                    <BadgeIcon name={s.icon} size="sm" />
                                    <span className="min-w-0">
                                      <span className="block truncate text-[11px] font-extrabold text-[var(--fy-fg)]">{s.label}</span>
                                      <span className="block truncate text-[10px] text-[var(--fy-fg-m)]">{s.hint}</span>
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          </section>

                          <section className="fy-card p-4 sm:p-5">
                            <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                              <UserRound size={16} className="text-[var(--jg-emerald)]" /> ข้อมูลพนักงานกะนี้
                            </p>
                            <label className="mt-3 grid gap-1.5 text-xs text-[var(--fy-fg-m)]">
                              ชื่อพนักงาน (บันทึกในประวัติปั๊มแต้ม, ขาย POS และจัดการการเงิน)
                              <input
                                type="text"
                                value={staffName}
                                maxLength={40}
                                onChange={(e) => onStaffNameChange(e.target.value)}
                                placeholder="เช่น บอส, แบงค์..."
                                className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] focus:border-[#10B981] focus:outline-none md:text-sm"
                              />
                            </label>
                          </section>
                        </div>
                      </div>
                    )}

                    {settingsTab === "logs" && (
                      <UnifiedHistoryWorkspace token={token} onNavigateView={onViewChange} embedded />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
      </StaffLayout>

      <QuickWorkingCapitalDrawer
        open={quickWcOpen}
        onClose={() => setQuickWcOpen(false)}
        token={token}
        staffName={staffName}
        isOwner={isOwner}
        onNavigate={(v) => {
          setQuickWcOpen(false);
          onViewChange(v);
        }}
        onPocketsLoaded={setQuickPockets}
      />

      {financeModalTab !== null && (
        <FinanceControlModal
          open
          onClose={() => setFinanceModalTab(null)}
          token={token}
          staffName={staffName}
          isOwner={isOwner}
          initialTab={financeModalTab}
          pockets={quickPockets}
          onUpdated={(next) => {
            setQuickPockets(next);
            void invalidateStaffGroups(["pockets", "ledger", "vault", "dashboard", "shift"]);
            void loadData(true, true);
          }}
          setToast={setToast}
        />
      )}
    </div>
  );
}

export function JaguarOwnerDashboard(props: JaguarOwnerDashboardProps) {
  return (
    <QueryClientProvider client={staffQueryClient}>
      <JaguarOwnerDashboardInner {...props} />
    </QueryClientProvider>
  );
}
