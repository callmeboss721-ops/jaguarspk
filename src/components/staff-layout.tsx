import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  Bot,
  ChartColumn,
  ClipboardCheck,
  LayoutGrid,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Stamp,
  Sun,
  Vault,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/lib/staff-views";
import { BadgeIcon, CleanWordmark, type BadgeIconName } from "@/components/ui/badge-icon";
import { playSfx, unlockSfx } from "@/lib/sfx";

export type StaffNavGroup = "front" | "stock" | "finance";

export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  hint: string;
  drawerHint?: string;
  img: string;
  medallion: string;
  badgeIcon?: BadgeIconName;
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
  "border-[#00A651]/45 bg-[#00A651]/15 text-[#A6FF00]";

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    id: "dash",
    label: "ภาพรวม & วิเคราะห์",
    short: "ภาพรวม",
    drawerHint: "ยอดขาย · กราฟ · สินค้าขายดี",
    hint: "แดชบอร์ดยอดขายสดและแนวโน้มรายวัน",
    img: "/brand/staff/nav-png/dash.png",
    medallion: "/brand/staff/nav-png/dash.png",
    icon: ChartColumn,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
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
    auraDark: "border-white/10 bg-[#0C1510]",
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
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "stamp",
    label: "สมาชิก & ตอกบัตร",
    short: "สมาชิก",
    hint: "ค้นหาสมาชิก ตอกบัตร 10 แถม 1 และแก้ไขข้อมูลลูกค้า",
    img: "/icons/3d/ui-stamp.webp",
    medallion: "/icons/3d/ui-stamp.webp",
    badgeIcon: "ui-stamp",
    icon: Stamp,
    group: "front",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "stock",
    label: "คลังสต็อก & หม้อต้ม",
    short: "สต็อก",
    drawerHint: "นับสต็อก · รับของเข้า · หม้อต้ม",
    hint: "นับสต็อก รับของเข้า และติดตามรอบต้มน้ำสมุนไพร",
    img: "/icons/3d/pot-boil.webp",
    medallion: "/icons/3d/pot-boil.webp",
    badgeIcon: "pot-boil",
    icon: Package,
    group: "stock",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-sky-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "menu",
    label: "จัดการเมนู & ราคา",
    short: "จัดการเมนู",
    drawerHint: "เพิ่มสินค้า · แก้ราคา · เปิด/ปิดของ",
    hint: "เพิ่มรายการสินค้าใหม่ แก้ราคา และเปิด/ปิดสินค้าหมด",
    img: "/icons/3d/ui-list.webp",
    medallion: "/icons/3d/ui-list.webp",
    badgeIcon: "ui-list",
    icon: LayoutGrid,
    group: "stock",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "shift",
    label: "สรุปปิดกะ VIP",
    short: "ปิดกะ",
    drawerHint: "นับเงินสด · ออกใบสรุปกะ",
    hint: "ตรวจนับเงินสด สรุปยอดกะ และส่งสรุปเข้า Telegram",
    img: "/icons/3d/ui-shift.webp",
    medallion: "/icons/3d/ui-shift.webp",
    badgeIcon: "ui-shift",
    icon: ClipboardCheck,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    drawerHint: "รายรับ-จ่าย · 3 กระเป๋าเงิน",
    hint: "บันทึกค่าใช้จ่าย 3 กระเป๋าเงิน เบิกเงิน และเช็กกำไรสุทธิ",
    img: "/icons/3d/ui-ledger.webp",
    medallion: "/icons/3d/ui-ledger.webp",
    badgeIcon: "ui-ledger",
    icon: Wallet,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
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
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "bot",
    label: "บอทแชท AI",
    short: "บอทแชท",
    drawerHint: "Telegram · Messenger · AI OCR",
    hint: "เชื่อมต่อบอท Telegram, แชทเพจ Facebook และ AI อ่านสลิป",
    img: "/icons/3d/ui-telegram.webp",
    medallion: "/icons/3d/ui-telegram.webp",
    badgeIcon: "ui-telegram",
    icon: Bot,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
  {
    id: "settings",
    label: "ตั้งค่า & บันทึก",
    short: "ตั้งค่า",
    drawerHint: "โทนสี · ชื่อกะ · บันทึกระบบ",
    hint: "โทนสีหลังบ้าน ชื่อผู้ใช้งานกะนี้ และประวัติกิจกรรมระบบ",
    img: "/brand/staff/nav-png/settings.png",
    medallion: "/brand/staff/nav-png/settings.png",
    icon: Settings,
    group: "finance",
    activeCls: CORBEL_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200 bg-white",
    auraDark: "border-white/10 bg-[#0C1510]",
  },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders"];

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
      className={`relative isolate min-h-[88vh] min-w-0 overflow-x-clip ${
        isLight ? "bg-[#F5F7FB] text-[#0A1A36]" : "bg-[#060B08] text-white"
      }`}
    >
      {/* Compact Sticky Top Header */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2 backdrop-blur-md sm:px-5 ${
          isLight
            ? "border-[#E2E8F0] bg-white/95 text-[#0A1A36]"
            : "border-[#FFC400]/16 bg-[#060B08]/95 text-white"
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2.5">
          {/* Left: Standalone ui-back + 3067 Avatar + CleanWordmark (with ui-crown) */}
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <Link
              to="/"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
              }}
              className="jg-medallion-btn shrink-0 no-underline"
              aria-label="กลับหน้าร้าน"
              id="staff-back"
            >
              <BadgeIcon name="ui-back" size="md" />
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <CleanWordmark compact showAvatar showCrown />
              {!isOwner && staffName && (
                <span
                  className={`hidden max-w-[100px] truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:inline-block ${
                    isLight
                      ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#5B677D]"
                      : "border-[#00A651]/30 bg-[#111D16] text-[#94A3B8]"
                  }`}
                >
                  {staffName}
                </span>
              )}
            </div>
          </div>

          {/* Center (md+): Floating Dock Tab Bar (zero <svg>, 100% 3D raster medallions) */}
          <nav
            id="staff-direct-nav"
            aria-label="เมนูหลักหลังบ้าน"
            className="hidden items-center md:flex"
          >
            <div
              className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-1 ${
                isLight
                  ? "border-[#E2E8F0] bg-[#EEF2F7]"
                  : "border-[#FFC400]/22 bg-[#0C1510]"
              }`}
            >
              {CORE_DOCK_ITEMS.map((item) => {
                const on = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => handleSelectView(item.id)}
                    className={`relative inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition active:scale-[0.98] ${
                      on
                        ? "text-[#050816]"
                        : isLight
                          ? "text-[#5B677D] hover:bg-black/5 hover:text-[#0A1A36]"
                          : "text-[#94A3B8] hover:bg-[#111D16] hover:text-white"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="staff-corbel-dock-pill"
                        transition={{ duration: 0.24, ease: EXPO }}
                        className="absolute inset-0 rounded-full bg-[#A6FF00]"
                      />
                    )}
                    <img
                      src={item.medallion}
                      alt=""
                      width={22}
                      height={22}
                      decoding="async"
                      className="relative z-10 size-[22px] shrink-0 select-none object-contain"
                    />
                    <span className="relative z-10">{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span
                        className={`relative z-10 rounded-full px-1.5 text-[10px] font-extrabold tabular-nums ${
                          on
                            ? "bg-[#050816] text-[#A6FF00]"
                            : "bg-[#FFC400] text-[#050816]"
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
                  className="relative inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap text-[#050816] transition active:scale-[0.98]"
                >
                  <motion.span
                    layoutId="staff-corbel-dock-pill"
                    transition={{ duration: 0.24, ease: EXPO }}
                    className="absolute inset-0 rounded-full bg-[#FFC400]"
                  />
                  <img
                    src={activeDrawerItem.medallion}
                    alt=""
                    width={22}
                    height={22}
                    decoding="async"
                    className="relative z-10 size-[22px] shrink-0 select-none object-contain"
                  />
                  <span className="relative z-10">{activeDrawerItem.short}</span>
                </button>
              )}
            </div>
          </nav>

          {/* Right: Search + "+ เปิดบิล" (#A6FF00 dark text + ui-plus) + standalone ui-menu */}
          <div className="flex shrink-0 items-center gap-2">
            {showSearch && (
              <div className="relative hidden w-48 xl:block">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2">
                  <BadgeIcon name="ui-search" size="2xs" />
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="ค้นหา..."
                  aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                  className={`h-10 w-full rounded-full border pl-9 pr-3 text-xs transition focus:outline-none ${
                    isLight
                      ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36] placeholder:text-[#8A94A6] focus:border-[#00A651] focus:bg-white"
                      : "border-[#00A651]/25 bg-[#111D16] text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00]"
                  }`}
                />
              </div>
            )}

            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => handleSelectView("pos")}
                className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-full border border-[#A6FF00] bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
                id="header-quick-new-order"
              >
                <BadgeIcon name="ui-plus" size="xs" />
                <span>+ เปิดบิล</span>
              </button>
            )}

            <button
              type="button"
              id="mobile-header-more"
              data-drawer-toggle="staff-drawer-toggle"
              aria-label="เปิดเมนูจัดการร้านและตั้งค่า"
              aria-expanded={drawerOpen}
              onClick={toggleDrawer}
              className="jg-medallion-btn"
            >
              <BadgeIcon name="ui-menu" size="md" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="relative z-10 mx-auto max-w-[1440px] px-3 pt-4 sm:px-5 sm:pt-5">
        {showSearch && (
          <div className="mb-3 xl:hidden">
            <div className="relative w-full">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <BadgeIcon name="ui-search" size="xs" />
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า หรือรหัสออเดอร์..."
                aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                className={`min-h-[44px] w-full rounded-xl border pl-10 pr-4 text-base transition focus:outline-none md:text-sm ${
                  isLight
                    ? "border-[#E2E8F0] bg-white text-[#0A1A36] placeholder:text-[#8A94A6] focus:border-[#00A651]"
                    : "border-[#00A651]/25 bg-[#0C1510] text-white placeholder:text-[#94A3B8] focus:border-[#A6FF00]"
                }`}
                id="owner-search"
              />
            </div>
          </div>
        )}

        <div className="min-w-0 pb-28 md:pb-10">{children}</div>
      </div>

      {/* Unified Right-Side Slide-Over Drawer (Desktop & Mobile) */}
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
                  id="mobile-header-popover"
                  data-drawer-id="staff-right-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="เมนูจัดการร้านหลังบ้าน"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.16, ease: EXPO }}
                  onClick={(e) => e.stopPropagation()}
                  className={`flex h-full w-full max-w-[320px] flex-col justify-between overflow-y-auto border-l p-5 shadow-2xl ${
                    isLight
                      ? "border-[#E2E8F0] bg-white text-[#0A1A36]"
                      : "border-[#FFC400]/18 bg-[#0C1510] text-white"
                  }`}
                >
                  <div className="grid gap-4">
                    {/* Drawer Top Header */}
                    <div
                      className={`flex items-center justify-between border-b pb-3.5 ${
                        isLight ? "border-[#E2E8F0]" : "border-white/10"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <BadgeIcon name={isOwner ? "ui-crown" : "ui-verify"} size="sm" />
                          <p className="truncate font-display text-sm font-bold">เมนูจัดการร้าน &amp; การเงิน</p>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                          {isOwner ? "สิทธิ์เจ้าของร้าน · เต็มระบบ" : `กะพนักงาน · ${staffName || "ออนไลน์"}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนูจัดการ"
                        onClick={() => setDrawerOpen(false)}
                        className="jg-medallion-btn"
                      >
                        <BadgeIcon name="ui-close" size="md" />
                      </button>
                    </div>

                    {/* All 7 Management Workspaces */}
                    <div className="grid gap-1.5">
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                        คลัง · บัญชีการเงิน · ระบบร้าน
                      </p>
                      {DRAWER_ADMIN_ITEMS.map((item) => {
                        const on = activeView === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            id={`staff-more-${item.id}`}
                            onClick={() => handleSelectView(item.id)}
                            className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-3 py-2 text-left transition active:scale-[0.985] ${
                              on
                                ? isLight
                                  ? "border-[#00A651]/40 bg-[#00A651]/10 text-[#0A1A36]"
                                  : "border-[#A6FF00]/55 bg-[#111D16] text-white"
                                : isLight
                                  ? "border-transparent hover:border-[#E2E8F0] hover:bg-[#EEF2F7]"
                                  : "border-white/5 bg-[#060B08]/60 hover:border-[#00A651]/35 hover:bg-[#111D16]"
                            }`}
                          >
                            <img
                              src={item.medallion}
                              alt=""
                              width={32}
                              height={32}
                              decoding="async"
                              className="size-8 shrink-0 select-none object-contain"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-bold">{item.label}</span>
                              {item.drawerHint && (
                                <span className="block truncate text-[10px] text-[#94A3B8]">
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
                    className={`mt-6 grid gap-2.5 border-t pt-4 ${
                      isLight ? "border-[#E2E8F0]" : "border-white/10"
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
                        className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36]"
                            : "border-[#00A651]/25 bg-[#111D16] text-white hover:border-[#00A651]/50"
                        }`}
                      >
                        <BadgeIcon name="ui-refresh" size="xs" className={loading ? "animate-spin" : ""} />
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
                        className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36]"
                            : "border-[#00A651]/25 bg-[#111D16] text-white hover:border-[#00A651]/50"
                        }`}
                      >
                        {isLight ? <Moon size={16} /> : <Sun size={16} className="text-[#FFC400]" />}
                        <span>{isLight ? "โหมดมืด" : "โหมดสว่าง"}</span>
                      </button>

                      <button
                        type="button"
                        id="owner-sound-toggle"
                        onClick={onToggleSound}
                        className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition active:scale-95 ${
                          isLight
                            ? "border-[#E2E8F0] bg-[#EEF2F7] text-[#0A1A36]"
                            : "border-[#00A651]/25 bg-[#111D16] text-white hover:border-[#00A651]/50"
                        }`}
                      >
                        <BadgeIcon name="ui-sound" size="xs" className={soundOn ? "" : "opacity-45 grayscale"} />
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
                      className="jg-clean-btn-danger flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#EF4444]/35 bg-[#1F0D0D] px-4 text-xs font-bold text-rose-100 transition hover:border-[#EF4444]/65 active:scale-95"
                    >
                      <BadgeIcon name="ui-logout-red" size="sm" />
                      <span>ล็อกกะ / ออกจากระบบ</span>
                    </button>
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Mobile Floating Gold-Bordered 5-Slot Dock (< md) */}
      <nav
        aria-label="แถบนำทางหลักมือถือ"
        id="mobile-bottom-nav"
        className={`fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-5 gap-1 rounded-2xl border p-1.5 backdrop-blur-xl md:hidden ${
          isLight
            ? "border-[#E2E8F0] bg-white/95 text-[#5B677D] shadow-lg"
            : "border-[#FFC400]/28 bg-[#0C1510]/95 text-[#94A3B8] shadow-[0_16px_36px_rgba(0,0,0,0.85)]"
        }`}
      >
        {CORE_DOCK_ITEMS.map((item) => {
          const on = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              id={`staff-bottom-${item.id}`}
              aria-current={on ? "page" : undefined}
              onClick={() => handleSelectView(item.id)}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition active:scale-95 ${
                on
                  ? isLight
                    ? "bg-[#00A651]/12 text-[#00A651]"
                    : "border border-[#A6FF00]/45 bg-[#111D16] text-[#A6FF00]"
                  : isLight
                    ? "hover:bg-[#EEF2F7] hover:text-[#0A1A36]"
                    : "hover:bg-[#111D16] hover:text-white"
              }`}
            >
              <img
                src={item.medallion}
                alt=""
                width={24}
                height={24}
                decoding="async"
                className="size-6 shrink-0 select-none object-contain"
              />
              <span className="truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-1.5 top-1 grid min-w-4 place-items-center rounded-full bg-[#FFC400] px-1 text-[9px] font-extrabold tabular-nums text-[#050816]">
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
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold transition active:scale-95 ${
            Boolean(activeDrawerItem) || drawerOpen
              ? isLight
                ? "bg-[#00A651]/12 text-[#00A651]"
                : "border border-[#FFC400]/45 bg-[#111D16] text-[#FFC400]"
              : isLight
                ? "hover:bg-[#EEF2F7] hover:text-[#0A1A36]"
                : "hover:bg-[#111D16] hover:text-white"
          }`}
        >
          <BadgeIcon name="ui-menu" size="xs" />
          <span className="truncate">เมนูขวา</span>
        </button>
      </nav>
    </div>
  );
}
