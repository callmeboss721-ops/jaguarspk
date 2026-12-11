import { lazy, memo, Suspense, useEffect, useRef, useState, type CSSProperties, type PointerEventHandler } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { COMBO, FREE_SHIP, LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShopCart, useShopMenu, type CartLine, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { getBackofficeHref, getConfiguredBackofficeHost, isBackofficeHost, isMemberCardHost } from "@/lib/domain-mode";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { CleanWordmark } from "@/components/ui/badge-icon";
import { BrandDisplay, BrandEyebrow, BrandPrice } from "@/components/ui/brand-typography";
import { MenuSubcatChips } from "@/components/menu-subcat-chips";
import { filterItemsBySubcat, subcatChipsForCat, validSubcatSelection } from "@/lib/menu-subcats";
import { useMenuSubcats } from "@/lib/menu-subcats-store";

const TeslaMarketingShowcase = lazy(() =>
  import("@/components/tesla-marketing-showcase").then((m) => ({ default: m.TeslaMarketingShowcase })),
);
const StoreLocator = lazy(() =>
  import("@/components/store-locator").then((m) => ({ default: m.StoreLocator })),
);

const SHOP_LOCATION = {
  title: "JAGUAR SPK · ซอยบุญศิริ 6 สมุทรปราการ",
  address1: "ซอยบุญศิริ 6 ต.บางเมือง อ.เมืองสมุทรปราการ",
  lat: 13.6064,
  lng: 100.6067,
};

const STORE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "Store"],
  "@id": "https://jaguarspk.vercel.app/#store",
  name: "JAGUAR SPK น้ำกระท่อม สมุทรปราการ",
  alternateName: ["JAGUAR SPK", "JSPK", "จาร์ กัวร์ เอสพีเค"],
  slogan: "BREAK ALL LIMIT · อร่อยถึงที่ พรีเมี่ยมทุกหยด",
  description:
    "ร้านน้ำกระท่อมแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ เปิดบริการตลอด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ ส่งไวถึงหน้าบ้าน ครบ 150 บาท หรือ 3 ขวดขึ้นไปส่งฟรี (สำหรับผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไปเท่านั้น)",
  url: "https://jaguarspk.vercel.app/",
  image: "https://jaguarspk.vercel.app/og.jpg",
  logo: "https://jaguarspk.vercel.app/icons/icon-512.png",
  telephone: "+66996125914",
  priceRange: "฿",
  currenciesAccepted: "THB",
  paymentAccepted: "Cash, PromptPay, Bank Transfer",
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
  areaServed: [
    { "@type": "City", "name": "สมุทรปราการ" },
    { "@type": "AdministrativeArea", "name": "อำเภอเมืองสมุทรปราการ" },
    { "@type": "Place", "name": "ปากน้ำ" },
    { "@type": "Place", "name": "บางเมือง" },
    { "@type": "Place", "name": "ซอยบุญศิริ 6" },
  ],
  address: {
    "@type": "PostalAddress",
    streetAddress: "97/56 ซอยบุญศิริ 6 ต.บางเมือง",
    addressLocality: "อำเภอเมืองสมุทรปราการ",
    addressRegion: "สมุทรปราการ",
    postalCode: "10270",
    addressCountry: "TH",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 13.6100137,
    longitude: 100.6007439,
  },
  hasMap: "https://www.google.com/maps/place/?q=place_id:ChIJDxvJJHuh4jARidTbyNYu1S0",
  sameAs: ["https://line.me/R/ti/p/@880beqva"],
}).replace(/</g, "\\u003c");

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "JAGUAR SPK · ร้านน้ำกระท่อม สมุทรปราการ ปากน้ำ-บางเมือง ส่งดึก 24 ชม." },
      {
        name: "description",
        content:
          "ร้านน้ำกระท่อมแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ ส่งไวถึงหน้าบ้าน ครบ 150 บาท หรือ 3 ขวดขึ้นไปส่งฟรี (20+ เท่านั้น)",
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
  { id: "bottle", label: "น้ำสมุนไพร", sub: "แช่เย็นจัด 1L", icon: "/brand/menu-icons/png_128/01-kratom-red-1l.png" },
  { id: "flower", label: "ดอกกัญชา", sub: "คัดเกรดพรีเมียม", icon: "/brand/menu-icons/png_128/10-topshelf-flower-bud.png" },
  { id: "smoke", label: "บุหรี่", sub: "ซองพร้อมส่ง", icon: "/icons/3d/smk-vess-red.webp" },
  { id: "addon", label: "มิกเซอร์", sub: "น้ำตาลสดแท้แช่เย็น", icon: "/icons/3d/raw-syrup.webp" },
];

function Home() {
  const navigate = useNavigate();
  const [hostRedirectLabel, setHostRedirectLabel] = useState<string | null>(null);

  useEffect(() => {
    if (isBackofficeHost()) {
      setHostRedirectLabel("กำลังเข้าสู่ระบบหลังบ้าน...");
      void navigate({ to: "/staff", replace: true });
      return;
    }
    if (isMemberCardHost()) {
      setHostRedirectLabel("กำลังเปิดหน้าบัตรสะสมแต้ม...");
      void navigate({ to: "/card", replace: true });
    }
  }, [navigate]);

  const { menu, findLiveProduct } = useShopMenu();
  const cart = useShopCart();
  const [filter, setFilter] = useState<Filter>("all");
  const subcatSnap = useMenuSubcats();
  const [subcatSel, setSubcatSel] = useState("all");
  const [comboFormula, setComboFormula] = useState<"สูตรแดง" | "สูตรเงิน" | "สูตรไก่">("สูตรแดง");
  const [comboFlower, setComboFlower] = useState<"Superboof" | "Mochi" | "King Cream" | "Trim">("Superboof");
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const segRef = useRef<HTMLDivElement>(null);
  const filterMountedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const spotRafRef = useRef<number | null>(null);
  const spotCoordsRef = useRef<{ x: number; y: number }>({ x: -999, y: -999 });

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (els.length === 0) return;
    if (typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.05 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [filter, subcatSel]);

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

  if (hostRedirectLabel) {
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-muted">
        {hostRedirectLabel}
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
  const isCatFilter = filter !== "all" && filter !== "hot";
  const subcatChips = isCatFilter ? subcatChipsForCat(dedupedMenu, filter, subcatSnap) : [];
  const activeSubcat = isCatFilter ? validSubcatSelection(subcatSel, filter, subcatSnap) : "all";
  const visible =
    filter === "hot"
      ? hotItems
      : filterItemsBySubcat(
          dedupedMenu.filter((item) => filter === "all" || item.cat === filter),
          activeSubcat,
          subcatSnap,
        );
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

  const activeSpotCardRef = useRef<HTMLElement | null>(null);

  const handleGridPointerMove: PointerEventHandler<HTMLDivElement> = (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const hoveredCard = (e.target as HTMLElement | null)?.closest<HTMLElement>(".p-card") ?? null;
    if (activeSpotCardRef.current && activeSpotCardRef.current !== hoveredCard) {
      activeSpotCardRef.current.style.setProperty("--spot-o", "0");
    }
    activeSpotCardRef.current = hoveredCard;
    if (!hoveredCard) return;

    spotCoordsRef.current = { x: e.clientX, y: e.clientY };
    if (spotRafRef.current !== null) return;
    spotRafRef.current = window.requestAnimationFrame(() => {
      spotRafRef.current = null;
      const card = activeSpotCardRef.current;
      if (!card) return;
      const { x, y } = spotCoordsRef.current;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--spot-x", `${(x - rect.left).toFixed(1)}px`);
      card.style.setProperty("--spot-y", `${(y - rect.top).toFixed(1)}px`);
      card.style.setProperty("--spot-o", "1");
    });
  };

  const handleGridPointerLeave = () => {
    if (spotRafRef.current !== null) {
      window.cancelAnimationFrame(spotRafRef.current);
      spotRafRef.current = null;
    }
    if (activeSpotCardRef.current) {
      activeSpotCardRef.current.style.setProperty("--spot-o", "0");
      activeSpotCardRef.current = null;
    }
  };

  return (
    <>
      {/* ── Hero ── */}
      <section className="hero-street" aria-labelledby="hero-title">
        <img
          src="/brand/fx/03_brand_fx_webp/fx-03-gold-neon-bokeh-dust.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={408}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute right-2 top-6 z-0 w-56 select-none object-contain opacity-35 mix-blend-screen"
        />
        <img
          src="/brand/fx/03_brand_fx_webp/fx-04-laser-horizon-flare.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={405}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-x-0 -bottom-3 z-0 mx-auto h-10 w-full max-w-3xl select-none object-contain opacity-65 mix-blend-screen"
        />
        <div className="wrap hero-grid relative z-10">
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
              pose="celebrate"
              eager
              autoWink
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

            <div
              id="hero-status-pill"
              className="rise rise-3 mt-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-[#5cf29f]/40 bg-gradient-to-b from-[#112d21]/95 to-[#07150f]/95 px-3.5 py-1.5 text-xs font-semibold text-[#d7ffe7] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_8px_20px_rgba(0,0,0,0.45)]"
            >
              <span className="inline-block size-2 rounded-full bg-[#A6FF00] shadow-[0_0_8px_#A6FF00]" aria-hidden />
              <span>เปิด 24 ชม. · ถึงใน ~30 นาที · ครบ ฿{FREE_SHIP} ส่งฟรี</span>
            </div>
            <div>
              <Link
                to="/track"
                className="jg-glass-pill rise rise-3 mt-2.5 inline-flex min-h-9 items-center gap-2 rounded-full border border-white/15 bg-black/60 px-3.5 py-1 text-xs font-semibold text-[#FFF0A8] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#D4AF37]/55 hover:bg-black/75"
                id="hero-track-link"
              >
                <Package size={14} className="shrink-0 text-gold" />
                <span>สั่งแล้ว? ติดตามสถานะออเดอร์</span>
                <ArrowRight size={13} className="shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        {/* ── Slim Promo & AI Concierge Bar ── */}
        <Suspense fallback={null}>
          <TeslaMarketingShowcase />
        </Suspense>

        {/* ── Menu ── */}
        <section id="menu" className="section wall wall-menu !mt-5" aria-labelledby="menu-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <BrandEyebrow>ส่งไว 30 นาที · ครบ ฿{FREE_SHIP} ส่งฟรี · {STAMP_GOAL} แถม 1</BrandEyebrow>
              <BrandDisplay as="h2" id="menu-title" className="mt-1 text-2xl sm:text-3xl">
                เมนูพร้อมส่งคืนนี้
              </BrandDisplay>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-md">
                <img
                  src="/brand/master-2026/02_mascots_and_props/prop-ice-herbal-leaves-splash.webp"
                  alt=""
                  aria-hidden="true"
                  width={640}
                  height={421}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none h-5 w-auto select-none object-contain"
                />
                ต้มสด · แช่เย็นเจี๊ยบ
              </span>
              <p className="pb-0.5 font-mono text-xs font-semibold text-muted">{displayCount} รายการ</p>
            </div>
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
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/12 bg-[#0b1811] px-3.5 py-2.5 text-white"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-amber-300">
                    สั่งซ้ำบิลเดิม · {totalUnits} ชิ้น
                  </p>
                  <p className="truncate text-xs text-emerald-100/85">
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
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-amber-400 px-3.5 text-xs font-bold text-zinc-950 transition active:scale-95"
                  id="home-reorder-btn"
                >
                  <RotateCcw size={13} /> สั่งซ้ำ
                </button>
              </div>
            );
          })()}

          {/* Clean Minimalist Filter Pills */}
          <div className="seg-wrap mt-3.5 mb-3">
            <div ref={segRef} className="seg" role="tablist" aria-label="กรองเมนู">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  data-cat={f.id}
                  aria-selected={filter === f.id}
                  onClick={() => {
                    setFilter(f.id);
                    setSubcatSel("all");
                  }}
                  id={`filter-${f.id}`}
                  className="inline-flex items-center gap-1.5"
                >
                  <img
                    src={f.icon}
                    alt=""
                    width={20}
                    height={20}
                    loading={hydrated ? "eager" : "lazy"}
                    decoding="async"
                    className="size-5 shrink-0 object-contain"
                  />
                  <span>{f.label}</span>
                  <span className="seg-count">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          </div>

          {isCatFilter && subcatChips.length > 0 && (
            <MenuSubcatChips
              chips={subcatChips}
              selected={activeSubcat}
              onSelect={setSubcatSel}
              totalCount={counts[filter]}
              idPrefix={`home-subcat-${filter}`}
              ariaLabel="กรองหมวดย่อย"
              className="-mt-1 mb-3"
            />
          )}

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
                key={`${filter}-${activeSubcat}-${item.id}`}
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
            <div className="combo-media overflow-hidden">
              <img src="/brand/menu-v2/kratom-red.webp" alt="น้ำกระท่อมสูตรแดง 1 ลิตร" width={768} height={768} loading="lazy" decoding="async" />
              <img src="/brand/menu-v2/cannabis-superboof.webp" alt="ดอกซุปเปอร์บูฟ 3 กรัม" width={768} height={768} loading="lazy" decoding="async" />
              <img
                src="/brand/fx/03_brand_fx_webp/fx-05-chilled-frost-mist.webp"
                alt=""
                aria-hidden="true"
                width={720}
                height={371}
                loading="lazy"
                decoding="async"
                className="pointer-events-none !h-24 !w-full absolute inset-x-0 bottom-0 z-[1] select-none !object-cover opacity-40 mix-blend-screen"
              />
              <span className="combo-plus" aria-hidden>
                <Plus size={20} />
              </span>
            </div>
            <div className="relative p-5 md:p-8 md:pl-2">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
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
                  <div className="min-w-0">
                    <BrandEyebrow tone="gold">ชุดคอมโบส่งดึก</BrandEyebrow>
                    <BrandDisplay as="h2" id="combo-title" gradient="gold" className="mt-0.5 text-3xl sm:text-4xl">
                      ชุดคอมโบ ฿{COMBO.price}
                    </BrandDisplay>
                  </div>
                </div>
                <img
                  src="/brand/mascot/3063.png"
                  alt="มาสคอตเสือ JAGUAR SPK ชูขวดขยิบตา"
                  width={900}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none size-16 shrink-0 select-none object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.65)] sm:size-24"
                />
              </div>
              <p className="lede mt-2">
                ครบยอดส่งฟรีในกดเดียว — เลือกสูตรน้ำและดอกที่ชอบได้ทันที
              </p>
              <div className="mt-3 space-y-2" id="combo-options">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-amber-200/90">สูตรน้ำ:</span>
                  {(["สูตรแดง", "สูตรเงิน", "สูตรไก่"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setComboFormula(f)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        comboFormula === f
                          ? "border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                          : "border-white/15 bg-black/45 text-white/80 hover:border-white/30"
                      }`}
                    >
                      {f.replace("สูตร", "")}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-amber-200/90">ดอก:</span>
                  {(["Superboof", "Mochi", "King Cream", "Trim"] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => setComboFlower(fl)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        comboFlower === fl
                          ? "border-[#FFC400] bg-[#FFC400] text-[#050816]"
                          : "border-white/15 bg-black/45 text-white/80 hover:border-white/30"
                      }`}
                    >
                      {fl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {comboQty > 0 ? (
                  <QtyStepper id={COMBO.id} qty={comboQty} label={COMBO.name} />
                ) : (
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => {
                      try {
                        localStorage.setItem("jg-combo-choice", `${comboFormula} + ${comboFlower}`);
                      } catch {
                        /* ignore */
                      }
                      cart.add(COMBO.id);
                    }}
                    id="combo-add"
                  >
                    <Plus size={18} /> ใส่ตะกร้า
                  </button>
                )}
                <a
                  href={`https://line.me/R/oaMessage/@880beqva/?${encodeURIComponent(
                    `สั่งชุดคอมโบ ฿${COMBO.price} (${comboFormula} + ดอก ${comboFlower}) ส่งฟรีครับ`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary h-10 px-4 text-xs"
                  id="combo-line-direct"
                >
                  <MessageCircle size={15} /> สั่งเข้า LINE {LINE_ID}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ── */}
        <section className="section" aria-labelledby="how-title">
          <div className="panel rider">
            <div className="rider-art">
              <img
                src="/brand/fx/03_brand_fx_webp/fx-02-emerald-gold-aura-ring.webp"
                alt=""
                aria-hidden="true"
                width={720}
                height={657}
                loading="lazy"
                decoding="async"
                className="jg-rider-aura select-none"
              />
              <img
                src="/brand/master-2026/02_mascots_and_props/mascot-delivery-scooter.webp"
                alt="มาสคอตเสือจากัวร์ขี่มอเตอร์ไซค์ส่งของตอนกลางคืน"
                loading="lazy"
                decoding="async"
                width={731}
                height={760}
                className="jg-rider-scooter pointer-events-none select-none"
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
        <Suspense fallback={null}>
          <StoreLocator />
        </Suspense>

        {/* ── Footer ── */}
        <footer className="section pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <CleanWordmark showAvatar showCrown />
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
      <div className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden">
        <img
          src="/brand/fx/03_brand_fx_webp/fx-08-aurora-silk-ribbon.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={425}
          loading="lazy"
          decoding="async"
          className="absolute -top-6 right-0 w-72 select-none object-contain opacity-35 mix-blend-screen"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-2">
            <img
              src="/brand/master-2026/02_mascots_and_props/prop-neothai-kranok-divider.webp"
              alt=""
              aria-hidden="true"
              width={720}
              height={250}
              loading="lazy"
              decoding="async"
              className="pointer-events-none h-6 w-auto select-none object-contain opacity-90 sm:h-7"
            />
            <img
              src="/brand/master-2026/02_mascots_and_props/prop-crown-24k-gold.webp"
              alt=""
              aria-hidden="true"
              width={360}
              height={244}
              loading="lazy"
              decoding="async"
              className="pointer-events-none h-6 w-auto select-none object-contain drop-shadow-[0_2px_6px_rgba(255,196,0,0.4)] sm:h-7"
            />
          </div>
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
            น้ำ 1 ขวด = 1 แต้ม · กัญชา 1 ถุง (ทุกพันธุ์) = 1 แต้ม · ครบ {STAMP_GOAL} แต้มรับฟรี 1 · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานเป็นคนปั๊มให้ตอนรับของ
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
  return (
    <Link
      to={to}
      className={`pass ${skin} holo-tilt-card jg-fx-holo-card transition-transform duration-200 hover:-translate-y-0.5`}
      id={`pass-${to.slice(1)}`}
      data-reveal=""
      style={{ "--reveal-delay": `${index * 90}ms` } as CSSProperties}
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
