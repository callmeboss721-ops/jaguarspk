import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { COMBO, FREE_SHIP, MENU, STAMP_GOAL } from "@/lib/catalog";
import { useShopCart, useShopMenu } from "@/lib/loyalty";
import { countShippingBottles, FREE_SHIP_BOTTLE_QTY, shipCopy } from "@/lib/shipping-policy";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";

export const Route = createFileRoute("/promo")({
  head: () => ({
    meta: [
      { title: "โปรเด็ดหน้าร้าน · JAGUAR SPK" },
      {
        name: "description",
        content: "รวมโปรโมชันหน้าร้าน JAGUAR SPK: โปรเขียว-เหลือง เซต 150 / เซต 200, ซุปเปอร์บูฟ 3 กรัม 100฿ และสะสม 10 แถม 1",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/promo" }],
  }),
  component: PromoPage,
});

const BOTTLES = MENU.filter((m) => m.cat === "bottle");
const SUPERBOOF = MENU.find((m) => m.id === "superboof")!;
const PROMO_SET_150 = MENU.find((m) => m.id === "set-150-cap2fa1")!;
const PROMO_SET_200 = MENU.find((m) => m.id === "set-200-cap3fa1")!;

function useAdded() {
  const [added, setAdded] = useState<string | null>(null);
  const flash = (id: string) => {
    setAdded(id);
    window.setTimeout(() => setAdded((cur) => (cur === id ? null : cur)), 1600);
  };
  return { added, flash };
}

function PromoPage() {
  const shop = useShopCart();
  const { visibility, findLiveProduct } = useShopMenu();
  const { added, flash } = useAdded();
  const [bottle, setBottle] = useState(BOTTLES[0].id);
  const bottleQty = countShippingBottles(
    shop.cart.flatMap((line) => {
      const product = findLiveProduct(line.id);
      return product ? [{ id: line.id, name: product.name, qty: line.qty }] : [];
    }),
  );
  const fill = Math.min(
    100,
    Math.max(0, (shop.total / FREE_SHIP) * 100, (bottleQty / FREE_SHIP_BOTTLE_QTY) * 100),
  );
  const pick = BOTTLES.find((b) => b.id === bottle)!;

  const addMany = (id: string, n: number, key: string) => {
    for (let i = 0; i < n; i++) shop.add(id);
    flash(key);
  };

  return (
    <div className="pb-20">
      {/* ── Banner ── */}
      <section className="promo-hero" aria-labelledby="promo-title">
        <picture>
          <source media="(min-width: 768px)" srcSet="/brand/promo/banner-wide.webp" width={1280} height={714} />
          <img
            src="/brand/promo/banner-mobile.webp"
            alt="มาสคอตเสือจากัวร์ถือขวดน้ำกระท่อมและกระปุกดอก"
            className="promo-hero-img"
            width={640}
            height={602}
            decoding="async"
          />
        </picture>
        <div className="promo-hero-copy wrap">
          <img
            src="/brand/ui/tag-drop-2026.webp"
            alt="โปรเด็ด 2026"
            className="promo-hero-tag"
            width={320}
            height={64}
            decoding="async"
          />
          <h1 id="promo-title" className="street-title mt-3">
            <span className="hl">โปรเด็ด</span>
            <br />
            <span className="gold">หน้าร้าน</span>
          </h1>
          <p className="lede mt-3 max-w-xs text-ink/85">แวะรับที่หน้าร้านซอยบุญศิริ 6 เปิด 24 ชม. ชำระเงินสดหรือโอนสแกน QR</p>
          <a href="#deals" className="btn btn-primary mt-5" id="promo-cta">
            ดูโปรหน้าร้านทั้งหมด <ArrowRight size={18} />
          </a>
        </div>
      </section>

      <div className="wrap">
        {/* ── Walk-In Storefront Summary Strip ── */}
        <div className="ship-panel mt-6" id="promo-ship">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-[#0A1F14]">
              รับสินค้าที่หน้าร้าน ซอยบุญศิริ 6 (เปิด 24 ชม. · เงินสด &amp; โอน QR)
            </span>
            <span className="price ml-auto text-amber-800">฿{shop.total}</span>
          </div>
          <div className="meter mt-2.5">
            <div style={{ width: `${fill}%` }} />
          </div>
          <p className="mt-2 text-xs font-semibold text-[#475569]">{shipCopy(shop.total, bottleQty)}</p>
        </div>

        {/* ── Deals ── */}
        <section id="deals" className="section wall wall-menu" aria-labelledby="deals-title">
          <div className="relative flex items-center justify-between gap-3">
            <div className="min-w-0">
              <img
                src="/brand/master-2026/02_mascots_and_props/prop-neothai-kranok-divider.webp"
                alt=""
                aria-hidden="true"
                width={720}
                height={250}
                loading="lazy"
                decoding="async"
                className="pointer-events-none mb-2 h-7 w-auto select-none object-contain opacity-90"
              />
              <BrandEyebrow tone="gold">ดีลพิเศษหน้าร้าน 24 ชม.</BrandEyebrow>
              <BrandDisplay as="h2" id="deals-title" className="mt-2 text-3xl sm:text-4xl">
                เลือกโปรหน้าร้านได้เลย
              </BrandDisplay>
            </div>
            <img
              src="/brand/mascot/3063.webp"
              alt="มาสคอตเสือ JAGUAR SPK ชูขวดขยิบตา"
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              className="pointer-events-none relative z-10 h-20 w-20 shrink-0 select-none object-contain drop-shadow-[0_8px_16px_rgba(6,32,18,0.18)] sm:h-24 sm:w-24"
            />
          </div>

          <div className="deal-grid mt-5">
            {/* Promo Green-Yellow Sets 150 & 200 */}
            {PROMO_SET_150 && PROMO_SET_200 && (
              <article className="deal deal-gold" id="deal-promo-gy">
                <div className="deal-media duo">
                  <img src={PROMO_SET_150.image} alt={PROMO_SET_150.name} loading="lazy" decoding="async" width={512} height={512} />
                  <img src={PROMO_SET_200.image} alt={PROMO_SET_200.name} loading="lazy" decoding="async" width={512} height={512} />
                </div>
                <div className="deal-body">
                  <h3 className="deal-title">เซตโปรเขียว-เหลือง ฿150 / ฿200</h3>
                  <p className="deal-note">เซต 150 (แคป 2 + ฟาเทค 1) หรือ เซต 200 (แคป 3 + ฟาเทค 1) แวะรับที่หน้าร้าน</p>
                  <div className="deal-foot flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-primary deal-btn"
                      onClick={() => addMany(PROMO_SET_150.id, 1, "gy150")}
                      id="deal-gy150-add"
                    >
                      {added === "gy150" ? <Check size={16} /> : null}
                      {added === "gy150" ? "ใส่เซต 150 แล้ว!" : "เซต 150 (แคป2ฟา1)"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-gold deal-btn"
                      onClick={() => addMany(PROMO_SET_200.id, 1, "gy200")}
                      id="deal-gy200-add"
                    >
                      {added === "gy200" ? <Check size={16} /> : null}
                      {added === "gy200" ? "ใส่เซต 200 แล้ว!" : "เซต 200 (แคป3ฟา1)"}
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* Combo (governed by Storefront Visibility showComboPromo) */}
            {visibility.showComboPromo && (
              <article className="deal deal-gold" id="deal-combo">
                <img
                  src="/brand/ui/tag-combo-150.webp"
                  alt="ชุดคอมโบ 150฿"
                  className="deal-patch"
                  width={280}
                  height={60}
                  loading="lazy"
                  decoding="async"
                />
                <div className="deal-media duo">
                  <img src="/brand/menu-v2/kratom-red.webp" alt="" loading="lazy" decoding="async" width={768} height={768} />
                  <img src="/brand/menu-v2/cannabis-superboof.webp" alt="" loading="lazy" decoding="async" width={768} height={768} />
                </div>
                <div className="deal-body">
                  <h3 className="deal-title">ชุดคอมโบหน้าร้าน ฿{COMBO.price}</h3>
                  <p className="deal-note">น้ำสมุนไพร 1L (สูตรแดง/เงิน/ไก่) + ดอกคัดเกรด (ซุปเปอร์บูฟ/โมชิ/คิง/ไมอามี่/ทริม) แวะรับที่หน้าร้านซอยบุญศิริ 6</p>
                  <div className="deal-foot">
                    <p className="price deal-price">฿{COMBO.price}</p>
                    <button
                      type="button"
                      className="btn btn-gold deal-btn"
                      onClick={() => {
                        shop.add(COMBO.id);
                        flash("combo");
                      }}
                      id="deal-combo-add"
                    >
                      {added === "combo" ? <Check size={18} /> : null}
                      {added === "combo" ? "ใส่แล้ว!" : "ใส่ตะกร้า"}
                    </button>
                  </div>
                </div>
              </article>
            )}

            {/* Superboof */}
            <article className="deal" id="deal-superboof">
              <img
                src="/brand/ui/tag-best-seller.webp"
                alt="สินค้าขายดี"
                className="deal-patch"
                width={220}
                height={60}
                loading="lazy"
                decoding="async"
              />
              <div className="deal-media">
                <img src={SUPERBOOF.image} alt={SUPERBOOF.name} loading="lazy" decoding="async" width={768} height={768} />
              </div>
              <div className="deal-body">
                <h3 className="deal-title">ซุปเปอร์บูฟ 3 กรัม ร้อยเดียว</h3>
                <p className="deal-note">{SUPERBOOF.note} · ราคาเดียว ฿{SUPERBOOF.price}</p>
                <div className="deal-foot">
                  <p className="price deal-price">฿{SUPERBOOF.price}</p>
                  <button
                    type="button"
                    className="btn btn-primary deal-btn"
                    onClick={() => addMany(SUPERBOOF.id, 1, "superboof")}
                    id="deal-superboof-add"
                  >
                    {added === "superboof" ? <Check size={18} /> : null}
                    {added === "superboof" ? "ใส่แล้ว!" : "ใส่ตะกร้า"}
                  </button>
                </div>
              </div>
            </article>

            {/* 3 bottles */}
            <article className="deal" id="deal-trio">
              <img
                src="/brand/ui/tag-drop-2026.webp"
                alt=""
                className="deal-patch"
                width={320}
                height={64}
                loading="lazy"
                decoding="async"
              />
              <div className="deal-media trio">
                {[0, 1, 2].map((i) => (
                  <img key={i} src={pick.image} alt="" loading="lazy" decoding="async" width={768} height={768} />
                ))}
              </div>
              <div className="deal-body">
                <h3 className="deal-title">เซต 3 ขวด แช่เย็นพร้อมหยิบ</h3>
                <p className="deal-note">จัดยกแก๊ง 3 ขวด ฿{pick.price * 3} เลือกสูตรได้ตามใจ:</p>
                <div className="chip-row mt-2" role="radiogroup" aria-label="เลือกสูตร">
                  {BOTTLES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      role="radio"
                      aria-checked={bottle === b.id}
                      className="chip"
                      onClick={() => setBottle(b.id)}
                      id={`deal-trio-${b.id}`}
                    >
                      {b.name.replace(" 1L", "")}
                    </button>
                  ))}
                </div>
                <div className="deal-foot">
                  <p className="price deal-price">฿{pick.price * 3}</p>
                  <button
                    type="button"
                    className="btn btn-primary deal-btn"
                    onClick={() => addMany(pick.id, 3, "trio")}
                    id="deal-trio-add"
                  >
                    {added === "trio" ? <Check size={18} /> : null}
                    {added === "trio" ? "ใส่แล้ว!" : "ใส่ 3 ขวด"}
                  </button>
                </div>
              </div>
            </article>

            {/* Stamp 10+1 */}
            <article className="deal deal-ticket" id="deal-stamp">
              <div className="deal-media ticket">
                <img
                  src="/brand/ui/ic-stamp-coin.webp"
                  alt="เหรียญแต้มสะสม"
                  loading="lazy"
                  decoding="async"
                  width={192}
                  height={192}
                />
              </div>
              <div className="deal-body">
                <h3 className="deal-title">สะสม {STAMP_GOAL} แถม 1</h3>
                <p className="deal-note">น้ำ 1 ขวด / กัญชา 1 ถุง = 1 แต้ม ครบ 10 ฟรี 1 เก็บในบัญชีสมาชิก ใช้ได้ทุกเครื่อง ให้พนักงานปั๊มตอนรับของ</p>
                <div className="deal-foot">
                  <p className="price deal-price">ฟรี</p>
                  <Link to="/card" className="btn btn-ghost deal-btn" id="deal-stamp-card">
                    เปิดบัตร <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </article>
          </div>

          <div className="mt-6 flex justify-center">
            <button type="button" className="btn btn-gold btn-checkout" onClick={() => shop.setCartOpen(true)} id="promo-open-cart">
              <img
                src="/brand/ui/ic-bag.webp"
                alt=""
                width={28}
                height={28}
                loading="lazy"
                decoding="async"
                className="size-7 object-contain"
              />
              ดูตะกร้า · ฿{shop.total}
            </button>
          </div>

          <p className="mt-5 text-center text-xs text-muted">
            สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ
          </p>
        </section>
      </div>
    </div>
  );
}
