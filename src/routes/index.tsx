import { memo, useEffect, useRef, useState, type CSSProperties, type PointerEventHandler } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShopCart, useShopMenu, type CartLine, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { getBackofficeHref, getConfiguredBackofficeHost, isBackofficeHost } from "@/lib/domain-mode";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { SHOP_LOCATION, StoreLocator } from "@/components/store-locator";
import { TeslaMarketingShowcase } from "@/components/tesla-marketing-showcase";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { useHoloTilt, useScrollReveal } from "@/components/ui/holo-tilt";

const STORE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "Store"],
  name: "JAGUAR SPK",
  alternateName: SHOP_LOCATION.title,
  description:
    "JAGUAR SPK มิดไนท์เดลิเวอรี่ น้ำกระท่อมแช่เย็น 1 ลิตรและดอกกัญชาคัดเกรด เปิด 24 ชม. ส่งฟรีบางเมือง–ปากน้ำเมื่อครบ 150฿",
  url: "https://jaguarspk.vercel.app/",
  image: "https://jaguarspk.vercel.app/og.jpg",
  logo: "https://jaguarspk.vercel.app/icons/icon-512.png",
  priceRange: "฿",
  currenciesAccepted: "THB",
  areaServed: "สมุทรปราการ",
  address: {
    "@type": "PostalAddress",
    streetAddress: SHOP_LOCATION.address1,
    addressLocality: "อำเภอเมืองสมุทรปราการ",
    addressRegion: "สมุทรปราการ",
    addressCountry: "TH",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: SHOP_LOCATION.lat,
    longitude: SHOP_LOCATION.lng,
  },
  hasMap: MAPS_URL,
  sameAs: [LINE_URL, MAPS_URL],
  openingHours: "Mo-Su 00:00-23:59",
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "00:00",
      closes: "23:59",
    },
  ],
}).replace(/</g, "\\u003c");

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
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/" }],
    scripts: [{ type: "application/ld+json", children: STORE_JSON_LD }],
  }),
  component: Home,
});

type Filter = "all" | "hot" | MenuCat;

const TAPE = ["เปิด 24 ชม.", "ส่งฟรีครบ ฿150", "10 แถม 1", "ส่งดึกสมุทรปราการ", "บุญศิริ ซอย 6", "เฉพาะ 20+"];

const FILTERS: { id: Filter; label: string; sub: string; icon: string }[] = [
  { id: "all", label: "ทั้งหมด", sub: "เมนูครบทั้งคืน", icon: "/brand/pos/pos-cat-all.webp" },
  { id: "hot", label: "ขายดีอันดับ 1", sub: "ยอดนิยมประจำร้าน", icon: "/brand/pos/pos-total-2026.webp" },
  { id: "bottle", label: "น้ำสมุนไพร", sub: "แช่เย็นจัด 1L", icon: "/brand/pos/pos-cat-bottle.webp" },
  { id: "flower", label: "ดอกกัญชา", sub: "คัดเกรดพรีเมียม", icon: "/brand/pos/pos-cat-flower.webp" },
  { id: "smoke", label: "บุหรี่", sub: "ซองพร้อมส่ง", icon: "/brand/pos/pos-cat-smoke.webp" },
  { id: "addon", label: "มิกเซอร์ & เสริม", sub: "น้ำแข็ง · น้ำตาลสด · โรล", icon: "/brand/pos/pos-cat-addon.webp" },
];

const BangkokClock = memo(function BangkokClock() {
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
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") tick();
    }, 15_000);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return (
    <p className="eta-clock mt-1" suppressHydrationWarning>
      {now ?? "--:--"}
    </p>
  );
});

function Home() {
  const navigate = useNavigate();
  const [backofficeRedirect, setBackofficeRedirect] = useState(false);

  useEffect(() => {
    if (isBackofficeHost()) {
      setBackofficeRedirect(true);
      void navigate({ to: "/staff", replace: true });
    }
  }, [navigate]);

  const { menu, findLiveProduct } = useShopMenu();
  const cart = useShopCart();
  const [filter, setFilter] = useState<Filter>("all");
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const segRef = useRef<HTMLDivElement>(null);
  const filterMountedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const spotRafRef = useRef<number | null>(null);
  const spotCoordsRef = useRef<{ x: number; y: number }>({ x: -999, y: -999 });

  useScrollReveal(filter);

  useEffect(() => {
    return () => {
      if (spotRafRef.current !== null) {
        window.cancelAnimationFrame(spotRafRef.current);
        spotRafRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("jg-last-cart") ?? "[]");
      if (Array.isArray(saved)) setLastCart(saved);
    } catch {
      /* ignore */
    }
  }, []);

  // Keep the chosen filter pill centered horizontally ONLY on user tab change (never scroll window vertically!)
  useEffect(() => {
    if (!filterMountedRef.current) {
      filterMountedRef.current = true;
      return;
    }
    const rail = segRef.current;
    const btn = rail?.querySelector<HTMLElement>(`#filter-${filter}`);
    if (!rail || !btn) return;
    const targetLeft = btn.offsetLeft - rail.clientWidth / 2 + btn.clientWidth / 2;
    rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [filter]);

  if (backofficeRedirect) {
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-muted">
        กำลังเข้าสู่ระบบหลังบ้าน...
      </div>
    );
  }
  const superboof1Item = menu.find((m) => m.id === "superboof1");
  const hasSuperboof3 = menu.some((m) => m.id === "superboof");
  // Deduplicate superboof1 into the unified superboof card (1G / 3G selector)
  const dedupedMenu = hasSuperboof3 ? menu.filter((m) => m.id !== "superboof1") : menu;
  const hotItems = dedupedMenu
    .filter((m) => Boolean(m.hotRank && m.hotRank <= 4 && m.inStock))
    .sort((a, b) => (a.hotRank ?? 99) - (b.hotRank ?? 99));
  const visible =
    filter === "hot"
      ? hotItems
      : dedupedMenu.filter((item) => filter === "all" || item.cat === filter);
  const showComboCard = filter === "all";
  const displayCount = visible.length + (showComboCard ? 1 : 0);
  const counts: Record<Filter, number> = {
    all: dedupedMenu.length + 1,
    hot: hotItems.length,
    bottle: dedupedMenu.filter((m) => m.cat === "bottle").length,
    flower: dedupedMenu.filter((m) => m.cat === "flower").length,
    smoke: dedupedMenu.filter((m) => m.cat === "smoke").length,
    addon: dedupedMenu.filter((m) => m.cat === "addon").length,
  };
  const comboQty = cart.qty(COMBO.id);

  const handleGridPointerMove: PointerEventHandler<HTMLDivElement> = (e) => {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    spotCoordsRef.current = { x: e.clientX, y: e.clientY };
    if (spotRafRef.current !== null) return;
    spotRafRef.current = window.requestAnimationFrame(() => {
      spotRafRef.current = null;
      const grid = gridRef.current;
      if (!grid) return;
      const { x, y } = spotCoordsRef.current;
      for (const card of grid.querySelectorAll<HTMLElement>(".p-card")) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${(x - rect.left).toFixed(1)}px`);
        card.style.setProperty("--spot-y", `${(y - rect.top).toFixed(1)}px`);
        card.style.setProperty("--spot-o", "1");
      }
    });
  };

  const handleGridPointerLeave = () => {
    if (spotRafRef.current !== null) {
      window.cancelAnimationFrame(spotRafRef.current);
      spotRafRef.current = null;
    }
    const grid = gridRef.current;
    if (!grid) return;
    for (const card of grid.querySelectorAll<HTMLElement>(".p-card")) {
      card.style.setProperty("--spot-o", "0");
    }
  };

  return (
    <>
      {/* ── Hero ── */}
      <section className="hero-street" aria-labelledby="hero-title">
        <div className="wrap hero-grid">
          <div className="hero-art">
            <img
              src="/brand/logo-hd-2026/logo-hero.webp"
              alt="JAGUAR SPK · สมุทรปราการ · บุญศิริ ซอย 6"
              className="hero-logo"
              width={720}
              height={318}
              fetchPriority="high"
              decoding="async"
            />
            <JaguarMascot
              className="hero-mascot"
              eager
              autoWink
              autoNightChill
              tapLine="เย็นเจี๊ยบ พร้อมส่ง!"
            />
            <span className="bubble">ดึกแค่ไหนก็ส่ง!</span>
          </div>

          <div>
            <p className="eyebrow rise">ส่งดึก 24 ชม. · สมุทรปราการ</p>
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
                  cart.add(COMBO.id);
                  cart.setCartOpen(true);
                }}
                id="hero-cta-combo"
              >
                คอมโบ ฿{COMBO.price} ส่งฟรี
              </button>
            </div>

            <div className="eta rise rise-3 mt-7 max-w-sm">
              <div>
                <p className="text-xs text-muted">ตอนนี้ที่สมุทรปราการ</p>
                <BangkokClock />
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
              className="jg-glass-pill rise rise-3 mt-3.5 inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-black/60 px-4 py-1.5 text-sm font-semibold text-[#FFF0A8] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#D4AF37]/55 hover:bg-black/75"
              id="hero-track-link"
            >
              <Package size={15} className="shrink-0 text-gold" />
              <span>สั่งแล้ว? ติดตามสถานะออเดอร์</span>
              <ArrowRight size={14} className="shrink-0" />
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
        {/* ── Tesla/Tempura-Inspired Promo Carousel + 3 Marketing Shortcuts + Live Hot Meter % ── */}
        <TeslaMarketingShowcase />

        {/* ── Signature 3-Perk Banner: ส่งไว 30 นาที · 10 ฟรี 1 · ซื้อครบ ฿150 ส่งฟรี ── */}
        <section
          id="storefront-highlight-banner"
          aria-label="สิทธิพิเศษ JAGUAR SPK"
          className="relative mt-4 overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-br from-[#072917] via-[#05180f] to-[#171206] p-4 shadow-[0_18px_42px_rgb(0_0_0/0.65)] sm:p-5"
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
              className="flex min-h-11 min-w-0 flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/rider-3d.png"
                alt=""
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div className="min-w-0">
                <p className="mt-1.5 font-display text-[12px] font-extrabold leading-tight text-white sm:mt-0 sm:whitespace-nowrap sm:text-lg">
                  ส่งไว <span className="text-emerald-300">30 นาที</span>
                </p>
                <p className="mt-1 text-[10px] font-medium leading-tight text-emerald-100/75 sm:whitespace-nowrap sm:text-xs">
                  เปิดส่งดึก 24 ชม.
                </p>
              </div>
            </a>

            {/* 2. 10 ฟรี 1 */}
            <Link
              to="/card"
              className="flex min-h-11 min-w-0 flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/reward-3d.png"
                alt=""
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div className="min-w-0">
                <p className="mt-1.5 font-display text-[12px] font-extrabold leading-tight text-amber-300 sm:mt-0 sm:whitespace-nowrap sm:text-lg">
                  {STAMP_GOAL} ฟรี 1
                </p>
                <p className="mt-1 text-[10px] font-medium leading-tight text-amber-100/75 sm:whitespace-nowrap sm:text-xs">
                  บัตรสะสมแต้ม
                </p>
              </div>
            </Link>

            {/* 3. ซื้อครบ ฿150 ส่งฟรี */}
            <a
              href="#menu"
              className="flex min-h-11 min-w-0 flex-col items-center px-1.5 py-1 text-center no-underline transition active:scale-95 sm:flex-row sm:justify-center sm:gap-3 sm:px-4 sm:text-left"
            >
              <img
                src="/assets/icons/png/bottle-1l.png"
                alt=""
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                className="size-11 shrink-0 object-contain drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)] sm:size-13"
              />
              <div className="min-w-0">
                <p className="mt-1.5 font-display text-[12px] font-extrabold leading-tight text-white sm:mt-0 sm:whitespace-nowrap sm:text-lg">
                  ครบ <span className="text-amber-300">฿{FREE_SHIP}</span> ส่งฟรี
                </p>
                <p className="mt-1 text-[10px] font-medium leading-tight text-emerald-100/75 sm:whitespace-nowrap sm:text-xs">
                  คละได้ทั้งร้าน
                </p>
              </div>
            </a>
          </div>
        </section>

        {/* ── Menu ── */}
        <section id="menu" className="section wall wall-menu" aria-labelledby="menu-title">
          <BrandEyebrow>เมนูพร้อมส่งคืนนี้</BrandEyebrow>
          <div className="mt-2 flex items-end justify-between gap-3">
            <BrandDisplay as="h2" id="menu-title" className="text-3xl sm:text-4xl">
              เมนูคืนนี้
            </BrandDisplay>
            <p className="pb-1 text-xs font-semibold text-muted">{displayCount} รายการ</p>
          </div>

          {lastCart.length > 0 && cart.count === 0 && (() => {
            const validLines = lastCart.flatMap((line) => {
              const p = findLiveProduct(line.id);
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
                      for (let i = 0; i < Math.min(l.qty, 10); i++) cart.add(l.id);
                    }
                    cart.setCartOpen(true);
                  }}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-400 to-yellow-300 px-3.5 text-xs font-black text-zinc-950 shadow transition active:scale-95"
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
                    <img
                      src={f.icon}
                      alt=""
                      aria-hidden="true"
                      width={40}
                      height={40}
                      loading={hydrated ? "eager" : "lazy"}
                      decoding="async"
                      className="h-full w-full rounded-full object-cover"
                    />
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
                    <img
                      src={activeMeta.icon}
                      alt=""
                      aria-hidden="true"
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full rounded-full object-cover"
                    />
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
                  {displayCount} รายการ
                </span>
              </div>
            );
          })()}

          <div
            ref={gridRef}
            className="p-grid mt-1"
            onPointerMove={handleGridPointerMove}
            onPointerDown={handleGridPointerMove}
            onPointerLeave={handleGridPointerLeave}
            onPointerCancel={handleGridPointerLeave}
          >
            {visible.map((item, i) => (
              <ProductCard
                key={`${filter}-${item.id}`}
                item={item}
                altVariant={item.id === "superboof" ? superboof1Item : undefined}
                index={i}
              />
            ))}
            {showComboCard && <ComboMenuCard index={visible.length} existingCount={visible.length} />}
          </div>
          {filter !== "bottle" && filter !== "addon" && (
            <p className="mt-4 text-xs text-muted">
              สินค้ากัญชาจำหน่ายเฉพาะผู้มีอายุ 20 ปีขึ้นไป · ห้ามสูบในที่สาธารณะ
            </p>
          )}
        </section>

        {/* ── Combo ── */}
        <section className="section" aria-labelledby="combo-title">
          <div className="panel combo">
            <div className="combo-media">
              <img src="/brand/menu-v2/kratom-red.webp" alt="น้ำกระท่อมสูตรแดง 1 ลิตร" width={768} height={768} loading="lazy" decoding="async" />
              <img src="/brand/menu-v2/cannabis-superboof.webp" alt="ดอกซุปเปอร์บูฟ 3 กรัม" width={768} height={768} loading="lazy" decoding="async" />
              <span className="combo-plus" aria-hidden>
                <Plus size={20} />
              </span>
            </div>
            <div className="relative p-5 md:p-8 md:pl-2">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/80 bg-black/50 p-0.5 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
                  <img
                    src="/brand/pos/pos-cat-combo.webp"
                    alt=""
                    aria-hidden="true"
                    width={40}
                    height={40}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
                <div>
                  <BrandEyebrow tone="gold">ชุดคอมโบส่งดึก</BrandEyebrow>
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
                  <button type="button" className="btn btn-gold" onClick={() => cart.add(COMBO.id)} id="combo-add">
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
                decoding="async"
                width={800}
                height={800}
                style={{
                  WebkitMaskImage: "radial-gradient(ellipse at center, black 55%, transparent 96%)",
                  maskImage: "radial-gradient(ellipse at center, black 55%, transparent 96%)",
                }}
              />
            </div>
            <div className="p-5 md:p-8">
              <p className="eyebrow">ขั้นตอนการสั่งซื้อ</p>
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
                    <img src={s.icon} alt="" width={128} height={128} loading="lazy" decoding="async" />
                    <div>
                      <p className="step-n">ขั้นตอน {s.n}</p>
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
            <img
              src="/brand/logo-hd-2026/logo-nav.webp"
              alt="JAGUAR SPK"
              className="h-16 w-auto"
              width={384}
              height={170}
              loading="lazy"
              decoding="async"
            />
            <p className="text-xs text-muted">ส่งดึก 24 ชม. · ตั้งแต่ปี 2026</p>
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
          <BrandEyebrow>คลับสมาชิก VIP · JAGUAR SPK</BrandEyebrow>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
            <BrandDisplay as="h2" id="club-title" className="text-3xl sm:text-4xl">
              บัตรสะสมแต้ม
            </BrandDisplay>
            <p
              className="jg-glass-pill inline-flex shrink-0 items-center rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs font-semibold text-[#F3EFE6] backdrop-blur-md"
              id="club-member"
              data-selectable="true"
            >
              {my.card ? `สมาชิก ${my.card.memberCode}` : my.signedOut ? "ยังไม่เป็นสมาชิก" : "····"}
            </p>
          </div>
          <p className="jg-glass-pill jg-glass-pill-multi mt-2.5 inline-block max-w-2xl rounded-full border border-white/15 bg-black/60 px-4 py-1.5 text-xs leading-relaxed text-[#F3EFE6] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md sm:text-sm">
            ทุก ฿100 = 1 แต้ม · ครบ {STAMP_GOAL} แต้มรับฟรี 1 ชิ้น · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานเป็นคนปั๊มให้ตอนรับของ
          </p>
        </div>
        <JaguarMascot
          variant="admin"
          className="h-28 w-24 shrink-0 sm:h-36 sm:w-28"
          autoWink
          tapLine="สะสมครบ 10 แถมฟรี 1 ค่ะ!"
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
          label="บัตร VIP น้ำกระท่อม"
          title="บัตรน้ำกระท่อม"
          points={points.kratom}
          icon="/brand/v4/png/512/kratom-leaf.png"
          index={0}
        />
        <PassCard
          to="/cannabis-card"
          skin="pass-flower"
          label="บัตร VIP กัญชา"
          title="บัตรกัญชา"
          points={points.cannabis}
          icon="/brand/v4/png/512/cannabis-pass.png"
          index={1}
        />
      </div>
    </section>
  );
}

const QtyStepper = memo(function QtyStepper({ id, qty, label }: { id: string; qty: number; label: string }) {
  const cart = useShopCart();
  return (
    <div className="stepper">
      <button type="button" aria-label={`ลด ${label}`} onClick={() => cart.remove(id)} id={`qty-minus-${id}`}>
        <Minus size={15} />
      </button>
      <span aria-live="polite">{qty}</span>
      <button type="button" aria-label={`เพิ่ม ${label}`} onClick={() => cart.add(id)} id={`qty-plus-${id}`}>
        <Plus size={15} />
      </button>
    </div>
  );
});

const ProductCard = memo(function ProductCard({
  item,
  altVariant,
  index,
}: {
  item: LiveMenuItem;
  altVariant?: LiveMenuItem;
  index: number;
}) {
  const cart = useShopCart();
  const [useAlt, setUseAlt] = useState(false);
  const activeItem = useAlt && altVariant ? altVariant : item;
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const pulseTimerRef = useRef<number | undefined>(undefined);
  const qty = cart.qty(activeItem.id);
  const hot = item.id === "red" || item.id === "superboof";
  const isTopHot = Boolean(item.hotRank && item.hotRank <= 3 && activeItem.inStock);
  const isSuperboof3g = activeItem.id === "superboof";

  const tagLabel = !activeItem.inStock
    ? "หมดชั่วคราว"
    : isTopHot
      ? item.hotRank === 1
        ? "TOP #1 ขายดี"
        : item.soldCount && item.soldCount >= 3
          ? `ขายดี · ออก ${item.soldCount}`
          : "TOP ขายดี"
      : isSuperboof3g
        ? "แพ็กคุ้ม 3G"
        : activeItem.tag;

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const handleAdd = () => {
    if (!activeItem.inStock) return;
    setBurstKey((k) => k + 1);
    setPulsing(true);
    if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulsing(false), 220);
    cart.add(activeItem.id);
  };

  const kindLabel =
    activeItem.cat === "bottle"
      ? "น้ำสมุนไพร · 1L"
      : activeItem.cat === "smoke"
        ? "บุหรี่ซอง"
        : activeItem.cat === "addon"
          ? "มิกเซอร์ & เสริม"
          : "ดอกกัญชา";

  return (
    <article
      data-cat={activeItem.cat}
      data-reveal=""
      className={`p-card transition-all duration-150 ${isTopHot ? "is-hot-card" : ""} ${!activeItem.inStock ? "opacity-65" : ""} ${
        pulsing ? "scale-[0.97] !border-amber-400 ring-4 ring-emerald-400/50" : ""
      }`}
      style={{ "--reveal-delay": `${(index % 4) * 65}ms` } as CSSProperties}
    >
      <span className="p-spotlight" aria-hidden="true" />
      <div className="p-media">
        <div className="p-media-badges">
          <span
            className={`p-tag ${hot || isTopHot ? "is-hot" : ""} ${!activeItem.inStock ? "is-out" : ""}`}
            aria-label={isTopHot ? "สินค้าขายดี" : undefined}
          >
            {tagLabel}
          </span>
          {isSuperboof3g && (
            <span className="p-gold-3g-badge" id="badge-superboof-3g">
              <Sparkles size={11} aria-hidden="true" />
              โปร 3G ร้อย
            </span>
          )}
        </div>
        <img
          src={activeItem.image}
          alt={activeItem.name}
          className="p-img"
          loading="lazy"
          decoding="async"
          width={768}
          height={768}
        />
      </div>
      <div className="p-body">
        <div className="flex items-center justify-between gap-2">
          <p className="p-kind">{kindLabel}</p>
          {activeItem.stockQty !== undefined && activeItem.inStock && (
            <span className={`p-stock ${activeItem.stockQty <= (activeItem.stockLow ?? 5) ? "is-low" : ""}`}>
              <i aria-hidden />
              {activeItem.stockQty <= (activeItem.stockLow ?? 5) ? `เหลือ ${activeItem.stockQty} ชิ้น` : "พร้อมส่ง"}
            </span>
          )}
        </div>
        <h3 className="p-name">{altVariant ? "ซุปเปอร์บูฟ (Superboof)" : activeItem.name}</h3>
        {altVariant ? (
          <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/40 p-0.5">
            <button
              type="button"
              onClick={() => setUseAlt(false)}
              className={`min-h-[30px] rounded-lg px-2 text-[11px] font-extrabold transition ${
                !useAlt
                  ? "bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 shadow-xs"
                  : "text-white/70 hover:text-white"
              }`}
            >
              โปร 3G · ฿{item.price}
            </button>
            <button
              type="button"
              onClick={() => setUseAlt(true)}
              className={`min-h-[30px] rounded-lg px-2 text-[11px] font-extrabold transition ${
                useAlt
                  ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-zinc-950 shadow-xs"
                  : "text-white/70 hover:text-white"
              }`}
            >
              1G · ฿{altVariant.price}
            </button>
          </div>
        ) : (
          <p className="p-note">{activeItem.note}</p>
        )}
        <div className="p-foot relative">
          <span className="inline-flex items-center rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-yellow-400/12 to-emerald-500/15 px-2.5 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <BrandPrice amount={activeItem.price} size="md" />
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
            {!activeItem.inStock ? (
              <span className="inline-flex min-h-11 items-center rounded-full bg-bg/70 px-3 text-xs font-semibold text-muted ring-1 ring-line">
                หมด
              </span>
            ) : qty > 0 ? (
              <QtyStepper id={activeItem.id} qty={qty} label={activeItem.name} />
            ) : (
              <button
                type="button"
                className="add-btn"
                aria-label={`เพิ่ม ${activeItem.name} ลงตะกร้า`}
                onClick={handleAdd}
                id={`add-${activeItem.id}`}
              >
                <span className="sr-only">เพิ่ม</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});

const ComboMenuCard = memo(function ComboMenuCard({ index, existingCount }: { index: number; existingCount: number }) {
  const cart = useShopCart();
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const qty = cart.qty(COMBO.id);

  const spanSm = existingCount % 2 === 0 ? 2 : 1;
  const spanMd = existingCount % 3 === 0 ? 3 : 3 - (existingCount % 3);
  const spanLg = existingCount % 4 === 0 ? 4 : 4 - (existingCount % 4);

  const handleAdd = () => {
    setBurstKey((k) => k + 1);
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 220);
    cart.add(COMBO.id);
  };

  return (
    <article
      id="menu-combo-150"
      data-cat="combo"
      data-reveal=""
      data-wide-sm={spanSm >= 2 ? "true" : "false"}
      data-wide-md={spanMd >= 2 ? "true" : "false"}
      data-wide-lg={spanLg >= 2 ? "true" : "false"}
      className={`p-card p-combo-card is-hot-card transition-all duration-150 ${
        pulsing ? "scale-[0.985] !border-amber-400 ring-4 ring-emerald-400/50" : ""
      }`}
      style={
        {
          "--reveal-delay": `${(index % 4) * 65}ms`,
          "--span-sm": spanSm,
          "--span-md": spanMd,
          "--span-lg": spanLg,
        } as CSSProperties
      }
    >
      <span className="p-spotlight" aria-hidden="true" />
      <div className="p-media p-combo-media">
        <div className="p-media-badges">
          <span className="p-tag is-hot">ส่งฟรีทันที</span>
          <span className="p-gold-3g-badge">
            <Sparkles size={11} aria-hidden="true" />
            คุ้มสุดคืนนี้
          </span>
        </div>
        <div className="p-combo-pair">
          <img
            src="/brand/menu-v2/kratom-red.webp"
            alt="น้ำกระท่อมสูตรแดง 1 ลิตร"
            className="p-img"
            loading="lazy"
            width={768}
            height={768}
          />
          <img
            src="/brand/menu-v2/cannabis-superboof.webp"
            alt="ดอกซุปเปอร์บูฟคัดเกรด"
            className="p-img"
            loading="lazy"
            width={768}
            height={768}
          />
        </div>
        <span className="p-combo-plus" aria-hidden="true">
          <Plus size={16} />
        </span>
      </div>
      <div className="p-body p-combo-body">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="p-kind">Midnight Combo · 1L + Flower</p>
          <span className="p-stock">
            <i aria-hidden />
            ส่งฟรีทันที
          </span>
        </div>
        <h3 className="p-name">ชุดคอมโบ ฿{COMBO.price} ส่งฟรี</h3>
        <p className="p-note">
          น้ำสมุนไพร 1 ลิตร + ดอกคัดเกรด เลือกสูตรที่ชอบได้ ทักแชทแจ้งหลังสั่ง ส่งฟรีบางเมือง–ปากน้ำ
        </p>
        <div className="p-foot relative">
          <span className="inline-flex items-center rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/15 via-yellow-400/12 to-emerald-500/15 px-2.5 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <BrandPrice amount={COMBO.price} size="md" />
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
            {qty > 0 ? (
              <QtyStepper id={COMBO.id} qty={qty} label={COMBO.name} />
            ) : (
              <button
                type="button"
                className="add-btn"
                aria-label={`เพิ่ม ${COMBO.name} ลงตะกร้า`}
                onClick={handleAdd}
                id="add-combo-150-card"
              >
                <span className="sr-only">เพิ่ม</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});

function PassCard({
  to,
  skin,
  label,
  title,
  points,
  icon,
  index = 0,
}: {
  to: "/card" | "/cannabis-card";
  skin: string;
  label: string;
  title: string;
  points: number;
  icon: string;
  index?: number;
}) {
  const { ref, handlers } = useHoloTilt<HTMLAnchorElement>(9);

  return (
    <Link
      ref={ref}
      to={to}
      className={`pass ${skin} holo-tilt-card`}
      id={`pass-${to.slice(1)}`}
      data-reveal=""
      style={{ "--reveal-delay": `${index * 90}ms` } as CSSProperties}
      {...handlers}
    >
      <span className="holo-foil" aria-hidden="true" />
      <span className="holo-glare" aria-hidden="true" />
      <img src={icon} alt="" className="pass-icon" width={512} height={512} loading="lazy" decoding="async" />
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
