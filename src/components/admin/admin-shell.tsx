import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bot,
  Boxes,
  LayoutDashboard,
  LogOut,
  Package,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import { logoutStaffSession, readStaffSession } from "@/components/staff-gate";
import { Spinner } from "@/components/admin/admin-ui";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import type { LegacyOwnerView } from "@/lib/staff-views";

export interface AdminNavItem {
  to: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  staffView: LegacyOwnerView;
}

export const ADMIN_NAV: AdminNavItem[] = [
  {
    to: "/dashboard",
    label: "แดชบอร์ด",
    hint: "สรุปภาพรวมร้าน",
    icon: LayoutDashboard,
    staffView: "dash",
  },
  {
    to: "/orders",
    label: "ออเดอร์",
    hint: "จัดส่งและติดตามบิล",
    icon: ShoppingBag,
    staffView: "orders",
  },
  {
    to: "/products",
    label: "สินค้า",
    hint: "เมนูและเปิดปิดขาย",
    icon: Package,
    staffView: "menu",
  },
  {
    to: "/inventory",
    label: "คลังสินค้า",
    hint: "ตรวจนับและรับเข้า",
    icon: Boxes,
    staffView: "stock",
  },
  {
    to: "/customers",
    label: "ลูกค้า",
    hint: "สมาชิกและแต้มสะสม",
    icon: Users,
    staffView: "stamp",
  },
  {
    to: "/reports",
    label: "วิเคราะห์ยอดขาย",
    hint: "ยอดขายและแนวโน้ม",
    icon: TrendingUp,
    staffView: "dash",
  },
  {
    to: "/bot-settings",
    label: "ตั้งค่าบอท",
    hint: "การแจ้งเตือนบอท",
    icon: Bot,
    staffView: "bot",
  },
  {
    to: "/logs",
    label: "บันทึกระบบ",
    hint: "ประวัติการทำงาน",
    icon: ScrollText,
    staffView: "settings",
  },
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
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              onNavigate?.();
            }}
            aria-current={on ? "page" : undefined}
            className={`group flex min-h-[42px] items-center gap-2.5 rounded-2xl border px-3 py-2 no-underline transition ${
              on
                ? "border-emerald-500/30 bg-emerald-500/12 text-zinc-100"
                : "border-transparent text-zinc-400 hover:border-white/[0.08] hover:bg-white/[0.04] hover:text-zinc-100"
            }`}
          >
            <span
              className={`inline-flex size-7 shrink-0 items-center justify-center rounded-xl border ${
                on
                  ? "border-emerald-500/40 bg-emerald-500 text-zinc-950"
                  : "border-white/10 bg-white/[0.04] text-zinc-400 group-hover:text-zinc-200"
              }`}
            >
              <Icon size={15} />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-semibold">{item.label}</span>
              <span className="block truncate text-[10px] opacity-70">{item.hint}</span>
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
  const [sfxMuted, toggleSfxMuted] = useSfxMuted();

  const mobileNavRef = useRef<HTMLDivElement>(null);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const currentNav = ADMIN_NAV.find((item) => path === item.to || path.startsWith(`${item.to}/`)) ?? ADMIN_NAV[0];

  // Scroll only the nav strip itself so switching tabs never drags the page.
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
      <div className="min-h-dvh bg-[#090e0c] text-zinc-100">
        <div className="wrap py-20">
          <Spinner label="กำลังตรวจสอบสิทธิ์พนักงาน..." />
        </div>
      </div>
    );
  }

  const isOwner = session.role === "owner" || session.token.startsWith("owner.");

  const logout = () => {
    unlockSfx();
    playSfx("tap");
    void logoutStaffSession().finally(() => window.location.assign("/"));
  };

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#090e0c] text-zinc-100">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/[0.08] bg-[#0c1310] px-3 py-4 lg:flex">
        <Link
          to="/"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
          }}
          className="flex min-h-[44px] items-center gap-2.5 px-2 text-zinc-100 no-underline"
          aria-label="กลับหน้าร้าน"
        >
          <img
            src="/icons/icon-192.png"
            alt="JAGUAR SPK"
            width={32}
            height={32}
            decoding="async"
            className="size-8 rounded-xl border border-white/10 object-cover"
          />
          <span className="font-display text-sm font-bold tracking-tight">JAGUAR SPK</span>
        </Link>
        <p className="mt-2 px-2 text-[11px] font-medium text-zinc-400">ศูนย์จัดการร้าน</p>
        <div className="mt-3 flex-1 overflow-y-auto">
          <NavLinks />
        </div>
        <div className="mt-3 grid gap-1.5 border-t border-white/[0.08] pt-3">
          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#101714] px-3 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500/15 font-display text-xs font-bold text-emerald-300">
              {(staffName || "J").trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-zinc-100">{staffName || "พนักงานร้าน"}</p>
              <p className="flex items-center gap-1 text-[10px] text-zinc-400">
                <ShieldCheck size={10} className="text-emerald-400" />
                {isOwner ? "เจ้าของร้าน" : "พนักงาน"}
              </p>
            </div>
          </div>
          <Link
            to="/staff"
            search={{ view: currentNav.staffView }}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
            }}
            className="flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-emerald-500 px-3 text-xs font-bold text-zinc-950 no-underline transition hover:bg-emerald-400"
          >
            <Store size={14} /> ไปที่หลังบ้าน POS
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-[40px] items-center justify-center gap-2 rounded-full border border-white/10 px-3 text-xs font-semibold text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut size={14} /> ออกจากระบบ
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#090e0c]/95 backdrop-blur">
          <div className="flex min-h-14 items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to="/"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                }}
                className="flex min-h-[40px] items-center gap-2 text-zinc-100 no-underline lg:hidden"
                aria-label="กลับหน้าร้าน"
              >
                <img
                  src="/icons/icon-192.png"
                  alt="JAGUAR SPK"
                  width={30}
                  height={30}
                  decoding="async"
                  className="size-7.5 rounded-xl border border-white/10 object-cover"
                />
                <span className="font-display text-sm font-bold">JAGUAR</span>
              </Link>
              <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[#101714] px-3 py-1 text-[11px] font-semibold text-zinc-300 lg:inline-flex">
                <ShieldCheck size={12} className="text-emerald-400" /> ระบบหลังบ้าน
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden max-w-[120px] truncate rounded-full border border-white/10 bg-[#101714] px-3 py-1 text-[11px] font-medium text-zinc-200 sm:inline">
                {staffName || "พนักงาน"}
              </span>
              <button
                type="button"
                id="admin-sfx-toggle"
                onClick={toggleSfxMuted}
                aria-label={sfxMuted ? "เปิดเสียงเอฟเฟกต์" : "ปิดเสียงเอฟเฟกต์"}
                aria-pressed={!sfxMuted}
                className="inline-flex size-10 items-center justify-center rounded-full border border-white/10 bg-[#101714] text-zinc-200 transition hover:border-white/20"
              >
                {sfxMuted ? <VolumeX size={15} className="opacity-55" /> : <Volume2 size={15} className="text-emerald-400" />}
              </button>
              <Link
                to="/staff"
                search={{ view: currentNav.staffView }}
                id="admin-staff-bridge"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 text-xs font-bold text-zinc-950 no-underline transition hover:bg-emerald-400"
              >
                <Store size={14} />
                <span className="hidden sm:inline">หลังบ้าน POS</span>
                <span className="sm:hidden">POS</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="ออกจากระบบ"
                className="inline-flex size-10 items-center justify-center rounded-full border border-white/10 bg-[#101714] text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-200"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
          {/* Mobile horizontal Corbel pill nav */}
          <div className="px-3 pb-2.5 lg:hidden">
            <div
              ref={mobileNavRef}
              className="admin-nav-scroll flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {ADMIN_NAV.map((item) => (
                <MobileNavLink key={item.to} item={item} />
              ))}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
          <div className="route-enter">{children}</div>
        </main>
      </div>
    </div>
  );
}

function MobileNavLink({ item }: { item: AdminNavItem }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const on = path === item.to || path.startsWith(`${item.to}/`);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      id={`admin-tab-${item.to.replace(/^\//, "")}`}
      aria-current={on ? "page" : undefined}
      onClick={() => {
        unlockSfx();
        playSfx("tap");
      }}
      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap no-underline transition ${
        on
          ? "border-emerald-500 bg-emerald-500 text-zinc-950"
          : "border-white/10 bg-[#101714] text-zinc-400 hover:text-zinc-100"
      }`}
    >
      <Icon size={13} />
      <span>{item.label}</span>
    </Link>
  );
}
