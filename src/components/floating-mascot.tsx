import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { MessageCircle, ShoppingBag, Ticket, X } from "lucide-react";
import { LINE_URL } from "@/lib/catalog";
import { useShop } from "@/lib/loyalty";

/**
 * Floating Mascot (เวอร์ชันเล็ก) — circular Jaguar buddy hovering above the bottom dock.
 * Tapping opens a quick radial mini-menu (Order Menu, VIP Stamp Card, Chat LINE).
 */
export function FloatingMascot() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const shop = useShop();
  const [open, setOpen] = useState(false);

  // Hide on /staff console and printable /qr counter poster
  if (path.startsWith("/staff") || path.startsWith("/qr")) return null;

  return (
    <div className="jg-float-buddy" id="floating-mascot">
      {open && (
        <div className="jg-float-menu" role="dialog" aria-label="ทางลัดด่วน JAGUAR SPK">
          <p className="px-1 text-[11px] font-extrabold text-amber-300">เสือ JAGUAR พร้อมรับออเดอร์ครับ! 🧊</p>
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
          src="/brand/mascot/floating-avatar.webp"
          alt="JAGUAR SPK Floating Mascot"
          width={64}
          height={64}
          decoding="async"
          className="size-full rounded-full object-cover"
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
