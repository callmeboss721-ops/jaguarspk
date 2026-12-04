import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, ShieldCheck } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShop, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { StoreLocator } from "@/components/store-locator";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { BentoGrid, BentoTile } from "@/components/ui/bento-grid";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · ส่งเครื่องดื่มสมุนไพรและกัญชาตอนเที่ยงคืน สมุทรปราการ" },
      {
        name: "description",
        content:
          "JAGUAR SPK มิดไนท์เดลิเวอรี่ น้ำกระท่อม 1 ลิตรและดอกกัญชาคัดเกรด เปิด 24 ชม. ส่งฟรีบางเมือง–ปากน้ำเมื่อครบ 150฿ สำหรับผู้มีอายุ 20 ปีขึ้นไป",
      },
    ],
  }),
  component: Home,
});

type Filter = "all" | "hot" | MenuCat;

const TAPE = ["OPEN 24H", "ส่งฟรีครบ ฿150", "10 แถม 1", "MIDNIGHT DELIVERY", "บุญศิริ ซอย 6", "20+ ONLY"];

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "hot", label: "🔥 ขายดี" },
  { id: "bottle", label: "น้ำสมุนไพร" },
  { id: "flower", label: "กัญชา" },
  { id: "smoke", label: "บุหรี่" },
];

function useBangkokClock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Bangkok",
    });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function Home() {
  const shop = useShop();
  const clock = useBangkokClock();
  const [filter, setFilter] = useState<Filter>("all");
  const hotItems = shop.menu
    .filter((m) => Boolean(m.hotRank && m.hotRank <= 4 && m.inStock))
    .sort((a, b) => (a.hotRank ?? 99) - (b.hotRank ?? 99));
  const visible =
    filter === "hot"
      ? hotItems
      : shop.menu.filter((item) => filter === "all" || item.cat === filter);
  const counts: Record<Filter, number> = {
    all: shop.menu.length,
    hot: hotItems.length,
    bottle: shop.menu.filter((m) => m.cat === "bottle").length,
    flower: shop.menu.filter((m) => m.cat === "flower").length,
    smoke: shop.menu.filter((m) => m.cat === "smoke").length,
  };
  const comboQty = shop.qty(COMBO.id);

  return (
    <>
      {/* ── Hero ── */}
      <section className="hero-street" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-art">
            <img
              src="/brand/logo-hd-2026/logo-hero.webp"
              alt="JAGUAR SPK · Samut Prakan · บุญศิริ ซอย 6"
              className="hero-logo"
              width={900}
              height={398}
              fetchPriority="high"
            />
            <JaguarMascot
              className="hero-mascot"
              width={560}
              height={676}
              autoWink
              autoNightChill
              tapLine="เย็นเจี๊ยบ พร้อมส่ง! 🧊"
            />
            <span className="bubble">ดึกแค่ไหนก็ส่ง!</span>
          </div>

          <div>
            <p className="eyebrow rise">Midnight Delivery · Samut Prakan</p>
            <h1 id="hero-title" className="street-title rise rise-1 mt-3">
              <span className="tilt">ส่งดึก</span> <span className="hl">ส่งไว</span>
              <br />
              <span className="gold">ถึงหน้าบ้าน</span>
            </h1>
            <p className="lede rise rise-2 mt-4 max-w-md text-ink/85">
              น้ำกระท่อมแช่เย็น 1 ลิตร และดอกกัญชาคัดเกรด ส่งตรงจากซอยบุญศิริ 6 ทุกคืน ไม่มีวันหยุด
            </p>
            <div className="rise rise-3 mt-6 flex flex-col gap-3.5 sm:flex-row">
              <Link to="/" hash="menu" className="btn btn-primary" id="hero-cta-menu">
                เลือกเมนูคืนนี้ <ArrowRight size={18} />
              </Link>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => {
                  shop.add(COMBO.id);
                  shop.setCartOpen(true);
                }}
                id="hero-cta-combo"
              >
                คอมโบ ฿{COMBO.price} ส่งฟรี
              </button>
            </div>

            <div className="eta rise rise-3 mt-7 max-w-sm">
              <div>
                <p className="text-xs text-muted">ตอนนี้ที่สมุทรปราการ</p>
                <p className="eta-clock mt-1" suppressHydrationWarning>
                  {clock ?? "--:--"}
                </p>
              </div>
              <span className="eta-sep" aria-hidden />
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-medium text-em-hi">
                  <span className="live-dot" aria-hidden /> เปิดรับออเดอร์
                </p>
                <p className="mt-0.5 text-xs text-muted">ไรเดอร์ถึงหน้าบ้านประมาณ 30 นาที</p>
              </div>
            </div>
            <Link
              to="/track"
              className="rise rise-3 mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-gold hover:underline"
              id="hero-track-link"
            >
              <Package size={15} /> สั่งแล้ว? ติดตามสถานะออเดอร์ <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <div className="tape" aria-hidden>
        <div className="tape-track">
          {[0, 1].map((k) => (
            <div key={k} className="flex">
              {TAPE.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="wrap">
        {/* ── NameThatUI Bento Grid Showcase (Color-Coded Compartments + Octane 3D Assets) ── */}
        <BentoGrid id="storefront-bento" className="mt-7">
          {/* Hero Tile (2x2): Midnight Combo ฿150 Free Delivery */}
          <BentoTile span="hero" tone="emerald" className="border-amber-400/40 justify-between">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <img
                  src="/ui/street-emerald-2026/woven_tags/tag-combo-150.png"
                  alt="COMBO 150฿"
                  className="h-6 w-auto drop-shadow"
                  width={280}
                  height={60}
                />
                <h2 className="mt-2.5 font-display text-2xl font-extrabold leading-tight text-white">
                  เซตคู่หูเที่ยงคืน <span className="text-amber-300">฿{COMBO.price}</span> ส่งฟรี!
                </h2>
                <p className="mt-1 text-xs text-emerald-100/80">
                  น้ำสมุนไพรแช่เย็น 1 ลิตร + ดอกคัดเกรด ส่งตรงถึงบ้านในสมุทรปราการ (ครบ ฿{FREE_SHIP} ส่งฟรี)
                </p>
              </div>
              <img
                src="/brand/jaguar-spk-brand-id-2026-emblem.png"
                alt=""
                width={512}
                height={512}
                className="hidden size-20 shrink-0 object-contain drop-shadow-[0_10px_18px_rgb(0_0_0/0.75)] sm:block"
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  shop.add(COMBO.id);
                  shop.setCartOpen(true);
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-amber-400 px-4 text-xs font-black text-[#052e16] shadow active:scale-95"
                id="bento-add-combo"
              >
                <Plus size={15} /> กดใส่ตะกร้า ฿{COMBO.price}
              </button>
              <Link
                to="/promo"
                className="inline-flex min-h-10 items-center gap-1 rounded-full border border-white/15 bg-black/35 px-3.5 text-xs font-bold text-amber-200 hover:border-amber-400/50"
                id="home-promo"
              >
                ดูโปรทั้งหมด <ArrowRight size={14} />
              </Link>
            </div>
          </BentoTile>

          {/* Wide Tile (2x1): VIP 10-Free-1 Loyalty Club */}
          <BentoTile span="wide" tone="purple">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src="/assets/icons/png/vip-badge.png"
                  alt=""
                  width={128}
                  height={128}
                  className="size-12 shrink-0 object-contain drop-shadow"
                />
                <div className="min-w-0">
                  <span className="inline-block rounded-full border border-fuchsia-400/45 bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-fuchsia-200">
                    VIP STAMP CLUB · 10 แถม 1
                  </span>
                  <p className="mt-1 font-display text-base font-extrabold text-fuchsia-100">
                    สะสมแต้มครบ {STAMP_GOAL} รับฟรีทันที 1 ชิ้น
                  </p>
                  <p className="truncate text-xs text-white/65">เข้าสู่ระบบง่าย กรอกแค่ ชื่อเล่น / เบอร์ / หรือ PIN 1 ช่อง</p>
                </div>
              </div>
              <Link
                to="/card"
                className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-2xl border border-fuchsia-400/45 bg-fuchsia-500/25 px-3.5 text-xs font-extrabold text-fuchsia-100 active:scale-95"
              >
                เปิดบัตร <ArrowRight size={14} />
              </Link>
            </div>
          </BentoTile>

          {/* Small Tile 1 (1x1): 24H Live Delivery Speed */}
          <BentoTile span="sm" tone="gold">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-300">
                <Clock3 size={13} /> เปิด 24 ชม.
              </span>
              <img src="/assets/icons/png/rider-3d.png" alt="" width={128} height={128} className="size-8 object-contain" />
            </div>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-white">~30 นาที</p>
            <p className="mt-0.5 text-[11px] text-amber-100/75">ส่งไวจากบุญศิริ ซอย 6</p>
          </BentoTile>

          {/* Small Tile 2 (1x1): Live Order Tracker */}
          <BentoTile span="sm" tone="sky">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-300">
                <Package size={13} /> เช็กไรเดอร์สด
              </span>
              <img src="/assets/icons/png/qr-3d.png" alt="" width={128} height={128} className="size-8 object-contain" />
            </div>
            <Link
              to="/track"
              className="mt-1.5 inline-flex items-center gap-1 font-display text-lg font-extrabold text-sky-100 hover:underline"
            >
              ติดตามบิล <ArrowRight size={15} />
            </Link>
            <p className="mt-0.5 text-[11px] text-sky-200/70">กรอกรหัส SPK-XXXX</p>
          </BentoTile>
        </BentoGrid>

        {/* ── Octane 3D Quick Action Strip (8 Studio 3D Icons from Atelier 2026) ── */}
        <div
          id="octane-quick-strip"
          className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8"
          aria-label="ทางลัดด่วน JAGUAR SPK"
        >
          <a
            href="#menu"
            onClick={() => setFilter("bottle")}
            className="flex flex-col items-center gap-1 rounded-2xl border border-emerald-400/25 bg-[#091c12]/90 px-1.5 py-2.5 text-center transition hover:border-emerald-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/bottle-1l.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-emerald-200">น้ำสมุนไพร</span>
          </a>
          <a
            href="#menu"
            onClick={() => setFilter("flower")}
            className="flex flex-col items-center gap-1 rounded-2xl border border-fuchsia-400/25 bg-[#190e22]/90 px-1.5 py-2.5 text-center transition hover:border-fuchsia-400/60 active:scale-95"
          >
            <img src="/brand/v4/png/128/cannabis-pass.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-fuchsia-200">ดอกคัดเกรด</span>
          </a>
          <Link
            to="/card"
            className="flex flex-col items-center gap-1 rounded-2xl border border-amber-400/25 bg-[#1e1708]/90 px-1.5 py-2.5 text-center transition hover:border-amber-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/vip-badge.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-amber-200">บัตร VIP</span>
          </Link>
          <Link
            to="/card"
            className="flex flex-col items-center gap-1 rounded-2xl border border-emerald-400/25 bg-[#091c12]/90 px-1.5 py-2.5 text-center transition hover:border-emerald-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/qr-3d.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-emerald-100">สแกน QR</span>
          </Link>
          <Link
            to="/promo"
            className="flex flex-col items-center gap-1 rounded-2xl border border-amber-400/25 bg-[#1e1708]/90 px-1.5 py-2.5 text-center transition hover:border-amber-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/reward-3d.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-amber-200">10 แถม 1</span>
          </Link>
          <Link
            to="/track"
            className="flex flex-col items-center gap-1 rounded-2xl border border-sky-400/25 bg-[#0a1824]/90 px-1.5 py-2.5 text-center transition hover:border-sky-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/rider-3d.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-sky-200">เช็กไรเดอร์</span>
          </Link>
          <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1 rounded-2xl border border-emerald-400/25 bg-[#091c12]/90 px-1.5 py-2.5 text-center transition hover:border-emerald-400/60 active:scale-95"
          >
            <img src="/assets/icons/png/line-3d.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-emerald-200">ทัก LINE</span>
          </a>
          <a
            href="https://www.google.com/maps/search/?api=1&query=13.6078933,100.6027725"
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1 rounded-2xl border border-white/15 bg-[#101614]/90 px-1.5 py-2.5 text-center transition hover:border-amber-400/50 active:scale-95"
          >
            <img src="/brand/v4/png/128/map-pin-spk.png" alt="" width={128} height={128} className="size-10 object-contain" loading="lazy" />
            <span className="text-[11px] font-extrabold text-white/90">บุญศิริ ซอย 6</span>
          </a>
        </div>

        {/* ── Menu ── */}
        <section id="menu" className="section wall wall-menu" aria-labelledby="menu-title">
          <BrandEyebrow>Tonight&apos;s Menu</BrandEyebrow>
          <div className="mt-2 flex items-end justify-between gap-3">
            <BrandDisplay as="h2" id="menu-title" className="text-3xl sm:text-4xl">
              เมนูคืนนี้
            </BrandDisplay>
            <p className="pb-1 text-xs font-semibold text-muted">{visible.length} รายการ</p>
          </div>

          <div className="seg-wrap mt-3">
            <div className="seg" role="tablist" aria-label="กรองเมนู">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  id={`filter-${f.id}`}
                >
                  {f.label} <span className="seg-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-grid mt-1">
            {visible.map((item, i) => (
              <ProductCard key={`${filter}-${item.id}`} item={item} index={i} />
            ))}
          </div>
          {filter !== "bottle" && (
            <p className="mt-4 text-xs text-muted">
              สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ
            </p>
          )}
        </section>

        {/* ── Combo ── */}
        <section className="section" aria-labelledby="combo-title">
          <div className="panel combo">
            <div className="combo-media">
              <img src="/brand/menu-v2/kratom-red.webp" alt="น้ำกระท่อมสูตรแดง 1 ลิตร" loading="lazy" />
              <img src="/brand/menu-v2/cannabis-superboof.webp" alt="ดอกซุปเปอร์บูฟ 3 กรัม" loading="lazy" />
              <span className="combo-plus" aria-hidden>
                <Plus size={20} />
              </span>
            </div>
            <div className="relative p-5 md:p-8 md:pl-2">
              <BrandEyebrow tone="gold">Midnight Combo</BrandEyebrow>
              <BrandDisplay as="h2" id="combo-title" gradient="gold" className="mt-2 text-3xl sm:text-4xl">
                ชุดคอมโบ ฿{COMBO.price}
              </BrandDisplay>
              <p className="lede mt-2">
                ครบยอดส่งฟรีในกดเดียว — เลือกน้ำสมุนไพรและดอกได้ตามใจ ทักแชทบอกสูตรที่ชอบหลังสั่ง
              </p>
              <div className="mt-5 flex items-center gap-3">
                {comboQty > 0 ? (
                  <QtyStepper id={COMBO.id} qty={comboQty} label={COMBO.name} />
                ) : (
                  <button type="button" className="btn btn-gold" onClick={() => shop.add(COMBO.id)} id="combo-add">
                    <Plus size={18} /> ใส่ตะกร้า
                  </button>
                )}
                <span className="text-sm text-muted">ส่งฟรีทันที</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="section" aria-labelledby="how-title">
          <div className="panel rider">
            <div className="rider-art">
              <img
                src="/brand/street/mascot-rider.webp"
                alt="มาสคอตเสือจากัวร์ขี่มอเตอร์ไซค์ส่งของตอนกลางคืน"
                loading="lazy"
                width={800}
                height={800}
              />
            </div>
            <div className="p-5 md:p-8">
              <p className="eyebrow">How it works</p>
              <h2 id="how-title" className="h-section mt-2">
                สั่งง่าย 3 สเต็ป
              </h2>
              <ol className="mt-5 grid gap-3">
                {[
                  { n: "01", icon: "/brand/v4/png/128/kratom-bottle.png", t: "เลือกเมนู", d: "ใส่ตะกร้า ครบ ฿150 ส่งฟรี" },
                  { n: "02", icon: "/brand/v4/png/128/line-chat.png", t: "ยืนยันทาง LINE", d: `รายการส่งเข้า ${LINE_ID} อัตโนมัติ` },
                  { n: "03", icon: "/brand/v4/png/128/delivery-24h.png", t: "รับหน้าบ้าน", d: "แสดงบัตรประชาชน รับของ จ่ายได้เลย" },
                ].map((s) => (
                  <li key={s.n} className="step">
                    <img src={s.icon} alt="" loading="lazy" />
                    <div>
                      <p className="step-n">STEP {s.n}</p>
                      <p className="mt-1 font-display text-lg font-semibold">{s.t}</p>
                      <p className="text-sm text-muted">{s.d}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── Loyalty ── */}
        <ClubSection />

        {/* ── Store Locator & Map ── */}
        <StoreLocator />

        {/* ── Footer ── */}
        <footer className="section pb-6">
          <div className="flex items-center gap-3">
            <img src="/brand/logo-hd-2026/logo-nav.webp" alt="JAGUAR SPK" className="h-16 w-auto" width={512} height={226} loading="lazy" />
            <p className="text-xs text-muted">Midnight Delivery · Since 2026</p>
          </div>
          <div className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
            <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-map">
              <MapPin size={16} className="text-gold" /> 97/56 ซอยบุญศิริ 6
            </a>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-line">
              <MessageCircle size={16} className="text-em-hi" /> LINE {LINE_ID}
            </a>
            <span className="btn btn-ghost justify-start">
              <Clock3 size={16} className="text-gold" /> เปิด 24 ชม. ทุกวัน
            </span>
          </div>
          <p className="footer-legal mt-4">
            จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร
            ห้ามสูบหรือบริโภคในที่สาธารณะ ผลิตภัณฑ์จำหน่ายตามกฎหมายที่เกี่ยวข้องของประเทศไทย
            ดื่มและใช้อย่างมีสติ
          </p>
          <p className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>© 2026 JAGUAR SPK · สมุทรปราการ</span>
            <Link to="/staff" className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline" id="footer-staff">
              <ShieldCheck size={14} /> สำหรับพนักงาน
            </Link>
          </p>
        </footer>
      </div>
    </>
  );
}

function ClubSection() {
  const my = useMyCard();
  const points = my.card?.balances ?? { kratom: 0, cannabis: 0 };
  return (
    <section className="section wall wall-club" aria-labelledby="club-title">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <BrandEyebrow>Jaguar VIP Club</BrandEyebrow>
          <div className="mt-2 flex items-end justify-between gap-3">
            <BrandDisplay as="h2" id="club-title" className="text-3xl sm:text-4xl">
              บัตรสะสมแต้ม
            </BrandDisplay>
            <p className="pb-1 text-xs font-semibold text-muted" id="club-member">
              {my.card ? `สมาชิก ${my.card.memberCode}` : my.signedOut ? "ยังไม่เป็นสมาชิก" : "····"}
            </p>
          </div>
          <p className="lede mt-2">
            ทุก ฿100 = 1 แต้ม · ครบ {STAMP_GOAL} แต้มรับฟรี 1 ชิ้น · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานเป็นคนปั๊มให้ตอนรับของ
          </p>
        </div>
        <JaguarMascot
          variant="admin"
          className="h-28 w-24 shrink-0 sm:h-36 sm:w-28"
          autoWink
          tapLine="สะสมครบ 10 แถมฟรี 1 ค่ะ! 💚"
        />
      </div>
      {my.signedOut && (
        <Link to="/login" search={{ next: "/card" }} className="btn btn-primary mt-4 w-full sm:w-auto" id="club-login">
          <LogIn size={18} /> เข้าสู่ระบบเพื่อสะสมแต้ม
        </Link>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <PassCard
          to="/card"
          skin="pass-kratom"
          label="Kratom Pass"
          title="บัตรน้ำกระท่อม"
          points={points.kratom}
          icon="/brand/v4/png/512/kratom-leaf.png"
        />
        <PassCard
          to="/cannabis-card"
          skin="pass-flower"
          label="Cannabis Pass"
          title="บัตรกัญชา"
          points={points.cannabis}
          icon="/brand/v4/png/512/cannabis-pass.png"
        />
      </div>
    </section>
  );
}

function QtyStepper({ id, qty, label }: { id: string; qty: number; label: string }) {
  const shop = useShop();
  return (
    <div className="stepper">
      <button type="button" aria-label={`ลด ${label}`} onClick={() => shop.remove(id)} id={`qty-minus-${id}`}>
        <Minus size={15} />
      </button>
      <span aria-live="polite">{qty}</span>
      <button type="button" aria-label={`เพิ่ม ${label}`} onClick={() => shop.add(id)} id={`qty-plus-${id}`}>
        <Plus size={15} />
      </button>
    </div>
  );
}

function ProductCard({ item, index }: { item: LiveMenuItem; index: number }) {
  const shop = useShop();
  const [burstKey, setBurstKey] = useState(0);
  const qty = shop.qty(item.id);
  const hot = item.id === "red" || item.id === "superboof";
  const isTopHot = Boolean(item.hotRank && item.hotRank <= 3 && item.inStock);

  const handleAdd = () => {
    if (!item.inStock) return;
    setBurstKey((k) => k + 1);
    shop.add(item.id);
  };

  return (
    <article className={`p-card ${isTopHot ? "is-hot-card" : ""} ${!item.inStock ? "opacity-65" : ""}`} style={{ animationDelay: `${index * 60}ms` }}>
      <div className="p-media">
        <span className={`p-tag ${hot ? "is-hot" : ""}`}>{item.inStock ? item.tag : "หมดชั่วคราว"}</span>
        {isTopHot && (
          <span className={`p-hot-badge ${item.hotRank === 1 ? "is-num1" : ""}`} aria-label="สินค้าขายดี">
            <span className="p-hot-flame" aria-hidden="true">🔥</span>
            {item.hotRank === 1
              ? "ขายดี #1"
              : item.soldCount && item.soldCount >= 3
                ? `ฮอต · ออก ${item.soldCount}`
                : "ขายดีฮอต"}
          </span>
        )}
        <img src={item.image} alt={item.name} className="p-img" loading="lazy" width={768} height={768} />
      </div>
      <div className="p-body">
        <div className="flex items-center justify-between gap-2">
          <p className="p-kind">{item.cat === "bottle" ? "Herbal · 1L" : item.cat === "smoke" ? "Cigarette" : "Flower"}</p>
          {item.stockQty !== undefined && item.inStock && (
            <span className={`p-stock ${item.stockQty <= (item.stockLow ?? 5) ? "is-low" : ""}`}>
              <i aria-hidden />
              {item.stockQty <= (item.stockLow ?? 5) ? `เหลือ ${item.stockQty} ชิ้น` : "พร้อมส่ง"}
            </span>
          )}
        </div>
        <h3 className="p-name">{item.name}</h3>
        <p className="p-note">{item.note}</p>
        <div className="p-foot relative">
          <BrandPrice amount={item.price} size="md" />
          <div className="relative">
            {burstKey > 0 && (
              <span key={burstKey} className="spray-burst" aria-hidden>
                <i className="sp sp-1" />
                <i className="sp sp-2" />
                <i className="sp sp-3" />
                <i className="sp sp-4" />
                <i className="sp sp-5" />
                <i className="sp sp-6" />
                <span className="sp-plus">+1</span>
              </span>
            )}
            {!item.inStock ? (
              <span className="inline-flex min-h-11 items-center rounded-full bg-bg/70 px-3 text-xs font-semibold text-muted ring-1 ring-line">
                หมด
              </span>
            ) : qty > 0 ? (
              <QtyStepper id={item.id} qty={qty} label={item.name} />
            ) : (
              <button
                type="button"
                className="add-btn"
                aria-label={`เพิ่ม ${item.name} ลงตะกร้า`}
                onClick={handleAdd}
                id={`add-${item.id}`}
              >
                <span className="sr-only">เพิ่ม</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function PassCard({
  to,
  skin,
  label,
  title,
  points,
  icon,
}: {
  to: "/card" | "/cannabis-card";
  skin: string;
  label: string;
  title: string;
  points: number;
  icon: string;
}) {
  return (
    <Link to={to} className={`pass ${skin}`} id={`pass-${to.slice(1)}`}>
      <img src={icon} alt="" className="pass-icon" loading="lazy" />
      <div className="relative">
        <p className="kicker">{label}</p>
        <p className="mt-1 font-display text-2xl font-semibold">{title}</p>
      </div>
      <div className="relative">
        <div className="pips" aria-label={`${points} จาก ${STAMP_GOAL} แต้ม`}>
          {Array.from({ length: STAMP_GOAL }, (_, i) => (
            <i key={i} className={i < points ? "on" : ""} />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1 text-sm text-ink/80">
          {points}/{STAMP_GOAL} แต้ม · เปิดบัตร <ArrowRight size={14} />
        </p>
      </div>
    </Link>
  );
}
