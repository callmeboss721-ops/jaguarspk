import { useState, type ReactNode } from "react";
import {
  Bell,
  Crown,
  Grid2x2,
  LogOut,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { OrderStatus, OrderView } from "@/lib/ops-api";
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";

export interface StaffNavItem {
  id: OwnerView;
  label: string;
  short: string;
  hint: string;
  img: string;
  group: "ops" | "owner" | "system";
}

export const STAFF_NAV_ITEMS: StaffNavItem[] = [
  { id: "stamp", label: "ปั๊มแต้ม QR", short: "ปั๊มแต้ม", hint: "สแกนบัตร 10 แถม 1", img: "/brand/staff/staff-nav-stamp.webp", group: "ops" },
  { id: "pos", label: "ขายหน้าร้าน POS", short: "ขาย POS", hint: "คิดเงิน & ใบเสร็จ", img: "/brand/pos/pos-counter-badge.webp", group: "ops" },
  { id: "orders", label: "บอร์ดออเดอร์", short: "ออเดอร์", hint: "รับส่งเดลิเวอรี่", img: "/brand/staff/staff-nav-orders.webp", group: "ops" },
  { id: "shift", label: "สรุปปิดกะ", short: "ปิดกะ", hint: "นับเก๊ะ & ส่งยอด", img: "/brand/staff/staff-nav-shift.webp", group: "ops" },
  { id: "dash", label: "แดชบอร์ดยอดขาย", short: "แดชบอร์ด", hint: "ยอดขาย & ลูกค้าประจำ", img: "/brand/staff/staff-nav-dash.webp", group: "owner" },
  { id: "menu", label: "จัดการเมนู/ราคา", short: "เมนู/ราคา", hint: "แก้ราคา / ของหมด", img: "/brand/staff/staff-nav-menu.webp", group: "owner" },
  { id: "stock", label: "สต๊อก & รับของ", short: "สต๊อก", hint: "รับเข้า / นับ / บอท", img: "/brand/staff/staff-nav-orders.webp", group: "owner" },
  { id: "ledger", label: "บัญชี รายรับ-จ่าย", short: "บัญชี", hint: "สรุปสด & สแกนสลิป", img: "/brand/staff/staff-nav-dash.webp", group: "owner" },
  { id: "settings", label: "ตั้งค่าหน้าจอ", short: "ตั้งค่า", hint: "สีธีม & ชื่อพนักงาน", img: "/brand/staff/staff-nav-settings.webp", group: "system" },
];

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "รับออเดอร์",
  delivering: "กำลังส่ง",
  delivered: "ส่งถึงแล้ว",
  cancelled: "ยกเลิก",
};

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
  theme,
  onToggleTheme,
  activeOrders,
  todayRevenue,
  todayStamps,
  onLogout,
  topStrip,
  children,
}: StaffLayoutProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const opsItems = STAFF_NAV_ITEMS.filter((i) => i.group === "ops");
  const ownerItems = STAFF_NAV_ITEMS.filter((i) => i.group === "owner");
  const systemItems = STAFF_NAV_ITEMS.filter((i) => i.group === "system");
  const currentItem = STAFF_NAV_ITEMS.find((i) => i.id === activeView) ?? STAFF_NAV_ITEMS[0];
  const isMoreActive = ownerItems.some((i) => i.id === activeView) || activeView === "settings";

  const renderSidebarBtn = (item: StaffNavItem) => {
    const active = activeView === item.id;
    return (
      <button
        key={item.id}
        type="button"
        role="tab"
        aria-selected={active}
        aria-current={active ? "page" : undefined}
        className={`fy-nav-btn !py-2 ${active ? "ring-1 ring-emerald-400/50" : ""}`}
        onClick={() => onViewChange(item.id)}
      >
        <img
          src={item.img}
          alt=""
          decoding="async"
          className="size-7 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)]"
        />
        <span className="min-w-0 flex-1 text-left leading-tight">
          <span className="block truncate text-[13px] font-bold">{item.label}</span>
          <span className={`block truncate text-[10px] ${active ? "text-white/75" : "text-[var(--fy-fg-m)]"}`}>
            {item.hint}
          </span>
        </span>
        {item.id === "orders" && activeOrders.length > 0 && (
          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
            {activeOrders.length}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="grid min-h-[78vh] grid-cols-1 lg:grid-cols-[260px_1fr]">
      {/* ── Desktop Grouped Sidebar ── */}
      <aside className="hidden flex-col border-r border-[var(--fy-border)] bg-[var(--fy-muted)] p-4 lg:flex">
        <div className="flex items-center justify-between gap-2 px-1.5 pb-4">
          <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-9 w-auto object-contain" />
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${
              isOwner
                ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/45"
                : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
            }`}
          >
            {isOwner ? <Crown size={11} /> : <ShieldCheck size={11} />}
            {isOwner ? "OWNER" : "STAFF"}
          </span>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto pr-0.5" role="tablist" aria-label="เมนูพนักงานและเจ้าของร้าน">
          <div>
            <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-emerald-400/90">
              หน้าร้าน · Operations
            </p>
            <div className="grid gap-1">{opsItems.map(renderSidebarBtn)}</div>
          </div>

          <div>
            <p className="flex items-center gap-1 px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-400/90">
              <Crown size={11} /> {isOwner ? "เจ้าของร้าน · Owner Suite" : "ข้อมูลร้าน · ดูอย่างเดียว"}
            </p>
            <div className="grid gap-1">{ownerItems.map(renderSidebarBtn)}</div>
          </div>

          <div>
            <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[var(--fy-fg-m)]">
              ระบบ · System
            </p>
            <div className="grid gap-1">{systemItems.map(renderSidebarBtn)}</div>
          </div>
        </nav>

        {/* Compact Live Shift Card */}
        <div className="fy-swirl mt-4 p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Shift Live</p>
            <span className="size-2 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
          </div>
          <p className="mt-1 font-mono text-2xl font-extrabold tracking-tight">{shiftTime}</p>
          <p className="mt-0.5 truncate text-xs opacity-75">{staffName || "พนักงานกะดึก"}</p>
          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={onToggleShift}
              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-white/15 px-2.5 text-xs font-bold text-white hover:bg-white/25"
            >
              {shiftRunning ? <Pause size={13} /> : <Play size={13} />}
              {shiftRunning ? "พักกะ" : "ต่อกะ"}
            </button>
            <button
              type="button"
              onClick={() => onViewChange("shift")}
              className="inline-flex min-h-9 items-center justify-center rounded-full bg-white px-3 text-xs font-extrabold text-[#0b2616] hover:bg-white/90"
            >
              ปิดกะ
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main Command Column ── */}
      <div className="min-w-0 p-3.5 pb-24 sm:p-5 lg:pb-6">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 -mx-3.5 -mt-3.5 mb-3.5 border-b border-[var(--fy-border)] bg-[var(--fy-bg)]/92 px-3.5 py-3 backdrop-blur-md sm:-mx-5 sm:-mt-5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Title + Role Pill (visible prominently on mobile) */}
            <div className="flex items-center gap-2.5">
              <img
                src={currentItem.img}
                alt=""
                className="size-8 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.45)] lg:hidden"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-base font-extrabold leading-tight sm:text-lg">{currentItem.label}</h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold lg:hidden ${
                      isOwner ? "border border-amber-400/50 bg-amber-400/20 text-amber-200" : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {isOwner && <Crown size={10} />}
                    {isOwner ? "OWNER VIP" : "STAFF"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--fy-fg-m)]">{currentItem.hint}</p>
              </div>
            </div>

            {/* Action Cluster */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="fy-ghost-btn !min-h-9 !px-2.5"
                onClick={onRefresh}
                disabled={loading}
                aria-label="รีเฟรชข้อมูล"
                id="owner-refresh"
              >
                <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              </button>

              <button
                type="button"
                className="fy-ghost-btn !min-h-9 !px-2.5"
                onClick={onToggleSound}
                aria-label={soundOn ? "ปิดเสียงแจ้งเตือน" : "เปิดเสียงแจ้งเตือน"}
                id="owner-sound-toggle"
              >
                {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>

              <button
                type="button"
                className="fy-ghost-btn !min-h-9 !px-2.5"
                onClick={onToggleTheme}
                aria-label="สลับโหมดสี"
                id="owner-theme-toggle"
              >
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  className="fy-ghost-btn relative !min-h-9 !px-2.5"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="แจ้งเตือนออเดอร์"
                  id="owner-notif"
                >
                  <Bell size={15} />
                  {activeOrders.length > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-amber-500 text-[10px] font-extrabold text-black">
                      {activeOrders.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="fy-card absolute right-0 top-11 z-40 w-64 p-3 text-left">
                    <p className="text-xs font-bold text-[var(--fy-fg-m)]">ออเดอร์ที่รอจัดการ ({activeOrders.length})</p>
                    {activeOrders.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--fy-fg-m)]">ไม่มีออเดอร์ค้างอยู่</p>
                    ) : (
                      <ul className="mt-2 grid gap-1.5">
                        {activeOrders.slice(0, 5).map((o) => (
                          <li key={o.orderCode}>
                            <button
                              type="button"
                              className="flex w-full items-center justify-between rounded-lg bg-[var(--fy-muted)] px-2.5 py-2 text-xs hover:bg-[var(--fy-soft)]"
                              onClick={() => {
                                setNotifOpen(false);
                                onViewChange("orders");
                              }}
                            >
                              <span className="font-mono font-bold">{o.orderCode}</span>
                              <span>฿{o.total} · {STATUS_LABEL[o.status]}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button type="button" className="fy-ghost-btn !min-h-9 !px-2.5 text-xs" onClick={onLogout} id="staff-logout">
                <LogOut size={15} /> <span className="hidden sm:inline">ล็อกเครื่อง</span>
              </button>
            </div>
          </div>

          {/* Second row: Compact Search + Quick Live Pulse Chips */}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ค้นหารหัสออเดอร์ / สินค้า..."
                className="min-h-9 w-full rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] pl-8 pr-3 text-xs text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:outline-none focus:ring-2 focus:ring-[var(--fy-700)]"
                id="owner-search"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {typeof todayRevenue === "number" && (
                <button
                  type="button"
                  onClick={() => onViewChange("dash")}
                  className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-amber-300"
                >
                  ยอดวันนี้ ฿{todayRevenue.toLocaleString("th-TH")}
                </button>
              )}
              <button
                type="button"
                onClick={() => onViewChange("orders")}
                className={`rounded-full border px-2.5 py-1 ${
                  activeOrders.length > 0
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                    : "border-[var(--fy-border)] bg-[var(--fy-card)] text-[var(--fy-fg-m)]"
                }`}
              >
                ออเดอร์ค้าง {activeOrders.length}
              </button>
              {typeof todayStamps === "number" && (
                <button
                  type="button"
                  onClick={() => onViewChange("stamp")}
                  className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-emerald-300"
                >
                  ปั๊มวันนี้ {todayStamps}
                </button>
              )}
            </div>
          </div>
        </header>

        {topStrip}

        {/* Active View Content */}
        <div className="mt-4">{children}</div>
      </div>

      {/* ── NameThatUI Mobile Bottom Navigation (< lg) with safe-area-inset-bottom & aria-current="page" ── */}
      <nav
        className="fixed inset-x-2 bottom-2 z-40 grid grid-cols-5 gap-1 rounded-2xl border border-emerald-400/35 bg-[#051a0f]/95 p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-[0_12px_32px_rgb(0_0_0/0.75)] backdrop-blur-md lg:hidden"
        aria-label="แถบนำทางพนักงาน"
      >
        {opsItems.map((item) => {
          const on = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={on ? "page" : undefined}
              id={`staff-tab-${item.id}`}
              onClick={() => {
                setMoreOpen(false);
                onViewChange(item.id);
              }}
              className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 overflow-visible rounded-xl px-1 py-1 text-[10px] font-bold transition ${
                on ? "bg-gradient-to-b from-emerald-500 to-emerald-800 text-white shadow" : "text-emerald-100/70"
              }`}
            >
              <img src={item.img} alt="" className="size-6 object-contain" />
              <span className="truncate">{item.short}</span>
              {item.id === "orders" && activeOrders.length > 0 && (
                <span className="absolute right-1 top-0.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9px] font-extrabold text-black">
                  {activeOrders.length}
                </span>
              )}
            </button>
          );
        })}

        {/* 5th Slot: Store Data / Owner Suite Drawer (Available to BOTH Staff & Owner!) */}
        <button
          type="button"
          id="staff-tab-more"
          aria-expanded={moreOpen}
          aria-current={isMoreActive ? "page" : undefined}
          onClick={() => setMoreOpen((o) => !o)}
          className={`relative flex min-h-13 flex-col items-center justify-center gap-0.5 overflow-visible rounded-xl px-1 py-1 text-[10px] font-bold transition ${
            isMoreActive || moreOpen
              ? "bg-gradient-to-b from-amber-400 to-amber-600 text-[#052e16] shadow"
              : "text-amber-200/85"
          }`}
        >
          <Grid2x2 size={20} />
          <span className="truncate">{isOwner ? "เจ้าของ" : "ข้อมูลร้าน"}</span>
        </button>
      </nav>

      {/* ── Store Overview / Owner Suite Slide-Up Drawer (Mobile < lg) ── */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/65 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-xs lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-3xl border border-amber-400/40 bg-[#061c11] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="flex items-center gap-1.5 font-display text-sm font-extrabold text-amber-300">
                  <Crown size={15} /> {isOwner ? "เมนูเจ้าของร้าน · Owner Suite" : "เมนูข้อมูลร้าน · พนักงานดูได้ครบ"}
                </p>
                {!isOwner && (
                  <p className="text-[10px] text-white/60">ดูยอดขาย สต๊อก เมนู และบัญชีได้ทั้งหมด (แก้ไขได้เฉพาะเจ้าของ)</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="grid size-8 place-items-center rounded-full bg-white/10 text-white"
                aria-label="ปิดเมนู"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[...ownerItems, ...systemItems].map((item) => {
                const on = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`staff-tab-${item.id}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => {
                      onViewChange(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                      on
                        ? "border-amber-400/70 bg-amber-400/15 text-amber-200"
                        : "border-emerald-400/20 bg-white/5 text-emerald-50"
                    }`}
                  >
                    <img src={item.img} alt="" className="size-8 shrink-0 object-contain" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{item.label}</p>
                      <p className="truncate text-[10px] opacity-70">{item.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
