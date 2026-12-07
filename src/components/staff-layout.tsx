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

const JAGUAR_ACTIVE_PILL =
  "border-amber-400/80 bg-gradient-to-r from-[#092918] via-[#0e3922] to-[#261b06] text-amber-200 shadow-[0_4px_16px_rgb(16_185_129/0.32)]";

/**
 * Direct 1-Tap Backoffice Navigation (11 Direct Workspaces — zero nested hidden sub-tabs):
 * 1. pos      - ขายหน้าร้าน POS
 * 2. orders   - รายการออเดอร์
 * 3. stamp    - สมาชิก & ตอกบัตร
 * 4. shift    - ปิดกะ VIP
 * 5. dash     - ภาพรวม & วิเคราะห์
 * 6. menu     - จัดการเมนู & ราคา
 * 7. stock    - คลังสต็อก & หม้อต้ม
 * 8. ledger   - บัญชีรายรับ-จ่าย
 * 9. vault    - ตู้เซฟเก็บกำไร
 * 10. bot     - บอทแชท AI (Telegram & Messenger)
 * 11. settings - ตั้งค่าระบบ & บันทึก
 */
export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    id: "pos",
    label: "ขายหน้าร้าน POS",
    short: "ขาย POS",
    hint: "คิดเงินด่วน ออกบิลหน้าร้าน และพิมพ์การ์ดสลิป VIP",
    img: "/brand/staff/nav-png/pos.png",
    group: "front",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "orders",
    label: "รายการออเดอร์",
    short: "ออเดอร์",
    hint: "รับบิล จัดส่งเดลิเวอรี่ และแก้ไขสถานะออเดอร์สด",
    img: "/brand/staff/nav-png/orders.png",
    group: "front",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "stamp",
    label: "สมาชิก & ตอกบัตร",
    short: "สมาชิก/แต้ม",
    hint: "ค้นหาสมาชิก 10 รายการต่อหน้า ตอกบัตร 10 แถม 1 และแก้ไขข้อมูลลูกค้า",
    img: "/brand/staff/nav-png/stamp.png",
    group: "front",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-amber-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "shift",
    label: "สรุปปิดกะ VIP",
    short: "ปิดกะ",
    drawerHint: "นับเงินสด · ออกใบเสร็จทอง PNG",
    hint: "ตรวจนับเงินสด สรุปยอดกะ และออกใบเสร็จทอง VIP ส่งแชท",
    img: "/brand/staff/nav-png/shift.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "dash",
    label: "ภาพรวม & วิเคราะห์",
    short: "ภาพรวม",
    drawerHint: "ยอดขาย · VIP Radar · Heatmap",
    hint: "ยอดขาย เรดาร์ลูกค้าประจำ VIP และช่วงเวลาทอง 7×24",
    img: "/brand/staff/nav-png/dash.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "menu",
    label: "จัดการเมนู & ราคา",
    short: "จัดการเมนู",
    drawerHint: "เพิ่มสินค้า · แก้ราคา · เปิด/ปิดของ",
    hint: "เพิ่มรายการสินค้าใหม่ แก้ราคา และเปิด/ปิดสินค้าหมด",
    img: "/brand/staff/nav-png/menu.png",
    group: "stock",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "stock",
    label: "คลังสต็อก & หม้อต้ม",
    short: "สต็อก",
    drawerHint: "นับสต็อก · รับของเข้า · หม้อต้ม",
    hint: "นับสต็อก รับของเข้า และติดตามรอบต้มน้ำสมุนไพร",
    img: "/brand/staff/nav-png/stock.png",
    group: "stock",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-sky-400",
    auraLight: "border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    drawerHint: "รายรับ-จ่าย · 3 กระเป๋าเงิน",
    hint: "บันทึกค่าใช้จ่าย 3 กระเป๋าเงิน เบิกเงิน และเช็กกำไรสุทธิ",
    img: "/brand/staff/nav-png/ledger.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "vault",
    label: "ตู้เซฟเก็บกำไร",
    short: "ตู้เซฟ",
    drawerHint: "โอนเก็บกำไร · เงินสำรองเจ้าของ",
    hint: "แยกเงินทุนหมุนเวียนและโอนเก็บกำไรเข้าตู้เซฟเจ้าของร้าน",
    img: "/brand/staff/nav-png/vault.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-yellow-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "bot",
    label: "บอทแชท AI",
    short: "บอทแชท",
    drawerHint: "Telegram · Messenger · AI OCR",
    hint: "เชื่อมต่อบอท Telegram, แชทเพจ/กลุ่ม Facebook และสมอง AI อ่านสลิป",
    img: "/brand/v4/png/128/line-chat.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-emerald-400",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
  },
  {
    id: "settings",
    label: "ตั้งค่า & บันทึก",
    short: "ตั้งค่า",
    drawerHint: "โทนสี · ชื่อกะ · บันทึกระบบ",
    hint: "โทนสีหลังบ้าน ชื่อผู้ใช้งานกะนี้ และประวัติกิจกรรมระบบ",
    img: "/brand/staff/nav-png/settings.png",
    group: "finance",
    activeCls: JAGUAR_ACTIVE_PILL,
    dotCls: "bg-amber-400",
    auraLight: "border-slate-200/90 bg-gradient-to-r from-slate-100/90 via-white to-slate-50",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-[#092416] via-[#0d1c14] to-[#191509]",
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

const PRIMARY_MOBILE_IDS: OwnerView[] = ["pos", "orders", "stamp", "shift", "dash"];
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

  // Keep the active pill centered horizontally without ever scrolling the vertical window
  useEffect(() => {
    const rail = mobileNavRef.current;
    const btn = rail?.querySelector<HTMLElement>(`#staff-tab-${activeView}`);
    if (!rail || !btn) return;
    const targetLeft = Math.max(0, btn.offsetLeft - (rail.clientWidth - btn.offsetWidth) / 2);
    rail.scrollTo({ left: targetLeft, behavior: "smooth" });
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

          {/* Center (md+): Inline Search when active so it takes zero extra vertical row */}
          {showSearch && (
            <div className="hidden min-w-0 flex-1 justify-center px-2 md:flex">
              <div className="relative w-full max-w-xs lg:max-w-sm">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="ค้นหาสินค้า หรือรหัสออเดอร์..."
                  aria-label="ค้นหาสินค้า หรือรหัสออเดอร์"
                  className={`h-9 w-full rounded-xl border pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isLight
                      ? "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400"
                      : "border-white/12 bg-white/6 text-white placeholder:text-white/45"
                  }`}
                />
              </div>
            </div>
          )}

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

        {/* Desktop & Tablet (md+): Unified Full-Width 1-Tap 11-Workspace Pill Dock */}
        <nav id="staff-direct-nav" aria-label="แถบนำทางหลังบ้านครบทุกหมวด" className="mt-2 hidden md:block">
          <div
            ref={mobileNavRef}
            className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 xl:mx-0 xl:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {STAFF_NAV_ITEMS.map((item) => {
              const on = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`staff-tab-${item.id}`}
                  aria-current={on ? "page" : undefined}
                  onClick={() => handleSelectView(item.id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold whitespace-nowrap transition active:scale-95 ${
                    on
                      ? item.activeCls
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80 hover:border-amber-400/35 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span
                    className={`inline-flex size-5.5 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                      on
                        ? "border-amber-300 bg-black/30 shadow-[0_0_8px_rgba(251,191,36,0.35)]"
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

      {/* Main Content Container (no duplicate title banner — each workspace renders its single MedallionSectionHeader) */}
      <div className="px-3 pt-2.5 sm:px-5 sm:pt-3">
        {showSearch && (
          <div className="mb-2.5 md:hidden">
            <div className="relative w-full">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า หรือรหัสออเดอร์..."
                className={`min-h-[42px] w-full rounded-xl border pl-9 pr-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)]"
                }`}
                id="owner-search"
              />
            </div>
          </div>
        )}

        {/* Active View Content — padded at bottom on mobile so Fixed Bottom Bar never covers content */}
        <div className="min-w-0 pb-24 md:pb-8">{children}</div>
      </div>

      {/* Mobile Secondary Menu Drawer ("เมนูเพิ่ม") — 1-Tap Direct Access to all remaining workspaces */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="เมนูเพิ่มเติม"
            onClick={(e) => e.stopPropagation()}
            className={`rounded-t-3xl border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl ${
              isLight ? "border-slate-200 bg-white text-slate-900" : "border-amber-400/35 bg-[#08130d] text-white"
            }`}
            id="mobile-more-drawer"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <span className="font-display text-sm font-extrabold text-amber-300">เมนูจัดการร้าน (กดเข้าตรง 1 แตะ)</span>
                <p className="text-[11px] opacity-70">ไม่ซ้อนหลายชั้น · เลือกหน้าแล้วเข้าทำงานทันที</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  setMoreOpen(false);
                }}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[var(--fy-border)]"
                aria-label="ปิดเมนูเพิ่มเติม"
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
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
                    className={`flex min-h-[58px] items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                      on
                        ? item.activeCls
                        : isLight
                          ? "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                          : "border-amber-400/25 bg-[#0e1f16] text-white/95 hover:border-amber-400/60"
                    }`}
                  >
                    <span
                      className={`inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border p-1 ${
                        on
                          ? "border-amber-300 bg-black/40"
                          : "border-amber-400/60 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
                      }`}
                    >
                      <img
                        src={item.img}
                        alt=""
                        aria-hidden="true"
                        width={28}
                        height={28}
                        decoding="async"
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold">{item.short}</span>
                      {item.drawerHint && (
                        <span className={`block truncate text-[10px] font-medium ${on ? "text-amber-100/90" : "opacity-65"}`}>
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
            : "border-amber-400/25 bg-[#08120d]/[0.98] text-white/75 shadow-[0_-4px_20px_rgb(0_0_0/0.6)]"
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
                    : "bg-emerald-500/15 text-amber-300"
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
                ? "bg-amber-50 text-amber-800"
                : "bg-amber-500/15 text-amber-300"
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
