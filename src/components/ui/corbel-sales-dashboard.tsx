"use client";
/**
 * Corbel — Sales Analytics Dashboard (Clean Minimalist Edition)
 * Supports standalone Corbel demo mode AND live JAGUAR SPK Postgres operational data.
 */

import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { BadgeIcon, type BadgeIconName } from "@/components/ui/badge-icon";
import { playNavSfx, playSfx } from "@/lib/sfx";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  LayoutGrid,
  Moon,
  Package,
  Palette,
  Plus,
  Search,
  ShoppingCart,
  Store,
  Sun,
  Users,
  X,
} from "lucide-react";

export type CorbelPalette = "mono" | "pastel" | "ocean" | "sage" | "fintech";
export type CorbelTheme = "light" | "dark";
export type CorbelScope = "all" | "online" | "store";

export interface CorbelLiveBar {
  label: string;
  fullLabel: string;
  revenue: number;
  prevRevenue?: number;
  orders: number;
}

export interface CorbelLiveProduct {
  id: string;
  name: string;
  price: number;
  soldCount: number;
  catLabel: string;
  image?: string;
}

export interface CorbelLiveOrder {
  orderCode: string;
  area: string;
  total: number;
  status: "received" | "delivering" | "delivered" | "cancelled";
  itemsSummary: string;
  createdAt: string;
  channel: "online" | "store";
}

export interface CorbelLiveShopData {
  currencySymbol?: string;
  todayRevenue: number;
  weekRevenue: number;
  todayDelivered: number;
  activeOrders: number;
  completionPct: number;
  totalMembers: number;
  todayStamps: number;
  todayRedeems: number;
  avgBill: number;
  bars: CorbelLiveBar[];
  heatGrid?: number[][];
  categorySplit?: { label: string; value: number }[];
  topProducts?: CorbelLiveProduct[];
  recentOrders?: CorbelLiveOrder[];
  onExportCsv?: () => void;
  onQuickAction?: (target: "pos" | "orders" | "stamp" | "menu" | "ledger" | "vault") => void;
  footerSlot?: ReactNode;
}

export interface CorbelDashboardProps {
  /** Shop name in the top bar. */
  storeName?: string;
  /** The signed-in owner; initials are taken from it. */
  ownerName?: string;
  /** Starting colour palette: mono, pastel, ocean or sage. */
  palette?: CorbelPalette;
  /** Starting theme: light or dark. */
  theme?: CorbelTheme;
  /** Optional external theme sync callback. */
  onThemeChange?: (next: CorbelTheme) => void;
  /** Optional live Postgres shop metrics (switches from seed demo numbers to live operational metrics). */
  liveShop?: CorbelLiveShopData;
  /** Hide Corbel's internal top bar when embedded inside an existing app shell. */
  embedded?: boolean;
  className?: string;
}

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const SCOPES: { id: CorbelScope; label: string; icon: BadgeIconName }[] = [
  { id: "all", label: "ภาพรวมทั้งหมด", icon: "ui-chart" },
  { id: "online", label: "เดลิเวอรี่ออนไลน์", icon: "ui-delivery" },
  { id: "store", label: "ขายหน้าร้าน POS", icon: "ui-store" },
];

const DAYS_TH = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
const DAYPARTS_TH = ["00:00–06:00", "06:00–12:00", "12:00–18:00", "18:00–24:00"];

const SEED_BARS: Record<CorbelScope, CorbelLiveBar[]> = {
  all: [
    { label: "จ.", fullLabel: "วันจันทร์", revenue: 4200, prevRevenue: 3600, orders: 26 },
    { label: "อ.", fullLabel: "วันอังคาร", revenue: 4850, prevRevenue: 4100, orders: 31 },
    { label: "พ.", fullLabel: "วันพุธ", revenue: 5120, prevRevenue: 4400, orders: 33 },
    { label: "พฤ.", fullLabel: "วันพฤหัส", revenue: 5690, prevRevenue: 4950, orders: 36 },
    { label: "ศ.", fullLabel: "วันศุกร์", revenue: 7420, prevRevenue: 6200, orders: 48 },
    { label: "ส.", fullLabel: "วันเสาร์", revenue: 8650, prevRevenue: 7100, orders: 55 },
    { label: "อา.", fullLabel: "วันอาทิตย์", revenue: 7940, prevRevenue: 6800, orders: 51 },
  ],
  online: [
    { label: "จ.", fullLabel: "วันจันทร์", revenue: 2800, prevRevenue: 2300, orders: 17 },
    { label: "อ.", fullLabel: "วันอังคาร", revenue: 3250, prevRevenue: 2700, orders: 20 },
    { label: "พ.", fullLabel: "วันพุธ", revenue: 3420, prevRevenue: 2900, orders: 21 },
    { label: "พฤ.", fullLabel: "วันพฤหัส", revenue: 3890, prevRevenue: 3300, orders: 24 },
    { label: "ศ.", fullLabel: "วันศุกร์", revenue: 5120, prevRevenue: 4200, orders: 32 },
    { label: "ส.", fullLabel: "วันเสาร์", revenue: 5950, prevRevenue: 4800, orders: 37 },
    { label: "อา.", fullLabel: "วันอาทิตย์", revenue: 5440, prevRevenue: 4600, orders: 34 },
  ],
  store: [
    { label: "จ.", fullLabel: "วันจันทร์", revenue: 1400, prevRevenue: 1300, orders: 9 },
    { label: "อ.", fullLabel: "วันอังคาร", revenue: 1600, prevRevenue: 1400, orders: 11 },
    { label: "พ.", fullLabel: "วันพุธ", revenue: 1700, prevRevenue: 1500, orders: 12 },
    { label: "พฤ.", fullLabel: "วันพฤหัส", revenue: 1800, prevRevenue: 1650, orders: 12 },
    { label: "ศ.", fullLabel: "วันศุกร์", revenue: 2300, prevRevenue: 2000, orders: 16 },
    { label: "ส.", fullLabel: "วันเสาร์", revenue: 2700, prevRevenue: 2300, orders: 18 },
    { label: "อา.", fullLabel: "วันอาทิตย์", revenue: 2500, prevRevenue: 2200, orders: 17 },
  ],
};

const SEED_HEAT: number[][] = [
  [8, 7, 9, 10, 16, 22, 19],
  [3, 4, 4, 5, 6, 9, 8],
  [7, 8, 9, 10, 13, 17, 15],
  [14, 16, 17, 19, 28, 34, 29],
];

const PALETTE_TOKENS: Record<
  CorbelPalette,
  Record<
    CorbelTheme,
    {
      bg: string;
      card: string;
      muted: string;
      fg: string;
      sub: string;
      border: string;
      accent: string;
      accentFg: string;
      accentSoft: string;
      barIdle: string;
    }
  >
> = {
  sage: {
    dark: {
      bg: "#090e0c",
      card: "#101714",
      muted: "#16201c",
      fg: "#eef3f0",
      sub: "#8fa399",
      border: "rgba(255, 255, 255, 0.08)",
      accent: "#10b981",
      accentFg: "#04130d",
      accentSoft: "rgba(16, 185, 129, 0.14)",
      barIdle: "rgba(16, 185, 129, 0.22)",
    },
    light: {
      bg: "#f6f8f7",
      card: "#ffffff",
      muted: "#eef2f0",
      fg: "#111915",
      sub: "#5c6f65",
      border: "rgba(17, 25, 21, 0.08)",
      accent: "#059669",
      accentFg: "#ffffff",
      accentSoft: "rgba(5, 150, 105, 0.1)",
      barIdle: "rgba(5, 150, 105, 0.18)",
    },
  },
  mono: {
    dark: {
      bg: "#0a0a0b",
      card: "#121214",
      muted: "#1a1a1e",
      fg: "#f4f4f5",
      sub: "#9ca3af",
      border: "rgba(255, 255, 255, 0.08)",
      accent: "#f4f4f5",
      accentFg: "#09090b",
      accentSoft: "rgba(244, 244, 245, 0.12)",
      barIdle: "rgba(244, 244, 245, 0.18)",
    },
    light: {
      bg: "#f7f7f8",
      card: "#ffffff",
      muted: "#f0f0f2",
      fg: "#111113",
      sub: "#6b7280",
      border: "rgba(17, 17, 19, 0.08)",
      accent: "#18181b",
      accentFg: "#ffffff",
      accentSoft: "rgba(24, 24, 27, 0.08)",
      barIdle: "rgba(24, 24, 27, 0.14)",
    },
  },
  ocean: {
    dark: {
      bg: "#0a1017",
      card: "#101822",
      muted: "#172230",
      fg: "#edf2f7",
      sub: "#8ea0b5",
      border: "rgba(255, 255, 255, 0.08)",
      accent: "#38bdf8",
      accentFg: "#06131d",
      accentSoft: "rgba(56, 189, 248, 0.14)",
      barIdle: "rgba(56, 189, 248, 0.22)",
    },
    light: {
      bg: "#f5f8fb",
      card: "#ffffff",
      muted: "#ebf1f6",
      fg: "#0f172a",
      sub: "#64748b",
      border: "rgba(15, 23, 42, 0.08)",
      accent: "#0284c7",
      accentFg: "#ffffff",
      accentSoft: "rgba(2, 132, 199, 0.1)",
      barIdle: "rgba(2, 132, 199, 0.18)",
    },
  },
  pastel: {
    dark: {
      bg: "#100e14",
      card: "#17141d",
      muted: "#211d29",
      fg: "#f4f1f8",
      sub: "#a39bb0",
      border: "rgba(255, 255, 255, 0.08)",
      accent: "#eab308",
      accentFg: "#171203",
      accentSoft: "rgba(234, 179, 8, 0.15)",
      barIdle: "rgba(234, 179, 8, 0.22)",
    },
    light: {
      bg: "#faf8f6",
      card: "#ffffff",
      muted: "#f3efe9",
      fg: "#1c1917",
      sub: "#78716c",
      border: "rgba(28, 25, 23, 0.08)",
      accent: "#d97706",
      accentFg: "#ffffff",
      accentSoft: "rgba(217, 119, 6, 0.1)",
      barIdle: "rgba(217, 119, 6, 0.18)",
    },
  },
  fintech: {
    dark: {
      bg: "#0D1117",
      card: "#161B26",
      muted: "#1F2636",
      fg: "#F8FAFC",
      sub: "#94A3B8",
      border: "#252C3D",
      accent: "#2D5BFF",
      accentFg: "#FFFFFF",
      accentSoft: "rgba(45, 91, 255, 0.16)",
      barIdle: "rgba(45, 91, 255, 0.24)",
    },
    light: {
      bg: "#F5F7FB",
      card: "#FFFFFF",
      muted: "#EEF2F7",
      fg: "#0A1A36",
      sub: "#5B677D",
      border: "#E2E8F0",
      accent: "#2A67E8",
      accentFg: "#FFFFFF",
      accentSoft: "rgba(42, 103, 232, 0.12)",
      barIdle: "rgba(42, 103, 232, 0.2)",
    },
  },
};

function initialsOf(name: string) {
  return (
    name
      .replace(/&/g, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join("") || "JG"
  );
}

function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
}) {
  const reduced = useReducedMotion();
  const mv = useMotionValue(value);
  const [display, setDisplay] = useState(() => Math.round(value).toLocaleString("th-TH"));

  useEffect(() => {
    if (reduced) {
      mv.set(value);
      setDisplay(Math.round(value).toLocaleString("th-TH"));
      return;
    }
    const controls = animate(mv, value, {
      duration: 0.55,
      ease: EXPO,
      onUpdate: (latest) => {
        setDisplay(Math.round(latest).toLocaleString("th-TH"));
      },
    });
    return () => controls.stop();
  }, [mv, reduced, value]);

  return (
    <span>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

function CorbelGauge({ score, accent, track }: { score: number; accent: string; track: string }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 46;
  const c = Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;

  return (
    <div className="relative flex flex-col items-center justify-center pt-1">
      <svg viewBox="0 0 120 70" className="h-24 w-40 overflow-visible" aria-hidden="true">
        <path
          d="M 14 60 A 46 46 0 0 1 106 60"
          fill="none"
          stroke={track}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <motion.path
          d="M 14 60 A 46 46 0 0 1 106 60"
          fill="none"
          stroke={accent}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.75, ease: EXPO }}
        />
      </svg>
      <div className="-mt-9 text-center">
        <p className="font-mono text-2xl font-bold tracking-tight">
          <AnimatedNumber value={clamped} suffix="%" />
        </p>
        <p className="text-[11px] opacity-65">อัตราปิดบิลสำเร็จ</p>
      </div>
    </div>
  );
}

function CorbelDonut({
  parts,
  accent,
}: {
  parts: { label: string; value: number }[];
  accent: string;
}) {
  const total = Math.max(
    1,
    parts.reduce((s, p) => s + p.value, 0),
  );
  const r = 34;
  const c = 2 * Math.PI * r;
  const shades = [
    accent,
    "rgba(56, 189, 248, 0.85)",
    "rgba(251, 191, 36, 0.85)",
    "rgba(167, 139, 250, 0.85)",
  ];
  let acc = 0;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 88 88" className="size-22 shrink-0 -rotate-90" aria-hidden="true">
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeWidth="10"
        />
        {parts.map((p, idx) => {
          const len = (p.value / total) * c;
          const offset = -acc;
          acc += len;
          return (
            <circle
              key={p.label}
              cx="44"
              cy="44"
              r={r}
              fill="none"
              stroke={shades[idx % shades.length]}
              strokeWidth="10"
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="grid min-w-0 flex-1 gap-1.5">
        {parts.map((p, idx) => {
          const share = Math.round((p.value / total) * 100);
          return (
            <div key={p.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-2 truncate">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: shades[idx % shades.length] }}
                />
                <span className="truncate font-medium">{p.label}</span>
              </span>
              <span className="shrink-0 font-mono font-semibold opacity-75">{share}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CorbelSalesDashboard({
  storeName = "JAGUAR SPK",
  ownerName = "Owner",
  palette: initialPalette = "sage",
  theme: initialTheme = "dark",
  onThemeChange,
  liveShop,
  embedded = false,
  className = "",
}: CorbelDashboardProps) {
  const uid = useId();
  const [palette, setPalette] = useState<CorbelPalette>(initialPalette);
  const [internalTheme, setInternalTheme] = useState<CorbelTheme>(initialTheme);
  const [scope, setScope] = useState<CorbelScope>("all");
  const [activeTab, setActiveTab] = useState<"dashboard" | "orders">("dashboard");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [orderQuery, setOrderQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<CorbelLiveOrder | null>(null);

  useEffect(() => {
    setInternalTheme(initialTheme);
  }, [initialTheme]);

  const theme = internalTheme;
  const tok = PALETTE_TOKENS[palette][theme];
  const currency = liveShop?.currencySymbol ?? "฿";

  // Derive scoped metrics cleanly from liveShop (when mounted in /staff) or Corbel seed data
  const scoped = useMemo(() => {
    if (!liveShop) {
      const bars = SEED_BARS[scope];
      const weekRev = bars.reduce((s, b) => s + b.revenue, 0);
      const todayRev = bars[bars.length - 1]?.revenue ?? 0;
      const delivered = bars.reduce((s, b) => s + b.orders, 0);
      return {
        todayRev,
        weekRev,
        delivered,
        activeOrders: 2,
        completionPct: scope === "online" ? 94 : scope === "store" ? 98 : 96,
        totalMembers: 128,
        todayStamps: 19,
        avgBill: delivered > 0 ? Math.round(weekRev / delivered) : 165,
        bars,
        heat: SEED_HEAT,
        split: [
          { label: "น้ำสมุนไพร 1L", value: 54 },
          { label: "ดอกคัดเกรด", value: 31 },
          { label: "มิกเซอร์ & บุหรี่", value: 15 },
        ],
        orders: [] as CorbelLiveOrder[],
      };
    }

    const allOrders = liveShop.recentOrders ?? [];
    const filteredOrders =
      scope === "all" ? allOrders : allOrders.filter((o) => o.channel === scope);
    const ratio =
      scope === "all"
        ? 1
        : allOrders.length > 0
          ? Math.max(0.15, filteredOrders.length / allOrders.length)
          : scope === "online"
            ? 0.65
            : 0.35;

    const bars =
      liveShop.bars.length > 0
        ? liveShop.bars.map((b) => ({
            ...b,
            revenue: scope === "all" ? b.revenue : Math.round(b.revenue * ratio),
            orders: scope === "all" ? b.orders : Math.max(0, Math.round(b.orders * ratio)),
          }))
        : SEED_BARS[scope];

    return {
      todayRev: scope === "all" ? liveShop.todayRevenue : Math.round(liveShop.todayRevenue * ratio),
      weekRev: scope === "all" ? liveShop.weekRevenue : Math.round(liveShop.weekRevenue * ratio),
      delivered:
        scope === "all" ? liveShop.todayDelivered : Math.round(liveShop.todayDelivered * ratio),
      activeOrders: liveShop.activeOrders,
      completionPct: liveShop.completionPct,
      totalMembers: liveShop.totalMembers,
      todayStamps: liveShop.todayStamps,
      avgBill: liveShop.avgBill,
      bars,
      heat: liveShop.heatGrid ?? SEED_HEAT,
      split:
        liveShop.categorySplit && liveShop.categorySplit.length > 0
          ? liveShop.categorySplit
          : [
              { label: "น้ำสมุนไพร 1L", value: 52 },
              { label: "ดอกคัดเกรด", value: 34 },
              { label: "มิกเซอร์ & เสริม", value: 14 },
            ],
      orders: filteredOrders,
    };
  }, [liveShop, scope]);

  const maxBarRev = useMemo(
    () => Math.max(100, ...scoped.bars.map((b) => Math.max(b.revenue, b.orders * 80))),
    [scoped.bars],
  );
  const activeBar = hoverIdx !== null ? scoped.bars[hoverIdx] : scoped.bars[scoped.bars.length - 1];
  const maxHeat = useMemo(() => Math.max(1, ...scoped.heat.flat()), [scoped.heat]);

  const visibleOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    if (!q) return scoped.orders;
    return scoped.orders.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        o.area.toLowerCase().includes(q) ||
        o.itemsSummary.toLowerCase().includes(q),
    );
  }, [orderQuery, scoped.orders]);

  const rootVars = {
    "--cb-bg": tok.bg,
    "--cb-card": tok.card,
    "--cb-muted": tok.muted,
    "--cb-fg": tok.fg,
    "--cb-sub": tok.sub,
    "--cb-border": tok.border,
    "--cb-accent": tok.accent,
    "--cb-accent-fg": tok.accentFg,
    "--cb-accent-soft": tok.accentSoft,
  } as CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-palette={palette}
        data-theme={theme}
        style={rootVars}
        className={`rounded-3xl text-[var(--cb-fg)] transition-colors ${
          embedded ? "" : "min-h-[80vh] bg-[var(--cb-bg)] p-4 sm:p-6"
        } ${className}`}
      >
        {/* Standalone Top Header (hidden when embedded in StaffLayout) */}
        {!embedded && (
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="grid size-9 place-items-center rounded-xl text-xs font-bold"
                style={{ background: tok.accent, color: tok.accentFg }}
              >
                {initialsOf(storeName)}
              </span>
              <div>
                <p className="text-sm font-semibold tracking-tight">{storeName}</p>
                <p className="text-xs text-[var(--cb-sub)]">Corbel Sales Analytics</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-full border border-[var(--cb-border)] bg-[var(--cb-card)] p-1">
              {(["dashboard", "orders"] as const).map((t) => {
                const on = activeTab === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveTab(t)}
                    className="relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition"
                    style={{ color: on ? tok.accentFg : tok.sub }}
                  >
                    {on && (
                      <motion.span
                        layoutId={`${uid}-top-tab`}
                        transition={{ duration: 0.3, ease: EXPO }}
                        className="absolute inset-0 rounded-full"
                        style={{ background: tok.accent }}
                      />
                    )}
                    <span className="relative z-10">
                      {t === "dashboard" ? "ภาพรวม" : "ออเดอร์"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="สลับโหมดสว่าง/มืด"
                onClick={() => {
                  const next = theme === "dark" ? "light" : "dark";
                  setInternalTheme(next);
                  onThemeChange?.(next);
                }}
                className="grid size-9 place-items-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-card)] text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
              >
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <span className="grid size-9 place-items-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-muted)] text-xs font-semibold">
                {initialsOf(ownerName)}
              </span>
            </div>
          </header>
        )}

        {/* Calm Corbel Toolbar: Scope Segmented Control + Palette Dots + Quick Export/POS */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight sm:text-xl">
              ภาพรวมยอดขาย
            </h1>
            <p className="text-xs text-[var(--cb-sub)]">
              สรุปยอดขายสด บิลเดลิเวอรี่ และพฤติกรรมลูกค้ารายชั่วโมง
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Segmented Pills */}
            <div
              role="tablist"
              aria-label="ช่องทางการขาย"
              className="inline-flex items-center rounded-full border border-[var(--cb-border)] bg-[var(--cb-card)] p-1"
            >
              {SCOPES.map((s) => {
                const on = scope === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => {
                      playSfx("filter");
                      setScope(s.id);
                    }}
                    className="relative min-h-[34px] rounded-full px-3 text-xs font-semibold transition"
                    style={{ color: on ? tok.accentFg : tok.sub }}
                  >
                    {on && (
                      <motion.span
                        layoutId={`${uid}-scope-pill`}
                        transition={{ duration: 0.28, ease: EXPO }}
                        className="absolute inset-0 rounded-full"
                        style={{ background: tok.accent }}
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <BadgeIcon name={s.icon} size="xs" />
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Minimal Palette Switcher (standalone only — /staff colours come from the eye templates) */}
            {!embedded && (
              <div
                aria-label="โทนสีแดชบอร์ด"
                className="hidden items-center gap-1.5 rounded-full border border-[var(--cb-border)] bg-[var(--cb-card)] px-2.5 py-1.5 sm:inline-flex"
              >
                <Palette size={13} className="text-[var(--cb-sub)]" />
                {(
                  [
                    { id: "sage", dot: "#10b981", label: "มรกต" },
                    { id: "mono", dot: "#a1a1aa", label: "มินิมอล" },
                    { id: "ocean", dot: "#38bdf8", label: "โอเชียน" },
                    { id: "pastel", dot: "#eab308", label: "อำพัน" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={`โทน ${p.label}`}
                    aria-label={`โทน ${p.label}`}
                    onClick={() => setPalette(p.id)}
                    className={`size-4 rounded-full transition ${
                      palette === p.id
                        ? "scale-110 ring-2 ring-[var(--cb-fg)] ring-offset-1 ring-offset-[var(--cb-card)]"
                        : "opacity-60 hover:opacity-100"
                    }`}
                    style={{ background: p.dot }}
                  />
                ))}
              </div>
            )}

            {liveShop?.onExportCsv && (
              <button
                type="button"
                id="dash-export-csv"
                onClick={liveShop.onExportCsv}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--cb-border)] bg-[var(--cb-card)] px-3.5 text-xs font-semibold text-[var(--cb-fg)] transition hover:bg-[var(--cb-muted)]"
              >
                <Download size={13} /> CSV
              </button>
            )}
          </div>
        </div>

        {activeTab === "dashboard" ? (
          <div className="grid gap-4">
            {/* 1. Calm 4-Column KPI Strip (Generous Whitespace, Zero Rainbow Noise) */}
            {/* Embedded in /staff the executive KPI row already shows these numbers */}
            {!embedded && (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" id="owner-bento-grid">
                {/* KPI 1: Today Revenue */}
                <div
                  id="bento-hero-revenue"
                  className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--cb-sub)]">ยอดขายวันนี้</span>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        onClick={() => liveShop.onQuickAction?.("ledger")}
                        className="-my-1.5 -mr-2 inline-flex min-h-[32px] min-w-[36px] items-center justify-center gap-0.5 rounded-full px-2.5 text-[11px] font-semibold text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
                      >
                        บัญชี <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                  <p
                    id="dash-revenue-today"
                    className="mt-3 font-mono text-2xl font-bold tracking-tight sm:text-3xl"
                  >
                    <AnimatedNumber value={scoped.todayRev} prefix={currency} />
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--cb-border)] pt-2.5 text-[11px] text-[var(--cb-sub)]">
                    <span>รวม 7 วัน</span>
                    <span className="font-mono font-semibold text-[var(--cb-fg)]">
                      {currency}
                      {scoped.weekRev.toLocaleString("th-TH")}
                    </span>
                  </div>
                </div>

                {/* KPI 2: Orders Delivered */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--cb-sub)]">
                      บิลสำเร็จวันนี้
                    </span>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        onClick={() => liveShop.onQuickAction?.("orders")}
                        className="-my-1.5 -mr-2 inline-flex min-h-[32px] min-w-[36px] items-center justify-center gap-0.5 rounded-full px-2.5 text-[11px] font-semibold text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
                      >
                        ดูบิล <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                    <AnimatedNumber value={scoped.delivered} />
                    <span className="ml-1.5 font-sans text-xs font-normal text-[var(--cb-sub)]">
                      บิล
                    </span>
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--cb-border)] pt-2.5 text-[11px] text-[var(--cb-sub)]">
                    <span>รอจัดส่ง {scoped.activeOrders} บิล</span>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono font-semibold"
                      style={{ background: tok.accentSoft, color: tok.accent }}
                    >
                      {scoped.completionPct}%
                    </span>
                  </div>
                </div>

                {/* KPI 3: Loyalty Members */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--cb-sub)]">สมาชิกสะสมแต้ม</span>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        onClick={() => liveShop.onQuickAction?.("stamp")}
                        className="-my-1.5 -mr-2 inline-flex min-h-[32px] min-w-[36px] items-center justify-center gap-0.5 rounded-full px-2.5 text-[11px] font-semibold text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
                      >
                        ตอกบัตร <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                    <AnimatedNumber value={scoped.totalMembers} />
                    <span className="ml-1.5 font-sans text-xs font-normal text-[var(--cb-sub)]">
                      คน
                    </span>
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-[var(--cb-border)] pt-2.5 text-[11px] text-[var(--cb-sub)]">
                    <span>ปั๊มแต้มวันนี้ +{scoped.todayStamps}</span>
                    <span
                      id="dash-stamps-today"
                      className="font-mono font-semibold text-[var(--cb-fg)]"
                    >
                      แลกฟรี {liveShop?.todayRedeems ?? 0}
                    </span>
                  </div>
                </div>

                {/* KPI 4: Average Order Value + Quick POS */}
                <div className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--cb-sub)]">เฉลี่ยต่อบิล</span>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        id="dash-goto-vault"
                        onClick={() => liveShop.onQuickAction?.("vault")}
                        className="-my-1.5 -mr-2 inline-flex min-h-[32px] min-w-[36px] items-center justify-center gap-0.5 rounded-full px-2.5 text-[11px] font-semibold text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
                      >
                        ตู้เซฟ <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                  <p className="mt-3 font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                    <AnimatedNumber value={scoped.avgBill} prefix={currency} />
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-[var(--cb-border)] pt-2.5 text-[11px]">
                    <span className="truncate text-[var(--cb-sub)]">บิลด่วน</span>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        id="owner-quick-pos"
                        onClick={() => liveShop.onQuickAction?.("pos")}
                        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[11px] font-bold transition active:scale-95"
                        style={{ background: tok.accent, color: tok.accentFg }}
                      >
                        <Plus size={12} /> ขาย POS
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. Main Analytics Row: 7-Day Bar Chart with Travelling Lens (8 cols) + Sales Gauge & Split Donut (4 cols) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Bar Chart Card */}
              <section className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5 lg:col-span-8">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">แนวโน้มยอดขาย 7 วันล่าสุด</h2>
                    <p className="mt-0.5 text-xs text-[var(--cb-sub)]">
                      {activeBar
                        ? `${activeBar.fullLabel} · ${currency}${activeBar.revenue.toLocaleString("th-TH")} (${activeBar.orders} บิล)`
                        : "เลื่อนหรือแตะแท่งกราฟเพื่อดูรายละเอียด"}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-1 font-mono text-xs font-semibold"
                    style={{ background: tok.accentSoft, color: tok.accent }}
                  >
                    รวม {currency}
                    {scoped.weekRev.toLocaleString("th-TH")}
                  </span>
                </div>

                {/* Travelling Lens Bar Area */}
                <div
                  className="my-6 grid h-48 grid-cols-7 items-end gap-2 sm:gap-3"
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  {scoped.bars.map((bar, idx) => {
                    const val = bar.revenue > 0 ? bar.revenue : bar.orders * 80;
                    const heightPct =
                      val > 0 ? Math.max(12, Math.round((val / maxBarRev) * 100)) : 5;
                    const isFocused =
                      hoverIdx !== null ? hoverIdx === idx : idx === scoped.bars.length - 1;

                    return (
                      <button
                        key={`${bar.fullLabel}-${idx}`}
                        type="button"
                        onMouseEnter={() => setHoverIdx(idx)}
                        onFocus={() => setHoverIdx(idx)}
                        onClick={() => setHoverIdx(idx)}
                        className="group relative flex h-full flex-col items-center justify-end gap-2 rounded-xl px-1 py-1.5 focus:outline-none"
                      >
                        {isFocused && (
                          <motion.span
                            layoutId={`${uid}-bar-lens`}
                            transition={{ duration: 0.25, ease: EXPO }}
                            className="pointer-events-none absolute inset-0 rounded-xl border border-[var(--cb-border)] bg-[var(--cb-muted)]/60"
                          />
                        )}
                        <span
                          className={`relative z-10 font-mono text-[10px] font-semibold transition ${
                            isFocused ? "opacity-100" : "opacity-55"
                          }`}
                        >
                          {bar.revenue > 0
                            ? `${currency}${bar.revenue.toLocaleString("th-TH")}`
                            : "–"}
                        </span>
                        <div className="relative z-10 flex h-32 w-full max-w-[34px] items-end overflow-hidden rounded-lg bg-[var(--cb-muted)]">
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${heightPct}%` }}
                            transition={{ duration: 0.5, ease: EXPO }}
                            className="w-full rounded-lg transition-colors"
                            style={{
                              background: isFocused ? tok.accent : tok.barIdle,
                            }}
                          />
                        </div>
                        <span
                          className={`relative z-10 text-xs font-medium ${
                            isFocused ? "font-bold text-[var(--cb-fg)]" : "text-[var(--cb-sub)]"
                          }`}
                        >
                          {bar.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-[var(--cb-border)] pt-3.5 text-xs">
                  <div>
                    <p className="text-[var(--cb-sub)]">ยอดรวมสัปดาห์</p>
                    <p className="mt-0.5 font-mono text-sm font-bold">
                      {currency}
                      {scoped.weekRev.toLocaleString("th-TH")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--cb-sub)]">ยอดวันนี้</p>
                    <p className="mt-0.5 font-mono text-sm font-bold" style={{ color: tok.accent }}>
                      +{currency}
                      {scoped.todayRev.toLocaleString("th-TH")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--cb-sub)]">เฉลี่ยต่อวัน</p>
                    <p className="mt-0.5 font-mono text-sm font-bold">
                      {currency}
                      {Math.round(scoped.weekRev / Math.max(1, scoped.bars.length)).toLocaleString(
                        "th-TH",
                      )}
                    </p>
                  </div>
                </div>
              </section>

              {/* Right Stack: Gauge + Category Split Donut */}
              <div className="grid gap-4 lg:col-span-4">
                <section className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">ประสิทธิภาพการจัดส่ง</h2>
                    <span className="text-xs text-[var(--cb-sub)]">24 ชม.</span>
                  </div>
                  <CorbelGauge score={scoped.completionPct} accent={tok.accent} track={tok.muted} />
                </section>

                <section className="flex flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold">สัดส่วนยอดขายตามหมวด</h2>
                    {liveShop?.onQuickAction && (
                      <button
                        type="button"
                        onClick={() => {
                          playNavSfx("menu");
                          liveShop.onQuickAction?.("menu");
                        }}
                        className="-my-1.5 -mr-2 inline-flex min-h-[32px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-[var(--cb-sub)] hover:text-[var(--cb-fg)]"
                      >
                        <BadgeIcon name="ui-menu" size="xs" />
                        เมนู
                      </button>
                    )}
                  </div>
                  <CorbelDonut parts={scoped.split} accent={tok.accent} />
                </section>
              </div>
            </div>

            {/* 3. Calm Corbel Daypart Heatmap (6 cols) + Clean Top Products List (6 cols) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Daypart Visits / Peak Orders Heatmap */}
              <section className="rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5 lg:col-span-7">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">ความหนาแน่นออเดอร์ตามช่วงเวลา</h2>
                    <p className="text-xs text-[var(--cb-sub)]">
                      เปรียบเทียบ 4 ช่วงเวลากะดึก–กลางวัน ตลอด 7 วัน
                    </p>
                  </div>
                  <Clock size={15} className="text-[var(--cb-sub)]" />
                </div>

                <div className="overflow-x-auto">
                  <div className="min-w-[320px]">
                    <div className="mb-2 grid grid-cols-[88px_repeat(7,1fr)] gap-1.5 text-center text-[11px] font-medium text-[var(--cb-sub)]">
                      <span className="text-left">ช่วงเวลา</span>
                      {DAYS_TH.map((d) => (
                        <span key={d}>{d}</span>
                      ))}
                    </div>
                    <div className="grid gap-1.5">
                      {DAYPARTS_TH.map((part, rIdx) => (
                        <div
                          key={part}
                          className="grid grid-cols-[88px_repeat(7,1fr)] items-center gap-1.5"
                        >
                          <span className="font-mono text-[10px] text-[var(--cb-sub)]">{part}</span>
                          {DAYS_TH.map((d, cIdx) => {
                            const count = scoped.heat[rIdx]?.[cIdx] ?? 0;
                            const alpha = count === 0 ? 0.05 : 0.16 + (count / maxHeat) * 0.78;
                            return (
                              <div
                                key={`${part}-${d}`}
                                title={`${d} ${part}: ${count} รายการ`}
                                className="flex h-8 items-center justify-center rounded-lg font-mono text-[10px] font-semibold transition"
                                style={{
                                  background:
                                    count === 0
                                      ? tok.muted
                                      : `color-mix(in srgb, ${tok.accent} ${Math.round(alpha * 100)}%, transparent)`,
                                  color: alpha > 0.62 ? tok.accentFg : tok.fg,
                                }}
                              >
                                {count > 0 ? count : "·"}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* Top Best-Selling Items */}
              <section className="rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5 lg:col-span-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold">สินค้าขายดีสูงสุด</h2>
                    <p className="text-xs text-[var(--cb-sub)]">จัดอันดับตามจำนวนขายจริง</p>
                  </div>
                  <Package size={15} className="text-[var(--cb-sub)]" />
                </div>

                <ul className="divide-y divide-[var(--cb-border)]">
                  {(liveShop?.topProducts ?? []).slice(0, 5).map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-4 shrink-0 font-mono text-xs font-semibold text-[var(--cb-sub)]">
                          {idx + 1}
                        </span>
                        {item.image && (
                          <img
                            src={item.image}
                            alt=""
                            width={36}
                            height={36}
                            loading="lazy"
                            decoding="async"
                            className="size-9 shrink-0 rounded-lg border border-[var(--cb-border)] bg-[var(--cb-muted)] object-contain p-0.5"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{item.name}</p>
                          <p className="text-[11px] text-[var(--cb-sub)]">
                            {item.catLabel} · {currency}
                            {item.price}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--cb-muted)] px-2.5 py-1 font-mono text-[11px] font-semibold">
                        {item.soldCount > 0 ? `${item.soldCount} ชิ้น` : "ขายดี"}
                      </span>
                    </li>
                  ))}
                  {(!liveShop?.topProducts || liveShop.topProducts.length === 0) && (
                    <li className="py-6 text-center text-xs text-[var(--cb-sub)]">
                      พร้อมบันทึกสถิติสินค้าขายดีอัตโนมัติเมื่อเปิดบิล
                    </li>
                  )}
                </ul>
              </section>
            </div>

            {liveShop?.footerSlot}
          </div>
        ) : (
          /* Standalone Orders Queue View */
          <section className="rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingCart size={16} className="text-[var(--cb-sub)]" />
                <h2 className="text-sm font-semibold">คิวออเดอร์ล่าสุด</h2>
              </div>
              <div className="relative w-full max-w-xs">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--cb-sub)]"
                />
                <input
                  type="search"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="ค้นหารหัสบิล หรือโซนจัดส่ง..."
                  className="h-9 w-full rounded-full border border-[var(--cb-border)] bg-[var(--cb-muted)] pl-8 pr-3 text-xs focus:outline-none"
                />
              </div>
            </div>

            {visibleOrders.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--cb-sub)]">
                ไม่มีรายการออเดอร์ในตัวกรองนี้
              </p>
            ) : (
              <ul className="divide-y divide-[var(--cb-border)]">
                {visibleOrders.map((o) => {
                  const statusSrc =
                    o.status === "received"
                      ? "/brand/pos-ui/status-received.png"
                      : o.status === "delivering"
                        ? "/brand/pos-ui/status-delivering.png"
                        : "/brand/pos-ui/status-completed.png";
                  return (
                    <li key={o.orderCode}>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-85"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold">
                            {o.orderCode} · {o.area}
                          </p>
                          <p className="truncate text-[11px] text-[var(--cb-sub)]">
                            {o.itemsSummary}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <img
                            src={statusSrc}
                            alt={o.status}
                            height={20}
                            decoding="async"
                            className="h-5 w-auto shrink-0 select-none object-contain"
                          />
                          <span className="font-mono text-xs font-bold tabular-nums">
                            {currency}
                            {o.total.toLocaleString("th-TH")}
                          </span>
                          <ArrowRight size={13} className="text-[var(--cb-sub)]" />
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Order Fulfilment Sheet */}
        <AnimatePresence>
          {selectedOrder && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="fixed inset-0 z-50 flex justify-end bg-black/50 p-3 backdrop-blur-xs"
            >
              <motion.div
                initial={{ x: 40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: 40, opacity: 0 }}
                transition={{ duration: 0.25, ease: EXPO }}
                onClick={(e) => e.stopPropagation()}
                className="flex h-full w-full max-w-sm flex-col justify-between rounded-2xl border border-[var(--cb-border)] bg-[var(--cb-card)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold">{selectedOrder.orderCode}</span>
                      <img
                        src={
                          selectedOrder.status === "received"
                            ? "/brand/pos-ui/status-received.png"
                            : selectedOrder.status === "delivering"
                              ? "/brand/pos-ui/status-delivering.png"
                              : "/brand/pos-ui/status-completed.png"
                        }
                        alt={selectedOrder.status}
                        height={22}
                        decoding="async"
                        className="h-[22px] w-auto shrink-0 select-none object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="grid size-8 place-items-center rounded-full bg-[var(--cb-muted)]"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-[var(--cb-sub)]">{selectedOrder.area}</p>
                  <p className="mt-4 rounded-xl bg-[var(--cb-muted)] p-3 text-xs leading-relaxed">
                    {selectedOrder.itemsSummary}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--cb-border)] pt-3">
                  <span className="text-xs text-[var(--cb-sub)]">ยอดสุทธิ</span>
                  <span className="font-mono text-lg font-bold">
                    {currency}
                    {selectedOrder.total.toLocaleString("th-TH")}
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export { LayoutGrid, Store, Users, Check };
export default CorbelSalesDashboard;
