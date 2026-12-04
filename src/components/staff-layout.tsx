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
  /** Human Color Psychology active pill & subheader aura */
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
  { id: "stock", label: "คลัง & เมนู", dotCls: "bg-sky-500" },
  { id: "finance", label: "การเงิน & ระบบ", dotCls: "bg-amber-500" },
];

/**
 * Complete 10-item PNG Menu with Human Color Psychology Mapping:
 *  - Emerald (#059669): Growth, Cash Flow, Decisive POS Checkout
 *  - Indigo (#4f46e5): Clarity, Executive Insight, Analytics
 *  - Amber (#d97706): Warmth, Loyalty Reward, Urgent Dispatch Attention
 *  - Sky/Cyan (#0284c7): Calm Focus, Accurate Stock Counting & Pricing
 *  - Royal Gold/Teal: Wealth Accumulation, Profit Vault Security
 */
export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  {
    id: "dash",
    label: "ภาพรวมยอดขาย",
    short: "แดชบอร์ด",
    hint: "สีครามแห่งการวิเคราะห์ · เห็นภาพรวมธุรกิจชัดเจน",
    img: "/brand/staff/nav-png/dash.png",
    group: "finance",
    activeCls: "border-indigo-600 bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_4px_14px_rgb(79_70_229/0.35)]",
    dotCls: "bg-indigo-500",
    auraLight: "border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-violet-50/60",
    auraDark: "border-indigo-500/25 bg-gradient-to-r from-indigo-500/12 via-[#151f1a] to-violet-500/10",
  },
  {
    id: "pos",
    label: "ขายหน้าร้าน POS",
    short: "ขาย POS",
    hint: "สีเขียวมรกต · กระตุ้นการปิดบิลไว แม่นยำ สบายตา",
    img: "/brand/staff/nav-png/pos.png",
    group: "front",
    activeCls: "border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_4px_14px_rgb(5_150_105/0.38)]",
    dotCls: "bg-emerald-500",
    auraLight: "border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60",
    auraDark: "border-emerald-500/25 bg-gradient-to-r from-emerald-500/12 via-[#151f1a] to-teal-500/10",
  },
  {
    id: "orders",
    label: "รายการออเดอร์",
    short: "ออเดอร์",
    hint: "สีส้มอำพัน · ดึงสายตาทันทีเมื่อมีบิลรอจัดส่ง",
    img: "/brand/staff/nav-png/orders.png",
    group: "front",
    activeCls: "border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-[0_4px_14px_rgb(245_158_11/0.38)]",
    dotCls: "bg-amber-500",
    auraLight: "border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60",
    auraDark: "border-amber-500/25 bg-gradient-to-r from-amber-500/12 via-[#151f1a] to-orange-500/10",
  },
  {
    id: "stamp",
    label: "ปั๊มแต้มสมาชิก",
    short: "ปั๊มแต้ม",
    hint: "สีม่วงชมพู · ความพิเศษ ความผูกพัน และรางวัลลูกค้าประจำ",
    img: "/brand/staff/nav-png/stamp.png",
    group: "front",
    activeCls: "border-fuchsia-600 bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white shadow-[0_4px_14px_rgb(192_38_211/0.35)]",
    dotCls: "bg-fuchsia-500",
    auraLight: "border-fuchsia-200/80 bg-gradient-to-r from-fuchsia-50/90 via-white to-pink-50/60",
    auraDark: "border-fuchsia-500/25 bg-gradient-to-r from-fuchsia-500/12 via-[#151f1a] to-pink-500/10",
  },
  {
    id: "stock",
    label: "คลังสินค้า",
    short: "คลังสต๊อก",
    hint: "สีฟ้าสกายบลู · สมาธิ ความแม่นยำในการตรวจนับของ",
    img: "/brand/staff/nav-png/stock.png",
    group: "stock",
    activeCls: "border-sky-600 bg-gradient-to-r from-sky-600 to-cyan-600 text-white shadow-[0_4px_14px_rgb(2_132_199/0.35)]",
    dotCls: "bg-sky-500",
    auraLight: "border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/60",
    auraDark: "border-sky-500/25 bg-gradient-to-r from-sky-500/12 via-[#151f1a] to-cyan-500/10",
  },
  {
    id: "menu",
    label: "รายการเมนู & ราคา",
    short: "เมนู/ราคา",
    hint: "สีเทอร์ควอยซ์ · จัดหมวดหมู่และราคาอย่างเป็นระเบียบ",
    img: "/brand/staff/nav-png/menu.png",
    group: "stock",
    activeCls: "border-teal-600 bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-[0_4px_14px_rgb(13_148_136/0.35)]",
    dotCls: "bg-teal-500",
    auraLight: "border-teal-200/80 bg-gradient-to-r from-teal-50/90 via-white to-emerald-50/60",
    auraDark: "border-teal-500/25 bg-gradient-to-r from-teal-500/12 via-[#151f1a] to-emerald-500/10",
  },
  {
    id: "ledger",
    label: "บัญชีรายรับ-จ่าย",
    short: "บัญชี",
    hint: "สีน้ำเงินรอยัลบลู · ความน่าเชื่อถือและวินัยทางการเงิน",
    img: "/brand/staff/nav-png/ledger.png",
    group: "finance",
    activeCls: "border-blue-600 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-[0_4px_14px_rgb(37_99_235/0.35)]",
    dotCls: "bg-blue-500",
    auraLight: "border-blue-200/80 bg-gradient-to-r from-blue-50/90 via-white to-indigo-50/60",
    auraDark: "border-blue-500/25 bg-gradient-to-r from-blue-500/12 via-[#151f1a] to-indigo-500/10",
  },
  {
    id: "vault",
    label: "ตัดยอดโอนเก็บกำไร",
    short: "โอนเก็บ",
    hint: "สีทองมรกต · ความมั่งคั่ง เงินออมกำไรที่ปลอดภัยในเซฟ",
    img: "/brand/staff/nav-png/vault.png",
    group: "finance",
    activeCls: "border-amber-600 bg-gradient-to-r from-emerald-700 via-emerald-600 to-amber-500 text-white shadow-[0_4px_14px_rgb(16_185_129/0.4)]",
    dotCls: "bg-amber-400",
    auraLight: "border-amber-200/90 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/70",
    auraDark: "border-amber-400/30 bg-gradient-to-r from-amber-500/12 via-[#151f1a] to-emerald-500/12",
  },
  {
    id: "shift",
    label: "สรุปปิดกะ",
    short: "ปิดกะ",
    hint: "สีม่วงไวโอเล็ต · ตรวจเช็กความเรียบร้อยก่อนส่งไม้ต่อ",
    img: "/brand/staff/nav-png/shift.png",
    group: "finance",
    activeCls: "border-violet-600 bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-[0_4px_14px_rgb(124_58_237/0.35)]",
    dotCls: "bg-violet-500",
    auraLight: "border-violet-200/80 bg-gradient-to-r from-violet-50/90 via-white to-purple-50/60",
    auraDark: "border-violet-500/25 bg-gradient-to-r from-violet-500/12 via-[#151f1a] to-purple-500/10",
  },
  {
    id: "settings",
    label: "ตั้งค่าระบบ",
    short: "ตั้งค่า",
    hint: "ปรับอารมณ์สีของระบบตามสไตล์การทำงานของคุณ",
    img: "/brand/staff/nav-png/settings.png",
    group: "finance",
    activeCls: "border-slate-700 bg-gradient-to-r from-slate-700 to-slate-900 text-white shadow-sm",
    dotCls: "bg-slate-400",
    auraLight: "border-slate-200/90 bg-gradient-to-r from-slate-100/90 via-white to-slate-50",
    auraDark: "border-white/15 bg-gradient-to-r from-white/8 via-[#151f1a] to-transparent",
  },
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
      {/* ── POSNova-Style Top Navigation Bar with Subtle Chromatic Top Accent ── */}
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
                  JAGUAR <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">POS</span>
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

          {/* Center (Desktop xl+): POSNova Horizontal Pill Navigation — Color-Coded by Cognitive Role */}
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
                      ? item.activeCls
                      : isLight
                        ? "text-slate-600 hover:bg-white hover:text-slate-900"
                        : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {!on && <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full opacity-75 ${item.dotCls}`} />}
                  <img src={item.img} alt="" width={36} height={36} className="size-4 shrink-0 object-contain" />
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

        {/* Tablet & Mobile (< xl): All 10 PNG Pill Tabs Fitted Cleanly in Symmetric 5×2 Rows — Color-Coded */}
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
                      ? item.activeCls
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80"
                  }`}
                >
                  {!on && <span aria-hidden="true" className={`absolute left-1.5 top-1.5 size-1.5 rounded-full ${item.dotCls}`} />}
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
                      ? item.activeCls
                      : isLight
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-white/10 bg-white/5 text-white/80"
                  }`}
                >
                  {!on && <span aria-hidden="true" className={`absolute left-1.5 top-1.5 size-1.5 rounded-full ${item.dotCls}`} />}
                  <img src={item.img} alt="" width={44} height={44} decoding="async" className="size-5 object-contain" />
                  <span>{item.short}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ── Sub-Header Chromatic Mood Banner (Color Psychology Aura per Active Workspace) ── */}
      <div className="px-3 pt-3.5 sm:px-5 sm:pt-4">
        <div
          className={`mb-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 transition-colors duration-300 ${
            isLight ? currentItem.auraLight : currentItem.auraDark
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`grid size-10 place-items-center rounded-xl border ${
                isLight ? "border-white bg-white shadow-xs" : "border-white/10 bg-black/25"
              }`}
            >
              <img src={currentItem.img} alt="" width={48} height={48} className="size-6.5 object-contain" />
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
