import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { MessageCircle, ShoppingBag, Ticket, X } from "lucide-react";
import { LINE_URL } from "@/lib/catalog";
import { useShopCart } from "@/lib/loyalty";
import { isBackofficePath } from "@/components/staff-gate";

/**
 * Floating Mascot (เวอร์ชันเล็ก) — circular Jaguar buddy hovering above the bottom dock.
 * Tapping opens a quick radial mini-menu (Order Menu, VIP Stamp Card, Chat LINE).
 */
export function FloatingMascot() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const shop = useShopCart();
  const [open, setOpen] = useState(false);
  const [menuInView, setMenuInView] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const hidden = isBackofficePath(path) || path.startsWith("/qr") || shop.count > 0 || menuInView;

  useEffect(() => {
    if (typeof window === "undefined" || isBackofficePath(path) || path.startsWith("/qr")) {
      setMenuInView(false);
      return;
    }
    const target = document.getElementById("menu");
    if (!target || typeof IntersectionObserver === "undefined") {
      setMenuInView(false);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setMenuInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.08 },
    );
    io.observe(target);
    return () => io.disconnect();
  }, [path]);

  // Dismiss popover on outside pointer tap or Escape key
  useEffect(() => {
    if (!open || hidden) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, hidden]);

  // Close popover cleanly on route navigation
  useEffect(() => {
    setOpen(false);
  }, [path]);

  // Hide on backoffice routes, printable /qr, when cart has items, or when #menu is in view
  if (hidden) return null;

  const cartRaised = shop.count > 0;

  return (
    <div
      ref={boxRef}
      className={`jg-float-buddy ${cartRaised ? "is-cart-raised" : ""}`}
      data-cart-raised={cartRaised ? "1" : undefined}
      id="floating-mascot"
    >
      {open && (
        <div className="jg-float-menu" role="dialog" aria-label="ทางลัดด่วน JAGUAR SPK">
          <p className="px-1 text-[11px] font-extrabold text-amber-300">เสือ JAGUAR พร้อมรับออเดอร์ครับ!</p>
          <Link
            to="/"
            hash="menu"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-menu"
          >
            <ShoppingBag size={14} className="text-em-hi" /> เลือกเมนูคืนนี้
          </Link>
          <Link
            to="/card"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-card"
          >
            <Ticket size={14} className="text-gold" /> เปิดบัตรสะสมแต้ม
          </Link>
          {shop.count > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                shop.setCartOpen(true);
              }}
              className="jg-float-action"
              id="float-open-cart"
            >
              <ShoppingBag size={14} className="text-amber-300" /> ตะกร้า ({shop.count}) · ฿{shop.total}
            </button>
          )}
          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="jg-float-action"
            id="float-go-line"
          >
            <MessageCircle size={14} className="text-[#4ade80]" /> ทักแชท LINE ร้าน
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "ปิดทางลัดมาสคอต" : "เปิดทางลัดมาสคอตเสือ JAGUAR SPK"}
        aria-expanded={open}
        className={`jg-float-btn ${open ? "is-open" : ""}`}
        id="floating-mascot-btn"
      >
        <img
          src="/brand/master-2026/02_mascots_and_props/prop-floating-mascot-avatar.webp"
          alt="มาสคอตลอย JAGUAR SPK"
          width={64}
          height={64}
          loading="lazy"
          decoding="async"
          className="jg-float-avatar pointer-events-none size-full select-none rounded-full object-cover"
        />
        {open ? (
          <span className="jg-float-close" aria-hidden="true">
            <X size={12} />
          </span>
        ) : (
          <span className="jg-float-dot" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
