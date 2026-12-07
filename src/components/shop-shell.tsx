import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Ticket, ArrowRight, Download, LogOut, Package, Volume2, VolumeX } from "lucide-react";
import { LINE_URL, STAMP_GOAL } from "@/lib/catalog";
import { useMyCard } from "@/lib/use-my-card";
import { useShop } from "@/lib/loyalty";
import { AgeGate } from "@/components/age-gate";
import { isBackofficePath } from "@/components/staff-gate";
import { InstallAppPrompt, usePwaInstall } from "@/components/install-app-prompt";
import { FloatingMascot } from "@/components/floating-mascot";
import { playSfx, useSfxMuted } from "@/lib/sfx";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";

const CartSheet = lazy(() =>
  import("@/components/cart-sheet").then((m) => ({ default: m.CartSheet })),
);

function AccountButton() {
  const { user, isPending } = useCurrentUserState();
  const [open, setOpen] = useState(false);
  const [canSignOut, setCanSignOut] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setCanSignOut(!hasGateSessionMarker()), [user]);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || isPending) return <span className="icon-btn opacity-40" aria-hidden />;
  if (!user)
    return (
      <Link to="/login" className="icon-btn" aria-label="เข้าสู่ระบบสมาชิก" id="header-login">
        <img src="/brand/ui/ic-user.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="icon-img" />
      </Link>
    );
  const initial = (user.displayName || user.primaryEmail || "?").trim().charAt(0).toUpperCase();
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        className="icon-btn !bg-em font-display font-extrabold !text-white"
        aria-label="บัญชีของฉัน"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        id="header-account"
      >
        {initial}
      </button>
      {open && (
        <div className="gate-card absolute right-0 top-14 z-50 w-64 !p-4 text-left" style={{ animation: "none" }} id="account-menu">
          <p className="truncate font-display font-bold">{user.displayName || "สมาชิก"}</p>
          {user.primaryEmail && <p className="truncate text-xs text-muted">{user.primaryEmail}</p>}
          <Link to="/card" className="btn btn-ghost mt-3 w-full" onClick={() => setOpen(false)} id="account-card">
            <Ticket size={16} /> บัตรสะสมแต้มของฉัน
          </Link>
          <Link to="/track" className="btn btn-ghost mt-2 w-full" onClick={() => setOpen(false)} id="account-track">
            <Package size={16} /> ติดตามออเดอร์
          </Link>
          {canSignOut && (
            <button
              type="button"
              className="btn btn-ghost mt-2 w-full"
              onClick={async () => {
                setOpen(false);
                try {
                  await signOut("/");
                } catch {
                  window.location.assign("/");
                }
              }}
              id="account-signout"
            >
              <LogOut size={16} /> ออกจากระบบ
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ShopShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const routerHash = useRouterState({ select: (s) => s.location.hash });
  // The server never sees the URL hash, so only apply it after hydration
  // to keep SSR and client markup identical.
  const [hash, setHash] = useState("");
  useEffect(() => setHash(routerHash), [routerHash]);
  const shop = useShop();
  const [scrolled, setScrolled] = useState(false);
  const [bump, setBump] = useState(false);
  const prevCount = useRef(shop.count);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if ((shop.count > prevCount.current || shop.pulseTick > 0) && shop.count > 0) {
      setBump(true);
      const t = window.setTimeout(() => setBump(false), 480);
      prevCount.current = shop.count;
      return () => window.clearTimeout(t);
    }
    prevCount.current = shop.count;
  }, [shop.count, shop.pulseTick]);

  const myCard = useMyCard(0);
  const { standalone } = usePwaInstall();
  const [sfxMuted, toggleSfx] = useSfxMuted();
  const [forceInstallOpen, setForceInstallOpen] = useState(false);
  const [cartMounted, setCartMounted] = useState(false);
  useEffect(() => {
    if (shop.cartOpen) setCartMounted(true);
  }, [shop.cartOpen]);

  const topStamps = Math.max(myCard.card?.balances.kratom ?? 0, myCard.card?.balances.cannabis ?? 0);
  const hasFree = topStamps >= STAMP_GOAL;
  const onHome = path === "/";
  const menuOn = (onHome && hash === "menu") || path === "/links";

  const isStaffPath = isBackofficePath(path);

  return (
    <div
      className={isStaffPath ? "min-h-dvh" : "safe-dock min-h-dvh"}
      data-backoffice={isStaffPath ? "true" : undefined}
    >
      {!isStaffPath && (
      <header className={`topbar ${scrolled || !onHome ? "is-scrolled" : ""}`}>
        <div className="wrap flex h-16 items-center justify-between gap-3">
          <Link to="/" className="flex min-w-0 items-center gap-2 text-ink no-underline" id="nav-logo">
            <img
              src="/brand/logo-hd-2026/logo-nav.webp"
              alt="JAGUAR SPK"
              width={384}
              height={170}
              decoding="async"
              className="h-12 w-auto object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.6)]"
            />
            <span className="nav-live-pill hidden sm:inline-flex" aria-label="เปิดบริการ 24 ชั่วโมง">
              <i aria-hidden="true" />
              <span>{standalone ? "แอป" : "24 ชม."}</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleSfx}
              aria-label={sfxMuted ? "เปิดเสียงเอฟเฟกต์" : "ปิดเสียงเอฟเฟกต์"}
              title={sfxMuted ? "เปิดเสียงเอฟเฟกต์" : "ปิดเสียงเอฟเฟกต์"}
              className="grid size-11 place-items-center rounded-full border border-emerald-400/35 bg-black/45 text-emerald-200 transition active:scale-95 sm:size-9"
              id="header-sfx-toggle"
            >
              {sfxMuted ? <VolumeX size={15} className="opacity-60" /> : <Volume2 size={15} className="text-em-hi" />}
            </button>
            {!standalone && (
              <button
                type="button"
                onClick={() => setForceInstallOpen(true)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 transition active:scale-95 sm:min-h-9 sm:min-w-0"
                aria-label="ติดตั้งแอปลงหน้าจอ"
                id="header-install"
              >
                <Download size={13} />
                <span className="hidden sm:inline">ติดตั้งแอป</span>
              </button>
            )}
            <a
              href={LINE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="icon-btn hidden sm:grid"
              aria-label="แชท LINE"
              id="header-line"
            >
              <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="icon-img" />
            </a>
            <AccountButton />
            <button
              type="button"
              className={`icon-btn ${bump ? "bag-bounce" : ""}`}
              aria-label={`ตะกร้า ${shop.count} ชิ้น`}
              onClick={() => shop.setCartOpen(true)}
              id="header-cart"
            >
              <img src="/brand/ui/ic-bag.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="icon-img" />
              {shop.count > 0 && (
                <span className={`badge-count ${bump ? "pop" : ""}`}>{shop.count}</span>
              )}
            </button>
          </div>
        </div>
      </header>
      )}

      <main>
        {isStaffPath ? (
          children
        ) : (
          <div key={path} className="route-enter">
            {children}
          </div>
        )}
      </main>

      {!isStaffPath && (
      <div className="dock">
        {shop.count > 0 && !shop.cartOpen && (
          <button
            type="button"
            className={`cartbar ${bump ? "cartbar-pop" : ""}`}
            onClick={() => shop.setCartOpen(true)}
            id="dock-cartbar"
          >
            <img
              src="/brand/ui/ic-bag.webp"
              alt=""
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className="size-10 shrink-0 object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.5)]"
            />
            <span className="leading-tight">
              <span className="block text-xs opacity-60">{shop.count} ชิ้นในตะกร้า</span>
              <span className="price block text-lg">฿{shop.total}</span>
            </span>
            <span className="cartbar-go">
              ดูตะกร้า <ArrowRight size={16} />
            </span>
          </button>
        )}
        <nav
          className="nav nav-crown-dock"
          aria-label="เมนูหลัก"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) playSfx("tap");
          }}
        >
          <Link
            to="/"
            hash=""
            aria-current={onHome && !menuOn ? "page" : undefined}
            className={`nav-link ${onHome && !menuOn ? "is-on" : ""}`}
            id="dock-home"
          >
            <img src="/brand/ui/ic-home.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
            <span>หน้าแรก</span>
          </Link>
          <Link
            to="/"
            hash="menu"
            aria-current={menuOn ? "page" : undefined}
            className={`nav-link ${menuOn ? "is-on" : ""}`}
            id="dock-menu"
          >
            <img src="/brand/ui/ic-menu.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
            <span>เมนู</span>
          </Link>
          <Link
            to="/card"
            aria-current={path === "/card" ? "page" : undefined}
            className={`nav-link nav-center-vip ${path === "/card" ? "is-on" : ""}`}
            id="dock-kratom-card"
          >
            <span className="nav-vip-orb">
              <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
              {topStamps > 0 && (
                <span className={`nav-vip-badge ${hasFree ? "is-free" : ""}`} id="dock-stamp-badge">
                  {hasFree ? "ฟรี!" : `${topStamps}/${STAMP_GOAL}`}
                </span>
              )}
            </span>
            <span>บัตรแต้ม</span>
          </Link>
          <Link
            to="/cannabis-card"
            aria-current={path === "/cannabis-card" ? "page" : undefined}
            className={`nav-link ${path === "/cannabis-card" ? "is-on" : ""}`}
            id="dock-cannabis-card"
          >
            <img src="/brand/ui/ic-cannabis-pass.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
            <span>บัตรกัญชา</span>
          </Link>
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="nav-link" id="dock-line">
            <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
            <span>LINE</span>
          </a>
        </nav>
      </div>
      )}

      {!isStaffPath && (cartMounted || shop.cartOpen) && (
        <Suspense fallback={null}>
          <CartSheet />
        </Suspense>
      )}
      {!isStaffPath && <AgeGate />}
      {!isStaffPath && <FloatingMascot />}
      {!isStaffPath && <InstallAppPrompt forceOpen={forceInstallOpen} onCloseForce={() => setForceInstallOpen(false)} />}
    </div>
  );
}
