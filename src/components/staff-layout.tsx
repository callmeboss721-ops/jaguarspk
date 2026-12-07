import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Bot,
  ChartColumn,
  ChevronDown,
  ClipboardCheck,
  Crown,
  LayoutGrid,
  LogOut,
  Moon,
  MoreHorizontal,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Stamp,
  Sun,
  Vault,
  Volume2,
  VolumeX,
  Wallet,
  X,
  type LucideIcon,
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
  icon: LucideIcon;
  group: StaffNavGroup;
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

const CORBEL_ACTIVE_PILL =
  "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    id: "dash",
    label: "ภาพรวม & วิเคราะห์",
    short: "ภาพรวม",
    drawerHint: "ยอดขาย · กราฟ · สินค้าขายดี",
    hint: "แดชบอร์ดยอดขายสด Corbel และแนวโน้มรายวัน",
    img: "/brand/staff/nav-png/dash.png",
    icon: ChartColumn,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "pos",
    label: "ขายหน้าร้าน POS",
    short: "ขาย POS",
    hint: "คิดเงินด่วน ออกบิลหน้าร้าน และพิมพ์การ์ดสลิป VIP",
    img: "/brand/staff/nav-png/pos.png",
    icon: ShoppingCart,
    group: "front",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "orders",
    label: "รายการออเดอร์",
    short: "ออเดอร์",
    hint: "รับบิล จัดส่งเดลิเวอรี่ และอัปเดตสถานะออเดอร์สด",
    img: "/brand/staff/nav-png/orders.png",
    icon: ShoppingBag,
    group: "front",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "stamp",
    label: "สมาชิก & ตอกบัตร",
    short: "สมาชิก",
    hint: "ค้นหาสมาชิก ตอกบัตร 10 แถม 1 และแก้ไขข้อมูลลูกค้า",
    img: "/brand/staff/nav-png/stamp.png",
    icon: Stamp,
    group: "front",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "stock",
    label: "คลังสต็อก & หม้อต้ม",
    short: "สต็อก",
    drawerHint: "นับสต็อก · รับของเข้า · หม้อต้ม",
    hint: "นับสต็อก รับของเข้า และติดตามรอบต้มน้ำสมุนไพร",
    img: "/brand/staff/nav-png/stock.png",
    icon: Package,
    group: "stock",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-sky-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "menu",
    label: "จัดการเมนู & ราคา",
    short: "จัดการเมนู",
    drawerHint: "เพิ่มสินค้า · แก้ราคา · เปิด/ปิดของ",
    hint: "เพิ่มรายการสินค้าใหม่ แก้ราคา และเปิด/ปิดสินค้าหมด",
    img: "/brand/staff/nav-png/menu.png",
    icon: LayoutGrid,
    group: "stock",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "shift",
    label: "สรุปปิดกะ VIP",
    short: "ปิดกะ",
    drawerHint: "นับเงินสด · ออกใบสรุปกะ",
    hint: "ตรวจนับเงินสด สรุปยอดกะ และออกใบสรุปกะส่งแชท",
    img: "/brand/staff/nav-png/shift.png",
    icon: ClipboardCheck,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    drawerHint: "รายรับ-จ่าย · 3 กระเป๋าเงิน",
    hint: "บันทึกค่าใช้จ่าย 3 กระเป๋าเงิน เบิกเงิน และเช็กกำไรสุทธิ",
    img: "/brand/staff/nav-png/ledger.png",
    icon: Wallet,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "vault",
    label: "ตู้เซฟเก็บกำไร",
    short: "ตู้เซฟ",
    drawerHint: "โอนเก็บกำไร · เงินสำรองเจ้าของ",
    hint: "แยกเงินทุนหมุนเวียนและโอนเก็บกำไรเข้าตู้เซฟเจ้าของร้าน",
    img: "/brand/staff/nav-png/vault.png",
    icon: Vault,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "bot",
    label: "บอทแชท AI",
    short: "บอทแชท",
    drawerHint: "Telegram · Messenger · AI OCR",
    hint: "เชื่อมต่อบอท Telegram, แชทเพจ Facebook และ AI อ่านสลิป",
    img: "/brand/v4/png/128/line-chat.png",
    icon: Bot,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
  {
    id: "settings",
    label: "ตั้งค่า & บันทึก",
    short: "ตั้งค่า",
    drawerHint: "โทนสี · ชื่อกะ · บันทึกระบบ",
    hint: "โทนสีหลังบ้าน ชื่อผู้ใช้งานกะนี้ และประวัติกิจกรรมระบบ",
    img: "/brand/staff/nav-png/settings.png",
    icon: Settings,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#101714]",
  },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders"];

/** Desktop Corbel Dock: 5 calm primary pills + 1 clean "จัดการร้าน ▾" menu for the remaining 6 tools */
const DESKTOP_PRIMARY_IDS: OwnerView[] = ["dash", "pos", "orders", "stamp", "stock"];
const DESKTOP_PRIMARY_ITEMS = DESKTOP_PRIMARY_IDS.map(
  (id) => STAFF_NAV_ITEMS.find((i) => i.id === id)!,
).filter(Boolean);
const DESKTOP_OVERFLOW_ITEMS = STAFF_NAV_ITEMS.filter(
  (i) => !DESKTOP_PRIMARY_IDS.includes(i.id),
);

/** Mobile Corbel Bottom Dock: 4 clean primary slots + 1 "จัดการ" sheet trigger (5 clean spacious slots, zero cramping) */
const MOBILE_PRIMARY_IDS: OwnerView[] = ["dash", "pos", "orders", "stamp"];
const MOBILE_PRIMARY_ITEMS = MOBILE_PRIMARY_IDS.map(
  (id) => STAFF_NAV_ITEMS.find((i) => i.id === id)!,
).filter(Boolean);
const MOBILE_SHEET_ITEMS = STAFF_NAV_ITEMS.filter(
  (i) => !MOBILE_PRIMARY_IDS.includes(i.id),
);

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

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

export function StaffLayout({
  isOwner,
  activeView,
  onViewChange,
  staffName,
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
  const showSearch = SHOW_SEARCH_VIEWS.includes(activeView);
  const isLight = theme === "light";
  const headerMenuRef = useRef<HTMLDivElement>(null);
  const desktopMoreRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [desktopMoreOpen, setDesktopMoreOpen] = useState(false);

  const activeDesktopOverflow = DESKTOP_OVERFLOW_ITEMS.find((i) => i.id === activeView);
  const isMobileSheetActive = MOBILE_SHEET_ITEMS.some((i) => i.id === activeView);

  const handleSelectView = (id: OwnerView) => {
    unlockSfx();
    playSfx("tap");
    onViewChange(id);
    setDesktopMoreOpen(false);
    setMoreOpen(false);
  };

  // Dismiss popovers on Escape / outside pointerdown
  useEffect(() => {
    if (!mobileMenuOpen && !desktopMoreOpen && !moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setDesktopMoreOpen(false);
        setMoreOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (mobileMenuOpen && !headerMenuRef.current?.contains(target)) {
        setMobileMenuOpen(false);
      }
      if (desktopMoreOpen && !desktopMoreRef.current?.contains(target)) {
        setDesktopMoreOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [mobileMenuOpen, desktopMoreOpen, moreOpen]);

  return (
    <div
      className={`min-h-[88vh] min-w-0 overflow-x-clip ${
        isLight ? "bg-[#f6f8f7] text-slate-900" : "bg-[#090e0c] text-[#eef3f0]"
      }`}
    >
      {/* Single-Row Minimalist Corbel Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2 backdrop-blur-md sm:px-5 ${
          isLight
            ? "border-slate-200/80 bg-white/92 text-slate-900"
            : "border-white/8 bg-[#090e0c]/92 text-[#eef3f0]"
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2.5">
          {/* Left: Minimal Brand + Role */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
              }}
              className={`inline-flex size-9 items-center justify-center rounded-full border transition no-underline ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  : "border-white/10 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
              }`}
              aria-label="กลับหน้าร้าน"
              id="staff-back"
            >
              <ArrowLeft size={15} />
            </Link>
            <div className="flex items-center gap-2">
              <img
                src="/icons/icon-192.png"
                alt="JAGUAR SPK"
                width={32}
                height={32}
                decoding="async"
                className="size-7 shrink-0 rounded-lg object-cover"
              />
              <span className="font-display text-sm font-bold tracking-tight">
                JAGUAR
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isOwner
                    ? isLight
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-emerald-500/15 text-emerald-300"
                    : isLight
                      ? "bg-slate-100 text-slate-700"
                      : "bg-white/8 text-white/75"
                }`}
              >
                {isOwner ? <Crown size={10} /> : <ShieldCheck size={10} />}
                {isOwner ? "เจ้าของ" : staffName || "พนักงาน"}
              </span>
            </div>
          </div>

          {/* Center (md+): Calm Corbel Floating Segmented Pill Dock (5 Primary + 1 Clean "จัดการร้าน ▾" Menu) */}
          <nav
            id="staff-direct-nav"
            aria-label="แถบนำทางหลักหลังบ้าน"
            className="hidden items-center md:flex"
          >
            <div
              className={`inline-flex items-center gap-0.5 rounded-full border p-1 ${
                isLight
                  ? "border-slate-200/90 bg-slate-100/80"
                  : "border-white/8 bg-[#101714]"
              }`}
            >
              {DESKTOP_PRIMARY_ITEMS.map((item) => {
                const on = activeView === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => handleSelectView(item.id)}
                    className={`relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                      on
                        ? isLight
                          ? "text-white"
                          : "text-[#04130d]"
                        : isLight
                          ? "text-slate-600 hover:text-slate-900"
                          : "text-[#8fa399] hover:text-white"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.26, ease: EXPO }}
                        className={`absolute inset-0 rounded-full ${
                          isLight ? "bg-emerald-600" : "bg-emerald-400"
                        }`}
                      />
                    )}
                    <Icon size={14} className="relative z-10 shrink-0" />
                    <span className="relative z-10">{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 text-[10px] font-bold ${
                          on
                            ? isLight
                              ? "bg-white text-emerald-700"
                              : "bg-[#04130d] text-emerald-300"
                            : "bg-amber-400 text-zinc-950"
                        }`}
                      >
                        {activeOrders.length}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Clean Overflow Popover for Secondary Management Tools */}
              <div ref={desktopMoreRef} className="relative">
                <button
                  type="button"
                  id="staff-tab-more"
                  aria-expanded={desktopMoreOpen}
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setDesktopMoreOpen((v) => !v);
                  }}
                  className={`relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                    activeDesktopOverflow
                      ? isLight
                        ? "text-white"
                        : "text-[#04130d]"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900"
                        : "text-[#8fa399] hover:text-white"
                  }`}
                >
                  {activeDesktopOverflow && (
                    <motion.span
                      layoutId="staff-corbel-dock-pill"
                      transition={{ duration: 0.26, ease: EXPO }}
                      className={`absolute inset-0 rounded-full ${
                        isLight ? "bg-emerald-600" : "bg-emerald-400"
                      }`}
                    />
                  )}
                  <span className="relative z-10">
                    {activeDesktopOverflow ? activeDesktopOverflow.short : "จัดการร้าน"}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`relative z-10 transition-transform ${desktopMoreOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {desktopMoreOpen && (
                  <div
                    role="menu"
                    aria-label="เมนูจัดการร้านเพิ่มเติม"
                    className={`absolute right-0 top-11 z-50 grid w-[360px] grid-cols-2 gap-1.5 rounded-2xl border p-2 shadow-2xl ${
                      isLight
                        ? "border-slate-200 bg-white text-slate-900"
                        : "border-white/10 bg-[#101714] text-[#eef3f0]"
                    }`}
                  >
                    {DESKTOP_OVERFLOW_ITEMS.map((item) => {
                      const on = activeView === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitem"
                          id={`staff-tab-${item.id}`}
                          onClick={() => handleSelectView(item.id)}
                          className={`flex items-start gap-2.5 rounded-xl p-2.5 text-left transition ${
                            on
                              ? isLight
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-emerald-500/15 text-emerald-300"
                              : isLight
                                ? "hover:bg-slate-50"
                                : "hover:bg-white/5"
                          }`}
                        >
                          <span
                            className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${
                              on
                                ? "bg-emerald-500/20 text-emerald-400"
                                : isLight
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-white/6 text-[#8fa399]"
                            }`}
                          >
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold">{item.short}</span>
                            <span className="mt-0.5 block truncate text-[10px] opacity-65">
                              {item.drawerHint ?? item.label}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </nav>

          {/* Right: Compact Search + Quick POS + Clean Utility Icons */}
          <div ref={headerMenuRef} className="relative flex shrink-0 items-center gap-1.5">
            {showSearch && (
              <div className="relative hidden w-44 xl:block">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="ค้นหา..."
                  aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                  className={`h-8 w-full rounded-full border pl-8 pr-3 text-xs focus:outline-none ${
                    isLight
                      ? "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400"
                      : "border-white/10 bg-white/5 text-white placeholder:text-white/40"
                  }`}
                />
              </div>
            )}

            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => handleSelectView("pos")}
                className={`inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition active:scale-95 ${
                  isLight
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-emerald-400 text-[#04130d] hover:bg-emerald-300"
                }`}
                id="header-quick-new-order"
              >
                <Plus size={13} /> เปิดบิล
              </button>
            )}

            {/* Mobile Utility Menu Trigger */}
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                setMobileMenuOpen((v) => !v);
              }}
              aria-label="ตั้งค่าด่วน"
              aria-expanded={mobileMenuOpen}
              id="mobile-header-more"
              className={`inline-flex size-9 items-center justify-center rounded-full border transition md:hidden ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700"
                  : "border-white/10 bg-white/5 text-white/80"
              }`}
            >
              {mobileMenuOpen ? <X size={16} /> : <MoreHorizontal size={16} />}
            </button>

            {mobileMenuOpen && (
              <div
                className={`absolute right-0 top-11 z-50 w-52 rounded-2xl border p-1.5 shadow-xl md:hidden ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900"
                    : "border-white/10 bg-[#101714] text-white"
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
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium hover:bg-emerald-500/10"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin text-emerald-500" : ""} />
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
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium hover:bg-emerald-500/10"
                >
                  {isLight ? <Moon size={14} /> : <Sun size={14} />}
                  {isLight ? "โหมดมืด" : "โหมดสว่าง"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSound();
                    setMobileMenuOpen(false);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium hover:bg-emerald-500/10"
                >
                  {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} className="opacity-50" />}
                  {soundOn ? "ปิดเสียง" : "เปิดเสียง"}
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    unlockSfx();
                    playSfx("tap");
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                >
                  <LogOut size={14} />
                  ออกจากระบบ
                </button>
              </div>
            )}

            {/* Desktop Utility Icons */}
            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onToggleTheme();
              }}
              aria-label={isLight ? "สลับเป็นโหมดมืด" : "สลับเป็นโหมดสว่าง"}
              className={`hidden size-8 items-center justify-center rounded-full border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-[#8fa399] hover:text-white"
              }`}
              id="owner-theme-toggle"
            >
              {isLight ? <Moon size={14} /> : <Sun size={14} />}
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
              className={`hidden size-8 items-center justify-center rounded-full border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-[#8fa399] hover:text-white"
              }`}
              id="owner-refresh"
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-emerald-500" : ""} />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
              aria-pressed={soundOn}
              className={`hidden size-8 items-center justify-center rounded-full border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-[#8fa399] hover:text-white"
              }`}
              id="owner-sound-toggle"
            >
              {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} className="opacity-45" />}
            </button>

            <button
              type="button"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                onLogout();
              }}
              className={`hidden size-8 items-center justify-center rounded-full border transition md:inline-flex ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                  : "border-white/10 bg-white/5 text-[#8fa399] hover:bg-rose-500/15 hover:text-rose-300"
              }`}
              id="staff-logout"
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="mx-auto max-w-[1440px] px-3 pt-4 sm:px-5 sm:pt-5">
        {showSearch && (
          <div className="mb-3 xl:hidden">
            <div className="relative w-full">
              <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า หรือรหัสออเดอร์..."
                className={`min-h-[40px] w-full rounded-full border pl-9 pr-4 text-sm focus:outline-none ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    : "border-white/10 bg-[#101714] text-white placeholder:text-white/40"
                }`}
                id="owner-search"
              />
            </div>
          </div>
        )}

        <div className="min-w-0 pb-24 md:pb-10">{children}</div>
      </div>

      {/* Mobile Clean Corbel Management Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="เมนูจัดการร้าน"
            onClick={(e) => e.stopPropagation()}
            className={`rounded-t-3xl border-t p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl ${
              isLight ? "border-slate-200 bg-white text-slate-900" : "border-white/10 bg-[#101714] text-white"
            }`}
            id="mobile-more-drawer"
          >
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold">จัดการร้าน &amp; ระบบหลังบ้าน</p>
                <p className="text-[11px] opacity-60">เลือกหมวดเพื่อเข้าใช้งานทันที</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="grid size-8 place-items-center rounded-full border border-white/10 bg-white/5"
                aria-label="ปิดเมนูจัดการ"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MOBILE_SHEET_ITEMS.map((item) => {
                const on = activeView === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-more-${item.id}`}
                    onClick={() => handleSelectView(item.id)}
                    className={`flex min-h-[54px] items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                      on
                        ? isLight
                          ? "border-emerald-500/40 bg-emerald-50 text-emerald-800"
                          : "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                        : isLight
                          ? "border-slate-200 bg-slate-50 text-slate-800"
                          : "border-white/8 bg-[#16201c] text-white/90"
                    }`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-xl ${
                        on
                          ? "bg-emerald-500/20 text-emerald-400"
                          : isLight
                            ? "bg-white text-slate-600"
                            : "bg-white/6 text-[#8fa399]"
                      }`}
                    >
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold">{item.short}</span>
                      {item.drawerHint && (
                        <span className="block truncate text-[10px] opacity-60">{item.drawerHint}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Clean 5-Slot Corbel Bottom Dock (< md) */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t px-2 pt-1.5 pb-[calc(0.35rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden ${
          isLight
            ? "border-slate-200/90 bg-white/95 text-slate-500"
            : "border-white/10 bg-[#090e0c]/95 text-[#8fa399]"
        }`}
      >
        {MOBILE_PRIMARY_ITEMS.map((item) => {
          const on = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              id={`staff-bottom-${item.id}`}
              aria-current={on ? "page" : undefined}
              onClick={() => handleSelectView(item.id)}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl py-1 text-[11px] font-semibold transition active:scale-95 ${
                on
                  ? isLight
                    ? "text-emerald-700"
                    : "text-emerald-300"
                  : ""
              }`}
            >
              <Icon size={18} strokeWidth={on ? 2.4 : 1.9} />
              <span className="truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-2.5 top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-zinc-950">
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
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl py-1 text-[11px] font-semibold transition active:scale-95 ${
            isMobileSheetActive || moreOpen
              ? isLight
                ? "text-emerald-700"
                : "text-emerald-300"
              : ""
          }`}
        >
          <LayoutGrid size={18} strokeWidth={isMobileSheetActive || moreOpen ? 2.4 : 1.9} />
          <span className="truncate">จัดการ</span>
        </button>
      </nav>
    </div>
  );
}
