import { lazy, memo, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Clock3, LogIn, MapPin, MessageCircle, Minus, Package, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { LINE_ID, LINE_URL, MAPS_URL, STAMP_GOAL, type MenuCat } from "@/lib/catalog";
import { useShopCart, useShopMenu, type CartLine, type LiveMenuItem } from "@/lib/loyalty";
import { useMyCard } from "@/lib/use-my-card";
import { getBackofficeHref, getConfiguredBackofficeHost, isBackofficeHost, isMemberCardHost } from "@/lib/domain-mode";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { CleanWordmark, GreenYellowChips } from "@/components/ui/badge-icon";
import { BrandDisplay, BrandEyebrow } from "@/components/ui/brand-typography";
import { MenuSubcatChips } from "@/components/menu-subcat-chips";
import { filterItemsBySubcat, subcatChipsForCat, validSubcatSelection } from "@/lib/menu-subcats";
import { useMenuSubcats } from "@/lib/menu-subcats-store";
import { BRAND_ASSETS, getModernProductIcon } from "@/lib/brand-assets";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
import { isItemVisibleOnStorefront } from "@/lib/storefront-visibility";
import { STORE_ADDRESS } from "@/lib/store-info";

const StoreLocator = lazy(() =>
  import("@/components/store-locator").then((m) => ({ default: m.StoreLocator })),
);

function ViewportLazySection({
  children,
  minHeight = 280,
  rootMargin = "360px",
}: {
  children: ReactNode;
  minHeight?: number;
  rootMargin?: string;
}) {
  const [visible, setVisible] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  if (visible) {
    return <Suspense fallback={null}>{children}</Suspense>;
  }
  return <div ref={hostRef} style={{ minHeight }} aria-hidden="true" />;
}

const STORE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": ["LocalBusiness", "Store"],
  "@id": "https://jaguarspk.vercel.app/#store",
  name: "JAGUAR SPK น้ำสมุนไพร สมุทรปราการ",
  alternateName: ["JAGUAR SPK", "JSPK", "จาร์ กัวร์ เอสพีเค"],
  slogan: "BREAK ALL LIMIT · สดชื่นเต็มร้อย พรีเมี่ยมทุกหยด",
  description:
    "ร้านน้ำสมุนไพรแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ และโปรเขียว-เหลือง เปิดบริการหน้าร้านตลอด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ รับชำระเงินสดและโอนสแกน QR (สำหรับผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไปเท่านั้น)",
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
    streetAddress: STORE_ADDRESS.streetAddress,
    addressLocality: STORE_ADDRESS.addressLocality,
    addressRegion: STORE_ADDRESS.addressRegion,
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
      { title: "JAGUAR SPK · หน้าร้านสมุทรปราการ ซอยบุญศิริ 6 เปิด 24 ชม." },
      {
        name: "description",
        content:
          "หน้าร้านน้ำสมุนไพรแช่เย็น 1 ลิตร สูตรแดง สูตรเงิน สูตรไก่ และโปรเขียว-เหลือง เปิด 24 ชม. ซอยบุญศิริ 6 สมุทรปราการ รับเงินสดและเงินโอน (20+ เท่านั้น)",
      },
    ],
    links: [{ rel: "canonical", href: "https://jaguarspk.vercel.app/" }],
    scripts: [{ type: "application/ld+json", children: STORE_JSON_LD }],
  }),
  component: Home,
});

type PublicMenuCat = Exclude<MenuCat, "flower" | "smoke">;
type Filter = "all" | "hot" | PublicMenuCat;


const FILTERS: { id: Filter; label: string; sub: string; icon: string; gy?: boolean }[] = [
  { id: "all", label: "ทั้งหมด", sub: "เมนูครบหน้าร้าน", icon: BRAND_ASSETS.vip.badge_vip },
  { id: "hot", label: "ขายดีอันดับ 1", sub: "ยอดนิยมประจำร้าน", icon: BRAND_ASSETS.decor_front.badge_hex },
  { id: "bottle", label: "น้ำสมุนไพร", sub: "แช่เย็นจัด 1L", icon: BRAND_ASSETS.products_modern.kratom_red_1l },
  { id: "promo_gy", label: "โปรเขียว-เหลือง", sub: "แคปซูล · ฟาเทค · เซต", icon: BRAND_ASSETS.products_modern.pro_green_yellow, gy: true },
  { id: "addon", label: "มิกเซอร์", sub: "น้ำตาลสดแท้แช่เย็น", icon: BRAND_ASSETS.extra_ops.sugar_sweetener },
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

  const { menu, visibility, findLiveProduct } = useShopMenu();
  const cart = useShopCart();
  const [filter, setFilter] = useState<Filter>("all");
  const subcatSnap = useMenuSubcats();
  const [subcatSel, setSubcatSel] = useState("all");
  const [lastCart, setLastCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const segRef = useRef<HTMLDivElement>(null);
  const filterMountedRef = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);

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
  }, [filter, subcatSel, visibility]);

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

  // Reset active filter if staff hid that category from storefront
  useEffect(() => {
    if (filter !== "all" && filter !== "hot" && visibility.hiddenCategories.includes(filter)) {
      setFilter("all");
    }
  }, [filter, visibility.hiddenCategories]);

  if (hostRedirectLabel) {
    return (
      <div className="grid min-h-[70vh] place-items-center text-sm text-muted">
        {hostRedirectLabel}
      </div>
    );
  }
  const storefrontMenu = menu.filter((m) => isItemVisibleOnStorefront(m, visibility));
  const visibleFilters = FILTERS.filter(
    (f) => f.id === "all" || f.id === "hot" || !visibility.hiddenCategories.includes(f.id),
  );
  const hotItems = storefrontMenu
    .filter((m) => Boolean(m.hotRank && m.hotRank <= 4 && m.inStock))
    .sort((a, b) => (a.hotRank ?? 99) - (b.hotRank ?? 99));
  const isCatFilter = filter !== "all" && filter !== "hot";
  const subcatChips = isCatFilter ? subcatChipsForCat(storefrontMenu, filter, subcatSnap) : [];
  const activeSubcat = isCatFilter ? validSubcatSelection(subcatSel, filter, subcatSnap) : "all";
  const visible =
    filter === "hot"
      ? hotItems
      : filterItemsBySubcat(
          storefrontMenu.filter((item) => filter === "all" || item.cat === filter),
          activeSubcat,
          subcatSnap,
        );
  const displayCount = visible.length;
  const counts: Record<Filter, number> = {
    all: storefrontMenu.length,
    hot: hotItems.length,
    bottle: storefrontMenu.filter((m) => m.cat === "bottle").length,
    promo_gy: storefrontMenu.filter((m) => m.cat === "promo_gy").length,
    addon: storefrontMenu.filter((m) => m.cat === "addon").length,
  };

  return (
    <>
      {/* ── Hero ── */}
      <section className="hero-street relative overflow-hidden" aria-labelledby="hero-title">
        <img
          src={BRAND_ASSETS.backgrounds.front_agegate_mobile}
          alt=""
          aria-hidden="true"
          width={1024}
          height={576}
          fetchPriority="high"
          decoding="async"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover opacity-85"
        />
        {/* Subtle icicle corner accents */}
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={120}
          height={120}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-14 left-0 z-[2] size-18 select-none object-contain opacity-65 sm:size-24"
        />
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={120}
          height={120}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-14 right-0 z-[2] size-18 -scale-x-100 select-none object-contain opacity-65 sm:size-24"
        />
        {/* Floating 24H Cyber Badge top-right */}
        <img
          src={BRAND_ASSETS.decor_front.badge_24h}
          alt="เปิดบริการหน้าร้าน 24 ชม."
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute top-16 right-3 z-20 size-16 select-none object-contain sm:top-18 sm:right-6 sm:size-20"
        />
        <img
          src={BRAND_ASSETS.decor_front.crown_banner}
          alt=""
          aria-hidden="true"
          width={1024}
          height={106}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-x-0 top-[4.25rem] z-[2] mx-auto hidden h-7 w-auto max-w-[92vw] select-none object-contain opacity-95 sm:block"
        />
        <div className="wrap hero-grid relative z-10">
          <div className="hero-art">
            <img
              src="/brand/logo-hd-2026/logo-clean-2026.webp"
              alt="JAGUAR SPK · สมุทรปราการ · ซอยบุญศิริ 6"
              className="hero-logo"
              width={678}
              height={255}
              fetchPriority="high"
              decoding="async"
            />
            <JaguarMascot
              className="hero-mascot"
              pose="celebrate"
              eager
              autoWink
              tapLine="แช่เย็นเจี๊ยบ พร้อมรับที่หน้าร้าน!"
            />
            <img
              src={BRAND_ASSETS.decor_front.ice_splash}
              alt=""
              aria-hidden="true"
              width={180}
              height={180}
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute right-1 -bottom-2 z-10 size-24 select-none object-contain opacity-95 sm:size-28"
            />
            <span className="bubble">แวะรับหน้าร้าน 24 ชม.!</span>
          </div>

          <div>
            <div className="rise inline-flex flex-wrap items-center gap-2">
              <p className="eyebrow">หน้าร้านเปิด 24 ชม. · ซอยบุญศิริ 6 สมุทรปราการ</p>
            </div>
            <h1 id="hero-title" className="street-title rise rise-1 mt-3">
              <span className="tilt">ต้มสด</span> <span className="hl">เย็นเจี๊ยบ</span>
              <br />
              <span className="gold">แวะรับหน้าร้าน</span>
            </h1>
            <p className="lede rise rise-2 mt-4 max-w-md">
              น้ำสมุนไพรแช่เย็น 1 ลิตร และโปรเขียว-เหลือง เปิดบริการหน้าร้านซอยบุญศิริ 6 ตลอด 24 ชม. รับชำระเงินสดและโอนสแกน QR
            </p>
            <div className="rise rise-3 mt-6 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link to="/" hash="menu" className="jg-cyber-cta-primary !min-h-12 !px-6 !text-sm" id="hero-cta-menu">
                <span>เลือกเมนูหน้าร้าน</span> <ArrowRight size={18} />
              </Link>
            </div>

            <div
              id="hero-status-pill"
              className="rise rise-3 mt-5 inline-flex flex-wrap items-center gap-2 rounded-full border border-[#A6FF00]/30 bg-[#050816]/92 px-3.5 py-1.5 text-xs font-bold text-[#F4F9F5] shadow-sm"
            >
              <img
                src={BRAND_ASSETS.decor_front.badge_24h}
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="size-4 shrink-0 object-contain"
              />
              <span>เปิดบริการหน้าร้าน 24 ชม. · รับเงินสด &amp; เงินโอน QR · สะสม {STAMP_GOAL} แถม 1</span>
            </div>
            <div>
              <Link
                to="/track"
                className="jg-glass-pill rise rise-3 mt-2.5 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#A6FF00]/25 bg-[#0D1F10]/92 px-3.5 py-1 text-xs font-bold text-[#F4F9F5] shadow-xs transition hover:border-[#A6FF00]/55"
                id="hero-track-link"
              >
                <Package size={14} className="shrink-0 text-[#A6FF00]" />
                <span>จองคิวรับหน้าร้านแล้ว? ตรวจรหัสออเดอร์</span>
                <ArrowRight size={13} className="shrink-0" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        {visibility.showPromoBanner && (
          <section id="cyber-promo-carousel" aria-label="โปรโมชันพิเศษหน้าร้าน" className="mt-4">
            <div className="relative overflow-hidden rounded-2xl border border-[#A6FF00]/25 bg-[#050816] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)]">
              <div
                id="promo-slide-vip-10plus1"
                className="relative min-h-[188px] w-full bg-cover bg-right bg-no-repeat sm:min-h-[230px]"
                style={{ backgroundImage: `url(${BRAND_ASSETS.banners.vip_10plus1})` }}
              >
                <div className="flex min-h-[188px] w-[55%] max-w-[55%] flex-col justify-center py-4 pr-2 pl-4 sm:min-h-[230px] sm:py-6 sm:pl-7">
                  <span className="inline-flex w-fit items-center gap-1 rounded-full border border-[#A6FF00]/45 bg-[#050816]/85 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#A6FF00] uppercase">
                    VIP CLUB · 10 แถม 1
                  </span>
                  <h2 className="mt-1.5 font-display text-lg leading-tight font-black text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] sm:text-2xl md:text-3xl">
                    บัตร VIP สะสม {STAMP_GOAL} แถม 1
                  </h2>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-200 sm:text-xs">
                    น้ำสมุนไพร 1L ทุกขวดที่ร่วมรายการรับ 1 แต้มทันที แต้มไม่หายแม้เปลี่ยนเครื่อง
                  </p>
                  <div className="mt-3">
                    <Link
                      to="/card"
                      id="banner-vip-cta"
                      className="jg-cyber-cta-primary !min-h-9 !px-3.5 !text-xs sm:!min-h-10 sm:!px-5 sm:!text-sm"
                    >
                      <span>เปิดบัตร VIP 10+1</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── Menu (3D Dimensional JAGUAR SPK Showcase Banner + Live Grid) ── */}
        <section id="menu" className="section wall wall-menu !mt-5" aria-labelledby="menu-title">
          <div
            className="relative overflow-hidden rounded-3xl border border-[#A6FF00]/30 bg-[#07150C]/90 px-4 py-4 sm:px-6 sm:py-5"
            style={{
              boxShadow:
                "inset 0 1.5px 0 rgba(166,255,0,0.24), inset 0 -1px 0 rgba(0,0,0,0.45), 0 20px 44px -18px rgba(0,230,118,0.34)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-[62%] select-none overflow-hidden sm:w-[50%]"
            >
              <img
                src={BRAND_ASSETS.layouts_3d.front}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-right opacity-55 saturate-125"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, #07150C 0%, rgba(7,21,12,0.84) 38%, rgba(7,21,12,0.22) 80%, transparent 100%)",
                }}
              />
            </div>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00E676] via-[#A6FF00] to-[#FFC400]"
            />

            <div className="relative z-10 flex flex-wrap items-end justify-between gap-3">
              <div>
                <BrandEyebrow>รับที่หน้าร้าน ซอยบุญศิริ 6 · เงินสด &amp; โอน QR · {STAMP_GOAL} แถม 1</BrandEyebrow>
                <BrandDisplay as="h2" id="menu-title" className="mt-1 text-2xl sm:text-3xl">
                  เมนูหน้าร้านพร้อมหยิบวันนี้
                </BrandDisplay>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CyberLiveRadarGif label="LIVE 24 ชม." accent="#00E676" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A6FF00]/35 bg-[#0D1F10]/95 px-2.5 py-1 text-[11px] font-bold text-[#A6FF00] shadow-xs">
                  <img
                    src={BRAND_ASSETS.decor_front.ice_splash}
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none size-5 shrink-0 select-none object-contain"
                  />
                  ต้มสด · แช่เย็นเจี๊ยบ
                </span>
                <p className="rounded-full border border-[#FFC400]/35 bg-[#FFC400]/12 px-2.5 py-0.5 font-sans tabular-nums text-xs font-extrabold text-[#FFC400]">
                  {displayCount} รายการ
                </p>
              </div>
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
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#A6FF00]/25 bg-[#0D1F10]/95 px-3.5 py-2.5 text-[#F4F9F5] shadow-2xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-[#FFC400]">
                    สั่งซ้ำรายการเดิม · {totalUnits} ชิ้น
                  </p>
                  <p className="truncate text-xs font-semibold text-slate-300">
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
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#00A651] bg-[#A6FF00] px-3.5 text-xs font-black text-[#050816] transition active:scale-95"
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
              {visibleFilters.map((f) => (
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
                  {f.gy && <GreenYellowChips size="xs" />}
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

          <div ref={gridRef} className="p-grid mt-1">
            {visible.map((item, i) => (
              <ProductCard
                key={item.id}
                item={item}
                index={i}
              />
            ))}
          </div>
        </section>

        {/* ── How it works (Walk-In Storefront) ── */}
        {visibility.showHowItWorks && (
          <section className="section" aria-labelledby="how-title">
            <div className="panel rider">
              <div className="rider-art">
                <img
                  src="/brand/mascot/3062.webp"
                  alt="มาสคอตเสือจากัวร์ JAGUAR SPK ต้อนรับหน้าร้าน"
                  loading="lazy"
                  decoding="async"
                  width={900}
                  height={900}
                  className="jg-rider-scooter pointer-events-none select-none object-contain"
                />
              </div>
              <div className="p-5 md:p-8">
                <p className="eyebrow">แวะซื้อหน้าร้านซอยบุญศิริ 6</p>
                <h2 id="how-title" className="h-section mt-2">
                  รับของง่าย 3 ขั้นตอน
                </h2>
                <ol className="mt-5 grid gap-3">
                  {[
                    { n: "01", icon: "/icons/3d/krt-red.webp", t: "เลือกเมนูที่ชอบ", d: "ดูเมนูสดใหม่หรือกดจองคิวไว้ล่วงหน้า" },
                    { n: "02", icon: "/icons/3d/pro-cat-gy.webp", t: "แวะรับที่หน้าร้าน", d: "ซอยบุญศิริ 6 เปิดต้อนรับ 24 ชม. ทุกวัน" },
                    { n: "03", icon: "/icons/3d/fin-cashier.webp", t: "ชำระเงินสด หรือ โอน QR", d: "สะสมแต้ม 10 แถม 1 ทันทีทุกขวดที่ร่วมรายการ" },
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
        )}

        {/* ── Loyalty ── */}
        {visibility.showVipClub && <ClubSection />}

        {/* ── Store Locator & Map (Viewport-deferred so Google Maps SDK never blocks initial load) ── */}
        {visibility.showStoreMap && (
          <ViewportLazySection minHeight={320} rootMargin="360px">
            <StoreLocator />
          </ViewportLazySection>
        )}

        {/* ── Footer ── */}
        <footer className="section pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <CleanWordmark showAvatar showCrown />
            <p className="text-xs text-muted">หน้าร้านเปิด 24 ชม. · ซอยบุญศิริ 6 สมุทรปราการ</p>
          </div>
          <div className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
            <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-map">
              <MapPin size={16} className="text-gold" /> 97/56 ซอยบุญศิริ 6
            </a>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost justify-start" id="footer-line">
              <MessageCircle size={16} className="text-em-hi" /> LINE {LINE_ID}
            </a>
            <span className="btn btn-ghost justify-start">
              <Clock3 size={16} className="text-gold" /> เปิดหน้าร้าน 24 ชม. (เงินสด &amp; โอน QR)
            </span>
          </div>
          <p className="footer-legal mt-4">
            จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร
            ห้ามบริโภคในที่สาธารณะ ผลิตภัณฑ์จำหน่ายตามกฎหมายที่เกี่ยวข้องของประเทศไทย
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
  const points = my.card?.balances.kratom ?? 0;
  return (
    <section className="section wall wall-club" aria-labelledby="club-title">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center gap-2">
            <img
              src={BRAND_ASSETS.decor_front.crown_banner}
              alt=""
              aria-hidden="true"
              width={512}
              height={53}
              loading="lazy"
              decoding="async"
              className="pointer-events-none h-6 w-auto max-w-full select-none object-contain opacity-95 sm:h-7"
            />
            <img
              src={BRAND_ASSETS.vip.badge_vip}
              alt=""
              aria-hidden="true"
              width={40}
              height={40}
              loading="lazy"
              decoding="async"
              className="pointer-events-none size-7 shrink-0 select-none object-contain drop-shadow-[0_2px_8px_rgba(255,196,0,0.45)] sm:size-8"
            />
          </div>
          <BrandEyebrow>คลับสมาชิก VIP · JAGUAR SPK</BrandEyebrow>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5">
            <BrandDisplay as="h2" id="club-title" className="text-3xl sm:text-4xl">
              บัตรสะสมแต้ม
            </BrandDisplay>
            <p
              className="jg-glass-pill inline-flex shrink-0 items-center rounded-full border border-emerald-600/25 bg-white px-3 py-1 text-xs font-bold text-[#0A1F14] shadow-2xs"
              id="club-member"
              data-selectable="true"
            >
              {my.card ? `สมาชิก ${my.card.memberCode}` : my.signedOut ? "ยังไม่เป็นสมาชิก" : "····"}
            </p>
          </div>
          <p className="jg-glass-pill jg-glass-pill-multi mt-2.5 inline-block max-w-2xl rounded-2xl border border-emerald-600/20 bg-white/95 px-4 py-2 text-xs font-semibold leading-relaxed text-[#0A1F14] shadow-2xs sm:text-sm">
            น้ำสมุนไพร 1 ขวด = 1 แต้ม · ครบ {STAMP_GOAL} แต้มรับฟรี 1 · แต้มเก็บในบัญชี ใช้ได้ทุกเครื่อง พนักงานปั๊มให้ทันทีที่หน้าร้าน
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
      <div className="mt-5 grid gap-3">
        <PassCard
          to="/card"
          skin="pass-kratom"
          bgImage={BRAND_ASSETS.vip.vip_emerald}
          label="บัตร VIP น้ำสมุนไพร"
          title="บัตรน้ำสมุนไพร"
          points={points}
          icon={BRAND_ASSETS.vip.badge_vip}
          index={0}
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

const ProductCard = memo(function ProductCard({ item, index }: { item: LiveMenuItem; index: number }) {
  const cart = useShopCart();
  const [burstKey, setBurstKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const pulseTimerRef = useRef<number | undefined>(undefined);
  const qty = cart.qty(item.id);
  const hot = item.id === "red";
  const isTopHot = Boolean(item.hotRank && item.hotRank <= 3 && item.inStock);

  const tagLabel = !item.inStock
    ? "หมดชั่วคราว"
    : isTopHot
      ? item.hotRank === 1
        ? "TOP #1 ขายดี"
        : item.soldCount && item.soldCount >= 3
          ? `ขายดี · ออก ${item.soldCount}`
          : "TOP ขายดี"
      : item.tag;

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const handleAdd = () => {
    if (!item.inStock) return;
    setBurstKey((k) => k + 1);
    setPulsing(true);
    if (pulseTimerRef.current !== undefined) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setPulsing(false), 220);
    cart.add(item.id);
  };

  const kindLabel =
    item.cat === "bottle"
      ? "น้ำสมุนไพร · 1L"
      : item.cat === "promo_gy"
        ? "โปรเขียว-เหลือง"
        : "มิกเซอร์ & เสริม";

  const modernIcon = getModernProductIcon(item.id, item.cat);
  const showTop1Ribbon = Boolean((hot || isTopHot) && item.inStock);

  return (
    <article
      data-cat={item.cat}
      data-reveal=""
      className={`p-card transition-all duration-150 ${isTopHot ? "is-hot-card" : ""} ${!item.inStock ? "opacity-65" : ""} ${
        pulsing ? "scale-[0.97] !border-amber-400 ring-4 ring-emerald-400/50" : ""
      }`}
      style={{ "--reveal-delay": `${(index % 4) * 65}ms` } as CSSProperties}
    >
      <span className="p-spotlight" aria-hidden="true" />
      <div className="p-media relative">
        <div className="p-media-badges">
          {showTop1Ribbon ? (
            <span className="jg-cyber-top1-ribbon" aria-label="TOP 1 สินค้าขายดี">
              TOP 1
            </span>
          ) : (
            <span
              className={`p-tag inline-flex items-center gap-1 ${!item.inStock ? "is-out" : ""}`}
            >
              <span>{tagLabel}</span>
            </span>
          )}
          {item.cat === "promo_gy" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#A6FF00]/40 bg-[#050816]/90 px-2 py-0.5 text-[10px] font-black text-[#A6FF00] shadow-2xs">
              <img
                src={BRAND_ASSETS.products_modern.pro_green_yellow}
                alt=""
                aria-hidden="true"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="size-3.5 shrink-0 object-contain"
              />
              <GreenYellowChips size="xs" />
              <span>โปรคุ้ม</span>
            </span>
          )}
        </div>
        <img
          src={item.image}
          alt={item.name}
          className="p-img"
          loading="lazy"
          decoding="async"
          width={768}
          height={768}
        />
      </div>
      <div className="p-body">
        <div className="flex items-center justify-between gap-2">
          <p className="p-kind inline-flex items-center gap-1.5">
            <img
              src={modernIcon}
              alt=""
              aria-hidden="true"
              width={18}
              height={18}
              loading="lazy"
              decoding="async"
              className="size-4 shrink-0 object-contain"
            />
            <span>{kindLabel}</span>
            {item.cat === "promo_gy" && <GreenYellowChips size="xs" />}
          </p>
          {item.stockQty !== undefined && item.inStock && (
            <span className={`p-stock ${item.stockQty <= (item.stockLow ?? 5) ? "is-low" : ""}`}>
              <i aria-hidden />
              {item.stockQty <= (item.stockLow ?? 5) ? `เหลือ ${item.stockQty} ชิ้น` : "พร้อมหยิบ"}
            </span>
          )}
        </div>
        <h3 className="p-name">{item.name}</h3>
        <p className="p-note">{item.note}</p>
        <div className="p-foot relative flex items-center justify-between gap-2">
          <span className="jg-cyber-price-pill text-base" aria-label={`ราคา ${item.price} บาท`}>
            ฿{item.price.toLocaleString("th-TH")}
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
              <span className="inline-flex min-h-10 items-center rounded-full border border-white/15 bg-[#050816]/80 px-3 text-xs font-semibold text-slate-400">
                หมด
              </span>
            ) : qty > 0 ? (
              <QtyStepper id={item.id} qty={qty} label={item.name} />
            ) : (
              <button
                type="button"
                className="jg-cyber-cta-primary"
                aria-label={`เพิ่ม ${item.name} ลงตะกร้า`}
                onClick={handleAdd}
                id={`add-${item.id}`}
              >
                <Plus size={14} className="text-[#A6FF00]" />
                <span>สั่งซื้อ</span>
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
  bgImage,
  label,
  title,
  points,
  icon,
  index = 0,
}: {
  to: "/card";
  skin: string;
  bgImage?: string;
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
      style={
        {
          "--reveal-delay": `${index * 90}ms`,
          ...(bgImage
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(11,17,20,0.16), rgba(11,17,20,0.68)), url(${bgImage})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : {}),
        } as CSSProperties
      }
    >
      <span className="holo-foil" aria-hidden="true" />
      <span className="holo-glare" aria-hidden="true" />
      <img src={icon} alt="" className="pass-icon" width={512} height={512} loading="lazy" decoding="async" />
      <div className="relative z-10">
        <p className="kicker">{label}</p>
        <p className="mt-1 font-display text-2xl font-semibold text-white">{title}</p>
      </div>
      <div className="relative z-10">
        <div className="pips" aria-label={`${points} จาก ${STAMP_GOAL} แต้ม`}>
          {Array.from({ length: STAMP_GOAL }, (_, i) => (
            <i key={i} className={i < points ? "on" : ""} />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-1 text-sm text-white/90">
          {points}/{STAMP_GOAL} แต้ม · เปิดบัตร <ArrowRight size={14} />
        </p>
      </div>
    </Link>
  );
}
