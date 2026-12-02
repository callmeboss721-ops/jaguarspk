import { Drawer } from "vaul";
import { Minus, Plus, Trash2, Truck, X } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, MENU, findProduct, lineMessage, lineOrderUrl } from "@/lib/catalog";
import { shipCopy, useShop } from "@/lib/loyalty";

function imageFor(id: string) {
  if (id === COMBO.id) return "/brand/menu-v2/kratom-red.webp";
  return MENU.find((m) => m.id === id)?.image ?? "/brand/menu-v2/kratom-red.webp";
}

export function CartSheet() {
  const shop = useShop();
  const lines = shop.cart.flatMap((line) => {
    const product = findProduct(line.id);
    return product ? [{ ...product, qty: line.qty }] : [];
  });
  const fill = Math.min(100, Math.round((shop.total / FREE_SHIP) * 100));
  const orderUrl = lineOrderUrl(lineMessage(lines, shop.total));
  const freeShip = shop.total >= FREE_SHIP;

  return (
    <Drawer.Root open={shop.cartOpen} onOpenChange={shop.setCartOpen}>
      <Drawer.Portal>
        <Drawer.Overlay className="sheet-overlay" />
        <Drawer.Content className="sheet" aria-describedby={undefined}>
          <div className="sheet-handle" />
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <div>
              <p className="kicker">Your order</p>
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

          <div className="mx-5 mt-1 rounded-2xl bg-bg/60 p-3.5 ring-1 ring-line">
            <div className="flex items-center gap-2 text-sm">
              <Truck size={16} className={freeShip ? "text-em-hi" : "text-gold"} />
              <span className="font-medium">{shipCopy(shop.total)}</span>
            </div>
            <div className="meter mt-2.5">
              <div style={{ width: `${fill}%` }} />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-2">
            {lines.length === 0 ? (
              <div className="py-10 text-center">
                <img
                  src="/brand/v4/png/512/kratom-bottle.png"
                  alt=""
                  className="mx-auto size-20 object-contain opacity-80"
                />
                <p className="mt-3 font-display text-lg">ยังไม่มีสินค้า</p>
                <p className="lede mt-1 text-sm">เลือกเมนูที่ชอบ แล้วเราจะรีบไปส่งคืนนี้</p>
                <button
                  type="button"
                  className="btn btn-gold mt-5"
                  onClick={() => shop.add(COMBO.id)}
                  id="cart-add-combo"
                >
                  ใส่ชุดคอมโบ ฿{COMBO.price}
                </button>
              </div>
            ) : (
              <ul>
                {lines.map((line) => (
                  <li key={line.id} className="line-row">
                    <img src={imageFor(line.id)} alt="" />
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

          {lines.length > 0 && (
            <div className="border-t border-line px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">ค่าส่ง</span>
                <span className="text-sm font-medium">{freeShip ? "ฟรี" : "คิดตามระยะ"}</span>
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-display text-lg">รวมทั้งหมด</span>
                <span className="price text-3xl text-ink">฿{shop.total}</span>
              </div>
              <a
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-gold btn-checkout mt-4 w-full text-base"
                id="cart-checkout-line"
              >
                <img src="/brand/ui/ic-line-3d.webp" alt="" className="size-8 object-contain" />
                ยืนยันสั่งผ่าน LINE {LINE_ID}
              </a>
              <button
                type="button"
                className="mt-2 w-full py-2 text-xs text-muted hover:text-ink"
                onClick={shop.clear}
                id="cart-clear"
              >
                ล้างตะกร้า
              </button>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
