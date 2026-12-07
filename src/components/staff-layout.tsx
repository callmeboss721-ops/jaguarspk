import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Bot,
  ChartColumn,
  ClipboardCheck,
  Crown,
  LayoutGrid,
  LogOut,
  Moon,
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
import { AlignRightIcon } from "@/components/ui/align-right-icon";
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

/** Ultra-clean 4 Core Daily Workspaces in the main Dock; all 7 admin/management workspaces & utility toggles live neatly in the Top-Right AlignRightIcon Drawer */
const CORE_DOCK_IDS: OwnerView[] = ["dash", "pos", "orders", "stamp"];
const CORE_DOCK_ITEMS = CORE_DOCK_IDS.map(
  (id) => STAFF_NAV_ITEMS.find((i) => i.id === id)!,
).filter(Boolean);
const DRAWER_ADMIN_ITEMS = STAFF_NAV_ITEMS.filter(
  (i) => !CORE_DOCK_IDS.includes(i.id),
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [iconReplayKey, setIconReplayKey] = useState(0);

  const activeDrawerItem = DRAWER_ADMIN_ITEMS.find((i) => i.id === activeView);

  const handleSelectView = (id: OwnerView) => {
    unlockSfx();
    playSfx("tap");
    onViewChange(id);
    setDrawerOpen(false);
  };

  const toggleDrawer = () => {
    unlockSfx();
    playSfx("tap");
    setIconReplayKey((k) => k + 1);
    setDrawerOpen((v) => !v);
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div
      className={`min-h-[88vh] min-w-0 overflow-x-clip ${
        isLight ? "bg-[#f6f8f7] text-slate-900" : "bg-[#090e0c] text-[#eef3f0]"
      }`}
    >
      {/* Ultra-Clean Single-Row Corbel Top Bar */}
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
              className={`inline-flex size-9 items-center justify-center rounded-full border transition active:scale-95 no-underline ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/35 hover:bg-emerald-50/80 hover:text-emerald-800"
                  : "border-white/10 bg-white/5 text-white/75 hover:border-emerald-400/35 hover:bg-emerald-500/14 hover:text-white"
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
              <span className="font-display text-sm font-bold tracking-tight">JAGUAR</span>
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

          {/* Center (md+): Calm Corbel 4-Pill Core Dock */}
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
              {CORE_DOCK_ITEMS.map((item) => {
                const on = activeView === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => handleSelectView(item.id)}
                    className={`relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap transition active:scale-[0.98] ${
                      on
                        ? isLight
                          ? "text-white"
                          : "text-[#04130d]"
                        : isLight
                          ? "text-slate-600 hover:bg-emerald-500/10 hover:text-slate-900"
                          : "text-[#8fa399] hover:bg-emerald-500/12 hover:text-white"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.26, ease: EXPO }}
                        className={`absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.28)] ${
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

              {activeDrawerItem && (
                <button
                  type="button"
                  onClick={toggleDrawer}
                  className={`relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition active:scale-[0.98] ${
                    isLight ? "text-white" : "text-[#04130d]"
                  }`}
                >
                  <motion.span
                    layoutId="staff-corbel-dock-pill"
                    transition={{ duration: 0.26, ease: EXPO }}
                    className={`absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.28)] ${
                      isLight ? "bg-emerald-600" : "bg-emerald-400"
                    }`}
                  />
                  <activeDrawerItem.icon size={14} className="relative z-10 shrink-0" />
                  <span className="relative z-10">{activeDrawerItem.short}</span>
                </button>
              )}
            </div>
          </nav>

          {/* Right: ONLY Quick POS (when not on POS) + Animated AlignRightIcon Drawer Trigger */}
          <div className="flex shrink-0 items-center gap-2">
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
                  className={`h-9 w-full rounded-full border pl-8 pr-3 text-xs transition focus:outline-none ${
                    isLight
                      ? "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500/50 focus:bg-white"
                      : "border-white/10 bg-white/5 text-white placeholder:text-white/40 focus:border-emerald-400/50 focus:bg-[#101714]"
                  }`}
                />
              </div>
            )}

            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => handleSelectView("pos")}
                className={`inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.26)] transition active:scale-95 ${
                  isLight
                    ? "bg-emerald-600 text-white shadow-emerald-600/25 hover:bg-emerald-500"
                    : "bg-emerald-400 text-[#04130d] shadow-emerald-400/20 hover:bg-emerald-300"
                }`}
                id="header-quick-new-order"
              >
                <Plus size={14} /> เปิดบิล
              </button>
            )}

            <button
              type="button"
              id="staff-drawer-toggle"
              aria-label="เปิดเมนูจัดการร้านและตั้งค่า"
              aria-expanded={drawerOpen}
              onClick={toggleDrawer}
              className={`inline-flex size-10 items-center justify-center rounded-full border transition active:scale-95 ${
                drawerOpen || activeDrawerItem
                  ? isLight
                    ? "border-emerald-500/45 bg-emerald-50 text-emerald-700 shadow-xs"
                    : "border-emerald-400/45 bg-emerald-500/18 text-emerald-300 shadow-[0_0_16px_rgb(16_185_129/0.24)]"
                  : isLight
                    ? "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/35 hover:bg-emerald-50/70 hover:text-emerald-800"
                    : "border-white/12 bg-[#101714] text-[#eef3f0] hover:border-emerald-400/45 hover:bg-emerald-500/14 hover:text-emerald-200"
              }`}
            >
              <AlignRightIcon key={iconReplayKey} size={20} />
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
                aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                className={`min-h-[40px] w-full rounded-full border pl-9 pr-4 text-sm transition focus:outline-none ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-emerald-500/50"
                    : "border-white/10 bg-[#101714] text-white placeholder:text-white/40 focus:border-emerald-400/50"
                }`}
                id="owner-search"
              />
            </div>
          </div>
        )}

        <div className="min-w-0 pb-24 md:pb-10">{children}</div>
      </div>

      {/* Unified Right-Side Slide-Over Corbel Drawer (Desktop & Mobile) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {drawerOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setDrawerOpen(false)}
                className="jg-overlay-scrim fixed inset-0 z-[120] flex justify-end backdrop-blur-xs"
              >
                <motion.aside
                  id="staff-right-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="เมนูจัดการร้านหลังบ้าน"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.28, ease: EXPO }}
                  onClick={(e) => e.stopPropagation()}
                  className={`flex h-full w-full max-w-[340px] flex-col justify-between overflow-y-auto border-l p-5 shadow-2xl ${
                    isLight
                      ? "border-slate-200 bg-white bg-[radial-gradient(120%_40%_at_100%_0%,rgb(5_150_105/0.09),transparent_60%)] text-slate-900"
                      : "border-emerald-400/18 bg-[#0d1411] bg-[radial-gradient(120%_40%_at_100%_0%,rgb(16_185_129/0.15),transparent_60%)] text-[#eef3f0]"
                  }`}
                >
                  <div className="grid gap-4">
                    {/* Drawer Top Header */}
                    <div
                      className={`flex items-center justify-between border-b pb-3.5 ${
                        isLight ? "border-slate-200" : "border-white/10"
                      }`}
                    >
                      <div>
                        <p className="font-display text-sm font-bold">เมนูจัดการร้าน</p>
                        <p className="text-[11px] opacity-60">
                          {isOwner ? "สิทธิ์เจ้าของร้าน" : `กะพนักงาน · ${staffName || "ออนไลน์"}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนูจัดการ"
                        onClick={() => setDrawerOpen(false)}
                        className={`grid size-9 place-items-center rounded-full border transition active:scale-95 ${
                          isLight
                            ? "border-slate-200 bg-slate-50 text-slate-600 hover:border-emerald-500/35 hover:bg-emerald-50 hover:text-emerald-800"
                            : "border-white/10 bg-white/5 text-white/80 hover:border-emerald-400/35 hover:bg-emerald-500/15 hover:text-white"
                        }`}
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {/* All 7 Management Workspaces */}
                    <div className="grid gap-1">
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider opacity-50">
                        คลัง · บัญชี · ระบบร้าน
                      </p>
                      {DRAWER_ADMIN_ITEMS.map((item) => {
                        const on = activeView === item.id;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            id={`staff-more-${item.id}`}
                            onClick={() => handleSelectView(item.id)}
                            className={`flex min-h-[48px] items-center gap-3 rounded-2xl border px-3 py-2 text-left transition active:scale-[0.985] ${
                              on
                                ? isLight
                                  ? "border-emerald-500/30 bg-emerald-50 text-emerald-800 shadow-2xs"
                                  : "border-emerald-400/30 bg-emerald-500/16 text-emerald-300"
                                : isLight
                                  ? "border-transparent hover:border-emerald-500/20 hover:bg-emerald-50/60"
                                  : "border-transparent hover:border-emerald-400/20 hover:bg-emerald-500/10"
                            }`}
                          >
                            <span
                              className={`grid size-8 shrink-0 place-items-center rounded-xl transition ${
                                on
                                  ? isLight
                                    ? "bg-emerald-600 text-white"
                                    : "bg-emerald-500/25 text-emerald-300"
                                  : isLight
                                    ? "bg-slate-100 text-slate-600"
                                    : "bg-white/6 text-[#8fa399]"
                              }`}
                            >
                              <Icon size={16} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">{item.label}</span>
                              {item.drawerHint && (
                                <span className="block truncate text-[10px] opacity-60">
                                  {item.drawerHint}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clean Quick Utility Toggles (replaces crowded header circles) */}
                  <div
                    className={`mt-6 grid gap-2 border-t pt-4 ${
                      isLight ? "border-slate-200" : "border-white/10"
                    }`}
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        id="owner-refresh"
                        disabled={loading}
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          onRefresh();
                        }}
                        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-slate-200 bg-slate-50 hover:border-emerald-500/35 hover:bg-emerald-50/70 hover:text-emerald-800"
                            : "border-white/10 bg-[#141d19] hover:border-emerald-400/35 hover:bg-emerald-500/12 hover:text-emerald-200"
                        }`}
                      >
                        <RefreshCw size={14} className={loading ? "animate-spin text-emerald-500" : ""} />
                        <span>รีเฟรช</span>
                      </button>

                      <button
                        type="button"
                        id="owner-theme-toggle"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          onToggleTheme();
                        }}
                        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-slate-200 bg-slate-50 hover:border-emerald-500/35 hover:bg-emerald-50/70 hover:text-emerald-800"
                            : "border-white/10 bg-[#141d19] hover:border-emerald-400/35 hover:bg-emerald-500/12 hover:text-emerald-200"
                        }`}
                      >
                        {isLight ? <Moon size={14} /> : <Sun size={14} />}
                        <span>{isLight ? "โหมดมืด" : "โหมดสว่าง"}</span>
                      </button>

                      <button
                        type="button"
                        id="owner-sound-toggle"
                        onClick={onToggleSound}
                        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-slate-200 bg-slate-50 hover:border-emerald-500/35 hover:bg-emerald-50/70 hover:text-emerald-800"
                            : "border-white/10 bg-[#141d19] hover:border-emerald-400/35 hover:bg-emerald-500/12 hover:text-emerald-200"
                        }`}
                      >
                        {soundOn ? <Volume2 size={14} className="text-emerald-500" /> : <VolumeX size={14} className="opacity-50" />}
                        <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      id="staff-logout"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setDrawerOpen(false);
                        onLogout();
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition active:scale-[0.985] ${
                        isLight
                          ? "border-rose-300 bg-rose-50 text-rose-700 hover:border-rose-400 hover:bg-rose-100"
                          : "border-rose-500/28 bg-rose-500/10 text-rose-300 hover:border-rose-400/45 hover:bg-rose-500/20"
                      }`}
                    >
                      <LogOut size={14} />
                      <span>ออกจากระบบหลังบ้าน</span>
                    </button>
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Mobile Clean 5-Slot Corbel Bottom Dock (< md) */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t px-2 pt-1.5 pb-[calc(0.35rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden ${
          isLight
            ? "border-slate-200/90 bg-white/95 text-slate-500"
            : "border-white/10 bg-[#090e0c]/95 text-[#8fa399]"
        }`}
      >
        {CORE_DOCK_ITEMS.map((item) => {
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
                    ? "bg-emerald-50 text-emerald-700 shadow-[inset_0_0_0_1px_rgb(5_150_105/0.2)]"
                    : "bg-emerald-500/14 text-emerald-300 shadow-[inset_0_0_0_1px_rgb(52_211_153/0.24)]"
                  : isLight
                    ? "hover:bg-slate-100/80 hover:text-slate-800"
                    : "hover:bg-white/6 hover:text-white"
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
          onClick={toggleDrawer}
          aria-expanded={drawerOpen}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl py-1 text-[11px] font-semibold transition active:scale-95 ${
            Boolean(activeDrawerItem) || drawerOpen
              ? isLight
                ? "bg-emerald-50 text-emerald-700 shadow-[inset_0_0_0_1px_rgb(5_150_105/0.2)]"
                : "bg-emerald-500/14 text-emerald-300 shadow-[inset_0_0_0_1px_rgb(52_211_153/0.24)]"
              : isLight
                ? "hover:bg-slate-100/80 hover:text-slate-800"
                : "hover:bg-white/6 hover:text-white"
          }`}
        >
          <AlignRightIcon key={`mob-${iconReplayKey}`} size={19} />
          <span className="truncate">เมนูขวา</span>
        </button>
      </nav>
    </div>
  );
}
