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
import {
  BRAND_CONSOLE_BACKDROPS,
  BrandPngButton,
  useBrandBackdrop,
} from "@/components/ui/brand-locked-assets";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type StaffNavGroup = "front" | "stock" | "finance";

export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  hint: string;
  drawerHint?: string;
  img: string;
  medallion?: string;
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
    img: "/brand/pos-ui/action-pos.png",
    medallion: "/brand/pos-ui/action-pos.png",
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
    img: "/brand/pos-ui/action-orders.png",
    medallion: "/brand/pos-ui/action-orders.png",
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
    img: "/brand/pos-ui/action-stamp.png",
    medallion: "/brand/pos-ui/action-stamp.png",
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
    img: "/brand/pos-ui/action-stock.png",
    medallion: "/brand/pos-ui/action-stock.png",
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
    img: "/brand/pos-ui/action-account.png",
    medallion: "/brand/pos-ui/action-account.png",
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
    img: "/brand/pos-ui/action-vault.png",
    medallion: "/brand/pos-ui/action-vault.png",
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
  const [brandBg] = useBrandBackdrop();

  const activeBackdrop =
    BRAND_CONSOLE_BACKDROPS.find((b) => b.id === brandBg) ??
    BRAND_CONSOLE_BACKDROPS[0];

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
      data-brand-backdrop={brandBg}
      className={`relative isolate min-h-[88vh] min-w-0 overflow-x-clip ${
        isLight ? "bg-[#F5F7FB] text-[#0A1A36]" : "bg-[#090D0B] text-[#F8FAFC]"
      }`}
    >
      {!isLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(13,17,23,0.82), rgba(9,13,11,0.90)), url("${activeBackdrop.src}")`,
          }}
        />
      )}
      {/* Dual-Mode Fintech & Crypto Sticky Top Bar */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2 backdrop-blur-md sm:px-5 ${
          isLight
            ? "border-[#E2E8F0] bg-white/92 text-[#0A1A36]"
            : "border-[#252C3D] bg-[#0D1117]/92 text-[#F8FAFC]"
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
              className={`inline-flex size-9 items-center justify-center rounded-xl border transition active:scale-95 no-underline ${
                isLight
                  ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#5B677D] hover:border-[#2A67E8]/40 hover:bg-[#2A67E8]/10 hover:text-[#0A1A36]"
                  : "border-[#252C3D] bg-[#161B26] text-[#94A3B8] hover:border-[#2D5BFF]/45 hover:bg-[#2D5BFF]/15 hover:text-white"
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
              <img
                src={
                  isOwner
                    ? "/brand/backoffice-icons/png_64/05-role-owner-crown.png"
                    : "/brand/backoffice-icons/png_64/06-role-staff-shield.png"
                }
                alt={isOwner ? "เจ้าของ" : "พนักงาน"}
                width={26}
                height={26}
                decoding="async"
                className="size-6 shrink-0 select-none object-contain sm:size-[26px]"
              />
              {!isOwner && staffName && (
                <span
                  className={`hidden max-w-[96px] truncate rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-block ${
                    isLight ? "bg-[#EEF2F7] text-[#5B677D]" : "bg-[#1F2636] text-[#94A3B8]"
                  }`}
                >
                  {staffName}
                </span>
              )}
            </div>
          </div>

          {/* Center (md+): Fintech Segmented 4-Tab Dock */}
          <nav
            id="staff-direct-nav"
            aria-label="แถบนำทางหลักหลังบ้าน"
            className="hidden items-center md:flex"
          >
            <div
              className={`inline-flex items-center gap-0.5 rounded-2xl border p-1 ${
                isLight
                  ? "border-[#E2E8F0] bg-[#EEF2F7]"
                  : "border-[#252C3D] bg-[#161B26]"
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
                    className={`relative inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition active:scale-[0.98] ${
                      on
                        ? "text-white"
                        : isLight
                          ? "text-[#5B677D] hover:bg-[#2A67E8]/10 hover:text-[#0A1A36]"
                          : "text-[#94A3B8] hover:bg-[#2D5BFF]/14 hover:text-white"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.26, ease: EXPO }}
                        className={`absolute inset-0 rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.24)] ${
                          isLight ? "bg-[#2A67E8]" : "bg-[#2D5BFF]"
                        }`}
                      />
                    )}
                    {item.medallion ? (
                      <img
                        src={item.medallion}
                        alt=""
                        width={20}
                        height={20}
                        decoding="async"
                        className="relative z-10 size-5 shrink-0 select-none object-contain"
                      />
                    ) : (
                      <Icon size={14} className="relative z-10 shrink-0" />
                    )}
                    <span className="relative z-10">{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                          on
                            ? "bg-white text-[#2A67E8]"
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
                  className="relative inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap text-white transition active:scale-[0.98]"
                >
                  <motion.span
                    layoutId="staff-corbel-dock-pill"
                    transition={{ duration: 0.26, ease: EXPO }}
                    className={`absolute inset-0 rounded-xl shadow-[inset_0_1px_0_rgb(255_255_255/0.24)] ${
                      isLight ? "bg-[#2A67E8]" : "bg-[#2D5BFF]"
                    }`}
                  />
                  {activeDrawerItem.medallion ? (
                    <img
                      src={activeDrawerItem.medallion}
                      alt=""
                      width={20}
                      height={20}
                      decoding="async"
                      className="relative z-10 size-5 shrink-0 select-none object-contain"
                    />
                  ) : (
                    <activeDrawerItem.icon size={14} className="relative z-10 shrink-0" />
                  )}
                  <span className="relative z-10">{activeDrawerItem.short}</span>
                </button>
              )}
            </div>
          </nav>

          {/* Right: Quick POS + Animated AlignRightIcon Drawer Trigger */}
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
                  className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs transition focus:outline-none ${
                    isLight
                      ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36] placeholder:text-[#8A94A6] focus:border-[#2A67E8] focus:bg-white"
                      : "border-[#252C3D] bg-[#161B26] text-white placeholder:text-[#64748B] focus:border-[#2D5BFF] focus:bg-[#1F2636]"
                  }`}
                />
              </div>
            )}

            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => handleSelectView("pos")}
                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.24)] transition active:scale-95 ${
                  isLight
                    ? "bg-[#2A67E8] shadow-[#2A67E8]/25 hover:bg-[#1E56D5]"
                    : "bg-[#2D5BFF] shadow-[#2D5BFF]/30 hover:bg-[#4770FF]"
                }`}
                id="header-quick-new-order"
              >
                <img
                  src="/brand/backoffice-icons/png_64/02-btn-open-bill-plus.png"
                  alt=""
                  width={18}
                  height={18}
                  decoding="async"
                  className="size-[18px] shrink-0 object-contain"
                />
                <span>เปิดบิล</span>
              </button>
            )}

            <button
              type="button"
              id="staff-drawer-toggle"
              aria-label="เปิดเมนูจัดการร้านและตั้งค่า"
              aria-expanded={drawerOpen}
              onClick={toggleDrawer}
              className={`inline-flex size-10 items-center justify-center rounded-xl border transition active:scale-95 ${
                drawerOpen || activeDrawerItem
                  ? isLight
                    ? "border-[#2A67E8]/40 bg-[#2A67E8]/12 text-[#2A67E8] shadow-xs"
                    : "border-[#2D5BFF]/45 bg-[#2D5BFF]/18 text-[#7DA0FF] shadow-[0_0_16px_rgb(45_91_255/0.24)]"
                  : isLight
                    ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36] hover:border-[#2A67E8]/35 hover:bg-[#2A67E8]/10 hover:text-[#2A67E8]"
                    : "border-[#252C3D] bg-[#161B26] text-[#F8FAFC] hover:border-[#2D5BFF]/45 hover:bg-[#2D5BFF]/14 hover:text-white"
              }`}
            >
              <AlignRightIcon key={iconReplayKey} size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto max-w-[1440px] px-3 pt-4 sm:px-5 sm:pt-5">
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
                className={`min-h-[42px] w-full rounded-xl border pl-9 pr-4 text-sm transition focus:outline-none ${
                  isLight
                    ? "border-[#E2E8F0] bg-white text-[#0A1A36] placeholder:text-[#8A94A6] focus:border-[#2A67E8]"
                    : "border-[#252C3D] bg-[#161B26] text-white placeholder:text-[#64748B] focus:border-[#2D5BFF]"
                }`}
                id="owner-search"
              />
            </div>
          </div>
        )}

        <div className="min-w-0 pb-24 md:pb-10">{children}</div>
      </div>

      {/* Unified Right-Side Slide-Over Fintech Drawer (Desktop & Mobile) */}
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
                  className={`flex h-full w-full max-w-[340px] flex-col justify-between overflow-y-auto border-l bg-cover bg-center p-5 shadow-2xl ${
                    isLight
                      ? "border-[#E2E8F0] bg-white bg-[radial-gradient(120%_40%_at_100%_0%,rgb(42_103_232/0.08),transparent_60%)] text-[#0A1A36]"
                      : "border-[#252C3D] bg-[#0D1310] text-[#F8FAFC]"
                  }`}
                  style={
                    isLight
                      ? undefined
                      : {
                          backgroundImage: isOwner
                            ? 'linear-gradient(180deg, rgba(13,17,23,0.88), rgba(9,13,11,0.93)), url("/brand/locked/bg-mobile-crown-gold.png")'
                            : 'linear-gradient(180deg, rgba(13,17,23,0.88), rgba(9,13,11,0.93)), url("/brand/locked/bg-mobile-jaguar-neon.png")',
                        }
                  }
                >
                  <div className="grid gap-4">
                    {/* Drawer Top Header */}
                    <div
                      className={`flex items-center justify-between border-b pb-3.5 ${
                        isLight ? "border-[#E2E8F0]" : "border-[#252C3D]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-display text-sm font-bold">เมนูจัดการร้าน &amp; การเงิน</p>
                          <img
                            src={isOwner ? "/brand/pos-ui/badge-owner.png" : "/brand/pos-ui/badge-staff.png"}
                            alt={isOwner ? "เจ้าของ" : "พนักงาน"}
                            height={22}
                            decoding="async"
                            className="h-[22px] w-auto shrink-0 select-none object-contain"
                          />
                        </div>
                        <p className="mt-0.5 text-[11px] opacity-65">
                          {isOwner ? "สิทธิ์เจ้าของร้าน · Dual-Mode Fintech" : `กะพนักงาน · ${staffName || "ออนไลน์"}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนูจัดการ"
                        onClick={() => setDrawerOpen(false)}
                        className={`grid size-9 place-items-center rounded-xl border transition active:scale-95 ${
                          isLight
                            ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#5B677D] hover:border-[#2A67E8]/35 hover:bg-[#2A67E8]/10 hover:text-[#0A1A36]"
                            : "border-[#252C3D] bg-[#1F2636] text-[#94A3B8] hover:border-[#2D5BFF]/40 hover:bg-[#2D5BFF]/16 hover:text-white"
                        }`}
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {/* All 7 Management Workspaces */}
                    <div className="grid gap-1">
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider opacity-55">
                        คลัง · บัญชีการเงิน · ระบบร้าน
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
                            className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition active:scale-[0.985] ${
                              on
                                ? isLight
                                  ? "border-[#2A67E8]/30 bg-[#2A67E8]/10 text-[#0A1A36] shadow-2xs"
                                  : "border-[#2D5BFF]/35 bg-[#2D5BFF]/18 text-white"
                                : isLight
                                  ? "border-transparent hover:border-[#2A67E8]/20 hover:bg-[#EEF2F7]"
                                  : "border-transparent hover:border-[#2D5BFF]/25 hover:bg-[#1F2636]"
                            }`}
                          >
                            {item.medallion ? (
                              <img
                                src={item.medallion}
                                alt=""
                                width={32}
                                height={32}
                                decoding="async"
                                className="size-8 shrink-0 select-none object-contain"
                              />
                            ) : (
                              <span
                                className={`grid size-8 shrink-0 place-items-center rounded-xl transition ${
                                  on
                                    ? isLight
                                      ? "bg-[#2A67E8] text-white"
                                      : "bg-[#2D5BFF] text-white"
                                    : isLight
                                      ? "bg-[#EEF2F7] text-[#5B677D]"
                                      : "bg-[#1F2636] text-[#94A3B8]"
                                }`}
                              >
                                <Icon size={16} />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-semibold">{item.label}</span>
                              {item.drawerHint && (
                                <span className="block truncate text-[10px] opacity-65">
                                  {item.drawerHint}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clean Quick Utility Toggles */}
                  <div
                    className={`mt-6 grid gap-2 border-t pt-4 ${
                      isLight ? "border-[#E2E8F0]" : "border-[#252C3D]"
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
                            ? "border-[#E2E8F0] bg-[#EEF2F7] hover:border-[#2A67E8]/35 hover:bg-[#2A67E8]/10 hover:text-[#2A67E8]"
                            : "border-[#252C3D] bg-[#1F2636] hover:border-[#2D5BFF]/40 hover:bg-[#2D5BFF]/15 hover:text-white"
                        }`}
                      >
                        <RefreshCw size={14} className={loading ? "animate-spin text-[#2A67E8]" : ""} />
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
                            ? "border-[#E2E8F0] bg-[#EEF2F7] hover:border-[#2A67E8]/35 hover:bg-[#2A67E8]/10 hover:text-[#2A67E8]"
                            : "border-[#252C3D] bg-[#1F2636] hover:border-[#2D5BFF]/40 hover:bg-[#2D5BFF]/15 hover:text-white"
                        }`}
                      >
                        {isLight ? <Moon size={14} /> : <Sun size={14} />}
                        <span>{isLight ? "Dark Crypto" : "Light Banking"}</span>
                      </button>

                      <button
                        type="button"
                        id="owner-sound-toggle"
                        onClick={onToggleSound}
                        className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-[#E2E8F0] bg-[#EEF2F7] hover:border-[#2A67E8]/35 hover:bg-[#2A67E8]/10 hover:text-[#2A67E8]"
                            : "border-[#252C3D] bg-[#1F2636] hover:border-[#2D5BFF]/40 hover:bg-[#2D5BFF]/15 hover:text-white"
                        }`}
                      >
                        {soundOn ? <Volume2 size={14} className="text-[#10B981]" /> : <VolumeX size={14} className="opacity-50" />}
                        <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
                      </button>
                    </div>

                    <div className="flex justify-center pt-1">
                      <BrandPngButton
                        id="staff-logout"
                        asset="logout"
                        size="lg"
                        ariaLabel="ออกจากระบบหลังบ้าน"
                        onClick={() => {
                          unlockSfx();
                          playSfx("tap");
                          setDrawerOpen(false);
                          onLogout();
                        }}
                      />
                    </div>
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Mobile Clean 5-Slot Fintech Bottom Dock (< md) */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 gap-1 border-t px-2 pt-1.5 pb-[calc(0.35rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden ${
          isLight
            ? "border-[#E2E8F0] bg-white/95 text-[#5B677D]"
            : "border-[#252C3D] bg-[#0D1117]/95 text-[#94A3B8]"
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
              className={`relative flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition active:scale-95 ${
                on
                  ? isLight
                    ? "bg-[#2A67E8]/10 text-[#2A67E8]"
                    : "bg-[#2D5BFF]/16 text-[#7DA0FF]"
                  : isLight
                    ? "hover:bg-[#EEF2F7] hover:text-[#0A1A36]"
                    : "hover:bg-[#161B26] hover:text-white"
              }`}
            >
              {item.medallion ? (
                <img
                  src={item.medallion}
                  alt=""
                  width={22}
                  height={22}
                  decoding="async"
                  className="size-[22px] shrink-0 select-none object-contain"
                />
              ) : (
                <Icon size={18} strokeWidth={on ? 2.4 : 1.9} />
              )}
              <span className="truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-2.5 top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-bold tabular-nums text-zinc-950">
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
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold transition active:scale-95 ${
            Boolean(activeDrawerItem) || drawerOpen
              ? isLight
                ? "bg-[#2A67E8]/10 text-[#2A67E8]"
                : "bg-[#2D5BFF]/16 text-[#7DA0FF]"
              : isLight
                ? "hover:bg-[#EEF2F7] hover:text-[#0A1A36]"
                : "hover:bg-[#161B26] hover:text-white"
          }`}
        >
          <AlignRightIcon key={`mob-${iconReplayKey}`} size={19} />
          <span className="truncate">เมนูขวา</span>
        </button>
      </nav>
    </div>
  );
}
