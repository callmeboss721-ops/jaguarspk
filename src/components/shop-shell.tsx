import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { LINE_URL } from "@/lib/catalog";
import { useShop } from "@/lib/loyalty";

export function ShopShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { count } = useShop();

  return (
    <div className="page-scrim safe-dock">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 text-ink">
            <img
              src="/brand/logo-hd-2026/jaguar_spk_logo_street_badge.png"
              alt=""
              className="size-11 object-contain"
            />
            <span className="truncate font-display text-xl font-extrabold tracking-wide">
              JAGUAR <span className="text-em-hi">SPK</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold text-em-hi">
            <span className="inline-block size-2 rounded-full bg-em-hi" aria-hidden />
            <span className="hidden sm:inline">เปิด 24 ชม. · ซอยบุญศิริ 6</span>
            <Link to="/" hash="ship" className="rounded-full border border-line px-3 py-2 text-gold">
              ตะกร้า {count}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4">{children}</main>
      <nav className="dock-fixed" aria-label="เมนูลัด">
        <div className="dock-nav">
          <Link to="/" className={`dock-link ${path === "/" ? "is-on" : ""}`}>
            หน้าแรก
          </Link>
          <Link to="/" hash="menu" className="dock-link">
            เมนู
          </Link>
          <Link to="/card" className={`dock-link dock-center ${path === "/card" ? "is-on" : ""}`}>
            แต้ม
          </Link>
          <Link to="/cannabis-card" className={`dock-link ${path === "/cannabis-card" ? "is-on" : ""}`}>
            กัญชา
          </Link>
          <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="dock-link">
            LINE
          </a>
        </div>
      </nav>
    </div>
  );
}
