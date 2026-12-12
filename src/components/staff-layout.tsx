import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import type { OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/lib/staff-views";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";
import { playNavSfx, playSfx, unlockSfx } from "@/lib/sfx";

/**
 * Single source of truth for every /staff workspace entry.
 * Each view is reachable from exactly ONE place:
 *  - CORE_DOCK_IDS → header dock (md+) / bottom dock (< md), the 5 jobs done every shift
 *  - everything else → right drawer (#mobile-header-more)
 */
export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  drawerHint?: string;
  medallion: string;
}

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  { id: "dash", label: "ภาพรวม & วิเคราะห์", short: "ภาพรวม", medallion: "/icons/3d/staff-chart.webp" },
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขาย POS", medallion: "/icons/3d/staff-pos.webp" },
  { id: "orders", label: "รายการออเดอร์", short: "ออเดอร์", medallion: "/icons/3d/staff-delivery.webp" },
  { id: "stamp", label: "สมาชิก & ตอกบัตร", short: "สมาชิก", medallion: "/icons/3d/ui-stamp.webp" },
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", medallion: "/icons/3d/staff-cashbox.webp" },
  {
    id: "stock",
    label: "คลังสต็อก",
    short: "สต็อก",
    drawerHint: "นับสต็อก · รับของเข้า · ตัดเสีย",
    medallion: "/icons/3d/ui-box-in.webp",
  },
  {
    id: "boil",
    label: "คำนวณหม้อต้ม",
    short: "หม้อต้ม",
    drawerHint: "ต้นทุนต่อขวด · วางแผนผลิต · ประวัติหม้อ",
    medallion: "/icons/3d/pot-boil.webp",
  },
  {
    id: "perks",
    label: "แจก + แถม + โควต้า พนง",
    short: "แจก/แถม",
    drawerHint: "แจกฟรี · แถมลูกค้า · โควต้าพนักงาน",
    medallion: "/icons/3d/pt-plus-gold.webp",
  },
  {
    id: "staffbuy",
    label: "พนงซื้อราคาทุน",
    short: "พนงซื้อทุน",
    drawerHint: "ซื้อราคาทุน · แยกตามพนักงาน/หมวด",
    medallion: "/icons/3d/ui-store.webp",
  },
  {
    id: "menu",
    label: "จัดการเมนู & ราคา",
    short: "จัดการเมนู",
    drawerHint: "เพิ่มสินค้า · แก้ราคา · เปิด/ปิดของ",
    medallion: "/icons/3d/ui-list.webp",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    drawerHint: "รายรับ-จ่าย · 3 กระเป๋าเงิน",
    medallion: "/icons/3d/ui-ledger.webp",
  },
  {
    id: "vault",
    label: "ตู้เซฟเก็บกำไร",
    short: "ตู้เซฟ",
    drawerHint: "โอนเก็บกำไร · เงินสำรองเจ้าของ",
    medallion: "/brand/pos-ui/action-vault.png",
  },
  {
    id: "bot",
    label: "บอทแชท AI",
    short: "บอทแชท",
    drawerHint: "Telegram · Messenger · AI OCR",
    medallion: "/icons/3d/ui-telegram.webp",
  },
  {
    id: "settings",
    label: "ตั้งค่า & บันทึก",
    short: "ตั้งค่า",
    drawerHint: "เทมเพลตสี · เสียง · ชื่อกะ · บันทึกระบบ",
    medallion: "/brand/staff/nav-png/settings.png",
  },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders"];

/** The 5 every-shift jobs: identical on desktop header dock and mobile bottom dock. */
const CORE_DOCK_IDS: OwnerView[] = ["dash", "pos", "orders", "stamp", "shift"];
const CORE_DOCK_ITEMS = STAFF_NAV_ITEMS.filter((i) => CORE_DOCK_IDS.includes(i.id));
const DRAWER_ADMIN_ITEMS = STAFF_NAV_ITEMS.filter((i) => !CORE_DOCK_IDS.includes(i.id));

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
    playNavSfx(id);
    onViewChange(id);
    setDrawerOpen(false);
  };

  const toggleDrawer = () => {
    unlockSfx();
    playSfx(drawerOpen ? "drawerClose" : "drawerOpen");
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
                playSfx("drawerClose");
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

          {/* Right: Search + drawer menu (POS lives in the dock — no duplicate "+ เปิดบิล" CTA) */}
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

        {activeDrawerItem && (
          <button
            type="button"
            id="staff-drawer-crumb"
            onClick={toggleDrawer}
            aria-label={`เปิดเมนูจัดการ · ตอนนี้อยู่ที่ ${activeDrawerItem.label}`}
            className={`mb-3 inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-xs font-bold md:hidden ${
              isLight
                ? "border-[#E2E8F0] bg-white text-[#0A1A36]"
                : "border-[#FFC400]/35 bg-[#0C1510] text-[#FFC400]"
            }`}
          >
            <BadgeIcon name="ui-menu" size="2xs" />
            <span className="text-[#94A3B8]">เมนู</span>
            <span aria-hidden>›</span>
            <img
              src={activeDrawerItem.medallion}
              alt=""
              width={18}
              height={18}
              decoding="async"
              className="size-[18px] object-contain"
            />
            <span>{activeDrawerItem.label}</span>
          </button>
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

                    {/* Back-office workspaces not in the dock (each view appears once) */}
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
                          playSfx("refresh");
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
                          playSfx(isLight ? "toggleOff" : "toggleOn");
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
                        playSfx("lock");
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

      {/* Mobile 5-slot dock (< md) — same 5 jobs as the desktop header dock; drawer via header menu */}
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

      </nav>
    </div>
  );
}
