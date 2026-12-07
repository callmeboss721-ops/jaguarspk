import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Crown,
  LayoutDashboard,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/lib/staff-views";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type StaffNavGroup = "front" | "stock" | "finance";

export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  hint: string;
  drawerHint?: string;
  img: string;
  group: StaffNavGroup;
  /** Color psychology active pill & subheader aura */
  activeCls: string;
  dotCls: string;
  auraLight: string;
  auraDark: string;
}

export const STAFF_NAV_GROUPS: {
  id: StaffNavGroup;
  label: string;
  dotCls: string;
}[] = [
  { id: "front", label: "ขายหน้าร้าน", dotCls: "bg-emerald-500" },
  { id: "stock", label: "สินค้า & คลัง", dotCls: "bg-sky-500" },
  { id: "finance", label: "การเงิน & ระบบ", dotCls: "bg-amber-500" },
];

/**
 * Consolidated 7-Workspace Backoffice Navigation:
 * 1. pos      - ขายหน้าร้าน POS
 * 2. orders   - รายการออเดอร์
 * 3. stamp    - สมาชิก & ตอกบัตร
 * 4. dash     - ภาพรวม & วิเคราะห์
 * 5. stock    - สินค้า & คลัง (sub-tabs: คลังสต๊อก | เมนู & ราคา)
 * 6. ledger   - การเงิน & ปิดกะ (sub-tabs: บัญชีรับ-จ่าย | ตู้เซฟโอนเก็บกำไร | สรุปปิดกะ)
 * 7. settings - ตั้งค่า & ระบบ (sub-tabs: ทั่วไป / โทนสี | บอท Telegram | บันทึกระบบ)
 */
export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    id: "pos",
    label: "ขายหน้าร้าน POS",
    short: "ขาย POS",
    hint: "คิดเงินด่วน ออกบิลหน้าร้าน และพิมพ์การ์ดสลิป VIP",
    img: "/brand/staff/nav-png/pos.png",
    group: "front",
    activeCls:
      "border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_4px_14px_rgb(5_150_105/0.38)]",
    dotCls: "bg-emerald-500",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-emerald-500/25 bg-gradient-to-r from-emerald-500/12 via-[#151f1a] to-teal-500/10",
  },
  {
    id: "orders",
    label: "รายการออเดอร์",
    short: "ออเดอร์",
    hint: "รับบิล จัดส่งเดลิเวอรี่ และแก้ไขสถานะออเดอร์สด",
    img: "/brand/staff/nav-png/orders.png",
    group: "front",
    activeCls:
      "border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_4px_14px_rgb(245_158_11/0.38)]",
    dotCls: "bg-amber-500",
    auraLight: "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60",
    auraDark: "border-amber-500/25 bg-gradient-to-r from-amber-500/12 via-[#151f1a] to-orange-500/10",
  },
  {
    id: "stamp",
    label: "สมาชิก & ตอกบัตร",
    short: "สมาชิก/แต้ม",
    hint: "ค้นหาสมาชิก 10 รายการต่อหน้า ตอกบัตร 10 แถม 1 และแก้ไขข้อมูลลูกค้า",
    img: "/brand/staff/nav-png/stamp.png",
    group: "front",
    activeCls:
      "border-fuchsia-600 bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white shadow-[0_4px_14px_rgb(192_38_211/0.35)]",
    dotCls: "bg-fuchsia-500",
    auraLight: "border-fuchsia-200/80 bg-gradient-to-r from-fuchsia-50/90 via-white to-pink-50/60",
    auraDark: "border-fuchsia-500/25 bg-gradient-to-r from-fuchsia-500/12 via-[#151f1a] to-pink-500/10",
  },
  {
    id: "dash",
    label: "ภาพรวม & วิเคราะห์",
    short: "ภาพรวม",
    hint: "ยอดขาย เรดาร์ลูกค้าประจำ VIP และช่วงเวลาทอง 7×24",
    img: "/brand/staff/nav-png/dash.png",
    group: "finance",
    activeCls:
      "border-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_4px_14px_rgb(79_70_229/0.35)]",
    dotCls: "bg-indigo-500",
    auraLight: "border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-violet-50/60",
    auraDark: "border-indigo-500/25 bg-gradient-to-r from-indigo-500/12 via-[#151f1a] to-violet-500/10",
  },
  {
    id: "stock",
    label: "สินค้า & คลัง",
    short: "สินค้า/คลัง",
    hint: "นับสต๊อก รับของเข้า จัดการเมนูและราคาหน้าร้าน",
    img: "/brand/staff/nav-png/stock.png",
    group: "stock",
    activeCls:
      "border-sky-600 bg-gradient-to-r from-sky-600 to-cyan-600 text-white shadow-[0_4px_14px_rgb(2_132_199/0.35)]",
    dotCls: "bg-sky-500",
    auraLight: "border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/60",
    auraDark: "border-sky-500/25 bg-gradient-to-r from-sky-500/12 via-[#151f1a] to-cyan-500/10",
  },
  {
    id: "ledger",
    label: "การเงิน & ปิดกะ",
    short: "การเงิน",
    hint: "บัญชีรับ-จ่าย ตู้เซฟโอนเก็บกำไร และใบสรุปปิดกะ VIP",
    drawerHint: "บัญชีรับ-จ่าย · ตู้เซฟ · สรุปปิดกะ",
    img: "/brand/staff/nav-png/ledger.png",
    group: "finance",
    activeCls:
      "border-blue-600 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-[0_4px_14px_rgb(37_99_235/0.35)]",
    dotCls: "bg-blue-500",
    auraLight: "border-blue-200/80 bg-gradient-to-r from-blue-50/90 via-white to-indigo-50/60",
    auraDark: "border-blue-500/25 bg-gradient-to-r from-blue-500/12 via-[#151f1a] to-indigo-500/10",
  },
  {
    id: "settings",
    label: "ตั้งค่า & ระบบ",
    short: "ตั้งค่า",
    hint: "โทนสี เสียงแจ้งเตือน บอท Telegram และบันทึกระบบ",
    drawerHint: "โทนสี · บอท Telegram · บันทึกระบบ",
    img: "/brand/staff/nav-png/settings.png",
    group: "finance",
    activeCls: "border-slate-700 bg-gradient-to-r from-slate-700 to-slate-900 text-white shadow-sm",
    dotCls: "bg-slate-400",
    auraLight: "border-slate-200/90 bg-gradient-to-r from-slate-100/90 via-white to-slate-50",
    auraDark: "border-white/15 bg-gradient-to-r from-white/8 via-[#151f1a] to-transparent",
  },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders"];

interface StaffLayoutProps {
  isOwner: boolean;
  activeView: OwnerView;
  onViewChange: (v: OwnerView) => void;
  staffName: string;
  shiftTime?: string;
  shiftRunning: boolean;
  onToggleShift?: () => void;
  search: string;
  onSearchChange: (v: string) => void;
  loading: boolean;
  onRefresh: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  activeOrders: OrderView[];
  todayRevenue?: number;
  todayStamps?: number;
  onLogout: () => void;
  topStrip?: ReactNode;
  children: ReactNode;
}

const PRIMARY_MOBILE_IDS: OwnerView[] = ["pos", "orders", "stamp", "dash", "stock"];
const PRIMARY_MOBILE_ITEMS: StaffNavItem[] = PRIMARY_MOBILE_IDS.map(
  (id) => STAFF_NAV_ITEMS.find((i) => i.id === id)!,
).filter(Boolean);
const SECONDARY_MOBILE_ITEMS: StaffNavItem[] = STAFF_NAV_ITEMS.filter(
  (i) => !PRIMARY_MOBILE_IDS.includes(i.id),
);

function ShiftClock({ running }: { running: boolean }) {
  const startRef = useRef<number>(Date.now());
  const [sec, setSec] = useState(0);

  useEffect(() => {
    if (!running || typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1536px)");
    let timer: number | null = null;

    const syncElapsed = () => {
      setSec(Math.max(0, Math.floor((Date.now() - startRef.current) / 1000)));
    };

    const updateTimer = () => {
      const shouldTick = mq.matches && document.visibilityState === "visible";
      if (shouldTick) {
        syncElapsed();
        if (timer === null) {
          timer = window.setInterval(syncElapsed, 1000);
        }
      } else if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    updateTimer();
    mq.addEventListener("change", updateTimer);
    document.addEventListener("visibilitychange", updateTimer);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      mq.removeEventListener("change", updateTimer);
      document.removeEventListener("visibilitychange", updateTimer);
    };
  }, [running]);

  const text = [sec / 3600, (sec % 3600) / 60, sec % 60]
    .map((v) => String(Math.floor(v)).padStart(2, "0"))
    .join(":");
  return <span className="font-mono font-bold text-emerald-600">{text}</span>;
}

export function StaffLayout({
  isOwner,
  activeView,
  onViewChange,
  staffName,
  shiftRunning,
  search,
  onSearchChange,
  loading,
  onRefresh,
  soundOn,
  onToggleSound,
  theme,
  onToggleTheme,
  activeOrders,
  onLogout,
  children,
}: StaffLayoutProps) {
  const currentItem = STAFF_NAV_ITEMS.find((i) => i.id === activeView) ?? STAFF_NAV_ITEMS[0];
  const showSearch = SHOW_SEARCH_VIEWS.includes(activeView);
  const isLight = theme === "light";
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isSecondaryActive = SECONDARY_MOBILE_ITEMS.some((i) => i.id === activeView);

  const handleSelectView = (id: OwnerView) => {
    unlockSfx();
    playSfx("tap");
    onViewChange(id);
  };

  // Keep the active pill visible in the tablet swipe row
  useEffect(() => {
    mobileNavRef.current
      ?.querySelector<HTMLElement>(`#staff-tab-${activeView}`)
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeView]);

  // Dismiss mobile header popover on Escape or outside pointerdown
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!headerMenuRef.current?.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileMenuOpen]);

  // Dismiss mobile "เพิ่มเติม" drawer on Escape
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  return (
    <div className="min-h-[86vh] min-w-0 overflow-x-clip">
      {/* Top Navigation Bar */}
      <header
        className={`sticky top-0 z-30 border-b px-2.5 py-1.5 sm:px-3 md:px-5 md:py-2.5 md:backdrop-blur-md ${
          isLight
            ? "border-slate-200/90 bg-white/97 text-slate-900 shadow-[0_2px_12px_rgb(15_23_42/0.04)]"
            : "border-[var(--fy-border)] bg-[#0b120e]/97 text-white"
        }`}
      >
        {/* Top Row: Brand Logo + Desktop Horizontal Pill Nav (strictly 7) + Right Action Cluster */}
        <div className="flex items-center justify-between gap-2">
          {/* Left: Store Link + Brand Identity */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2 xl:flex-none xl:shrink-0">
            <Link
              to="/"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
              }}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition no-underline md:min-h-9 md:min-w-9 ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              }`}
              aria-label="กลับหน้าร้าน"
              id="staff-back"
            >
              <ArrowLeft size={16} />
            </Link>
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <img
                src="/icons/icon-192.png"
                alt="JAGUAR SPK"
                width={56}
                height={56}
                decoding="async"
                className="size-7 shrink-0 rounded-xl border border-amber-400/80 object-cover shadow-sm sm:size-7.5"
              />
              <div className="flex min-w-0 flex-col items-start gap-0.5 leading-none sm:flex-row sm:items-center sm:gap-1.5">
                <span className="whitespace-nowrap font-display text-[13px] font-extrabold tracking-tight sm:text-sm">
                  JAGUAR{" "}
                  <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
                    POS
                  </span>
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isOwner
                      ? isLight
                        ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300"
                        : "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40"
                      : isLight
                        ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                        : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {isOwner ? <Crown size={10} /> : <ShieldCheck size={10} />}
                  {isOwner ? "เจ้าของ" : "พนักงาน"}
                </span>
              </div>
            </div>
          </div>

          {/* Center (Desktop xl+): Strictly 7 Canonical Workspaces */}
          <nav
            aria-label="เมนูหลักหลังบ้าน"
            className={`hidden min-w-0 items-center gap-1 overflow-x-auto rounded-2xl p-1 xl:flex ${
              isLight ? "bg-slate-100/90" : "bg-white/5"
            }`}
          >
            {STAFF_NAV_ITEMS.map((item) => {
              const on = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`staff-side-${item.id}`}
                  aria-current={on ? "page" : undefined}
                  onClick={() => handleSelectView(item.id)}
                  className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold whitespace-nowrap transition 2xl:px-3 ${
                    on
                      ? item.activeCls
                      : isLight
                        ? "text-slate-600 hover:bg-white hover:text-slate-900"
                        : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span
                    className={`inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                      on
                        ? "border-amber-300 bg-black/30 shadow-[0_0_8px_rgba(251,191,36,0.4)]"
                        : "border-amber-400/45 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
                    }`}
                  >
                    <img
                      src={item.img}
                      alt=""
                      aria-hidden="true"
                      width={36}
                      height={36}
                      decoding="async"
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <span>{item.short}</span>
                  {item.id === "orders" && activeOrders.length > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                        on ? "bg-white text-amber-700" : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Mobile (+ เปิดบิล & Popover) + Desktop Action Cluster */}
          <div ref={headerMenuRef} className="relative flex shrink-0 items-center gap-1.5 md:gap-1">
            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => handleSelectView("pos")}
                className="inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 sm:px-3 md:min-h-9 md:px-2.5 md:text-[11px]"
                id="header-quick-new-order"
              >
                <Plus size={14} /> เปิดบิล
              </button>
            )}

            {/* Mobile Popover Trigger (< md) */}
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setMobileMenuOpen((v) => !v);
              }}
              aria-label="เมนูเพิ่มเติม"
              aria-expanded={mobileMenuOpen}
              id="mobile-header-more"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition md:hidden ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/85 hover:bg-white/10"
              }`}
            >
              {mobileMenuOpen ? <X size={18} /> : <MoreHorizontal size={18} />}
            </button>

            {/* Mobile Header Popover Menu */}
            {mobileMenuOpen && (
              <div
                className={`absolute right-0 top-13 z-50 w-56 rounded-2xl border p-2 shadow-xl md:hidden ${
                  isLight ? "border-slate-200 bg-white text-slate-900" : "border-[var(--fy-border)] bg-[#151f1a] text-white"
                }`}
                id="mobile-header-popover"
              >
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    onRefresh();
                    setMobileMenuOpen(false);
                  }}
                  disabled={loading}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-bold hover:bg-emerald-500/10"
                >
                  <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
                  รีเฟรชข้อมูล
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    onToggleTheme();
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-bold hover:bg-emerald-500/10"
                >
                  {isLight ? <Moon size={15} /> : <Sun size={15} className="text-amber-300" />}
                  {isLight ? "สลับเป็นโหมดมืด" : "สลับเป็นโหมดสว่าง"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSound();
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-bold hover:bg-emerald-500/10"
                >
                  {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} className="opacity-50" />}
                  {soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                </button>
                <Link
                  to="/dashboard"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-bold no-underline hover:bg-emerald-500/10"
                >
                  <LayoutDashboard size={15} />
                  ศูนย์จัดการร้าน
                </Link>
                <div className="my-1 border-t border-[var(--fy-border)]" />
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-bold text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <LogOut size={15} />
                  ออกจากระบบ
                </button>
              </div>
            )}

            <Link
              to="/dashboard"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
              }}
              aria-label="ศูนย์จัดการร้าน"
              title="ศูนย์จัดการร้าน"
              className={`hidden size-9 items-center justify-center rounded-xl border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
              id="staff-admin-console"
            >
              <LayoutDashboard size={15} />
            </Link>

            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onToggleTheme();
              }}
              aria-label={isLight ? "สลับเป็นโหมดมืด" : "สลับเป็นโหมดสว่าง"}
              title={isLight ? "โหมดมืด" : "โหมดสว่าง"}
              className={`hidden size-9 items-center justify-center rounded-xl border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-amber-300 hover:bg-white/10"
              }`}
              id="owner-theme-toggle"
            >
              {isLight ? <Moon size={15} /> : <Sun size={15} />}
            </button>

            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onRefresh();
              }}
              disabled={loading}
              aria-label="รีเฟรชข้อมูล"
              className={`hidden size-9 items-center justify-center rounded-xl border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
              id="owner-refresh"
            >
              <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
              aria-pressed={soundOn}
              className={`hidden size-9 items-center justify-center rounded-xl border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
              id="owner-sound-toggle"
            >
              {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} className="opacity-45" />}
            </button>

            <div
              className={`hidden items-center gap-1 rounded-xl border px-2 py-1 text-[11px] 2xl:flex ${
                isLight ? "border-slate-200 bg-slate-50 text-slate-700" : "border-white/10 bg-white/5 text-white/80"
              }`}
            >
              <span className="max-w-[72px] truncate font-semibold">{staffName || "กะนี้"}</span>
              <ShiftClock running={shiftRunning} />
            </div>

            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onLogout();
              }}
              className={`hidden size-9 items-center justify-center rounded-xl border text-xs font-bold transition md:inline-flex md:w-auto md:gap-1 md:px-2.5 ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                  : "border-white/10 bg-white/5 text-white/85 hover:bg-rose-500/20 hover:text-rose-200"
              }`}
              id="staff-logout"
              aria-label="ออกจากระบบ"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">ออก</span>
            </button>
          </div>
        </div>

        {/* Tablet (md..lg): Strictly 7 Canonical Workspaces */}
        <nav id="staff-direct-nav" aria-label="แถบนำทางหลังบ้านครบทุกหมวด" className="mt-2 hidden md:block xl:hidden">
          <div ref={mobileNavRef} className="-mx-3 flex gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {STAFF_NAV_ITEMS.map((item) => {
              const on = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`staff-tab-${item.id}`}
                  aria-current={on ? "page" : undefined}
                  onClick={() => handleSelectView(item.id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                    on
                      ? item.activeCls
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80"
                  }`}
                >
                  <span
                    className={`inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                      on
                        ? "border-amber-300 bg-black/30"
                        : "border-amber-400/50 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
                    }`}
                  >
                    <img
                      src={item.img}
                      alt=""
                      aria-hidden="true"
                      width={32}
                      height={32}
                      decoding="async"
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <span>{item.short}</span>
                  {item.id === "orders" && activeOrders.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 text-[10px] font-black ${
                        on ? "bg-white text-amber-700" : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Compact Page Title Bar (shared search lives here for POS & Orders) */}
      <div className="px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div
          className={`mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 ${
            isLight ? currentItem.auraLight : currentItem.auraDark
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={currentItem.img}
              alt=""
              aria-hidden="true"
              width={28}
              height={28}
              decoding="async"
              className="size-6 shrink-0 object-contain"
            />
            <h1 className="truncate font-display text-base font-extrabold leading-tight sm:text-lg">
              {currentItem.label}
            </h1>
          </div>

          {showSearch && (
            <div className="relative w-full sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า หรือรหัสออเดอร์..."
                className={`min-h-[44px] w-full rounded-xl border pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500 md:min-h-9 md:text-xs ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)]"
                }`}
                id="owner-search"
              />
            </div>
          )}
        </div>

        {/* Active View Content — padded at bottom on mobile so Fixed Bottom Bar never covers content */}
        <div className="min-w-0 pb-24 md:pb-8">{children}</div>
      </div>

      {/* Mobile Secondary Menu Drawer ("เพิ่มเติม") — strictly 2 overflow workspaces */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="เมนูเพิ่มเติม"
            onClick={(e) => e.stopPropagation()}
            className={`rounded-t-3xl border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl ${
              isLight ? "border-slate-200 bg-white text-slate-900" : "border-[var(--fy-border)] bg-[#0b120e] text-white"
            }`}
            id="mobile-more-drawer"
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-extrabold">เมนูเพิ่มเติม</span>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setMoreOpen(false);
                }}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--fy-border)]"
                aria-label="ปิดเมนูเพิ่มเติม"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {SECONDARY_MOBILE_ITEMS.map((item) => {
                const on = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-more-${item.id}`}
                    onClick={() => {
                      handleSelectView(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex min-h-[56px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                      on
                        ? item.activeCls
                        : isLight
                          ? "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                          : "border-white/10 bg-white/5 text-white/90"
                    }`}
                  >
                    <span
                      className={`inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border p-1 ${
                        on
                          ? "border-amber-300 bg-black/30"
                          : "border-amber-400/55 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
                      }`}
                    >
                      <img
                        src={item.img}
                        alt=""
                        aria-hidden="true"
                        width={32}
                        height={32}
                        decoding="async"
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-extrabold">{item.label}</span>
                      {item.drawerHint && (
                        <span className={`block truncate text-[11px] font-medium ${on ? "text-white/85" : "opacity-70"}`}>
                          {item.drawerHint}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (< md) — strictly 6 raster medallion slots, zero flat SVGs */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] md:hidden ${
          isLight
            ? "border-slate-200/90 bg-white/[0.98] text-slate-600 shadow-[0_-4px_16px_rgb(15_23_42/0.06)]"
            : "border-[var(--fy-border)] bg-[#0b120e]/[0.98] text-white/75 shadow-[0_-4px_20px_rgb(0_0_0/0.45)]"
        }`}
      >
        {PRIMARY_MOBILE_ITEMS.map((item) => {
          const on = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`staff-bottom-${item.id}`}
              aria-current={on ? "page" : undefined}
              onClick={() => {
                handleSelectView(item.id);
                setMoreOpen(false);
              }}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-extrabold transition active:scale-95 ${
                on
                  ? isLight
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-emerald-500/15 text-emerald-300"
                  : ""
              }`}
            >
              <span
                className={`inline-flex size-6.5 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                  on
                    ? "border-amber-400 bg-gradient-to-br from-[#071f13] to-[#1a1507] shadow-[0_0_10px_rgba(251,191,36,0.45)]"
                    : "border-amber-400/40 bg-gradient-to-br from-[#071f13]/90 to-[#1a1507]/90"
                }`}
              >
                <img
                  src={item.img}
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="max-w-full truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-1 top-0.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-slate-950">
                  {activeOrders.length}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          id="staff-bottom-more"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            setMoreOpen((v) => !v);
          }}
          aria-expanded={moreOpen}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-extrabold transition active:scale-95 ${
            isSecondaryActive || moreOpen
              ? isLight
                ? "bg-indigo-50 text-indigo-700"
                : "bg-indigo-500/15 text-indigo-300"
              : ""
          }`}
        >
          <span
            className={`inline-flex size-6.5 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
              isSecondaryActive || moreOpen
                ? "border-amber-400 bg-gradient-to-br from-[#071f13] to-[#1a1507] shadow-[0_0_10px_rgba(251,191,36,0.45)]"
                : "border-amber-400/40 bg-gradient-to-br from-[#071f13]/90 to-[#1a1507]/90"
            }`}
          >
            <img
              src="/brand/ui/ic-menu.webp"
              alt=""
              aria-hidden="true"
              width={24}
              height={24}
              decoding="async"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="max-w-full truncate">เพิ่มเติม</span>
        </button>
      </nav>
    </div>
  );
}
