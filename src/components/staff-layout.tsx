import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Crown,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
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
}[] = [
  { id: "front", label: "ขายหน้าร้าน", dotCls: "bg-emerald-500" },
  { id: "stock", label: "คลัง & เมนู", dotCls: "bg-sky-500" },
  { id: "finance", label: "การเงิน & ระบบ", dotCls: "bg-amber-500" },
];

/**
 * Complete 9-item PNG Menu organized into a POSNova-style Horizontal Top Pill Navigation Bar
 * — zero popups, zero nested clicks, clean Light & Dark SaaS POS aesthetic.
 */
export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  { id: "dash", label: "ภาพรวมยอดขาย", short: "แดชบอร์ด", hint: "สรุปยอด & การวิเคราะห์", img: "/brand/staff/nav-png/dash.png", group: "finance" },
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขาย POS", hint: "คิดเงิน & ออกบิล", img: "/brand/staff/nav-png/pos.png", group: "front" },
  { id: "orders", label: "รายการออเดอร์", short: "ออเดอร์", hint: "บิลเดลิเวอรี่ & หน้าร้าน", img: "/brand/staff/nav-png/orders.png", group: "front" },
  { id: "stamp", label: "ปั๊มแต้มสมาชิก", short: "ปั๊มแต้ม", hint: "สแกน QR / ชื่อเล่น / เบอร์", img: "/brand/staff/nav-png/stamp.png", group: "front" },
  { id: "stock", label: "คลังสินค้า", short: "คลังสต๊อก", hint: "เช็กสต๊อก & รับของเข้า", img: "/brand/staff/nav-png/stock.png", group: "stock" },
  { id: "menu", label: "รายการเมนู & ราคา", short: "เมนู/ราคา", hint: "เปิด-ปิดของหมด & ราคา", img: "/brand/staff/nav-png/menu.png", group: "stock" },
  { id: "ledger", label: "บัญชีรายรับ-จ่าย", short: "บัญชี", hint: "เดินบัญชี & สลิปโอน", img: "/brand/staff/nav-png/ledger.png", group: "finance" },
  { id: "vault", label: "ตัดยอดโอนเก็บกำไร", short: "โอนเก็บ", hint: "เช็กเงินเก็บสะสม & กำไรพร้อมดึง", img: "/brand/staff/nav-png/vault.png", group: "finance" },
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", hint: "นับเงินสดในลิ้นชัก", img: "/brand/staff/nav-png/shift.png", group: "finance" },
  { id: "settings", label: "ตั้งค่าระบบ", short: "ตั้งค่า", hint: "ธีมสี & ชื่อพนักงาน", img: "/brand/staff/nav-png/settings.png", group: "finance" },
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

  return (
    <div className="min-h-[86vh]">
      {/* ── POSNova-Style Top Navigation Bar (Clean Horizontal Pill Tabs + Quick Actions) ── */}
      <header
        className={`sticky top-0 z-30 border-b px-3 py-2.5 backdrop-blur-md sm:px-5 ${
          isLight
            ? "border-slate-200/90 bg-white/95 text-slate-900 shadow-[0_2px_12px_rgb(15_23_42/0.04)]"
            : "border-[var(--fy-border)] bg-[#0b120e]/95 text-white"
        }`}
      >
        {/* Top Row: Brand Logo + Desktop Horizontal Pill Nav + Right Action Cluster */}
        <div className="flex items-center justify-between gap-2">
          {/* Left: Store Link + Brand Identity */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className={`inline-flex size-8 items-center justify-center rounded-xl border transition no-underline ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              }`}
              aria-label="กลับหน้าร้าน"
              id="staff-back"
            >
              <ArrowLeft size={15} />
            </Link>
            <div className="flex items-center gap-1.5">
              <img
                src="/brand/staff/nav-png/pos.png"
                alt=""
                width={56}
                height={56}
                className="size-6.5 shrink-0 object-contain"
              />
              <div className="leading-none">
                <span className="font-display text-sm font-extrabold tracking-tight">
                  JAGUAR <span className="text-emerald-600">POS</span>
                </span>
                <span
                  className={`ml-1.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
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

          {/* Center (Desktop xl+): POSNova Horizontal Pill Navigation — All 10 PNG Tabs Fitted Cleanly */}
          <nav
            aria-label="เมนูหลักหลังบ้าน"
            className={`hidden min-w-0 items-center gap-0.5 overflow-x-auto rounded-2xl p-1 xl:flex ${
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
                  onClick={() => onViewChange(item.id)}
                  className={`relative inline-flex min-h-8.5 items-center gap-1 rounded-xl px-1.5 py-1 text-[11px] font-bold whitespace-nowrap transition 2xl:px-2.5 ${
                    on
                      ? "bg-emerald-600 text-white shadow-[0_4px_12px_rgb(5_150_105/0.35)]"
                      : isLight
                        ? "text-slate-600 hover:bg-white hover:text-slate-900"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <img src={item.img} alt="" width={36} height={36} className="size-4 shrink-0 object-contain" />
                  <span>{item.short}</span>
                  {item.id === "orders" && activeOrders.length > 0 && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                        on ? "bg-white text-emerald-700" : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Theme Switcher (Light/Dark POSNova Toggle) + Refresh + Sound + Profile/Logout */}
          <div className="flex shrink-0 items-center gap-1">
            {activeView !== "pos" && (
              <button
                type="button"
                onClick={() => onViewChange("pos")}
                className="hidden min-h-8.5 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95 sm:inline-flex"
                id="header-quick-new-order"
              >
                <Plus size={13} /> เปิดบิล
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isLight ? "สลับเป็นโหมดมืด" : "สลับเป็นโหมดสว่าง"}
              title={isLight ? "โหมดมืด" : "โหมดสว่าง"}
              className={`inline-flex size-8 items-center justify-center rounded-xl border transition ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-amber-300 hover:bg-white/10"
              }`}
              id="owner-theme-toggle"
            >
              {isLight ? <Moon size={14} /> : <Sun size={14} />}
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="รีเฟรชข้อมูล"
              className={`inline-flex size-8 items-center justify-center rounded-xl border transition ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
              id="owner-refresh"
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-emerald-600" : ""} />
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
              className={`inline-flex size-8 items-center justify-center rounded-xl border transition ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
              id="owner-sound-toggle"
            >
              {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} className="opacity-45" />}
            </button>

            <div
              className={`hidden items-center gap-1 rounded-xl border px-2 py-1 text-[11px] 2xl:flex ${
                isLight ? "border-slate-200 bg-slate-50 text-slate-700" : "border-white/10 bg-white/5 text-white/80"
              }`}
            >
              <span className="max-w-[72px] truncate font-semibold">{staffName || "กะนี้"}</span>
              <span className="font-mono font-bold text-emerald-600">{shiftTime}</span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className={`inline-flex size-8 items-center justify-center rounded-xl border text-xs font-bold transition sm:w-auto sm:gap-1 sm:px-2.5 ${
                isLight
                  ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                  : "border-white/10 bg-white/5 text-white/85 hover:bg-rose-500/20 hover:text-rose-200"
              }`}
              id="staff-logout"
              aria-label="ออกจากระบบ"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">ออก</span>
            </button>
          </div>
        </div>

        {/* Tablet & Mobile (< xl): All 10 PNG Pill Tabs Fitted Cleanly in Symmetric 5×2 Rows — Zero Submenus */}
        <nav
          id="staff-direct-nav"
          aria-label="แถบนำทางหลังบ้านครบทุกหมวด"
          className="mt-2.5 grid gap-1.5 xl:hidden"
        >
          <div className="grid grid-cols-5 gap-1">
            {STAFF_NAV_ITEMS.slice(0, 5).map((item) => {
              const on = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`staff-tab-${item.id}`}
                  aria-current={on ? "page" : undefined}
                  onClick={() => onViewChange(item.id)}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 text-[10px] font-extrabold whitespace-nowrap transition active:scale-95 ${
                    on
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80"
                  }`}
                >
                  <img src={item.img} alt="" width={44} height={44} decoding="async" className="size-5 object-contain" />
                  <span>{item.short}</span>
                  {item.id === "orders" && activeOrders.length > 0 && (
                    <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-slate-950">
                      {activeOrders.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-5 gap-1">
            {STAFF_NAV_ITEMS.slice(5).map((item) => {
              const on = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`staff-tab-${item.id}`}
                  aria-current={on ? "page" : undefined}
                  onClick={() => onViewChange(item.id)}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 text-[10px] font-extrabold whitespace-nowrap transition active:scale-95 ${
                    on
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80"
                  }`}
                >
                  <img src={item.img} alt="" width={44} height={44} decoding="async" className="size-5 object-contain" />
                  <span>{item.short}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ── Sub-Header Page Bar (POSNova Style: Page Title + Contextual Search) ── */}
      <div className="px-3 pt-3.5 sm:px-5 sm:pt-4">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className={`grid size-9 place-items-center rounded-xl border ${
                isLight ? "border-slate-200 bg-white shadow-2xs" : "border-white/10 bg-white/5"
              }`}
            >
              <img src={currentItem.img} alt="" width={48} height={48} className="size-6 object-contain" />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold leading-tight sm:text-xl">
                {currentItem.label}
              </h1>
              <p className="text-xs text-[var(--fy-fg-m)]">{currentItem.hint}</p>
            </div>
          </div>

          {showSearch && (
            <div className="relative w-full sm:w-72">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า หรือรหัสออเดอร์..."
                className={`min-h-9 w-full rounded-xl border pl-8 pr-3 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                  isLight
                    ? "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)]"
                }`}
                id="owner-search"
              />
            </div>
          )}
        </div>

        {/* Active View Content */}
        <div className="pb-8">{children}</div>
      </div>
    </div>
  );
}
