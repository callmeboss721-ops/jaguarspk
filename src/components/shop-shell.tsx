import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Download,
  Home,
  Leaf,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  Ticket,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { FREE_SHIP, LINE_ID, LINE_URL, STAMP_GOAL } from "@/lib/catalog";
import { useMyCard } from "@/lib/use-my-card";
import { useShop } from "@/lib/loyalty";
import { AgeGate } from "@/components/age-gate";
import { isBackofficePath } from "@/components/staff-gate";
import { InstallAppPrompt, usePwaInstall } from "@/components/install-app-prompt";
import { FloatingMascot } from "@/components/floating-mascot";
import { AlignRightIcon } from "@/components/ui/align-right-icon";
import { playSfx, unlockSfx, useSfxMuted } from "@/lib/sfx";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { Jaguar3DPill } from "@/components/ui/jaguar-3d-kit";

const CartSheet = lazy(() =>
  import("@/components/cart-sheet").then((m) => ({ default: m.CartSheet })),
);

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function ShopShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (isBackofficePath(path)) {
    return (
      <div className="min-h-dvh" data-backoffice="true">
        <main>{children}</main>
      </div>
    );
  }
  return <CustomerShopShell path={path}>{children}</CustomerShopShell>;
}

function CustomerShopShell({ path, children }: { path: string; children: ReactNode }) {
  const routerHash = useRouterState({ select: (s) => s.location.hash });
  const [hash, setHash] = useState("");
  useEffect(() => setHash(routerHash), [routerHash]);

  const shop = useShop();
  const { user, isPending } = useCurrentUserState();
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [bump, setBump] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [iconReplayKey, setIconReplayKey] = useState(0);
  const [canSignOut, setCanSignOut] = useState(false);
  const prevCount = useRef(shop.count);

  useEffect(() => setCanSignOut(!hasGateSessionMarker()), [user]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      if (scrolledRef.current !== next) {
        scrolledRef.current = next;
        setScrolled(next);
      }
    };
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

  // Close drawer on Escape or route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [path, routerHash]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const myCard = useMyCard(0);
  const { standalone } = usePwaInstall();
  const [sfxMuted, toggleSfx] = useSfxMuted();
  const [forceInstallOpen, setForceInstallOpen] = useState(false);
  const [cartMounted, setCartMounted] = useState(false);
  useEffect(() => {
    if (shop.cartOpen) setCartMounted(true);
  }, [shop.cartOpen]);

  const kratomPts = myCard.card?.balances.kratom ?? 0;
  const cannabisPts = myCard.card?.balances.cannabis ?? 0;
  const topStamps = Math.max(kratomPts, cannabisPts);
  const hasFree = topStamps >= STAMP_GOAL;
  const onHome = path === "/";
  const menuOn = (onHome && hash === "menu") || path === "/links";
  const isStaffPath = false;

  const toggleDrawer = () => {
    unlockSfx();
    playSfx("tap");
    setIconReplayKey((k) => k + 1);
    setDrawerOpen((v) => !v);
  };

  return (
    <div className="safe-dock min-h-dvh">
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
                className="h-11 w-auto object-contain drop-shadow-[0_3px_0_rgb(0_0_0/0.6)] sm:h-12"
              />
              <Jaguar3DPill status="neon" size="sm" className="hidden sm:inline-flex" aria-label="เปิดบริการ 24 ชั่วโมง">
                {standalone ? "แอป" : "24 ชม."}
              </Jaguar3DPill>
            </Link>

            {/* Clean Top-Right Cluster: Cart Bag + Animated AlignRightIcon Drawer Trigger Only */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                className={`icon-btn ${bump ? "bag-bounce" : ""}`}
                aria-label={`ตะกร้า ${shop.count} ชิ้น`}
                onClick={() => shop.setCartOpen(true)}
                id="header-cart"
              >
                <img
                  src="/brand/ui/ic-bag.webp"
                  alt=""
                  width={32}
                  height={32}
                  loading="lazy"
                  decoding="async"
                  className="icon-img"
                />
                {shop.count > 0 && (
                  <span className={`badge-count ${bump ? "pop" : ""}`}>{shop.count}</span>
                )}
              </button>

              <button
                type="button"
                id="header-drawer-toggle"
                aria-label="เปิดเมนูนำทางและตั้งค่า"
                aria-expanded={drawerOpen}
                onClick={toggleDrawer}
                className="jg-drawer-btn"
              >
                <AlignRightIcon key={iconReplayKey} size={21} className="relative z-10" />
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

      {/* Clean 4-Slot Bottom Dock (Uncluttered) */}
      {!isStaffPath && (
        <div className="dock">
          {shop.count > 0 && !shop.cartOpen && (() => {
            const remaining = Math.max(0, FREE_SHIP - shop.total);
            const pct = Math.min(100, Math.round((shop.total / FREE_SHIP) * 100));
            return (
              <button
                type="button"
                className={`cartbar ${bump ? "cartbar-pop" : ""} !items-center !border !border-[#5cf29f]/50 !bg-[#08150f]/95 !text-[#f3f7f4] !shadow-[0_14px_34px_rgba(0,0,0,0.85)] backdrop-blur-md`}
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
                <span className="min-w-0 flex-1 leading-tight text-left">
                  <span className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white">{shop.count} ชิ้น · ฿{shop.total}</span>
                    <span className={remaining === 0 ? "font-bold text-[#A6FF00]" : "font-bold text-[#FFC400]"}>
                      {remaining === 0 ? "✅ ได้สิทธิ์ส่งฟรีแล้ว!" : `อีก ฿${remaining} ส่งฟรี!`}
                    </span>
                  </span>
                  <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-[#00A651] to-[#A6FF00] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                </span>
                <span className="cartbar-go shrink-0 !rounded-full !bg-gradient-to-b !from-[#49e88f] !to-[#05875a] !px-3.5 !py-1.5 !text-xs !font-bold !text-[#03140b]">
                  สั่งซื้อเลย <ArrowRight size={14} />
                </span>
              </button>
            );
          })()}
          <nav
            className="nav nav-crown-dock !grid-cols-4"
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
              aria-current={path === "/card" || path === "/cannabis-card" ? "page" : undefined}
              className={`nav-link ${path === "/card" || path === "/cannabis-card" ? "is-on" : ""}`}
              id="dock-kratom-card"
            >
              <span className="relative inline-flex items-center justify-center">
                <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                {topStamps > 0 && (
                  <span className={`nav-vip-badge ${hasFree ? "is-free" : ""}`} id="dock-stamp-badge">
                    {hasFree ? "ฟรี!" : `${topStamps}/${STAMP_GOAL}`}
                  </span>
                )}
              </span>
              <span>บัตรแต้ม</span>
            </Link>
            <button
              type="button"
              onClick={toggleDrawer}
              aria-expanded={drawerOpen}
              className={`nav-link ${drawerOpen ? "is-on" : ""}`}
              id="dock-more-drawer"
            >
              <img
                src="/brand/backoffice-icons/png_128/03-btn-drawer-menu.png"
                alt=""
                width={32}
                height={32}
                loading="lazy"
                decoding="async"
                className="nav-ic"
              />
              <span>เพิ่มเติม</span>
            </button>
          </nav>
        </div>
      )}

      {/* Storefront Slide-Over Right Drawer (Portaled to document.body) */}
      {!isStaffPath &&
        typeof document !== "undefined" &&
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
                  id="storefront-right-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-label="เมนูหน้าร้าน JAGUAR SPK"
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.28, ease: EXPO }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-full w-full max-w-[320px] flex-col justify-between overflow-y-auto border-l border-emerald-400/20 bg-[#090e0c] bg-[radial-gradient(120%_45%_at_100%_0%,rgb(16_185_129/0.16),transparent_62%)] p-5 text-[#eef3f0] shadow-2xl"
                >
                  <div className="grid gap-4">
                    {/* Drawer Header */}
                    <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <img
                          src="/icons/icon-192.png"
                          alt=""
                          width={32}
                          height={32}
                          className="size-8 rounded-xl object-cover ring-1 ring-amber-300/30"
                        />
                        <div>
                          <p className="font-display text-sm font-bold">JAGUAR SPK</p>
                          <p className="text-[11px] text-[#8fa399]">เปิดส่งดึก 24 ชม. · บุญศิริ ซอย 6</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนู"
                        onClick={() => setDrawerOpen(false)}
                        className="grid size-9 place-items-center rounded-full border border-white/12 bg-white/6 text-white/80 transition hover:border-emerald-400/40 hover:bg-emerald-500/16 hover:text-white active:scale-95"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    {/* Member Account Card */}
                    {!isPending && (
                      <div className="rounded-2xl border border-emerald-400/20 bg-[linear-gradient(145deg,rgb(16_185_129/0.12),rgb(16_23_20/0.95))] p-3.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
                        {user ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white">
                                {user.displayName || "สมาชิก JAGUAR"}
                              </p>
                              <p className="truncate text-[11px] text-[#8fa399]">
                                แต้มสมุนไพร {kratomPts}/{STAMP_GOAL} · กัญชา {cannabisPts}/{STAMP_GOAL}
                              </p>
                            </div>
                            {canSignOut && (
                              <button
                                type="button"
                                id="account-signout"
                                onClick={async () => {
                                  setDrawerOpen(false);
                                  try {
                                    await signOut("/");
                                  } catch {
                                    window.location.assign("/");
                                  }
                                }}
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-rose-400/25 bg-rose-500/10 text-rose-300 transition hover:border-rose-400/45 hover:bg-rose-500/22 active:scale-95"
                                aria-label="ออกจากระบบ"
                              >
                                <LogOut size={14} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <Link
                            to="/login"
                            id="header-login"
                            onClick={() => setDrawerOpen(false)}
                            className="flex items-center justify-between gap-2 rounded-xl px-1 py-0.5 text-xs font-semibold text-emerald-300 no-underline transition hover:text-emerald-200"
                          >
                            <span className="inline-flex items-center gap-2">
                              <LogIn size={15} />
                              <span>เข้าสู่ระบบสมาชิกสะสมแต้ม</span>
                            </span>
                            <ArrowRight size={14} />
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Clean Navigation Links with Tactile Color Overlays */}
                    <nav aria-label="เมนูลัดหน้าร้าน" className="grid gap-1.5">
                      <Link
                        to="/"
                        hash=""
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-semibold no-underline transition active:scale-[0.985] ${
                          onHome && !menuOn
                            ? "border-emerald-400/35 bg-emerald-500/16 text-emerald-200"
                            : "border-transparent text-[#eef3f0] hover:border-emerald-400/20 hover:bg-emerald-500/10"
                        }`}
                      >
                        <span className="grid size-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300">
                          <Home size={15} />
                        </span>
                        <span>หน้าแรก</span>
                      </Link>
                      <Link
                        to="/"
                        hash="menu"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-semibold no-underline transition active:scale-[0.985] ${
                          menuOn
                            ? "border-emerald-400/35 bg-emerald-500/16 text-emerald-200"
                            : "border-transparent text-[#eef3f0] hover:border-emerald-400/20 hover:bg-emerald-500/10"
                        }`}
                      >
                        <span className="grid size-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300">
                          <UtensilsCrossed size={15} />
                        </span>
                        <span>เลือกเมนูคืนนี้</span>
                      </Link>
                      <Link
                        to="/card"
                        id="account-card"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3 text-xs font-semibold no-underline transition active:scale-[0.985] ${
                          path === "/card"
                            ? "border-amber-300/35 bg-amber-400/14 text-amber-100"
                            : "border-transparent text-[#eef3f0] hover:border-amber-300/25 hover:bg-amber-400/10"
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <span className="grid size-7 place-items-center rounded-lg bg-amber-400/15 text-amber-300">
                            <Ticket size={15} />
                          </span>
                          <span>บัตรแต้มน้ำสมุนไพร</span>
                        </span>
                        <span className="rounded-full border border-amber-300/25 bg-amber-400/12 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                          {kratomPts}/{STAMP_GOAL}
                        </span>
                      </Link>
                      <Link
                        to="/cannabis-card"
                        id="dock-cannabis-card"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3 text-xs font-semibold no-underline transition active:scale-[0.985] ${
                          path === "/cannabis-card"
                            ? "border-emerald-400/35 bg-emerald-500/16 text-emerald-200"
                            : "border-transparent text-[#eef3f0] hover:border-emerald-400/20 hover:bg-emerald-500/10"
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <span className="grid size-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300">
                            <Leaf size={15} />
                          </span>
                          <span>บัตรแต้มดอกกัญชา</span>
                        </span>
                        <span className="rounded-full border border-emerald-400/25 bg-emerald-500/14 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
                          {cannabisPts}/{STAMP_GOAL}
                        </span>
                      </Link>
                      <Link
                        to="/track"
                        id="account-track"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-semibold no-underline transition active:scale-[0.985] ${
                          path === "/track"
                            ? "border-sky-400/35 bg-sky-500/15 text-sky-100"
                            : "border-transparent text-[#eef3f0] hover:border-sky-400/20 hover:bg-sky-500/10"
                        }`}
                      >
                        <span className="grid size-7 place-items-center rounded-lg bg-sky-500/15 text-sky-300">
                          <Package size={15} />
                        </span>
                        <span>ติดตามสถานะออเดอร์</span>
                      </Link>
                      <a
                        href={LINE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        id="header-line"
                        onClick={() => setDrawerOpen(false)}
                        className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-transparent px-3 text-xs font-semibold text-[#eef3f0] no-underline transition hover:border-emerald-400/25 hover:bg-emerald-500/12 active:scale-[0.985]"
                      >
                        <span className="inline-flex items-center gap-3">
                          <span className="grid size-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300">
                            <MessageCircle size={15} />
                          </span>
                          <span>ทักแชท LINE</span>
                        </span>
                        <span className="font-mono text-[11px] text-emerald-300/90">{LINE_ID}</span>
                      </a>
                    </nav>
                  </div>

                  {/* Bottom Utility Controls */}
                  <div className="mt-6 grid gap-2 border-t border-white/10 pt-4">
                    <button
                      type="button"
                      id="header-sfx-toggle"
                      onClick={toggleSfx}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-white/12 bg-[#101714] px-3.5 text-xs font-semibold transition hover:border-emerald-400/35 hover:bg-emerald-500/12 active:scale-[0.985]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {sfxMuted ? (
                          <VolumeX size={15} className="text-white/50" />
                        ) : (
                          <Volume2 size={15} className="text-emerald-400" />
                        )}
                        <span>เสียงเอฟเฟกต์</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sfxMuted
                            ? "bg-white/8 text-[#8fa399]"
                            : "bg-emerald-500/18 text-emerald-300"
                        }`}
                      >
                        {sfxMuted ? "ปิดอยู่" : "เปิดอยู่"}
                      </span>
                    </button>

                    {!standalone && (
                      <button
                        type="button"
                        id="header-install"
                        onClick={() => {
                          setDrawerOpen(false);
                          setForceInstallOpen(true);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-[linear-gradient(180deg,rgb(251_191_36/0.22),rgb(217_119_6/0.14))] px-3.5 text-xs font-bold text-amber-200 shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] transition hover:border-amber-300/65 hover:bg-amber-400/26 active:scale-[0.985]"
                      >
                        <Download size={14} />
                        <span>ติดตั้งแอปลงหน้าจอมือถือ</span>
                      </button>
                    )}
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {!isStaffPath && (cartMounted || shop.cartOpen) && (
        <Suspense fallback={null}>
          <CartSheet />
        </Suspense>
      )}
      {!isStaffPath && <AgeGate />}
      {!isStaffPath && <FloatingMascot />}
      {!isStaffPath && (
        <InstallAppPrompt forceOpen={forceInstallOpen} onCloseForce={() => setForceInstallOpen(false)} />
      )}
    </div>
  );
}
