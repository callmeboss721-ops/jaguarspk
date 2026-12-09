/**
 * JAGUAR SPK — Owner & Staff Command Dashboard
 * Direct 1-tap 11-workspace command center wired directly to Postgres & server functions.
 */
import "@/styles/backoffice-fy.css";
import "@/styles/backoffice-eye.css";
import {
  lazy,
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Bike,
  Bot,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Loader2,
  Moon,
  Palette,
  Pencil,
  RefreshCw,
  Save,
  ScrollText,
  Search,
  ShieldAlert,
  Stamp,
  Store,
  Sun,
  TriangleAlert,
  UserRound,
  Volume2,
  VolumeX,
  Wallet,
  Warehouse,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import {
  staffDashboard,
  staffListOrders,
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
  resolveStaffView,
  type LegacyOwnerView,
  type OwnerView,
  type SettingsSubTab,
} from "@/lib/staff-views";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import {
  EYE_STORAGE_KEY,
  EYE_TEMPLATES,
  LEGACY_THEME_KEY,
  readEyePreference,
  resolveEyeTemplate,
  type EyePreference,
} from "@/lib/backoffice-eye";
import { formatDateTime, formatNumber, relativeTime } from "@/components/admin/admin-ui";
import { StaffLayout } from "@/components/staff-layout";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import {
  BRAND_CONSOLE_BACKDROPS,
  BrandPngButton,
  BrandStatusBadge,
  useBrandBackdrop,
} from "@/components/ui/brand-locked-assets";
import { BadgeIcon, badgeIconSrc, productBadgeIconName } from "@/components/ui/badge-icon";
import { MENU } from "@/lib/catalog";

function getProductMiniImage(id: string, name: string): string | null {
  const direct = productBadgeIconName(id);
  if (direct) return badgeIconSrc(direct);
  const byId = MENU.find((m) => m.id === id);
  const resolved = byId ?? MENU.find((m) => m.name === name || name.includes(m.name));
  if (!resolved) return null;
  const iconName = productBadgeIconName(resolved.id, resolved.cat);
  return iconName ? badgeIconSrc(iconName) : resolved.image ?? null;
}

const JaguarPosCounter = lazy(() =>
  import("@/components/ui/jaguar-pos-counter").then((m) => ({ default: m.JaguarPosCounter })),
);
const JaguarOwnerExecutive = lazy(() =>
  import("@/components/ui/jaguar-owner-executive").then((m) => ({ default: m.JaguarOwnerExecutive })),
);
const StaffMenuPanel = lazy(() =>
  import("@/components/staff-panels").then((m) => ({ default: m.StaffMenuPanel })),
);
const StaffStockPanel = lazy(() =>
  import("@/components/stock-panel").then((m) => ({ default: m.StaffStockPanel })),
);
const StaffLedgerPanel = lazy(() =>
  import("@/components/ledger-panel").then((m) => ({ default: m.StaffLedgerPanel })),
);
const StaffVaultPanel = lazy(() =>
  import("@/components/vault-panel").then((m) => ({ default: m.StaffVaultPanel })),
);
const JaguarShiftClose = lazy(() =>
  import("@/components/ui/jaguar-shift-close").then((m) => ({ default: m.JaguarShiftClose })),
);
const BotSettingsWorkspace = lazy(() =>
  import("@/routes/bot-settings").then((m) => ({ default: m.BotSettingsWorkspace })),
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

const ACCENTS = [
  {
    name: "เขียวมรกต JAGUAR · เรียกทรัพย์ & ปิดบิลไว (ค่าเริ่มต้น)",
    psych: "มาตรฐาน Brand Guidelines 2026 อ่านตัวเลขชัด สบายตาทั้งกลางวันและกะดึก",
    hex: "#00A651",
  },
  {
    name: "น้ำเงินโคบอลต์ Fintech · แม่นยำ & น่าเชื่อถือ",
    psych: "โทนธนาคารและพอร์ตการเงิน อ่านตัวเลขชัด สบายตา",
    hex: "#2a67e8",
  },
  {
    name: "ทองอำพัน Royal Gold · พลังงาน & กระตุ้นยอด",
    psych: "ดึงดูดสายตา ตื่นตัวคึกคัก เหมาะกับช่วงพีคดึกและจัดโปรโมชั่น",
    hex: "#FFC400",
  },
  {
    name: "ฟ้าน้ำทะเล · สบายตาลดความล้ากะดึก",
    psych: "ลดความตึงเครียดของสายตา เหมาะกับพนักงานเฝ้ากะดึกยาว 24 ชม.",
    hex: "#38BDF8",
  },
];

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "รับออเดอร์",
  delivering: "กำลังส่ง",
  delivered: "ส่งถึงแล้ว",
  cancelled: "ยกเลิก",
};

const LOG_TYPE_META: Record<LogType, { label: string; icon: LucideIcon; cls: string }> = {
  order: { label: "ออเดอร์", icon: ClipboardList, cls: "bg-amber-500/15 text-amber-300" },
  stock: { label: "สต๊อก", icon: Warehouse, cls: "bg-sky-500/15 text-sky-300" },
  stamp: { label: "แต้ม", icon: Stamp, cls: "bg-emerald-500/15 text-emerald-300" },
  ledger: { label: "บัญชี", icon: Wallet, cls: "bg-emerald-500/15 text-emerald-300" },
  shift: { label: "ปิดกะ", icon: Store, cls: "bg-amber-500/15 text-amber-300" },
  bot: { label: "บอท", icon: Bot, cls: "bg-cyan-500/15 text-cyan-300" },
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
}: {
  ariaLabel: string;
  value: T;
  onChange: (next: T) => void;
  options: { id: T; label: string; img?: string }[];
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[var(--fy-border)] bg-[#0C1510] p-1"
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onChange(opt.id);
            }}
            className={`inline-flex min-h-[38px] items-center rounded-xl px-4 text-xs font-bold transition active:scale-[0.98] ${
              active
                ? "bg-[#A6FF00] text-[#050816]"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <span>{opt.label}</span>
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
            playSfx("tap");
            void load();
          }}
          disabled={loading}
          className="fy-ghost-btn !min-h-[44px] !px-3.5 !text-xs"
        >
          <RefreshCw size={14} className={loading ? "animate-spin text-[var(--fintech-cobalt)]" : ""} /> รีเฟรชบันทึก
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
                  playSfx("tap");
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
                playSfx("tap");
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

export function JaguarOwnerDashboard({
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

  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>(
    resolved.view === "settings" && resolved.subTab === "logs" ? "logs" : "general",
  );

  useEffect(() => {
    const r = resolveStaffView(activeView);
    if (r.view === "settings" && r.subTab === "logs") {
      setSettingsTab("logs");
    }
  }, [activeView]);

  const [sfxMuted, toggleSfxMuted] = useSfxMuted();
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

  const [eyePref, setEyePref] = useState<EyePreference>(() =>
    typeof window === "undefined" ? "jaguar" : readEyePreference(window.localStorage),
  );
  const [clockHour, setClockHour] = useState(() => new Date().getHours());
  useEffect(() => {
    if (eyePref !== "auto") return;
    const id = window.setInterval(() => setClockHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, [eyePref]);
  const eye = resolveEyeTemplate(eyePref, clockHour);
  const theme: Theme = eye.mode;
  const applyEye = useCallback((next: EyePreference) => {
    setEyePref(next);
    try {
      localStorage.setItem(EYE_STORAGE_KEY, next);
      localStorage.setItem(
        LEGACY_THEME_KEY,
        resolveEyeTemplate(next, new Date().getHours()).mode,
      );
    } catch {
      // Ignore storage quota errors
    }
  }, []);
  const [brandBg, setBrandBg] = useBrandBackdrop();
  const [orderFilter, setOrderFilter] = useState<
    "all" | "received" | "delivering" | "delivered" | "cancelled" | "cash" | "qr"
  >("all");
  const [accent, setAccent] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("jg-pos-accent");
      return saved && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : "#2a67e8";
    } catch {
      return "#2a67e8";
    }
  });
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [dash, setDash] = useState<StaffDashboardData | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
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

  const requestOwnerUnlock = useCallback(() => {
    unlockSfx();
    playSfx("tap");
    setToast({ msg: "กรุณาใส่รหัส PIN เจ้าของร้านเพื่อเปิดโหมดแก้ไข (ENABLE WRITE)" });
    onLogout();
  }, [onLogout, setToast]);

  const loadData = useCallback(
    async (silent = false) => {
      if (silent && inFlightRef.current) return;
      const seq = ++reqSeqRef.current;
      inFlightRef.current = true;
      if (!silent) setLoading(true);
      try {
        const [d, o] = await Promise.all([
          staffDashboard({ data: { token } }),
          staffListOrders({ data: { token } }),
        ]);
        if (seq !== reqSeqRef.current) return;
        lastFetchRef.current = Date.now();
        const incoming = o.filter((x) => x.status === "received");
        if (seenOrderIds.current) {
          const fresh = incoming.filter((x) => !seenOrderIds.current!.has(x.orderCode));
          if (fresh.length > 0) {
            playSfx("newOrder");
            setToast({ msg: `ออเดอร์ใหม่เข้า! ${fresh[0].orderCode} (฿${fresh[0].total})` });
          }
        }
        seenOrderIds.current = new Set(incoming.map((x) => x.orderCode));
        if (d) setDash(d);
        setOrders(o);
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

  // Visibility-aware 15s polling + instant refresh on tab return if >10s elapsed
  useEffect(() => {
    void loadData(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadData(true);
      }
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > 10_000) {
        void loadData(true);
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
    const header = ["รหัสออเดอร์", "เวลา", "สถานะ", "ช่องทาง/ชำระเงิน", "รายการสินค้า", "ยอดรวม (บาท)", "พนักงาน"];
    const rows = orders.map((o) => [
      o.orderCode,
      o.createdAt,
      STATUS_LABEL[o.status],
      o.area ?? "เดลิเวอรี่",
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
    // Caller (JaguarOwnerExecutive #dash-export-csv) already triggers playSfx("save")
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
      setToast({ msg: `${orderCode} → ${STATUS_LABEL[status]}` });
      staffDashboard({ data: { token } })
        .then(setDash)
        .catch(() => {
          /* best-effort KPI refresh; next 15s poll resyncs */
        });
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
      className={`fy-root ${theme === "dark" ? "fy-dark" : ""} min-h-dvh overflow-x-clip`}
      style={{ "--fy-a": accent } as CSSProperties}
      data-eye={eye.id}
      data-eye-remap={eye.mode === "dark" && eye.id !== "jaguar" ? "" : undefined}
      id="owner-dashboard"
    >
      <StaffLayout
        isOwner={isOwner}
        activeView={canonicalView}
        onViewChange={onViewChange}
        staffName={staffName}
        shiftRunning
        search={search}
        onSearchChange={setSearch}
        loading={loading}
        onRefresh={() => void loadData()}
        soundOn={!sfxMuted}
        onToggleSound={handleToggleSound}
        theme={theme}
        onToggleTheme={() => applyEye(theme === "dark" ? "paper" : "jaguar")}
        activeOrders={activeOrders}
        todayRevenue={dash?.todayRevenue}
        todayStamps={dash?.todayStamps}
        onLogout={onLogout}
      >
        {/* Calm Corbel Incoming Order Notification Bar */}
        {canonicalView !== "orders" &&
          (() => {
            const receivedOrders = orders.filter((o) => o.status === "received");
            const first = receivedOrders[0];
            if (!first) return null;
            return (
              <div
                id="staff-incoming-order-banner"
                className="fy-card mb-4 flex flex-wrap items-center justify-between gap-3 border-amber-500/35 px-4 py-3"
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

        {/* Lazy-Loaded Consolidated Workspace View Switcher */}
        <Suspense
          fallback={
            <div
              role="status"
              aria-busy="true"
              aria-label="กำลังโหลดหน้าจอทำงาน"
              className="flex justify-center py-12 text-[var(--fy-fg-m)]"
            >
              <Loader2 className="animate-spin" />
            </div>
          }
        >
          <div className="min-w-0">
            {/* 1. POS */}
            {canonicalView === "pos" && (
              <JaguarPosCounter
                token={token}
                staffName={staffName}
                search={deferredSearch}
                recentOrders={orders}
                onSaleRecorded={() => void loadData()}
                onError={onError}
                setToast={setToast}
                onGoStamp={onPickMember}
              />
            )}

            {/* 2. Orders — Clean Matte Fulfilment Queue */}
            {canonicalView === "orders" && (
              <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-orders-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/ui-list.webp"
                  title="คิวออเดอร์ & จัดส่ง"
                  subtitle="ตรวจสอบบิลสด กระทบยอดเงินสด/QR และอัปเดตสถานะไรเดอร์"
                  badge={`${filteredOrders.filter((o) => o.status !== "cancelled").length} บิล`}
                  actions={
                    <button
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        onViewChange("shift");
                      }}
                      className="jg-clean-btn !min-h-[40px] !border-[#FFC400]/45 px-3.5 !text-xs !text-[#FFC400]"
                    >
                      <BadgeIcon name="ui-shift" size="xs" />
                      <span>สรุปปิดกะ</span>
                    </button>
                  }
                />

                {/* Symmetric KPI Summary Strip (เงินสด=#00A651, โอน/QR=#38BDF8, ยอดรวม=#FFC400) */}
                {(() => {
                  const nonCancelled = filteredOrders.filter((o) => o.status !== "cancelled");
                  let cashSum = 0;
                  let qrSum = 0;
                  let otherSum = 0;
                  for (const o of nonCancelled) {
                    const a = o.area || "";
                    if (/qr|โอน/i.test(a)) qrSum += o.total;
                    else if (/เงินสด|cash/i.test(a)) cashSum += o.total;
                    else otherSum += o.total;
                  }
                  const totalSum = cashSum + qrSum + otherSum;
                  return (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3" id="orders-live-cash-strip">
                      <div className="fy-card p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-1">
                          <p className="whitespace-nowrap text-xs font-semibold text-[#94A3B8]">รับเงินสด</p>
                          <BadgeIcon name="ui-ledger" size="sm" />
                        </div>
                        <p className="mt-1.5 truncate font-mono text-xl font-extrabold tabular-nums text-[#00A651] sm:text-2xl">
                          ฿{cashSum.toLocaleString("th-TH")}
                        </p>
                      </div>
                      <div className="fy-card p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-1">
                          <p className="whitespace-nowrap text-xs font-semibold text-[#94A3B8]">โอน / QR</p>
                          <BadgeIcon name="ui-qr-scan" size="sm" />
                        </div>
                        <p className="mt-1.5 truncate font-mono text-xl font-extrabold tabular-nums text-[#38BDF8] sm:text-2xl">
                          ฿{qrSum.toLocaleString("th-TH")}
                        </p>
                      </div>
                      <div className="fy-card p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-1">
                          <p className="whitespace-nowrap text-xs font-semibold text-[#94A3B8]">คิวรอจัดส่ง</p>
                          <BadgeIcon name="ui-verify" size="sm" />
                        </div>
                        <p className="mt-1.5 truncate font-mono text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                          {activeOrders.length} บิล
                        </p>
                      </div>
                      <div className="fy-card !border-[#FFC400]/35 bg-[#0D1F10] p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-1">
                          <p className="truncate text-xs font-semibold text-[#94A3B8]">
                            ยอดรวมสุทธิ ({nonCancelled.length})
                          </p>
                          <BadgeIcon name="ui-crown" size="sm" />
                        </div>
                        <p className="mt-1.5 truncate font-mono text-xl font-extrabold tabular-nums text-[#FFC400] sm:text-2xl">
                          ฿{totalSum.toLocaleString("th-TH")}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Segmented Status & Channel Filter Bar */}
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--fy-border)] bg-[#0C1510] p-1 sm:w-fit sm:flex-initial [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {(
                      [
                        { id: "all", label: "ทั้งหมด" },
                        { id: "received", label: "รอยืนยัน" },
                        { id: "delivering", label: "กำลังเตรียม" },
                        { id: "delivered", label: "พร้อมส่ง/สำเร็จ" },
                        { id: "cash", label: "เงินสด" },
                        { id: "qr", label: "โอน/QR" },
                        { id: "cancelled", label: "ยกเลิก" },
                      ] as const
                    ).map((f) => {
                      const on = orderFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            unlockSfx();
                            playSfx("tap");
                            setOrderFilter(f.id);
                          }}
                          className={`inline-flex min-h-[36px] shrink-0 items-center rounded-xl px-3.5 text-xs font-bold transition ${
                            on
                              ? "bg-[#A6FF00] text-[#050816]"
                              : "text-[#94A3B8] hover:text-white"
                          }`}
                        >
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
                        playSfx("tap");
                        void loadData();
                      }}
                      disabled={loading}
                      id="staff-orders-refresh"
                    >
                      <BadgeIcon name="ui-refresh" size="lg" className={loading ? "animate-spin" : ""} />
                    </button>
                  </div>
                </div>

                {/* Order Cards Grid */}
                {loading && orders.length === 0 ? (
                  <div className="flex justify-center py-10 text-[#94A3B8]">
                    <Loader2 className="animate-spin text-[#A6FF00]" />
                  </div>
                ) : (
                  (() => {
                    const visibleList = filteredOrders.filter((o) => {
                      if (orderFilter === "cancelled") return o.status === "cancelled";
                      if (o.status === "cancelled") return false;
                      if (orderFilter === "all") return true;
                      if (orderFilter === "received") return o.status === "received";
                      if (orderFilter === "delivering") return o.status === "delivering";
                      if (orderFilter === "delivered") return o.status === "delivered";
                      const a = o.area || "";
                      if (orderFilter === "cash") return /เงินสด|cash/i.test(a);
                      if (orderFilter === "qr") return /qr|โอน/i.test(a);
                      return true;
                    });

                    if (visibleList.length === 0) {
                      return (
                        <div className="fy-card flex flex-col items-center justify-center gap-2.5 p-10 text-center text-xs text-[#94A3B8]">
                          <img
                            src="/brand/mascot/3064.png"
                            alt="ยังไม่มีรายการออเดอร์"
                            className="h-24 w-24 object-contain"
                          />
                          <p className="text-sm font-bold text-white">ไม่มีรายการออเดอร์ในหมวดที่เลือก</p>
                          <p className="text-xs text-[#94A3B8]">เมื่อมีบิลใหม่จากหน้าร้านหรือ POS จะแสดงที่นี่ทันที</p>
                        </div>
                      );
                    }

                    return (
                      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {visibleList.map((o) => {
                          const isBusy = busyCode === o.orderCode;
                          const isEditingThis = editingOrder?.code === o.orderCode;
                          const areaStr = o.area || "เดลิเวอรี่";
                          const isPosOrPaid =
                            /qr|โอน|หน้าร้าน|pos/i.test(areaStr) || o.status === "delivered";
                          const payLabel = /qr|โอน/i.test(areaStr)
                            ? "โอน/QR"
                            : /เงินสด|cash/i.test(areaStr)
                              ? "เงินสด"
                              : areaStr;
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
                              className="fy-card flex flex-col justify-between p-4"
                              id={`staff-order-${o.orderCode}`}
                            >
                              <div>
                                {/* Header: Order Code + Timestamp + Standalone ui-edit Medallion */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono text-sm font-bold tabular-nums text-white">
                                        {o.orderCode}
                                      </span>
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                          payLabel === "โอน/QR"
                                            ? "border-[#38BDF8]/40 bg-[#38BDF8]/12 text-[#38BDF8]"
                                            : payLabel === "เงินสด"
                                              ? "border-[#00A651]/45 bg-[#00A651]/15 text-[#A6FF00]"
                                              : "border-white/15 bg-[#060B08] text-[#94A3B8]"
                                        }`}
                                      >
                                        <span>{payLabel}</span>
                                      </span>
                                      {paymentKind && (
                                        <BrandStatusBadge kind={paymentKind} size="xs" />
                                      )}
                                    </div>
                                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#94A3B8]">
                                      {fmtTime(o.createdAt)} · {areaStr}
                                    </p>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <BrandStatusBadge kind={fulfilmentKind} size="sm" />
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
                                        <BadgeIcon name="ui-edit" size="md" />
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* 3-Segment Fulfilment Progress Bar */}
                                {o.status !== "cancelled" && (
                                  <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label="ความคืบหน้าการจัดส่ง">
                                    {["รอยืนยัน", "กำลังเตรียม", "พร้อมส่ง"].map((lbl, idx) => {
                                      const done = idx <= stepIdx;
                                      return (
                                        <div key={lbl} className="grid gap-1">
                                          <span
                                            className={`h-1.5 rounded-full transition-colors ${
                                              done
                                                ? stepIdx === 2
                                                  ? "bg-[#00A651]"
                                                  : "bg-[#A6FF00]"
                                                : "bg-[#060B08] border border-white/10"
                                            }`}
                                          />
                                          <span
                                            className={`text-[10px] font-medium ${
                                              done ? "text-white" : "text-[#94A3B8] opacity-65"
                                            }`}
                                          >
                                            {lbl}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {/* Clean Line Items with 3D Medallion Thumbnails */}
                                <ul className="mt-3 space-y-1.5 border-t border-[var(--fy-border)] pt-3 text-xs">
                                  {o.items.map((it, idx) => {
                                    const miniImg = getProductMiniImage(it.id, it.name);
                                    return (
                                      <li key={`${it.id}-${idx}`} className="flex items-center justify-between gap-2">
                                        <span className="flex min-w-0 items-center gap-2 font-medium text-white">
                                          {miniImg && (
                                            <img
                                              src={miniImg}
                                              alt=""
                                              width={22}
                                              height={22}
                                              loading="lazy"
                                              decoding="async"
                                              className="size-[22px] shrink-0 object-contain"
                                            />
                                          )}
                                          <span className="truncate">
                                            {it.name} <span className="tabular-nums text-[#94A3B8]">×{it.qty}</span>
                                          </span>
                                        </span>
                                        <span className="shrink-0 font-mono tabular-nums text-[#FFC400]">
                                          ฿{(it.price * it.qty).toLocaleString("th-TH")}
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>

                                {o.note && (
                                  <p className="mt-2.5 rounded-xl bg-[#060B08] px-3 py-1.5 text-[11px] text-[#94A3B8]">
                                    หมายเหตุ: <span className="text-white">{o.note}</span>
                                  </p>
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
                                      setEditingOrder(null);
                                      setToast({
                                        msg:
                                          editingOrder.status === "cancelled"
                                            ? `ยกเลิกบิล ${o.orderCode} และคืนสต๊อกเรียบร้อย`
                                            : `บันทึกการแก้ไขบิล ${o.orderCode} แล้ว`,
                                      });
                                      void loadData(true);
                                    } catch (err) {
                                      onError(err);
                                    } finally {
                                      setBusyCode(null);
                                    }
                                  }}
                                  className="mt-3 grid gap-2.5 rounded-2xl border border-[var(--fy-border)] bg-[#060B08] p-3 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white">แก้ไขบิล {o.orderCode}</span>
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
                                      <BadgeIcon name="ui-close" size="md" />
                                    </button>
                                  </div>

                                  <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                                    สถานะออเดอร์
                                    <select
                                      name="status"
                                      aria-label="สถานะออเดอร์"
                                      value={editingOrder.status}
                                      onChange={(e) =>
                                        setEditingOrder({ ...editingOrder, status: e.target.value as OrderStatus })
                                      }
                                      className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 text-base font-semibold text-white focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                                    >
                                      <option value="received">รับออเดอร์</option>
                                      <option value="delivering">กำลังส่ง</option>
                                      <option value="delivered">ส่งถึงแล้ว</option>
                                      <option value="cancelled">ยกเลิก (คืนสต๊อก)</option>
                                    </select>
                                  </label>

                                  <div className="grid grid-cols-2 gap-2">
                                    <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                                      ยอดสุทธิ (฿)
                                      <input
                                        name="total"
                                        type="number"
                                        min={0}
                                        value={editingOrder.total}
                                        onChange={(e) => setEditingOrder({ ...editingOrder, total: e.target.value })}
                                        className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 font-mono text-base font-bold tabular-nums text-[#FFC400] focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                                      />
                                    </label>
                                    <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                                      ช่องทาง/โซนส่ง
                                      <input
                                        name="area"
                                        type="text"
                                        value={editingOrder.area}
                                        onChange={(e) => setEditingOrder({ ...editingOrder, area: e.target.value })}
                                        className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 text-base text-white focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                                      />
                                    </label>
                                  </div>
                                  <label className="grid gap-1 text-[11px] font-semibold text-[#94A3B8]">
                                    หมายเหตุ
                                    <input
                                      name="note"
                                      type="text"
                                      placeholder="หมายเหตุ..."
                                      value={editingOrder.note}
                                      onChange={(e) => setEditingOrder({ ...editingOrder, note: e.target.value })}
                                      className="min-h-[42px] rounded-xl border border-[var(--fy-border)] bg-[#0C1510] px-2.5 text-base text-white focus:border-[#A6FF00] focus:outline-none sm:text-sm"
                                    />
                                  </label>
                                  <button
                                    type="submit"
                                    disabled={isBusy}
                                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#A6FF00] px-4 text-xs font-extrabold text-[#050816] transition hover:brightness-105 disabled:opacity-50"
                                  >
                                    {isBusy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                                    บันทึกการแก้ไข
                                  </button>
                                </form>
                              )}

                              {/* Footer: Total + Modern Flat Pill Action Buttons */}
                              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--fy-border)] pt-3">
                                <div>
                                  <span className="text-[11px] tabular-nums text-[#94A3B8]">
                                    {o.items.reduce((s, i) => s + i.qty, 0)} ชิ้น
                                  </span>
                                  <p className="font-mono text-base font-extrabold tabular-nums text-[#FFC400]">
                                    ฿{o.total.toLocaleString("th-TH")}
                                  </p>
                                </div>

                                {(o.status === "received" || o.status === "delivering") && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {o.status === "received" && (
                                      <button
                                        type="button"
                                        id={`order-ship-${o.orderCode}`}
                                        disabled={isBusy}
                                        onClick={() => void setOrderStatus(o.orderCode, "delivering")}
                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#00A651] bg-[#00A651]/20 px-3 text-xs font-bold text-[#A6FF00] transition hover:bg-[#00A651]/30 active:scale-95 disabled:opacity-50"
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
                                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95 disabled:opacity-50"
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
                                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#EF4444]/40 bg-[#1F0D0D] px-3 text-xs font-bold text-[#FCA5A5] transition hover:border-[#EF4444]/70 active:scale-95 disabled:opacity-50"
                                    >
                                      <BadgeIcon name="ui-trash-red" size="xs" />
                                      <span>ยกเลิก</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {/* 3. Stamp / Members — rendered directly (StaffMemberConsole renders its own MedallionSectionHeader) */}
            {canonicalView === "stamp" && stampConsole}

            {/* 4. Dashboard / Executive Analytics (M4 wired with token, setToast, onError) */}
            {canonicalView === "dash" && (
              <JaguarOwnerExecutive
                isOwner={isOwner}
                theme={theme}
                dash={dash}
                orders={orders}
                completionPct={completionPct}
                maxBar={maxBar}
                onViewChange={onViewChange}
                onPickMember={onPickMember}
                onExportCsv={exportSalesCsv}
                onRequestOwnerUnlock={requestOwnerUnlock}
                token={token}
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
                          void loadData(true);
                        } catch (e) {
                          onError(e);
                          throw e;
                        }
                      }
                    : undefined
                }
              />
            )}

            {/* 5. Direct Shift Close Workspace */}
            {canonicalView === "shift" && (
              <JaguarShiftClose
                token={token}
                staffName={staffName}
                onError={onError}
                setToast={setToast}
              />
            )}

            {/* 6. Direct Menu & Pricing Workspace */}
            {canonicalView === "menu" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-menu-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/ui-list.webp"
                  title="จัดการเมนู & ราคา"
                  subtitle="JAGUAR SPK · เพิ่มสินค้า แก้ราคา และเปิด/ปิดของหน้าร้าน"
                  badge={isOwner ? "เจ้าของแก้ไขได้" : "ดูอย่างเดียว"}
                />
                <StaffMenuPanel
                  token={token}
                  canEdit={isOwner}
                  onRequestOwnerUnlock={requestOwnerUnlock}
                  onError={onError}
                  setToast={setToast}
                />
              </div>
            )}

            {/* 7. Direct Stock & Boiler Workspace */}
            {canonicalView === "stock" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-stock-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/pot-boil.webp"
                  title="คลังสต็อก & หม้อต้ม"
                  subtitle="JAGUAR SPK · ผูกสต็อกครบ 100% ตัดกรัมกัญชาอัตโนมัติ และนำเข้าสต็อกจากหม้อต้ม"
                  badge="สต็อกสด 14 SKU"
                />
                <StaffStockPanel
                  token={token}
                  staffName={staffName}
                  search={search}
                  canEdit={isOwner}
                  onRequestOwnerUnlock={requestOwnerUnlock}
                  onError={onError}
                  setToast={setToast}
                />
              </div>
            )}

            {/* 8. Direct Income/Expense Ledger Workspace */}
            {canonicalView === "ledger" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-ledger-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/ui-ledger.webp"
                  title="บัญชีรายรับ-รายจ่าย"
                  subtitle="JAGUAR SPK · บัญชี 3 กระเป๋าเงิน รายจ่ายมิกเซอร์ และเบิกเงินพนักงานอัปเดตสด"
                  badge="อัปเดตสด"
                />
                <StaffLedgerPanel
                  token={token}
                  staffName={staffName}
                  canEdit={isOwner}
                  onRequestOwnerUnlock={requestOwnerUnlock}
                  onError={onError}
                  setToast={setToast}
                />
              </div>
            )}

            {/* 9. Direct Profit Vault Workspace */}
            {canonicalView === "vault" && (
              <div className="grid min-w-0 grid-cols-1 gap-3.5" id="staff-vault-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/ui-unlock.webp"
                  title="ตู้เซฟ & โอนเก็บกำไร"
                  subtitle="JAGUAR SPK · เงินเก็บกำไรเจ้าของร้าน"
                  badge="เฉพาะเจ้าของ"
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

            {/* 10. Direct Full Bot Workspace (Telegram + Messenger + Group Relay + AI Vision OCR) */}
            {canonicalView === "bot" && (
              <BotSettingsWorkspace token={token} isOwner={isOwner} />
            )}

            {/* 11. Settings & System Logs Workspace */}
            {canonicalView === "settings" && (
              <div className="grid min-w-0 grid-cols-1 gap-4" id="staff-settings-panel">
                <MedallionSectionHeader
                  icon="/icons/3d/ui-sound.webp"
                  title="ตั้งค่าระบบ & โทนสี"
                  subtitle="JAGUAR SPK · โทนสี เสียงแจ้งเตือน พนักงานกะนี้ และบันทึกระบบ"
                  badge="บันทึกอัตโนมัติ"
                />
                <SubTabBar<SettingsSubTab>
                  ariaLabel="หมวดตั้งค่าระบบ"
                  value={settingsTab}
                  onChange={setSettingsTab}
                  options={[
                    { id: "general", label: "ทั่วไป / โทนสี", img: "/icons/3d/ui-crown.webp" },
                    { id: "logs", label: "บันทึกระบบ", img: "/icons/3d/ui-ledger.webp" },
                  ]}
                />

                {settingsTab === "general" && (
                  <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-[1.25fr_1fr]">
                    <section className="fy-card p-4 sm:p-5" id="settings-eye-templates">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          <Eye size={16} className="text-[var(--fintech-cobalt)]" /> เทมเพลตสีถนอมสายตา
                        </p>
                        <span className="rounded-full bg-[var(--fintech-cobalt)]/12 px-2.5 py-0.5 text-[11px] font-bold text-[var(--fintech-cobalt)]">
                          บันทึกอัตโนมัติ
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--fy-fg-m)]">
                        เลือกโทนที่สบายตาที่สุดสำหรับกะของคุณ — ใช้กับทุกหน้าในระบบหลังบ้านทันที
                      </p>

                      <button
                        type="button"
                        id="eye-template-auto"
                        role="switch"
                        aria-checked={eyePref === "auto"}
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          applyEye(eyePref === "auto" ? eye.id : "auto");
                          setToast({
                            msg:
                              eyePref === "auto"
                                ? "ปิดโหมดอัตโนมัติ · ล็อกเทมเพลตปัจจุบัน"
                                : "เปิดอัตโนมัติ: Night Amber 22:00–06:00 · Jaguar Obsidian ช่วงกลางวัน",
                          });
                        }}
                        className={`mt-3.5 flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                          eyePref === "auto"
                            ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)]/10"
                            : "border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-muted)]"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Clock size={16} className="shrink-0 text-[var(--fintech-cobalt)]" />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-extrabold text-[var(--fy-fg)] sm:text-sm">
                              อัตโนมัติตามกะ (บอส ☀ / กะดึก ☾)
                            </span>
                            <span className="block truncate text-[11px] text-[var(--fy-fg-m)]">
                              {eyePref === "auto" ? `ตอนนี้ใช้: ${eye.name}` : "สลับเป็นโทนอุ่นถนอมตาเองตอน 22:00"}
                            </span>
                          </span>
                        </span>
                        <span
                          aria-hidden
                          className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                            eyePref === "auto" ? "bg-[var(--fintech-cobalt)]" : "bg-[var(--fy-muted)]"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                              eyePref === "auto" ? "left-[22px]" : "left-0.5"
                            }`}
                          />
                        </span>
                      </button>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {EYE_TEMPLATES.map((t) => {
                          const on = eye.id === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              id={`eye-template-${t.id}`}
                              aria-pressed={on}
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                applyEye(t.id);
                                setToast({ msg: `เปลี่ยนเทมเพลตสี: ${t.name}` });
                              }}
                              className={`flex min-h-[56px] items-center gap-3 rounded-2xl border p-2.5 text-left transition active:scale-[0.99] ${
                                on
                                  ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)]/10 ring-1 ring-[var(--fintech-cobalt)]/40"
                                  : "border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-muted)]"
                              }`}
                            >
                              <span className="eye-swatch" aria-hidden>
                                <i style={{ background: t.swatch[0] }} />
                                <i style={{ background: t.swatch[1] }} />
                                <i
                                  style={{
                                    background: `linear-gradient(90deg, ${t.swatch[2]} 50%, ${t.swatch[3]} 50%)`,
                                  }}
                                />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5">
                                  {t.mode === "dark" ? (
                                    <Moon size={12} className="shrink-0 text-[var(--fy-fg-m)]" />
                                  ) : (
                                    <Sun size={12} className="shrink-0 text-[var(--fy-fg-m)]" />
                                  )}
                                  <span className="truncate font-display text-xs font-extrabold text-[var(--fy-fg)]">
                                    {t.name}
                                  </span>
                                </span>
                                <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-[var(--fy-fg-m)]">
                                  {t.hint}
                                </span>
                              </span>
                              {on && <CheckCircle2 size={16} className="shrink-0 text-[var(--fintech-cobalt)]" />}
                            </button>
                          );
                        })}
                      </div>

                      {/* Brand-Locked 3 Dark Console Backdrops Picker */}
                      <div className="mt-3.5 border-t border-[var(--fy-border)] pt-3.5" id="settings-brand-backdrops">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-[var(--fy-fg)]">
                            พื้นหลัง JAGUAR Brand-Locked (โหมด Dark Console)
                          </p>
                          <span className="text-[10px] font-semibold text-[var(--fy-fg-m)]">
                            แสดงผลในโหมด Dark
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {BRAND_CONSOLE_BACKDROPS.map((bg) => {
                            const active = brandBg === bg.id;
                            return (
                              <button
                                key={bg.id}
                                type="button"
                                id={`brand-bg-${bg.id}`}
                                onClick={() => {
                                  unlockSfx();
                                  playSfx("tap");
                                  setBrandBg(bg.id);
                                  if (theme !== "dark") applyEye("jaguar");
                                  setToast({ msg: `เปลี่ยนพื้นหลัง Brand-Locked: ${bg.label}` });
                                }}
                                className={`group relative overflow-hidden rounded-2xl border p-2 text-left transition active:scale-[0.98] ${
                                  active
                                    ? "border-[#A6FF00] ring-2 ring-[#A6FF00]/45"
                                    : "border-[var(--fy-border)] hover:border-[var(--fintech-cobalt)]/45"
                                }`}
                              >
                                <div className="relative h-14 w-full overflow-hidden rounded-xl bg-[#090D0B]">
                                  <img
                                    src={bg.src}
                                    alt={bg.label}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                  />
                                  {active && (
                                    <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[#A6FF00] text-[#090D0B] shadow">
                                      <CheckCircle2 size={12} />
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1.5 truncate text-[11px] font-bold text-[var(--fy-fg)]">
                                  {bg.label}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mt-3.5 grid gap-2 border-t border-[var(--fy-border)] pt-3.5">
                        {ACCENTS.map((a) => {
                          const on = accent === a.hex;
                          return (
                            <button
                              key={a.hex}
                              type="button"
                              onClick={() => {
                                unlockSfx();
                                playSfx("tap");
                                setAccent(a.hex);
                                try {
                                  localStorage.setItem("jg-pos-accent", a.hex);
                                } catch {
                                  // Ignore storage quota errors
                                }
                                setToast({ msg: `เปลี่ยนโทนจิตวิทยาสี: ${a.name}` });
                              }}
                              id={`accent-preset-${a.hex.slice(1)}`}
                              className={`flex min-h-[44px] items-center gap-3 rounded-2xl border p-3 text-left transition ${
                                on
                                  ? "border-[var(--fintech-cobalt)] bg-[var(--fintech-cobalt)]/10 shadow-xs"
                                  : "border-[var(--fy-border)] bg-[var(--fy-card)] hover:bg-[var(--fy-muted)]"
                              }`}
                            >
                              <span
                                className="grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-sm"
                                style={{ background: a.hex }}
                              >
                                {on ? <CheckCircle2 size={16} /> : <Palette size={15} />}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-display text-xs font-extrabold sm:text-sm">{a.name}</p>
                                <p className="mt-0.5 text-[11px] text-[var(--fy-fg-m)]">{a.psych}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <div className="grid grid-cols-1 min-w-0 content-start gap-4">
                      {/* Unified Audio & Transaction SFX Control Card */}
                      <section className="fy-card p-4 sm:p-5">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          {sfxMuted ? (
                            <VolumeX size={16} className="text-rose-500" />
                          ) : (
                            <Volume2 size={16} className="text-[var(--fintech-cobalt)]" />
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
                                : "border-[var(--fintech-cobalt)]/40 bg-[var(--fintech-cobalt)]/12 text-[var(--fintech-cobalt)]"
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
                                sfxMuted ? "bg-slate-400/50" : "bg-[var(--fintech-cobalt)]"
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
                            type="button"
                            onClick={() => {
                              unlockSfx();
                              playSfx("newOrder");
                            }}
                            disabled={sfxMuted}
                            className="fy-ghost-btn !min-h-[44px] w-full !text-xs disabled:opacity-50"
                          >
                            <Volume2 size={14} /> ทดสอบเสียงออเดอร์ใหม่
                          </button>
                        </div>
                      </section>

                      <section className="fy-card p-4 sm:p-5">
                        <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[var(--fy-fg)]">
                          <UserRound size={16} className="text-[var(--fintech-cobalt)]" /> ข้อมูลพนักงานกะนี้
                        </p>
                        <label className="mt-3 grid gap-1.5 text-xs text-[var(--fy-fg-m)]">
                          ชื่อพนักงาน (บันทึกในประวัติปั๊มแต้ม, ขาย POS และออเดอร์)
                          <input
                            type="text"
                            value={staffName}
                            maxLength={40}
                            onChange={(e) => onStaffNameChange(e.target.value)}
                            placeholder="เช่น บอส, แบงค์..."
                            className="min-h-[44px] rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] px-3 text-base text-[var(--fy-fg)] focus:border-[var(--fintech-cobalt)] focus:outline-none md:text-sm"
                          />
                        </label>
                      </section>
                    </div>
                  </div>
                )}

                {settingsTab === "logs" && <SettingsLogsSubTab token={token} />}
              </div>
            )}
          </div>
        </Suspense>
      </StaffLayout>
    </div>
  );
}
