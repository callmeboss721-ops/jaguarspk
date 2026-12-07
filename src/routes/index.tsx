import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShop, type CartLine, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { getBackofficeHref, getConfiguredBackofficeHost, isBackofficeHost } from "@/lib/domain-mode";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { StoreLocator } from "@/components/store-locator";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";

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

const FILTERS: { id: Filter; label: string; sub: string; icon: string }[] = [
  { id: "all", label: "ทั้งหมด", sub: "ALL NIGHT MENU", icon: "/brand/pos/pos-cat-all.webp" },
  { id: "hot", label: "ขายดีอันดับ 1", sub: "TOP SELLERS", icon: "/brand/pos/pos-total-2026.webp" },
  { id: "bottle", label: "น้ำสมุนไพร", sub: "ICE-COLD 1L", icon: "/brand/pos/pos-cat-bottle.webp" },
  { id: "flower", label: "ดอกกัญชา", sub: "INDOOR TOP-SHELF", icon: "/brand/pos/pos-cat-flower.webp" },
  { id: "smoke", label: "บุหรี่", sub: "QUICK PACK", icon: "/brand/pos/pos-cat-smoke.webp" },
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
  const navigate = useNavigate();
  const [backofficeRedirect, setBackofficeRedirect] = useState(false);

  useEffect(() => {
    if (isBackofficeHost()) {
      setBackofficeRedirect(true);
      void navigate({ to: "/staff", replace: true });
    }
  }, [navigate]);

  const shop = useShop();
  const clock = useBangkokClock();
  const [filter, setFilter] = useState<Filter>("all");
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const segRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("jg-last-cart") ?? "[]");
      if (Array.isArray(saved)) setLastCart(saved);
    } catch {
      /* ignore */
    }
  }, []);

  // Keep the chosen filter pill in view on the swipeable mobile rail
  useEffect(() => {
    segRef.current
      ?.querySelector<HTMLElement>(`#filter-${filter}`)
      ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [filter]);

  if (backofficeRedirect) {
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-muted">
        กำลังเข้าสู่ระบบหลังบ้าน...
      </div>
    );
  }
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
              className="rise rise-3 mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-4 py-1.5 text-sm font-semibold text-[#FFF0A8] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#D4AF37]/50 hover:bg-black/75"
              id="hero-track-link"
            >
              <Package size={15} className="text-[#D4AF37]" /> สั่งแล้ว? ติดตามสถานะออเดอร์ <ArrowRight size={14} />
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
        {/* ── Signature 3-Perk Banner: ส่งไว 30 นาที · 10 ฟรี 1 · ซื้อครบ ฿150 ส่งฟรี ── */}
        <section
          id="storefront-highlight-banner"
          aria-label="สิทธิพิเศษ JAGUAR SPK"
          className="relative mt-6 overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-br from-[#072917] via-[#05180f] to-[#171206] p-4 shadow-[0_18px_42px_rgb(0_0_0/0.65)] sm:p-5"
        >
          {/* Subtle Royal Emerald & Gold Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-amber-400/12 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-14 -left-10 size-44 rounded-full bg-emerald-500/15 blur-2xl"
          />

          <div className="relative z-10 grid grid-cols-3 divide-x divide-white/10">
            {/* 1. ส่งไว 30 นาที */}
            <a
              href="#menu"
              className="flex flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/rider-3d.png"
                alt=""
                width={96}
                height={96}
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div>
                <p className="mt-1.5 whitespace-nowrap font-display text-[13px] font-extrabold leading-none text-white sm:mt-0 sm:text-lg">
                  ส่งไว <span className="text-emerald-300">30 นาที</span>
                </p>
                <p className="mt-1 whitespace-nowrap text-[10px] font-medium text-emerald-100/75 sm:text-xs">
                  เปิดส่งดึก 24 ชม.
                </p>
              </div>
            </a>

            {/* 2. 10 ฟรี 1 */}
            <Link
              to="/card"
              className="flex flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/reward-3d.png"
                alt=""
                width={96}
                height={96}
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div>
                <p className="mt-1.5 whitespace-nowrap font-display text-[13px] font-extrabold leading-none text-amber-300 sm:mt-0 sm:text-lg">
                  {STAMP_GOAL} ฟรี 1
                </p>
                <p className="mt-1 whitespace-nowrap text-[10px] font-medium text-amber-100/75 sm:text-xs">
                  บัตรสะสมแต้ม
                </p>
              </div>
            </Link>

            {/* 3. ซื้อครบ ฿150 ส่งฟรี */}
            <a
              href="#menu"
              className="flex flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/bottle-1l.png"
                alt=""
                width={96}
                height={96}
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div>
                <p className="mt-1.5 whitespace-nowrap font-display text-[13px] font-extrabold leading-none text-white sm:mt-0 sm:text-lg">
                  ครบ <span className="text-amber-300">฿{FREE_SHIP}</span> ส่งฟรี
                </p>
                <p className="mt-1 whitespace-nowrap text-[10px] font-medium text-emerald-100/75 sm:text-xs">
                  คละได้ทั้งร้าน
                </p>
              </div>
            </a>
          </div>
        </section>

        {/* ── Menu ── */}
        <section id="menu" className="section wall wall-menu" aria-labelledby="menu-title">
          <BrandEyebrow>Tonight&apos;s Menu</BrandEyebrow>
          <div className="mt-2 flex items-end justify-between gap-3">
            <BrandDisplay as="h2" id="menu-title" className="text-3xl sm:text-4xl">
              เมนูคืนนี้
            </BrandDisplay>
            <p className="pb-1 text-xs font-semibold text-muted">{visible.length} รายการ</p>
          </div>

          {lastCart.length > 0 && shop.count === 0 && (() => {
            const validLines = lastCart.flatMap((line) => {
              const p = shop.findLiveProduct(line.id);
              return p ? [{ ...p, qty: line.qty }] : [];
            });
            if (validLines.length === 0) return null;
            const totalUnits = validLines.reduce((s, l) => s + l.qty, 0);
            const totalAmt = validLines.reduce((s, l) => s + l.price * l.qty, 0);
            const previewNames = validLines
              .slice(0, 2)
              .map((l) => `${l.name} ×${l.qty}`)
              .join(" · ");
            return (
              <div
                id="home-reorder-bar"
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#0a2618] via-[#103220] to-[#231908] px-3.5 py-2.5 text-white shadow-md"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    สั่งซ้ำชุดเดิมคืนก่อน · {totalUnits} ชิ้น
                  </p>
                  <p className="truncate text-xs text-emerald-100/90">
                    {previewNames}
                    {validLines.length > 2 ? ` +อีก ${validLines.length - 2}` : ""} · ฿{totalAmt.toLocaleString("th-TH")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    for (const l of validLines) {
                      for (let i = 0; i < Math.min(l.qty, 10); i++) shop.add(l.id);
                    }
                    shop.setCartOpen(true);
                  }}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-400 to-yellow-300 px-3.5 text-xs font-black text-zinc-950 shadow transition active:scale-95"
                  id="home-reorder-btn"
                >
                  <RotateCcw size={14} /> สั่งชุดเดิมเลย
                </button>
              </div>
            );
          })()}

          <div className="seg-wrap mt-3">
            <div ref={segRef} className="seg" role="tablist" aria-label="กรองเมนู">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  data-cat={f.id}
                  aria-selected={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  id={`filter-${f.id}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <span className="inline-flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-400/60 bg-black/30 p-0.5">
                    <img src={f.icon} alt="" aria-hidden="true" className="h-full w-full rounded-full object-cover" />
                  </span>
                  {f.label} <span className="seg-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const activeMeta = FILTERS.find((f) => f.id === filter) ?? FILTERS[0]!;
            return (
              <div className="mb-3 mt-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#091f14] via-[#0e2a1b] to-[#171c14] px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/80 bg-black/50 p-0.5 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
                    <img src={activeMeta.icon} alt="" aria-hidden="true" className="h-full w-full rounded-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-black uppercase italic tracking-wider text-amber-300 sm:text-base">
                      {activeMeta.label}
                    </p>
                    <p className="text-[10px] font-bold tracking-[0.14em] text-emerald-300/80">
                      JAGUAR SPK · {activeMeta.sub}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-300">
                  {visible.length} รายการ
                </span>
              </div>
            );
          })()}

          <div className="p-grid mt-1">
            {visible.map((item, i) => (
              <ProductCard key={`${filter}-${item.id}`} item={item} index={i} />
            ))}
            {filter === "all" && <ComboGridCard index={visible.length} />}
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
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/80 bg-black/50 p-0.5 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
                  <img src="/brand/pos/pos-cat-combo.webp" alt="" aria-hidden="true" className="h-full w-full rounded-full object-cover" />
                </div>
                <div>
                  <BrandEyebrow tone="gold">Midnight Combo</BrandEyebrow>
                  <BrandDisplay as="h2" id="combo-title" gradient="gold" className="mt-0.5 text-3xl sm:text-4xl">
                    ชุดคอมโบ ฿{COMBO.price}
                  </BrandDisplay>
                </div>
              </div>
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
            {getConfiguredBackofficeHost() ? (
              <a
                href={getBackofficeHref("/")}
                className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline"
                id="footer-staff"
              >
                <ShieldCheck size={14} /> สำหรับพนักงาน
              </a>
            ) : (
              <Link to="/staff" className="inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline" id="footer-staff">
                <ShieldCheck size={14} /> สำหรับพนักงาน
              </Link>
            )}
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
          <p className="mt-2.5 inline-block rounded-2xl border border-white/15 bg-black/60 px-4 py-1.5 text-sm leading-relaxed text-[#F3EFE6] shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-md sm:rounded-full">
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

function useRevealOnScroll() {
  const ref = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") {
      setRevealed(true);
      return;
    }
    if (
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -24px 0px", threshold: 0.05 },
    );
    observer.observe(el);
    // Safety fallback so cards are always revealed even in non-scrolling viewports
    const fallback = window.setTimeout(() => setRevealed(true), 700);
    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return { ref, revealed };
}

function applySpotlight(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--spot-x", `${(e.clientX - rect.left).toFixed(1)}px`);
  e.currentTarget.style.setProperty("--spot-y", `${(e.clientY - rect.top).toFixed(1)}px`);
  e.currentTarget.setAttribute("data-spotting", "1");
}

function clearSpotlight(e: React.PointerEvent<HTMLElement>) {
  e.currentTarget.removeAttribute("data-spotting");
}

function ProductCard({ item, index }: { item: LiveMenuItem; index: number }) {
  const shop = useShop();
  const { ref, revealed } = useRevealOnScroll();
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const qty = shop.qty(item.id);
  const isSuperboof3g = item.id === "superboof";
  const hot = item.id === "red" || isSuperboof3g;
  const isTopHot = Boolean(item.hotRank && item.hotRank <= 3 && item.inStock);

  const handleAdd = () => {
    if (!item.inStock) return;
    setBurstKey((k) => k + 1);
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 220);
    shop.add(item.id);
  };

  const tagClass = !item.inStock
    ? "p-tag is-out"
    : isSuperboof3g
      ? "p-tag is-promo-gold"
      : hot || isTopHot
        ? "p-tag is-hot"
        : "p-tag";

  const tagLabel = !item.inStock
    ? "หมดชั่วคราว"
    : isSuperboof3g
      ? "★ โปร 3G ร้อย"
      : isTopHot
        ? item.hotRank === 1
          ? "TOP #1 ขายดี"
          : item.soldCount && item.soldCount >= 3
            ? `ขายดี · ออก ${item.soldCount}`
            : "TOP ขายดี"
        : item.tag;

  return (
    <article
      ref={ref}
      data-cat={item.cat}
      onPointerMove={applySpotlight}
      onPointerLeave={clearSpotlight}
      className={`p-card reveal-card ${revealed ? "is-revealed" : ""} ${isTopHot ? "is-hot-card" : ""} ${!item.inStock ? "opacity-75" : ""} ${
        pulsing ? "scale-[0.97] !border-amber-400 ring-4 ring-emerald-400/50" : ""
      }`}
      style={{ transitionDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <span className="p-spot-ring" aria-hidden="true" />
      <div className="p-media">
        <span className={tagClass} aria-label={isSuperboof3g ? "โปร 3G ร้อย" : isTopHot ? "สินค้าขายดี" : undefined}>
          {tagLabel}
        </span>
        <img src={item.image} alt={item.name} className="p-img" loading="lazy" width={768} height={768} />
      </div>
      <div className="p-body">
        <div className="flex items-center justify-between gap-2">
          <p className="p-kind">
            {item.cat === "bottle" ? "Herbal · 1L" : item.cat === "smoke" ? "Cigarette" : "Flower"}
          </p>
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
          <span className="inline-flex items-center rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-yellow-400/12 to-emerald-500/15 px-2.5 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <BrandPrice amount={item.price} size="md" />
          </span>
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
              <span className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-black/75 px-3 text-xs font-semibold text-[#FFF0A8]">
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

function ComboGridCard({ index }: { index: number }) {
  const shop = useShop();
  const { ref, revealed } = useRevealOnScroll();
  const [pulsing, setPulsing] = useState(false);
  const qty = shop.qty(COMBO.id);

  const handleAdd = () => {
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 220);
    shop.add(COMBO.id);
  };

  return (
    <article
      ref={ref}
      id="menu-combo-card"
      data-cat="bottle"
      onPointerMove={applySpotlight}
      onPointerLeave={clearSpotlight}
      className={`p-card p-card-combo reveal-card is-hot-card ${
        revealed ? "is-revealed" : ""
      } ${pulsing ? "scale-[0.98] !border-amber-400 ring-4 ring-emerald-400/50" : ""}`}
      style={{
        transitionDelay: `${Math.min(index, 8) * 45}ms`,
        background:
          "radial-gradient(120% 85% at 0% 0%, rgba(212,175,55,0.18), transparent 55%), radial-gradient(95% 80% at 100% 100%, rgba(0,166,81,0.22), transparent 55%), linear-gradient(180deg, #102018, #070d09)",
      }}
    >
      <span className="p-spot-ring" aria-hidden="true" />
      <div className="p-media">
        <span className="p-tag is-promo-gold">★ ชุดสุดคุ้ม · ส่งฟรี</span>
        <div className="grid h-full w-full grid-cols-2">
          <img
            src="/brand/menu/kratom-red.webp"
            alt="น้ำกระท่อม 1 ลิตร"
            className="p-img h-full w-full object-cover"
            loading="lazy"
            width={384}
            height={384}
          />
          <img
            src="/brand/menu/cannabis-superboof.webp"
            alt="ดอกกัญชาคัดเกรด"
            className="p-img h-full w-full object-cover"
            loading="lazy"
            width={384}
            height={384}
          />
        </div>
      </div>
      <div className="p-body md:!mt-0 md:justify-center md:!p-6">
        <div className="flex items-center justify-between gap-2">
          <p className="p-kind !text-[#FFF0A8]">COMBO · ส่งฟรี</p>
          <span className="p-stock hidden md:inline-flex">
            <i aria-hidden />
            ส่งฟรีทันที
          </span>
        </div>
        <h3 className="p-name md:!min-h-0 md:!text-2xl">ชุดคอมโบ ฿{COMBO.price} ส่งฟรี</h3>
        <p className="p-note md:!line-clamp-3 md:!text-sm">
          ครบยอดส่งฟรีในกดเดียว — จับคู่น้ำสมุนไพร 1L + ดอกกัญชาคัดเกรด ทักแชทเลือกสูตรที่ชอบหลังสั่งได้ทันที
        </p>
        <div className="p-foot relative md:!pt-4">
          <span className="inline-flex items-center rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-emerald-500/20 px-2.5 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <BrandPrice amount={COMBO.price} size="md" />
          </span>
          {qty > 0 ? (
            <QtyStepper id={COMBO.id} qty={qty} label={COMBO.name} />
          ) : (
            <>
              <button
                type="button"
                className="add-btn md:!hidden"
                aria-label={`เพิ่ม ${COMBO.name} ลงตะกร้า`}
                onClick={handleAdd}
                id="add-combo-grid-mobile"
              >
                <span className="sr-only">เพิ่ม</span>
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="btn btn-gold !hidden !min-h-11 !px-5 !text-sm md:!inline-flex"
                id="add-combo-grid"
              >
                <Plus size={16} /> ใส่ตะกร้า
              </button>
            </>
          )}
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
  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 12;
    const ry = (px - 0.5) * 14;
    e.currentTarget.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    e.currentTarget.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    e.currentTarget.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    e.currentTarget.setAttribute("data-tilting", "1");
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
    e.currentTarget.removeAttribute("data-tilting");
  };

  return (
    <Link
      to={to}
      className={`pass holo-tilt ${skin}`}
      id={`pass-${to.slice(1)}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onTouchEnd={(e) => {
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
        e.currentTarget.removeAttribute("data-tilting");
      }}
    >
      <span className="holo-foil" aria-hidden="true" />
      <img src={icon} alt="" className="pass-icon" loading="lazy" />
      <div className="relative z-10">
        <p className="kicker">{label}</p>
        <p className="mt-1 font-display text-2xl font-semibold">{title}</p>
      </div>
      <div className="relative z-10">
        <div className="pips" aria-label={`${points} จาก ${STAMP_GOAL} แต้ม`}>
          {Array.from({ length: STAMP_GOAL }, (_, i) => (
            <i key={i} className={i < points ? "on" : ""} />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1 text-sm text-ink/90">
          {points}/{STAMP_GOAL} แต้ม · เปิดบัตร <ArrowRight size={14} />
        </p>
      </div>
    </Link>
  );
}
