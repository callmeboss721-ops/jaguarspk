import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bot,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Package,
  ScrollText,
  ShieldCheck,
  Store,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import { logoutStaffSession, readStaffSession } from "@/components/staff-gate";
import { Spinner } from "@/components/admin/admin-ui";

export interface AdminNavItem {
  to: string;
  label: string;
  en: string;
  icon: LucideIcon;
}

export const ADMIN_NAV: AdminNavItem[] = [
  { to: "/dashboard", label: "แดชบอร์ด", en: "Dashboard", icon: LayoutDashboard },
  { to: "/orders", label: "ออเดอร์", en: "Orders", icon: ClipboardList },
  { to: "/products", label: "สินค้า", en: "Products", icon: Package },
  { to: "/inventory", label: "คลังสินค้า", en: "Inventory", icon: Warehouse },
  { to: "/customers", label: "ลูกค้า", en: "Customers", icon: Users },
  { to: "/reports", label: "วิเคราะห์ยอดขาย", en: "Reports", icon: BarChart3 },
  { to: "/bot-settings", label: "ตั้งค่าบอท", en: "Bot Settings", icon: Bot },
  { to: "/logs", label: "บันทึกระบบ", en: "Logs", icon: ScrollText },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav aria-label="เมนูจัดการร้าน" className="grid gap-1">
      {ADMIN_NAV.map((item) => {
        const on = path === item.to || path.startsWith(`${item.to}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            aria-current={on ? "page" : undefined}
            className={`group flex min-h-10 items-center gap-2.5 rounded-xl border px-2.5 py-1.5 no-underline transition ${
              on
                ? "border-emerald-400/35 bg-gradient-to-r from-emerald-500/20 to-teal-500/5 text-ink"
                : "border-transparent text-muted hover:border-white/10 hover:bg-white/5 hover:text-ink"
            }`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                on ? "bg-emerald-500/25 text-em-hi" : "bg-white/5 text-muted group-hover:text-ink"
              }`}
            >
              <Icon size={15} />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-bold">{item.label}</span>
              <span className="block truncate text-[10px] font-medium uppercase tracking-wider opacity-60">{item.en}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const session = readStaffSession();
  const [staffName] = useState(() => {
    try {
      return sessionStorage.getItem("jg-staff-name") ?? "";
    } catch {
      return "";
    }
  });

  const mobileNavRef = useRef<HTMLDivElement>(null);
  const path = useRouterState({ select: (s) => s.location.pathname });

  // Keep the active tab in view by scrolling the nav strip itself. Using
  // scrollIntoView here also moved ancestor scroll containers (the page), which
  // made the mobile layout jump while switching tabs.
  useEffect(() => {
    const strip = mobileNavRef.current;
    if (!strip) return;
    const tab = strip.querySelector<HTMLElement>(`#admin-tab-${path.replace(/^\//, "")}`);
    if (!tab) return;
    const stripRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const centered = strip.scrollLeft + (tabRect.left - stripRect.left) - (stripRect.width - tabRect.width) / 2;
    const max = strip.scrollWidth - strip.clientWidth;
    const left = Math.max(0, Math.min(centered, max));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  }, [path]);

  if (!session) {
    return (
      <div className="min-h-dvh bg-bg text-ink">
        <div className="wrap py-20">
          <Spinner label="กำลังตรวจสอบสิทธิ์พนักงาน..." />
        </div>
      </div>
    );
  }

  const isOwner = session.role === "owner" || session.token.startsWith("owner.");

  const logout = () => {
    void logoutStaffSession().finally(() => window.location.assign("/"));
  };

  return (
    <div className="min-h-[100svh] bg-[#060807]/95 text-ink">
      {/* ── Desktop sidebar ── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/10 bg-[#070b09]/95 px-3 py-4 backdrop-blur lg:flex">
        <Link to="/" className="flex items-center gap-2 px-1.5 no-underline" aria-label="กลับหน้าร้าน">
          <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-9 w-auto object-contain" />
        </Link>
        <p className="mt-2 px-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-gold">Store Console</p>
        <div className="mt-4 flex-1 overflow-y-auto">
          <NavLinks />
        </div>
        <div className="mt-3 grid gap-1.5 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500/20 font-display text-xs font-black text-em-hi">
              {(staffName || "J").trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-bold text-ink">{staffName || "พนักงานร้าน"}</p>
              <p className="flex items-center gap-1 text-[10px] text-muted">
                <ShieldCheck size={10} className={isOwner ? "text-gold" : "text-em-hi"} />
                {isOwner ? "เจ้าของร้าน" : "พนักงาน"}
              </p>
            </div>
          </div>
          <Link
            to="/staff"
            className="flex min-h-9 items-center gap-2 rounded-xl border border-white/10 px-2.5 text-xs font-semibold text-muted no-underline transition hover:bg-white/5 hover:text-ink"
          >
            <Store size={14} /> ไปที่ POS / หลังบ้าน
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-9 items-center gap-2 rounded-xl border border-white/10 px-2.5 text-xs font-semibold text-muted transition hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut size={14} /> ออกจากระบบ
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* ── Top bar ── */}
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[#070b09]/95 lg:backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <Link to="/" className="flex items-center gap-2 no-underline lg:hidden" aria-label="กลับหน้าร้าน">
                <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-8 w-auto object-contain" />
              </Link>
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-em-hi lg:inline-flex">
                <ShieldCheck size={11} /> Backoffice
              </span>
              <span className="hidden text-xs text-muted xl:inline">จัดการร้าน · ออเดอร์ · สต๊อก · บอท</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden max-w-[120px] truncate rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-ink sm:inline">
                {staffName || "พนักงาน"}
              </span>
              <Link
                to="/staff"
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 text-[11px] font-bold text-ink no-underline transition hover:bg-white/10"
              >
                <Store size={13} /> <span className="hidden sm:inline">POS</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="ออกจากระบบ"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-muted transition hover:bg-rose-500/15 hover:text-rose-200"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
          {/* Mobile horizontal nav */}
          <div className="-mt-0.5 px-3 pb-2 lg:hidden">
            <div
              ref={mobileNavRef}
              className="admin-nav-scroll flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <MobileNavLink key={item.to} item={item} icon={Icon} />
                );
              })}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
          <div className="admin-route">{children}</div>
        </main>
      </div>
    </div>
  );
}

function MobileNavLink({ item, icon: Icon }: { item: AdminNavItem; icon: LucideIcon }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const on = path === item.to || path.startsWith(`${item.to}/`);
  return (
    <Link
      to={item.to}
      id={`admin-tab-${item.to.replace(/^\//, "")}`}
      aria-current={on ? "page" : undefined}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold no-underline transition active:scale-95 ${
        on
          ? "border-emerald-400/45 bg-emerald-500/20 text-em-hi"
          : "border-white/10 bg-white/5 text-muted"
      }`}
    >
      <Icon size={13} />
      {item.label}
    </Link>
  );
}
