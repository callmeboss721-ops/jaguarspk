import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Crown,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";

export type StaffNavGroup = "front" | "stock" | "finance";

export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  hint: string;
  img: string;
  group: StaffNavGroup;
}

export const STAFF_NAV_GROUPS: {
  id: StaffNavGroup;
  label: string;
  dotCls: string;
  pillCls: string;
  activeCls: string;
}[] = [
  {
    id: "front",
    label: "ขายหน้าร้าน",
    dotCls: "bg-emerald-400",
    pillCls: "border-emerald-500/25 bg-emerald-950/35 text-emerald-100/85 hover:border-emerald-400/50",
    activeCls: "border-emerald-400 bg-emerald-600 text-white shadow-sm",
  },
  {
    id: "stock",
    label: "คลัง & เมนู",
    dotCls: "bg-sky-400",
    pillCls: "border-sky-500/25 bg-sky-950/35 text-sky-100/85 hover:border-sky-400/50",
    activeCls: "border-sky-400 bg-sky-600 text-white shadow-sm",
  },
  {
    id: "finance",
    label: "การเงิน & ระบบ",
    dotCls: "bg-amber-400",
    pillCls: "border-amber-500/25 bg-amber-950/35 text-amber-100/85 hover:border-amber-400/50",
    activeCls: "border-amber-400 bg-amber-500 text-[#071f12] shadow-sm",
  },
];

/**
 * Complete 9-item PNG Menu organized into 3 clean Mini-Backoffice Categories.
 * Every single item sits directly on the navigation bar — zero "More" popups or extra clicks.
 */
export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  // 1. หมวดขายหน้าร้าน (Front Desk)
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขาย POS", hint: "คิดเงิน & ใบเสร็จ", img: "/brand/staff/nav-png/pos.png", group: "front" },
  { id: "stamp", label: "ปั๊มแต้ม QR", short: "ปั๊มแต้ม", hint: "สแกนบัตร 10 แถม 1", img: "/brand/staff/nav-png/stamp.png", group: "front" },
  { id: "orders", label: "บอร์ดออเดอร์", short: "ออเดอร์", hint: "รับส่งเดลิเวอรี่", img: "/brand/staff/nav-png/orders.png", group: "front" },

  // 2. หมวดคลัง & เมนู (Catalog & Stock)
  { id: "stock", label: "เช็กสต๊อกสินค้า", short: "เช็กสต๊อก", hint: "นับของ & รับเข้า", img: "/brand/staff/nav-png/stock.png", group: "stock" },
  { id: "menu", label: "เมนู & ราคาขาย", short: "เมนู/ราคา", hint: "รายการ & สถานะของ", img: "/brand/staff/nav-png/menu.png", group: "stock" },

  // 3. หมวดการเงิน & ระบบ (Finance & System)
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", hint: "นับแบงค์ & ส่งยอด", img: "/brand/staff/nav-png/shift.png", group: "finance" },
  { id: "ledger", label: "บัญชีรับ-จ่าย", short: "บัญชีร้าน", hint: "เดินบัญชี & สลิป", img: "/brand/staff/nav-png/ledger.png", group: "finance" },
  { id: "dash", label: "ภาพรวมยอดขาย", short: "ยอดขาย", hint: "สรุปยอด & ลูกค้า", img: "/brand/staff/nav-png/dash.png", group: "finance" },
  { id: "settings", label: "ตั้งค่าระบบ", short: "ตั้งค่า", hint: "ชื่อพนักงาน & หน้าจอ", img: "/brand/staff/nav-png/settings.png", group: "finance" },
];

const SHOW_SEARCH_VIEWS: OwnerView[] = ["pos", "orders", "menu"];

interface StaffLayoutProps {
  isOwner: boolean;
  activeView: OwnerView;
  onViewChange: (v: OwnerView) => void;
  staffName: string;
  shiftTime: string;
  shiftRunning: boolean;
  onToggleShift: () => void;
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
  shiftTime,
  shiftRunning,
  onToggleShift,
  search,
  onSearchChange,
  loading,
  onRefresh,
  soundOn,
  onToggleSound,
  activeOrders,
  todayRevenue,
  onLogout,
  children,
}: StaffLayoutProps) {
  const currentItem = STAFF_NAV_ITEMS.find((i) => i.id === activeView) ?? STAFF_NAV_ITEMS[0];
  const showSearch = SHOW_SEARCH_VIEWS.includes(activeView);

  return (
    <div className="grid min-h-[82vh] grid-cols-1 lg:grid-cols-[248px_1fr]">
      {/* ── Desktop Grouped Mini-Backoffice Sidebar (lg+) ── */}
      <aside
        className="hidden flex-col border-r border-[var(--fy-border)] bg-[var(--fy-muted)] p-3.5 lg:flex"
        aria-label="แถบเมนูหลังบ้าน"
      >
        <div className="flex items-center justify-between gap-2 pb-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-[var(--fy-fg-m)] hover:text-white no-underline"
            id="staff-sidebar-store"
          >
            <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-8 w-auto object-contain" />
          </Link>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
              isOwner
                ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/45"
                : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
            }`}
          >
            {isOwner ? <Crown size={11} /> : <ShieldCheck size={11} />}
            {isOwner ? "เจ้าของร้าน" : "พนักงาน"}
          </span>
        </div>

        <nav className="flex-1 space-y-3.5 overflow-y-auto pr-0.5" aria-label="หมวดหมู่หลังบ้าน">
          {STAFF_NAV_GROUPS.map((grp) => {
            const items = STAFF_NAV_ITEMS.filter((i) => i.group === grp.id);
            return (
              <div key={grp.id}>
                <p className="flex items-center gap-1.5 px-2 pb-1 text-[11px] font-bold text-[var(--fy-fg-m)]">
                  <span className={`size-1.5 rounded-full ${grp.dotCls}`} />
                  {grp.label}
                </p>
                <div className="grid gap-1">
                  {items.map((item) => {
                    const active = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        id={`staff-side-${item.id}`}
                        aria-current={active ? "page" : undefined}
                        onClick={() => onViewChange(item.id)}
                        className={`fy-nav-btn !py-2 ${active ? "ring-1 ring-emerald-400/50" : ""}`}
                      >
                        <img
                          src={item.img}
                          alt=""
                          width={64}
                          height={64}
                          decoding="async"
                          className="size-7 shrink-0 object-contain"
                        />
                        <span className="min-w-0 flex-1 text-left leading-tight">
                          <span className="block truncate text-[13px] font-bold">{item.label}</span>
                          <span className={`block truncate text-[10px] ${active ? "text-white/75" : "text-[var(--fy-fg-m)]"}`}>
                            {item.hint}
                          </span>
                        </span>
                        {item.id === "orders" && activeOrders.length > 0 && (
                          <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black">
                            {activeOrders.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Clean Shift Footer */}
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/30 p-3">
          <div className="flex items-center justify-between text-[11px] text-white/70">
            <span className="truncate font-semibold">{staffName || "พนักงานกะดึก"}</span>
            <span className="font-mono font-bold text-emerald-300">{shiftTime}</span>
          </div>
          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={onToggleShift}
              className="inline-flex min-h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[11px] font-bold text-white hover:bg-white/15"
            >
              {shiftRunning ? <Pause size={12} /> : <Play size={12} />}
              {shiftRunning ? "พักกะ" : "เริ่มกะ"}
            </button>
            <Link
              to="/"
              className="inline-flex min-h-8 items-center justify-center gap-1 rounded-lg border border-white/15 px-2.5 text-[11px] font-bold text-white/80 hover:text-white no-underline"
              id="staff-back-desktop"
            >
              <ArrowLeft size={12} /> หน้าร้าน
            </Link>
          </div>
        </div>
      </aside>

      {/* ── Main Content Column ── */}
      <div className="min-w-0 p-3 sm:p-4">
        {/* Sticky Top Header + Complete 9-PNG Grouped Navigation Bar */}
        <header className="sticky top-0 z-30 -mx-3 -mt-3 mb-3 border-b border-[var(--fy-border)] bg-[#06150d]/95 px-3 py-2.5 backdrop-blur-md sm:-mx-4 sm:-mt-4 sm:px-4">
          {/* Row 1: Crisp Title (never truncates on mobile) + Role + Essential Controls */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to="/"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:text-white no-underline lg:hidden"
                aria-label="กลับหน้าร้าน"
                id="staff-back"
              >
                <ArrowLeft size={15} />
              </Link>
              <img
                src={currentItem.img}
                alt=""
                width={64}
                height={64}
                className="size-7 shrink-0 object-contain"
              />
              <div className="flex items-center gap-1.5">
                <h1 className="font-display text-sm font-extrabold leading-tight text-white sm:hidden">
                  {currentItem.short}
                </h1>
                <h1 className="hidden font-display text-base font-extrabold leading-tight text-white sm:block">
                  {currentItem.label}
                </h1>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    isOwner
                      ? "border border-amber-400/45 bg-amber-400/15 text-amber-200"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {isOwner ? "เจ้าของ" : "พนักงาน"}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {typeof todayRevenue === "number" && (
                <button
                  type="button"
                  onClick={() => onViewChange("dash")}
                  className="hidden rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-mono text-xs font-extrabold text-amber-300 sm:inline-flex"
                >
                  วันนี้ ฿{todayRevenue.toLocaleString("th-TH")}
                </button>
              )}

              <button
                type="button"
                className="fy-ghost-btn !min-h-8 !px-2"
                onClick={onRefresh}
                disabled={loading}
                aria-label="รีเฟรชข้อมูล"
                id="owner-refresh"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>

              <button
                type="button"
                className="fy-ghost-btn !min-h-8 !px-2"
                onClick={onToggleSound}
                aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                id="owner-sound-toggle"
              >
                {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} className="opacity-50" />}
              </button>

              <button
                type="button"
                className="fy-ghost-btn !min-h-8 !px-2.5 text-xs font-bold"
                onClick={onLogout}
                id="staff-logout"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">ออก</span>
              </button>
            </div>
          </div>

          {/* Row 2 (Mobile & Tablet < lg): All 9 PNG Menu Items Fitted Cleanly On Screen in 2 Grouped Rows — Zero Hidden Tabs, Zero Submenu Clicks! */}
          <nav
            id="staff-direct-nav"
            aria-label="แถบนำทางหลังบ้านครบทุกหมวด"
            className="mt-2 grid gap-1.5 lg:hidden"
          >
            {/* Top Band: ขายหน้าร้าน (3) + คลัง & เมนู (2) = 5 columns */}
            <div className="grid grid-cols-5 gap-1">
              {STAFF_NAV_ITEMS.filter((i) => i.group === "front" || i.group === "stock").map((item) => {
                const on = activeView === item.id;
                const grp = STAFF_NAV_GROUPS.find((g) => g.id === item.group)!;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => onViewChange(item.id)}
                    className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 text-[10px] font-extrabold whitespace-nowrap transition active:scale-95 ${
                      on ? grp.activeCls : grp.pillCls
                    }`}
                  >
                    <img src={item.img} alt="" width={48} height={48} decoding="async" className="size-5 object-contain" />
                    <span>{item.short}</span>
                    {item.id === "orders" && activeOrders.length > 0 && (
                      <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-black">
                        {activeOrders.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Bottom Band: การเงิน & ระบบ (4 columns) */}
            <div className="grid grid-cols-4 gap-1">
              {STAFF_NAV_ITEMS.filter((i) => i.group === "finance").map((item) => {
                const on = activeView === item.id;
                const grp = STAFF_NAV_GROUPS[2];
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => onViewChange(item.id)}
                    className={`relative flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-1.5 py-1 text-[10px] font-extrabold whitespace-nowrap transition active:scale-95 ${
                      on ? grp.activeCls : grp.pillCls
                    }`}
                  >
                    <img src={item.img} alt="" width={44} height={44} decoding="async" className="size-4.5 shrink-0 object-contain" />
                    <span>{item.short}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Row 3: Contextual Search (only on POS / Orders / Menu — Stock has its own filter bar) */}
          {showSearch && (
            <div className="mt-2 relative">
              <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า หรือรหัสออเดอร์..."
                className="min-h-8 w-full rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] pl-8 pr-3 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-1 focus:ring-emerald-400"
                id="owner-search"
              />
            </div>
          )}
        </header>

        {/* Active View Content */}
        <div>{children}</div>
      </div>
    </div>
  );
}
