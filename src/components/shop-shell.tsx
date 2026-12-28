import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Download,
  LogIn,
  LogOut,
} from "lucide-react";
import { LINE_ID, LINE_URL, STAMP_GOAL } from "@/lib/catalog";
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
import { getStorefrontHref, isMemberPortalMode } from "@/lib/domain-mode";
import { captureReferralCode } from "@/lib/referral";
import { Jaguar3DPill } from "@/components/ui/jaguar-3d-kit";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";

const CartSheet = lazy(() =>
  import("@/components/cart-sheet").then((m) => ({ default: m.CartSheet })),
);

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

  useEffect(() => {
    try {
      captureReferralCode(window.location.search, localStorage);
    } catch {
      /* ignore private browsing / storage quota errors */
    }
  }, []);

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
  const onHome = path === "/";
  const menuOn = (onHome && hash === "menu") || path === "/links";
  const isStaffPath = false;
  const routerSearchStr = useRouterState({ select: (s) => s.location.searchStr });
  const [memberPortal, setMemberPortal] = useState(false);

  useEffect(() => {
    setMemberPortal(isMemberPortalMode(undefined, routerSearchStr));
  }, [path, routerSearchStr]);

  const storefrontMenuHref = getStorefrontHref("/#menu");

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
            <Link
              to={memberPortal ? "/card" : "/"}
              className="flex min-w-0 items-center gap-2.5 text-ink no-underline"
              id="nav-logo"
            >
              <CleanWordmark compact showAvatar showCrown />
              <Jaguar3DPill
                status="neon"
                size="sm"
                className="hidden sm:inline-flex"
                aria-label={memberPortal ? "คลับบัตรสะสมแต้มสมาชิก" : "เปิดบริการ 24 ชั่วโมง"}
              >
                {memberPortal ? "บัตรสมาชิก" : standalone ? "แอป" : "24 ชม."}
              </Jaguar3DPill>
            </Link>

            {/* Top-Right Cluster: Dedicated Member Portal shows direct Sign-In / Sign-Out; Storefront shows Cart + Drawer */}
            <div className="flex items-center gap-2">
              {memberPortal ? (
                <>
                  {!isPending && user && canSignOut ? (
                    <button
                      type="button"
                      id="portal-header-signout"
                      onClick={async () => {
                        unlockSfx();
                        playSfx("tap");
                        try {
                          await signOut("/card");
                        } catch {
                          window.location.assign("/card");
                        }
                      }}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:border-rose-500/60 active:scale-95"
                    >
                      <LogOut size={14} />
                      <span>ออกจากระบบ</span>
                    </button>
                  ) : !isPending && !user && path !== "/card" && path !== "/login" ? (
                    <Link
                      to="/card"
                      id="portal-header-signin"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#A6FF00] px-3.5 text-xs font-extrabold text-[#0A1F14] no-underline transition active:scale-95"
                    >
                      <LogIn size={14} />
                      <span>เข้าสู่ระบบ</span>
                    </Link>
                  ) : null}
                  <a
                    href={storefrontMenuHref}
                    id="portal-goto-shop"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#00A651]/45 bg-[#E8F8EE] px-3.5 text-xs font-extrabold text-[#007A3D] no-underline transition hover:border-[#00A651] active:scale-95"
                  >
                    <span>ดูเมนูหน้าร้าน</span>
                    <ArrowRight size={13} />
                  </a>
                </>
              ) : (
                <>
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
                </>
              )}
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

      {/* Bottom Navigation Bar (4-Slot Focused Member Dock on Card Domain vs 5-Slot Storefront Dock) */}
      {!isStaffPath && (
        <div className="dock">
          {!memberPortal && shop.count > 0 && !shop.cartOpen && (
            <button
              type="button"
              className={`cartbar ${bump ? "cartbar-pop" : ""} !items-center !border !border-[#00A651]/40 !bg-white/96 !text-[#0A1F14] !shadow-[0_14px_34px_rgba(10,31,20,0.16)] backdrop-blur-md`}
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
                className="size-10 shrink-0 object-contain drop-shadow-[0_2px_4px_rgb(10_31_20/0.18)]"
              />
              <span className="min-w-0 flex-1 leading-tight text-left">
                <span className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-[#0A1F14]">{shop.count} ชิ้น · ฿{shop.total}</span>
                  <span className="font-bold text-[#007A3D]">
                    รับที่หน้าร้าน · เงินสด / โอน QR
                  </span>
                </span>
                <span className="mt-1 block truncate text-[11px] font-medium text-[#475569]">
                  ซอยบุญศิริ 6 (เปิด 24 ชม.) · สั่งจองรับไวหน้าเคาน์เตอร์
                </span>
              </span>
              <span className="cartbar-go shrink-0 !rounded-full !border !border-[#00A651]/35 !bg-[#A6FF00] !px-3.5 !py-1.5 !text-xs !font-extrabold !text-[#0A1F14]">
                ดูตะกร้า <ArrowRight size={14} />
              </span>
            </button>
          )}
          {memberPortal ? (
            <nav
              className="nav nav-crown-dock !grid-cols-3"
              aria-label="เมนูบัตรสะสมแต้ม"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) playSfx("tap");
              }}
            >
              <Link
                to="/card"
                aria-current={path === "/card" ? "page" : undefined}
                className={`nav-link ${path === "/card" ? "is-on" : ""}`}
                id="dock-kratom-card"
              >
                <span className="relative inline-flex items-center justify-center">
                  <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                  {kratomPts > 0 && (
                    <span className={`nav-vip-badge ${kratomPts >= STAMP_GOAL ? "is-free" : ""}`} id="dock-stamp-badge">
                      {kratomPts >= STAMP_GOAL ? "ฟรี!" : `${kratomPts}/${STAMP_GOAL}`}
                    </span>
                  )}
                </span>
                <span>บัตรน้ำสมุนไพร</span>
              </Link>
              <a
                href={storefrontMenuHref}
                className="nav-link"
                id="dock-menu"
              >
                <img src="/brand/ui/ic-menu.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>เมนูร้าน</span>
              </a>
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link"
                id="dock-line"
              >
                <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>LINE</span>
              </a>
            </nav>
          ) : (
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
                aria-current={path === "/card" ? "page" : undefined}
                className={`nav-link ${path === "/card" ? "is-on" : ""}`}
                id="dock-kratom-card"
              >
                <span className="relative inline-flex items-center justify-center">
                  <img src="/brand/ui/ic-stamp-coin.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                  {kratomPts > 0 && (
                    <span className={`nav-vip-badge ${kratomPts >= STAMP_GOAL ? "is-free" : ""}`} id="dock-stamp-badge">
                      {kratomPts >= STAMP_GOAL ? "ฟรี!" : `${kratomPts}/${STAMP_GOAL}`}
                    </span>
                  )}
                </span>
                <span>บัตรแต้ม</span>
              </Link>
              <a
                href={LINE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link"
                id="dock-line"
              >
                <img src="/brand/ui/ic-line-3d.webp" alt="" width={32} height={32} loading="lazy" decoding="async" className="nav-ic" />
                <span>LINE</span>
              </a>
            </nav>
          )}
        </div>
      )}

      {/* Storefront Slide-Over Right Drawer (Portaled to document.body — Clean Light Brand Surface) */}
      {!isStaffPath &&
        drawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setDrawerOpen(false)}
            className="jg-overlay-scrim fixed inset-0 z-[120] flex justify-end backdrop-blur-xs animate-in fade-in duration-150"
          >
            <aside
              id="storefront-right-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="เมนูหน้าร้าน JAGUAR SPK"
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-[320px] flex-col justify-between overflow-y-auto border-l border-[#00A651]/25 bg-white p-5 text-[#0A1F14] shadow-2xl animate-in slide-in-from-right duration-200"
            >
                  <div className="grid gap-4">
                    {/* Drawer Header */}
                    <div className="flex items-center justify-between border-b border-[#00A651]/18 pb-3.5">
                      <div>
                        <CleanWordmark compact showAvatar showCrown />
                        <p className="mt-1 text-[11px] font-medium text-[#475569]">
                          หน้าร้านเปิด 24 ชม. · บุญศิริ ซอย 6 (เงินสด / โอน QR)
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="ปิดเมนู"
                        onClick={() => setDrawerOpen(false)}
                        className="inline-flex size-10 items-center justify-center rounded-full transition active:scale-95"
                      >
                        <BadgeIcon name="ui-close" size="md" />
                      </button>
                    </div>

                    {/* Member Account Card */}
                    {!isPending && (
                      <div className="rounded-2xl border border-[#00A651]/25 bg-[#F2F8F4] p-3.5">
                        {user ? (
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-[#0A1F14]">
                                {user.displayName || "สมาชิก JAGUAR"}
                              </p>
                              <p className="truncate text-[11px] font-medium text-[#475569]">
                                แต้มน้ำสมุนไพร {kratomPts}/{STAMP_GOAL}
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
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-rose-500/30 bg-rose-50 text-rose-700 transition hover:border-rose-500/55 hover:bg-rose-100 active:scale-95"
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
                            className="flex items-center justify-between gap-2 rounded-xl px-1 py-0.5 text-xs font-extrabold text-[#007A3D] no-underline transition hover:text-[#00A651]"
                          >
                            <span className="inline-flex items-center gap-2">
                              <BadgeIcon name="ui-crown" size="xs" />
                              <span>เข้าสู่ระบบสมาชิกสะสมแต้ม</span>
                            </span>
                            <ArrowRight size={14} />
                          </Link>
                        )}
                      </div>
                    )}

                    {/* Clean Navigation Links with 3D Mini Icons */}
                    <nav aria-label="เมนูลัดหน้าร้าน" className="grid gap-1.5">
                      <Link
                        to="/"
                        hash=""
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-bold no-underline transition active:scale-[0.985] ${
                          onHome && !menuOn
                            ? "border-[#00A651]/45 bg-[#E8F8EE] text-[#007A3D]"
                            : "border-transparent text-[#0A1F14] hover:border-[#00A651]/25 hover:bg-[#F2F8F4]"
                        }`}
                      >
                        <img src="/brand/ui/ic-home.webp" alt="" width={24} height={24} loading="lazy" decoding="async" className="size-6 object-contain" />
                        <span>หน้าแรกหน้าร้าน</span>
                      </Link>
                      <Link
                        to="/"
                        hash="menu"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-bold no-underline transition active:scale-[0.985] ${
                          menuOn
                            ? "border-[#00A651]/45 bg-[#E8F8EE] text-[#007A3D]"
                            : "border-transparent text-[#0A1F14] hover:border-[#00A651]/25 hover:bg-[#F2F8F4]"
                        }`}
                      >
                        <img src="/brand/ui/ic-menu.webp" alt="" width={24} height={24} loading="lazy" decoding="async" className="size-6 object-contain" />
                        <span>รายการสินค้าทั้งหมด ({shop.menu.length} เมนู)</span>
                      </Link>
                      <Link
                        to="/card"
                        id="account-card"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center justify-between gap-3 rounded-xl border px-3 text-xs font-bold no-underline transition active:scale-[0.985] ${
                          path === "/card"
                            ? "border-amber-500/45 bg-amber-50 text-amber-900"
                            : "border-transparent text-[#0A1F14] hover:border-amber-500/25 hover:bg-amber-50/70"
                        }`}
                      >
                        <span className="inline-flex items-center gap-3">
                          <BadgeIcon name="ui-stamp" size="sm" />
                          <span>บัตรแต้มน้ำสมุนไพร</span>
                        </span>
                        <span className="rounded-full border border-amber-500/35 bg-amber-100/80 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                          {kratomPts}/{STAMP_GOAL}
                        </span>
                      </Link>
                      <Link
                        to="/track"
                        id="account-track"
                        onClick={() => setDrawerOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3 text-xs font-bold no-underline transition active:scale-[0.985] ${
                          path === "/track"
                            ? "border-sky-500/45 bg-sky-50 text-sky-900"
                            : "border-transparent text-[#0A1F14] hover:border-sky-500/25 hover:bg-sky-50/70"
                        }`}
                      >
                        <BadgeIcon name="ui-verify" size="sm" />
                        <span>ตรวจรหัสรับของหน้าร้าน</span>
                      </Link>
                      <a
                        href={LINE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        id="header-line"
                        onClick={() => setDrawerOpen(false)}
                        className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-transparent px-3 text-xs font-bold text-[#0A1F14] no-underline transition hover:border-[#00A651]/25 hover:bg-[#F2F8F4] active:scale-[0.985]"
                      >
                        <span className="inline-flex items-center gap-3">
                          <img src="/brand/ui/ic-line-3d.webp" alt="" width={24} height={24} loading="lazy" decoding="async" className="size-6 object-contain" />
                          <span>ทักแชท LINE หน้าร้าน</span>
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#007A3D]">{LINE_ID}</span>
                      </a>
                    </nav>
                  </div>

                  {/* Bottom Utility Controls */}
                  <div className="mt-6 grid gap-2 border-t border-[#00A651]/18 pt-4">
                    <button
                      type="button"
                      id="header-sfx-toggle"
                      onClick={toggleSfx}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#00A651]/22 bg-[#F6FAF7] px-3.5 text-xs font-bold text-[#0A1F14] transition hover:border-[#00A651]/45 hover:bg-[#E8F8EE] active:scale-[0.985]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <BadgeIcon name="ui-sound" size="xs" />
                        <span>เสียงเอฟเฟกต์</span>
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          sfxMuted
                            ? "bg-slate-200 text-slate-600"
                            : "bg-[#E8F8EE] text-[#007A3D]"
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
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-50 px-3.5 text-xs font-extrabold text-amber-900 transition hover:border-amber-500 hover:bg-amber-100 active:scale-[0.985]"
                      >
                        <Download size={14} />
                        <span>ติดตั้งแอปลงหน้าจอมือถือ</span>
                      </button>
                    )}
                  </div>
                </aside>
              </div>,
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
