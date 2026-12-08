import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Truck } from "lucide-react";
import { COMBO, FREE_SHIP, MENU, STAMP_GOAL } from "@/lib/catalog";
import { shipCopy, useShopCart } from "@/lib/loyalty";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";

export const Route = createFileRoute("/promo")({
  head: () => ({
    meta: [
      { title: "โปรเด็ดคืนนี้ · JAGUAR SPK" },
      {
        name: "description",
        content: "รวมโปรโมชัน JAGUAR SPK: คอมโบ 150฿ ส่งฟรี, ซุปเปอร์บูฟ 3 กรัม 100฿, 3 ขวดส่งฟรี และสะสม 10 แถม 1",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/promo" }],
  }),
  component: PromoPage,
});

const BOTTLES = MENU.filter((m) => m.cat === "bottle");
const SUPERBOOF = MENU.find((m) => m.id === "superboof")!;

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
  const { added, flash } = useAdded();
  const [bottle, setBottle] = useState(BOTTLES[0].id);
  const fill = Math.min(100, (shop.total / FREE_SHIP) * 100);
  const freeShip = shop.total >= FREE_SHIP;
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
            alt="มาสคอตเสือจากัวร์ถือขวดน้ำกระท่อมและกระปุกดอก หน้ากำแพงกราฟฟิตี้"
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
            <span className="gold">คืนนี้</span>
          </h1>
          <p className="lede mt-3 max-w-xs text-ink/85">ราคาจริง ส่งดึกถึงหน้าบ้าน ครบ ฿{FREE_SHIP} ส่งฟรีบางเมือง–ปากน้ำ</p>
          <a href="#deals" className="btn btn-primary mt-5" id="promo-cta">
            ดูโปรทั้งหมด <ArrowRight size={18} />
          </a>
        </div>
      </section>

      <div className="wrap">
        {/* ── Free-ship meter ── */}
        <div className="ship-panel mt-6" id="promo-ship">
          <div className="flex items-center gap-2 text-sm">
            <Truck size={16} className={freeShip ? "text-em-hi" : "text-gold"} />
            <span className="font-medium">{shipCopy(shop.total)}</span>
            <span className="price ml-auto text-gold">฿{shop.total}</span>
          </div>
          <div className="meter mt-2.5">
            <div style={{ width: `${fill}%` }} />
          </div>
        </div>

        {/* ── Deals ── */}
        <section id="deals" className="section wall wall-menu" aria-labelledby="deals-title">
          <div className="relative flex items-center justify-between gap-3">
            <img
              src="/brand/fx/03_brand_fx_webp/fx-01-jaguar-claw-slash.webp"
              alt=""
              aria-hidden="true"
              width={659}
              height={646}
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute right-2 top-0 size-28 select-none object-contain opacity-40 mix-blend-screen"
            />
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
              <BrandEyebrow tone="gold">ดีลพิเศษคืนนี้</BrandEyebrow>
              <BrandDisplay as="h2" id="deals-title" className="mt-2 text-3xl sm:text-4xl">
                เลือกโปรได้เลย
              </BrandDisplay>
            </div>
            <img
              src="/brand/master-2026/02_mascots_and_props/mascot-pose-bottle-thumbsup.webp"
              alt="มาสคอตเสือ JAGUAR SPK ยกนิ้วถือขวด"
              width={760}
              height={741}
              loading="lazy"
              decoding="async"
              className="pointer-events-none relative z-10 h-20 w-20 shrink-0 select-none object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.65)] sm:h-24 sm:w-24"
            />
          </div>

          <div className="deal-grid mt-5">
            {/* Combo */}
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
                <h3 className="deal-title">ชุดคอมโบ ฿{COMBO.price}</h3>
                <p className="deal-note">น้ำสมุนไพร + ดอก เลือกสูตรได้ตามใจ ทักแชทบอกหลังสั่ง ส่งฟรีทันที</p>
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

            {/* 3 bottles = free ship */}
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
                <h3 className="deal-title">3 ขวด ส่งฟรี</h3>
                <p className="deal-note">ครบ ฿{pick.price * 3} ถึงหลอดส่งฟรีพอดี เลือกสูตร:</p>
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
                <p className="deal-note">ทุก ฿100 = 1 แต้ม เก็บในบัญชีสมาชิก ใช้ได้ทุกเครื่อง ให้พนักงานปั๊มตอนรับของ</p>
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
