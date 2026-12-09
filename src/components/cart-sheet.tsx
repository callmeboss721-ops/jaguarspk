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
  Truck,
  X,
} from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, lineMessage, lineOrderUrl } from "@/lib/catalog";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { shipCopy, useShop, type CartLine } from "@/lib/loyalty";
import { cleanReferralCode } from "@/lib/marketing-api";
import { createGuestOrder, createMemberOrder, type OrderView } from "@/lib/ops-api";
import { LAST_ORDER_KEY } from "@/routes/track";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { DeliveryPinPicker, type SelectedDeliveryPin } from "@/components/delivery-pin-picker";
import {
  ACTIVE_PROMO_STORAGE_KEY,
  REFERRAL_STORAGE_KEY,
} from "@/components/tesla-marketing-showcase";
import { Steps } from "@/components/ui/step-indicator";

const LAST_CART_KEY = "jg-last-cart";

export function CartSheet() {
  const shop = useShop();
  const { user } = useCurrentUserState();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<OrderView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lastCart, setLastCart] = useState<CartLine[]>([]);

  // Google Maps Delivery Pin + ETA
  const [deliveryPin, setDeliveryPin] = useState<SelectedDeliveryPin | null>(null);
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
  const fill = Math.min(100, Math.round((shop.total / FREE_SHIP) * 100));
  const freeShip = shop.total >= FREE_SHIP;

  // Build full LINE checkout message including Google Maps delivery pin & ETA
  const extraLineNotes: string[] = [];
  if (deliveryPin) {
    const etaTxt = deliveryPin.eta
      ? ` (${deliveryPin.eta.distanceKm} กม. ~${deliveryPin.eta.etaMinutes} นาที)`
      : "";
    extraLineNotes.push(
      `หมุดจัดส่ง: ${deliveryPin.label}${etaTxt}\nhttps://maps.google.com/?q=${deliveryPin.lat},${deliveryPin.lng}`,
    );
  }
  if (referralCode) {
    extraLineNotes.push(`เพื่อนชวน: ${referralCode}`);
  }
  if (created) {
    extraLineNotes.push(`รหัสติดตาม: ${created.orderCode}`);
  }
  const baseMsg = lineMessage(lines, shop.total);
  const fullLineMsg = extraLineNotes.length > 0 ? `${baseMsg}\n${extraLineNotes.join("\n")}` : baseMsg;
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
      const areaLabel = deliveryPin
        ? `${deliveryPin.label}${freeShip ? " (ส่งฟรี)" : ""}`
        : freeShip
          ? "บางเมือง–ปากน้ำ (ส่งฟรี)"
          : undefined;
      const payload = {
        items: lines.map((l) => ({ id: l.id, name: l.name, qty: l.qty, price: l.price })),
        area: areaLabel,
        referralCode: referralCode ?? undefined,
        deliveryPin: deliveryPin
          ? {
              lat: deliveryPin.lat,
              lng: deliveryPin.lng,
              distanceKm: deliveryPin.eta?.distanceKm ?? null,
              etaMinutes: deliveryPin.eta?.etaMinutes ?? null,
              label: deliveryPin.label,
            }
          : undefined,
      };
      const o = user
        ? await createMemberOrder({ data: payload })
        : await createGuestOrder({ data: payload });
      setCreated(o);
      playSfx("cashier");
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
              <p className="kicker">รายการสั่งซื้อของคุณ</p>
              <Drawer.Title className="font-display text-2xl font-semibold">ตะกร้าของคุณ</Drawer.Title>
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
              <div className="mx-5 mt-1 rounded-2xl border border-emerald-400/20 bg-black/35 px-3 py-2">
                <Steps
                  id="cart-checkout-steps"
                  orientation="horizontal"
                  activeStep={created ? 2 : 1}
                  items={[
                    { id: "pick", label: "เลือกเมนู & หมุดส่ง" },
                    { id: "code", label: "ออกรหัส SPK" },
                    { id: "line", label: "ส่งเข้า LINE" },
                  ]}
                />
              </div>
            )}

            {/* Free Shipping Progress + Upsell Strip */}
            <div className="mx-5 mt-2 rounded-2xl bg-bg/60 p-3 ring-1 ring-line">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <Truck size={16} className={freeShip ? "text-em-hi" : "text-gold"} />
                  <span className="font-medium">{shipCopy(shop.total)}</span>
                </div>
                {!freeShip && lines.length > 0 && (
                  <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-black text-amber-300">
                    อีก ฿{FREE_SHIP - shop.total}
                  </span>
                )}
              </div>
              <div className="meter mt-2">
                <div style={{ width: `${fill}%` }} />
              </div>

              {!freeShip &&
                lines.length > 0 &&
                (() => {
                  const gap = FREE_SHIP - shop.total;
                  const candidates = shop.menu
                    .filter((m) => m.inStock)
                    .sort((a, b) => {
                      const aCovers = a.price >= gap ? 0 : 1;
                      const bCovers = b.price >= gap ? 0 : 1;
                      if (aCovers !== bCovers) return aCovers - bCovers;
                      return Math.abs(a.price - gap) - Math.abs(b.price - gap);
                    })
                    .slice(0, 2);
                  if (candidates.length === 0) return null;
                  return (
                    <div className="mt-2.5 border-t border-white/10 pt-2.5" id="cart-upsell-strip">
                      <p className="mb-1.5 text-[11px] font-bold text-amber-300/90">
                        แตะเพิ่มอีกชิ้น ปลดล็อกส่งฟรีทันที:
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {candidates.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => shop.add(item.id)}
                            className="flex min-h-11 items-center gap-2 rounded-xl border border-amber-400/40 bg-gradient-to-r from-emerald-950/80 to-amber-950/40 px-2.5 py-2 text-left transition hover:border-amber-400 active:scale-95"
                          >
                            <img
                              src={item.image}
                              alt=""
                              width={28}
                              height={28}
                              loading="lazy"
                              decoding="async"
                              className="size-7 shrink-0 rounded-md object-contain"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-bold text-white">{item.name}</p>
                              <p className="font-mono text-[11px] font-black text-amber-300">+฿{item.price}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
            </div>

            {/* Google Maps Delivery Pin-Drop & Live Rider ETA */}
            {lines.length > 0 && <DeliveryPinPicker value={deliveryPin} onChange={setDeliveryPin} />}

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
                    className="mx-auto size-20 object-contain opacity-80"
                  />
                  <p className="mt-3 font-display text-lg">ยังไม่มีสินค้า</p>
                  <p className="lede mt-1 text-sm">เลือกเมนูที่ชอบ แล้วเราจะรีบไปส่งคืนนี้</p>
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
                    <button
                      type="button"
                      className="btn btn-gold w-full max-w-xs"
                      onClick={() => shop.add(COMBO.id)}
                      id="cart-add-combo"
                    >
                      ใส่ชุดคอมโบ ฿{COMBO.price}
                    </button>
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
                        <p className="truncate font-display font-medium">{line.name}</p>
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
            <div className="border-t border-line px-5 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">
                  ค่าส่ง{deliveryPin?.eta ? ` (~${deliveryPin.eta.etaMinutes} นาที)` : ""}
                </span>
                <span className="text-sm font-medium">{freeShip ? "ฟรี" : "คิดตามระยะ"}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-lg">รวมสุทธิ</span>
                <div className="flex items-baseline gap-2">
                  <span className="price text-3xl text-ink">฿{netTotal}</span>
                </div>
              </div>

              {created && (
                <div
                  className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-em/15 px-3.5 py-2.5 text-sm ring-1 ring-em/40"
                  id="cart-order-created"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-em-hi">สร้างออเดอร์แล้ว</p>
                    <p className="order-code font-mono text-base font-extrabold text-gold" data-selectable="true">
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
                    ติดตาม <ArrowRight size={14} />
                  </Link>
                </div>
              )}

              {err && <p className="mt-2 text-xs text-gold">{err}</p>}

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
                ยืนยันสั่งผ่าน LINE {LINE_ID}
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
                  {created ? "สร้างรหัสใหม่" : "บันทึก & ติดตามสถานะ"}
                </button>
                <button
                  type="button"
                  className="min-h-11 px-3 text-xs text-muted hover:text-ink"
                  onClick={() => {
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
