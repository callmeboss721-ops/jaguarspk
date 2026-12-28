import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Drawer } from "vaul";
import {
  ArrowRight,
  Loader2,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { COMBO, LINE_ID, lineMessage, lineOrderUrl } from "@/lib/catalog";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { pushDataLayer, toGtmItem } from "@/lib/gtm";
import { useShop, type CartLine } from "@/lib/loyalty";
import { cleanReferralCode } from "@/lib/marketing-api";
import { createGuestOrder, createMemberOrder, type OrderView } from "@/lib/ops-api";
import { LAST_ORDER_KEY } from "@/routes/track";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { announceVoice } from "@/lib/voice";
import {
  ACTIVE_PROMO_STORAGE_KEY,
  REFERRAL_STORAGE_KEY,
} from "@/components/tesla-marketing-showcase";
import { Steps } from "@/components/ui/step-indicator";
import { BadgeIcon } from "@/components/ui/badge-icon";

const LAST_CART_KEY = "jg-last-cart";

export function CartSheet() {
  const shop = useShop();
  const { user } = useCurrentUserState();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<OrderView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const [payChoice, setPayChoice] = useState<"cash" | "qr">("cash");
  const [referralCode, setReferralCode] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_CART_KEY) ?? "[]");
      if (Array.isArray(saved)) setLastCart(saved);
      const savedRef = cleanReferralCode(localStorage.getItem(REFERRAL_STORAGE_KEY));
      if (savedRef) setReferralCode(savedRef);
      localStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, [shop.cartOpen]);

  const lines = shop.cart.flatMap((line) => {
    const product = shop.findLiveProduct(line.id);
    return product ? [{ ...product, qty: line.qty }] : [];
  });

  const netTotal = shop.total;

  // Build LINE pre-order message for Walk-In Storefront Pickup (Cash or Transfer/QR only)
  const extraLineNotes: string[] = [
    `วิธีชำระหน้าร้าน: ${payChoice === "qr" ? "โอน / สแกน QR" : "เงินสดหน้าร้าน"}`,
  ];
  if (referralCode) {
    extraLineNotes.push(`เพื่อนชวน: ${referralCode}`);
  }
  if (created) {
    extraLineNotes.push(`รหัสรับของหน้าร้าน: ${created.orderCode}`);
  }
  const baseMsg = lineMessage(lines, shop.total);
  const fullLineMsg = `${baseMsg}\n${extraLineNotes.join("\n")}`;
  const orderUrl = lineOrderUrl(fullLineMsg);

  const reorderLast = () => {
    unlockSfx();
    playSfx("tap");
    for (const line of lastCart) {
      for (let i = 0; i < Math.min(line.qty, 10); i++) shop.add(line.id);
    }
  };

  const createTrackedOrder = async () => {
    if (lines.length === 0 || creating) return;
    setCreating(true);
    setErr(null);
    try {
      const areaLabel = payChoice === "qr" ? "หน้าร้าน · โอน/QR" : "หน้าร้าน · เงินสด";
      const payload = {
        items: lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty, price: l.price })),
        area: areaLabel,
        referralCode: referralCode ?? undefined,
      };
      const o = user
        ? await createMemberOrder({ data: payload })
        : await createGuestOrder({ data: payload });
      setCreated(o);
      playSfx("cashier");
      announceVoice("front_order_ok", { delayMs: 120 });
      pushDataLayer("purchase", {
        transaction_id: o.orderCode,
        currency: "THB",
        value: o.total,
        items: lines.map((l) => toGtmItem(l, l.qty)),
      });
      try {
        localStorage.setItem(LAST_ORDER_KEY, o.orderCode);
        localStorage.setItem(LAST_CART_KEY, JSON.stringify(shop.cart));
      } catch {
        /* ignore private browsing / storage quota errors */
      }
      setLastCart(shop.cart);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "สร้างรหัสออเดอร์ไม่สำเร็จ");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Drawer.Root
      open={shop.cartOpen}
      onOpenChange={(open) => {
        shop.setCartOpen(open);
        if (!open) setErr(null);
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="sheet-overlay" />
        <Drawer.Content className="sheet" aria-describedby={undefined}>
          <div className="sheet-handle" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <div>
              <p className="kicker">สั่งจองล่วงหน้า · รับของที่หน้าร้าน</p>
              <Drawer.Title className="font-display text-2xl font-semibold text-ink">ตะกร้าของคุณ</Drawer.Title>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="ปิดตะกร้า"
              onClick={() => shop.setCartOpen(false)}
              id="cart-close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pb-2">
            {lines.length > 0 && (
              <div className="mx-5 mt-1 rounded-2xl border border-[#00A651]/25 bg-[#F2F8F4] px-3 py-2">
                <Steps
                  id="cart-checkout-steps"
                  orientation="horizontal"
                  activeStep={created ? 2 : 1}
                  items={[
                    { id: "pick", label: "เลือกรายการ & วิธีชำระ" },
                    { id: "code", label: "ออกรหัสรับของ" },
                    { id: "line", label: "รับที่หน้าร้าน" },
                  ]}
                />
              </div>
            )}

            {/* Walk-In Storefront Pickup & Payment Method Selector (Cash vs Transfer/QR only) */}
            <div className="mx-5 mt-2.5 rounded-2xl border border-[#00A651]/25 bg-[#F6FAF7] p-3.5">
              <div className="flex items-center gap-2.5">
                <BadgeIcon name="staff-pos" size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-[#0A1F14]">
                    รับสินค้าที่หน้าร้าน ซอยบุญศิริ 6 (เปิด 24 ชม.)
                  </p>
                  <p className="text-[11px] font-medium text-[#475569]">
                    เลือกรับที่หน้าร้านสำหรับออเดอร์นี้ · ชำระเงินสด และ เงินโอน / สแกน QR
                  </p>
                </div>
              </div>

              {lines.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="เลือกวิธีชำระที่หน้าร้าน">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={payChoice === "cash"}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setPayChoice("cash");
                    }}
                    className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left transition active:scale-95 ${
                      payChoice === "cash"
                        ? "border-[#00A651] bg-[#E8F8EE] text-[#0A1F14] shadow-xs"
                        : "border-[#00A651]/20 bg-white text-[#475569] hover:border-[#00A651]/45"
                    }`}
                    id="cart-pay-cash"
                  >
                    <BadgeIcon name="fin-cashier" size="sm" />
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-[#0A1F14]">เงินสดหน้าร้าน</span>
                      <span className="block text-[10px] font-semibold text-[#007A3D]">จ่ายที่เคาน์เตอร์</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={payChoice === "qr"}
                    onClick={() => {
                      unlockSfx();
                      playSfx("tap");
                      setPayChoice("qr");
                    }}
                    className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left transition active:scale-95 ${
                      payChoice === "qr"
                        ? "border-[#0284C7] bg-[#E0F2FE] text-[#0A1F14] shadow-xs"
                        : "border-[#00A651]/20 bg-white text-[#475569] hover:border-[#0284C7]/45"
                    }`}
                    id="cart-pay-qr"
                  >
                    <BadgeIcon name="fin-reserve" size="sm" />
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-[#0A1F14]">เงินโอน / QR</span>
                      <span className="block text-[10px] font-semibold text-[#0369A1]">สแกนพร้อมเพย์ร้าน</span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Cart Line Items */}
            <div className="px-5 py-2">
              {lines.length === 0 ? (
                <div className="py-10 text-center">
                  <img
                    src="/brand/v4/png/512/kratom-bottle.png"
                    alt=""
                    width={80}
                    height={80}
                    loading="lazy"
                    decoding="async"
                    className="mx-auto size-20 object-contain opacity-90"
                  />
                  <p className="mt-3 font-display text-lg font-bold text-ink">ยังไม่มีสินค้าในตะกร้า</p>
                  <p className="lede mt-1 text-sm">เลือกรายการไว้ล่วงหน้า แล้วแวะรับที่หน้าร้านซอยบุญศิริ 6 ได้ตลอด 24 ชม.</p>
                  <div className="mt-5 flex flex-col items-center gap-2.5">
                    {lastCart.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary w-full max-w-xs"
                        onClick={reorderLast}
                        id="cart-reorder-last"
                      >
                        <RotateCcw size={16} /> สั่งซ้ำรายการล่าสุด ({lastCart.reduce((s, l) => s + l.qty, 0)} ชิ้น)
                      </button>
                    )}
                    {shop.visibility.showComboPromo ? (
                      <button
                        type="button"
                        className="btn btn-gold w-full max-w-xs"
                        onClick={() => shop.add(COMBO.id)}
                        id="cart-add-combo"
                      >
                        ใส่ชุดคอมโบหน้าร้าน ฿{COMBO.price}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-gold w-full max-w-xs"
                        onClick={() => shop.setCartOpen(false)}
                        id="cart-browse-menu"
                      >
                        เลือกดูเมนูยอดนิยมหน้าร้าน
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <ul>
                  {lines.map((line) => (
                    <li key={line.id} className="line-row">
                      <img
                        src={line.image ?? "/brand/menu-v2/kratom-red.webp"}
                        alt=""
                        width={56}
                        height={56}
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display font-semibold text-ink">{line.name}</p>
                        <p className="price text-sm text-gold">฿{line.price * line.qty}</p>
                      </div>
                      <div className="stepper" style={{ animation: "none" }}>
                        <button type="button" aria-label={`ลด ${line.name}`} onClick={() => shop.remove(line.id)}>
                          {line.qty === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
                        </button>
                        <span>{line.qty}</span>
                        <button type="button" aria-label={`เพิ่ม ${line.name}`} onClick={() => shop.add(line.id)}>
                          <Plus size={15} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {lines.length > 0 && (
            <div className="border-t border-line bg-white px-5 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-sub">
                  รับของที่หน้าร้าน · {payChoice === "qr" ? "ชำระแบบโอน / QR" : "ชำระเงินสดหน้าเคาน์เตอร์"}
                </span>
                <span className="rounded-full bg-[#E8F8EE] px-2 py-0.5 text-[11px] font-extrabold text-[#007A3D]">
                  ไม่มีค่าบริการเพิ่ม
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="font-display text-lg font-bold text-ink">ยอดชำระหน้าร้าน</span>
                <div className="flex items-baseline gap-2">
                  <span className="price text-3xl text-ink">฿{netTotal}</span>
                </div>
              </div>

              {created && (
                <div
                  className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#00A651]/35 bg-[#E8F8EE] px-3.5 py-2.5 text-sm"
                  id="cart-order-created"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#007A3D]">ออกรหัสรับของหน้าร้านแล้ว</p>
                    <p className="order-code font-mono text-base font-extrabold text-[#0A1F14]" data-selectable="true">
                      {created.orderCode}
                    </p>
                  </div>
                  <Link
                    to="/track"
                    search={{}}
                    onClick={() => shop.setCartOpen(false)}
                    className="btn btn-primary min-h-11 px-3.5 text-xs"
                    id="cart-goto-track"
                  >
                    ดูสถานะ <ArrowRight size={14} />
                  </Link>
                </div>
              )}

              {err && <p className="mt-2 text-xs font-bold text-rose-600">{err}</p>}

              <a
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-gold btn-checkout mt-3 w-full text-base"
                id="cart-checkout-line"
              >
                <img
                  src="/brand/ui/ic-line-3d.webp"
                  alt=""
                  width={32}
                  height={32}
                  loading="lazy"
                  decoding="async"
                  className="size-8 object-contain"
                />
                ส่งรายการสั่งจองเข้า LINE {LINE_ID}
              </a>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="btn btn-ghost min-h-11 flex-1 px-3 text-xs"
                  onClick={() => void createTrackedOrder()}
                  disabled={creating}
                  id="cart-create-order"
                >
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <PackageCheck size={15} />}
                  {created ? "ออกรหัสใหม่" : "ออกรหัสรับของหน้าร้าน"}
                </button>
                <button
                  type="button"
                  className="min-h-11 px-3 text-xs font-semibold text-sub hover:text-ink"
                  onClick={() => {
                    if (!created && lines.length > 0) {
                      pushDataLayer("remove_from_cart", {
                        currency: "THB",
                        value: netTotal,
                        items: lines.map((l) => toGtmItem(l, l.qty)),
                      });
                    }
                    shop.clear();
                    setCreated(null);
                  }}
                  id="cart-clear"
                >
                  ล้างตะกร้า
                </button>
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
