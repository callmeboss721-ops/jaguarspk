import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut, ShieldCheck, Store, Volume2, VolumeX } from "lucide-react";
import { logoutStaffSession, readStaffSession } from "@/components/staff-gate";
import { Spinner } from "@/components/admin/admin-ui";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import type { LegacyOwnerView } from "@/lib/staff-views";

export interface AdminNavItem {
  to: string;
  label: string;
  hint: string;
  img: string;
  staffView: LegacyOwnerView;
}

export const ADMIN_NAV: AdminNavItem[] = [
  {
    to: "/dashboard",
    label: "แดชบอร์ด",
    hint: "สรุปภาพรวมร้าน",
    img: "/brand/staff/nav-png/dash.png",
    staffView: "dash",
  },
  {
    to: "/orders",
    label: "ออเดอร์",
    hint: "จัดส่งและติดตามบิล",
    img: "/brand/staff/nav-png/orders.png",
    staffView: "orders",
  },
  {
    to: "/products",
    label: "สินค้า",
    hint: "เมนูและเปิดปิดขาย",
    img: "/brand/staff/nav-png/menu.png",
    staffView: "menu",
  },
  {
    to: "/inventory",
    label: "คลังสินค้า",
    hint: "ตรวจนับและรับเข้า",
    img: "/brand/staff/nav-png/stock.png",
    staffView: "stock",
  },
  {
    to: "/customers",
    label: "ลูกค้า",
    hint: "สมาชิกและแต้มสะสม",
    img: "/brand/staff/nav-png/stamp.png",
    staffView: "stamp",
  },
  {
    to: "/reports",
    label: "วิเคราะห์ยอดขาย",
    hint: "ยอดขายและแนวโน้ม",
    img: "/brand/staff/nav-png/ledger.png",
    staffView: "dash",
  },
  {
    to: "/bot-settings",
    label: "ตั้งค่าบอท",
    hint: "การแจ้งเตือนบอท",
    img: "/brand/v4/png/128/spark-bonus.png",
    staffView: "settings",
  },
  {
    to: "/logs",
    label: "บันทึกระบบ",
    hint: "ประวัติการทำงาน",
    img: "/brand/v4/png/128/shield-pin.png",
    staffView: "settings",
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav aria-label="เมนูจัดการร้าน" className="grid gap-1">
      {ADMIN_NAV.map((item) => {
        const on = path === item.to || path.startsWith(`${item.to}/`);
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
            className={`group flex min-h-[44px] items-center gap-2.5 rounded-xl border px-2.5 py-1.5 no-underline transition ${
              on
                ? "border-emerald-400/35 bg-gradient-to-r from-emerald-500/20 to-teal-500/5 text-ink"
                : "border-transparent text-muted hover:border-white/10 hover:bg-white/5 hover:text-ink"
            }`}
          >
            <span
              className={`inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
                on
                  ? "border-amber-300 bg-black/30 shadow-[0_0_8px_rgba(251,191,36,0.35)]"
                  : "border-amber-400/45 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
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
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-bold">{item.label}</span>
              <span className="block truncate text-[10px] font-medium opacity-70">{item.hint}</span>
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
      <div className="min-h-dvh bg-bg text-ink">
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
    <div className="min-h-[100svh] overflow-x-clip bg-[#060807]/95 text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/10 bg-[#070b09]/95 px-3 py-4 backdrop-blur lg:flex">
        <Link
          to="/"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
          }}
          className="flex min-h-[44px] items-center gap-2 px-1.5 no-underline"
          aria-label="กลับหน้าร้าน"
        >
          <img
            src="/brand/logo-hd-2026/logo-nav.webp"
            alt="JAGUAR SPK"
            width={120}
            height={36}
            decoding="async"
            className="h-9 w-auto object-contain"
          />
        </Link>
        <p className="mt-2 px-1.5 text-[11px] font-bold tracking-[0.14em] text-gold">ศูนย์จัดการร้าน</p>
        <div className="mt-3 flex-1 overflow-y-auto">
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
            search={{ view: currentNav.staffView }}
            onClick={() => {
              unlockSfx();
              playSfx("tap");
            }}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 text-xs font-bold text-em-hi no-underline transition hover:bg-emerald-500/20"
          >
            <Store size={15} /> ไปที่หลังบ้าน POS
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-semibold text-muted transition hover:bg-rose-500/15 hover:text-rose-200"
          >
            <LogOut size={15} /> ออกจากระบบ
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-white/10 bg-[#070b09]/97 lg:backdrop-blur">
          <div className="flex min-h-14 items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to="/"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                }}
                className="flex min-h-[44px] items-center gap-2 no-underline lg:hidden"
                aria-label="กลับหน้าร้าน"
              >
                <img
                  src="/brand/logo-hd-2026/logo-nav.webp"
                  alt="JAGUAR SPK"
                  width={108}
                  height={32}
                  decoding="async"
                  className="h-8 w-auto object-contain"
                />
              </Link>
              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-em-hi lg:inline-flex">
                <ShieldCheck size={12} /> ระบบหลังบ้าน
              </span>
              <span className="hidden text-xs text-muted xl:inline">จัดการร้าน · ออเดอร์ · สต๊อก · บอท</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="hidden max-w-[120px] truncate rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-ink sm:inline">
                {staffName || "พนักงาน"}
              </span>
              <button
                type="button"
                id="admin-sfx-toggle"
                onClick={toggleSfxMuted}
                aria-label={sfxMuted ? "เปิดเสียงเอฟเฟกต์" : "ปิดเสียงเอฟเฟกต์"}
                aria-pressed={!sfxMuted}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-ink transition hover:bg-white/10"
              >
                {sfxMuted ? <VolumeX size={16} className="opacity-55" /> : <Volume2 size={16} className="text-em-hi" />}
              </button>
              <Link
                to="/staff"
                search={{ view: currentNav.staffView }}
                id="admin-staff-bridge"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 text-xs font-bold text-em-hi no-underline transition hover:bg-emerald-500/25"
              >
                <Store size={15} />
                <span className="hidden sm:inline">หลังบ้าน POS</span>
                <span className="sm:hidden">POS</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="ออกจากระบบ"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-muted transition hover:bg-rose-500/15 hover:text-rose-200"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>
          {/* Mobile horizontal nav — custom raster medallions, zero flat SVGs */}
          <div className="px-3 pb-2 lg:hidden">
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
  return (
    <Link
      to={item.to}
      id={`admin-tab-${item.to.replace(/^\//, "")}`}
      aria-current={on ? "page" : undefined}
      onClick={() => {
        unlockSfx();
        playSfx("tap");
      }}
      className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap no-underline transition active:scale-95 ${
        on
          ? "border-emerald-400/45 bg-emerald-500/20 text-em-hi"
          : "border-white/10 bg-white/5 text-muted"
      }`}
    >
      <span
        className={`inline-flex size-5.5 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0.5 ${
          on
            ? "border-amber-300 bg-black/30"
            : "border-amber-400/45 bg-gradient-to-br from-[#071f13] to-[#1a1507]"
        }`}
      >
        <img
          src={item.img}
          alt=""
          aria-hidden="true"
          width={20}
          height={20}
          decoding="async"
          className="h-full w-full object-contain"
        />
      </span>
      <span>{item.label}</span>
    </Link>
  );
}
