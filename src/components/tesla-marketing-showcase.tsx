import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Gift,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import { COMBO, COMBO_TRIO, LINE_URL } from "@/lib/catalog";
import {
  askNightConciergeAi,
  cleanReferralCode,
  getStorefrontMarketingFeed,
  type ConciergeRecommendation,
  type StorefrontMarketingFeed,
} from "@/lib/marketing-api";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useShopCart } from "@/lib/loyalty";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const ACTIVE_PROMO_STORAGE_KEY = "jg-active-promo-code";
export const REFERRAL_STORAGE_KEY = "jg-referral-code";
export const PROMO_APPLY_EVENT = "jg-promo-apply";

export function applyPromoToCartStorage(code: string) {
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  try {
    localStorage.setItem(ACTIVE_PROMO_STORAGE_KEY, clean);
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PROMO_APPLY_EVENT, { detail: clean }));
  }
}

type PromoSlide = {
  id: string;
  badge: string;
  title: string;
  highlight: string;
  desc: string;
  promoCode?: string;
  addSku?: string;
  ctaLabel: string;
  image: string;
  accentCls: string;
};

const PROMO_SLIDES: readonly PromoSlide[] = [
  {
    id: "night20",
    badge: "HOT DEAL · โค้ดลดกะดึก",
    title: "กรอกโค้ด NIGHT20",
    highlight: "ลดทันที ฿20 + ส่งฟรี!",
    desc: "เมื่อสั่งครบ ฿150 คละได้ทั้งน้ำสมุนไพร 1L ดอกคัดเกรด และมิกเซอร์",
    promoCode: "NIGHT20",
    addSku: COMBO.id,
    ctaLabel: "หยิบคอมโบ + ใช้โค้ด NIGHT20",
    image: "/brand/menu-v2/kratom-red.webp",
    accentCls: "from-[#062b18] via-[#071d12] to-[#1f1605] border-amber-400/55",
  },
  {
    id: "superboof-3g",
    badge: "TOP 1 ขายดีติดชาร์ต",
    title: "ซุปเปอร์บูฟ 3 กรัม",
    highlight: "โปรเดือดเพียง ฿100",
    desc: "ดอกแน่นกลิ่นส้มซิตรัส คัดเกรดท็อปเซลฟ์ เพิ่มแก้วน้ำแข็งครบ ฿110 ใช้โค้ด FREEICE ได้เลย",
    promoCode: "FREEICE",
    addSku: "superboof",
    ctaLabel: "หยิบซุปเปอร์บูฟ 3G + โค้ดน้ำแข็งฟรี",
    image: "/brand/menu-v2/cannabis-superboof.webp",
    accentCls: "from-[#1b0b2e] via-[#091812] to-[#1a1305] border-purple-400/50",
  },
  {
    id: "vip30-party",
    badge: "PARTY PACK · แก๊งดึก",
    title: "เซต 3 ขวด + มิกเซอร์",
    highlight: "โค้ด VIP30 ลดทันที ฿30",
    desc: "สั่งยกแก๊งครบ ฿250 รับส่วนลด VIP ทันที ฿30 พร้อมส่งฟรีถึงหน้าบ้านใน 30 นาที",
    promoCode: "VIP30",
    addSku: COMBO_TRIO.id,
    ctaLabel: "หยิบเซต 3 ขวด + ใช้โค้ด VIP30",
    image: "/brand/menu-v2/addon-ice-cup.webp",
    accentCls: "from-[#1f1505] via-[#0a2114] to-[#06150e] border-amber-400/60",
  },
] as const;

const CONCIERGE_PRESETS = [
  "งบ 150 ส่งฟรี คุ้มสุดคืนนี้",
  "ปาร์ตี้ 3 คน เอาทั้งน้ำทั้งดอก",
  "สายเขียวคัดเกรด เน้นหอมคุ้ม",
  "สายดื่มง่าย ผสมน้ำตาลสดเย็นๆ",
] as const;

export function TeslaMarketingShowcase() {
  const cart = useShopCart();
  const { user } = useCurrentUserState();
  const [feed, setFeed] = useState<StorefrontMarketingFeed | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modals: "promos" | "concierge" | "referral" | null
  const [activeModal, setActiveModal] = useState<"promos" | "concierge" | "referral" | null>(null);
  const [referredBy, setReferredBy] = useState<string | null>(null);
  const [myRefInput, setMyRefInput] = useState("");
  const [refCopied, setRefCopied] = useState(false);

  // Gemini 4 Hydrogen AI Concierge state
  const [aiPrompt, setAiPrompt] = useState<string>(CONCIERGE_PRESETS[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRec, setAiRec] = useState<ConciergeRecommendation | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);

  // Load live Hot Meter % + active promo campaigns & capture `?ref=` query param
  useEffect(() => {
    let alive = true;
    getStorefrontMarketingFeed()
      .then((res) => {
        if (alive) setFeed(res);
      })
      .catch(() => {
        /* graceful fallback */
      });

    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const incomingRef = cleanReferralCode(params.get("ref"));
        if (incomingRef) {
          localStorage.setItem(REFERRAL_STORAGE_KEY, incomingRef);
          setReferredBy(incomingRef);
        } else {
          const storedRef = cleanReferralCode(localStorage.getItem(REFERRAL_STORAGE_KEY));
          if (storedRef) setReferredBy(storedRef);
        }
      } catch {
        /* ignore */
      }
    }
    return () => {
      alive = false;
    };
  }, []);

  // Auto-advance banner every 5.5s unless modal open
  useEffect(() => {
    if (activeModal) return;
    const t = window.setInterval(() => {
      setSlideIdx((cur) => (cur + 1) % PROMO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(t);
  }, [activeModal]);

  const handleSlideAction = (slide: PromoSlide) => {
    unlockSfx();
    playSfx("tap");
    if (slide.promoCode) {
      applyPromoToCartStorage(slide.promoCode);
    }
    if (slide.addSku) {
      cart.add(slide.addSku);
    }
    cart.setCartOpen(true);
  };

  const handleCopyAndApplyPromo = async (code: string) => {
    unlockSfx();
    playSfx("tap");
    applyPromoToCartStorage(code);
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      /* ignore */
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1800);
  };

  const runAiConcierge = useCallback(async (promptText: string) => {
    const q = promptText.trim();
    if (!q) return;
    unlockSfx();
    playSfx("tap");
    setAiLoading(true);
    setAiErr(null);
    try {
      const rec = await askNightConciergeAi({ data: { prompt: q } });
      setAiRec(rec);
    } catch (e) {
      setAiErr(e instanceof Error ? e.message : "จัดเซตไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setAiLoading(false);
    }
  }, []);

  const acceptAiBundle = () => {
    if (!aiRec) return;
    unlockSfx();
    playSfx("cashier");
    for (const item of aiRec.items) {
      for (let i = 0; i < item.qty; i++) {
        cart.add(item.id);
      }
    }
    if (aiRec.suggestedPromoCode) {
      applyPromoToCartStorage(aiRec.suggestedPromoCode);
    }
    setActiveModal(null);
    cart.setCartOpen(true);
  };

  const derivedRefCode =
    cleanReferralCode(myRefInput) ||
    cleanReferralCode(user?.displayName) ||
    "VIPSPK";
  const shareUrl = `https://jaguarspk.vercel.app/?ref=${encodeURIComponent(derivedRefCode)}`;

  const copyReferralLink = async () => {
    unlockSfx();
    playSfx("tap");
    try {
      await navigator.clipboard.writeText(
        `สั่งน้ำสมุนไพร 1L & ดอกคัดเกรดส่งดึก 24 ชม. JAGUAR SPK ผ่านลิงก์ชวนเพื่อนของฉัน (${derivedRefCode}) ใช้โค้ด NIGHT20 ลดทันที ฿20!\n${shareUrl}`,
      );
      setRefCopied(true);
      window.setTimeout(() => setRefCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const activeSlide = PROMO_SLIDES[slideIdx] ?? PROMO_SLIDES[0];
  const promos = feed?.promos?.length
    ? feed.promos
    : [
        { code: "NIGHT20", title: "ส่วนลดกะดึก ฿20 (ครบ ฿150)", discountThb: 20, minSubtotal: 150, bonusNote: null, active: true, usedCount: 0 },
        { code: "FREEICE", title: "ฟรีชุดแก้วน้ำแข็ง ฿10 (ครบ ฿100)", discountThb: 10, minSubtotal: 100, bonusNote: null, active: true, usedCount: 0 },
        { code: "VIP30", title: "ส่วนลดแก๊ง VIP ฿30 (ครบ ฿250)", discountThb: 30, minSubtotal: 250, bonusNote: null, active: true, usedCount: 0 },
      ];

  return (
    <section id="tesla-marketing-hub" aria-label="โปรโมชันและเมนูมาแรงคืนนี้" className="mt-5 grid gap-4">
      {/* Referred-by Welcome Strip (when opened via ?ref=...) */}
      {referredBy && (
        <div
          id="referral-welcome-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#1c1505] via-[#092616] to-[#06170e] px-3.5 py-2 text-xs text-amber-100"
        >
          <span className="inline-flex items-center gap-1.5 font-bold">
            <Gift size={14} className="text-amber-300" />
            <span>ลิงก์ชวนเพื่อนจาก <b>{referredBy}</b> · รับสิทธิ์ใช้โค้ดลดกะดึกได้ทันที!</span>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyAndApplyPromo("NIGHT20")}
            className="rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-black text-amber-200"
          >
            ใช้โค้ด NIGHT20
          </button>
        </div>
      )}

      {/* 1. Tesla-Style Swipeable Hero Promo Banner Carousel */}
      <div
        id="promo-banner-slider"
        className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-4 shadow-[0_18px_44px_rgba(0,0,0,0.68)] transition-all sm:p-5 ${activeSlide.accentCls}`}
      >
        <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-black/45 px-2.5 py-0.5 text-[10px] font-black tracking-wide text-amber-300">
                <Flame size={12} className="text-amber-400" />
                {activeSlide.badge}
              </span>
              {feed && feed.tonightOrdersCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  ส่งแล้ววันนี้ {feed.tonightOrdersCount} บิล
                </span>
              )}
            </div>

            <h2 className="mt-2 font-display text-xl font-black leading-tight text-white sm:text-2xl">
              {activeSlide.title}{" "}
              <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 bg-clip-text text-transparent">
                {activeSlide.highlight}
              </span>
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-emerald-50/80 sm:text-sm">
              {activeSlide.desc}
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                id={`promo-slide-cta-${activeSlide.id}`}
                onClick={() => handleSlideAction(activeSlide)}
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-4 text-xs font-black text-zinc-950 shadow-[0_8px_24px_rgba(245,158,11,0.38)] transition active:scale-95 sm:text-sm"
              >
                <TicketPercent size={16} />
                <span>{activeSlide.ctaLabel}</span>
              </button>

              {activeSlide.promoCode && (
                <button
                  type="button"
                  onClick={() => void handleCopyAndApplyPromo(activeSlide.promoCode!)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-white/20 bg-black/40 px-3.5 font-mono text-xs font-extrabold text-amber-200 transition hover:border-amber-300/60"
                >
                  {copiedCode === activeSlide.promoCode ? <Check size={14} className="text-emerald-400" /> : <Copy size={13} />}
                  <span>{copiedCode === activeSlide.promoCode ? "ใช้โค้ดแล้ว!" : `โค้ด: ${activeSlide.promoCode}`}</span>
                </button>
              )}
            </div>
          </div>

          <div className="hidden sm:flex sm:flex-col sm:items-center">
            <img
              src={activeSlide.image}
              alt=""
              width={132}
              height={132}
              loading="lazy"
              decoding="async"
              className="size-28 rounded-2xl object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.75)]"
            />
          </div>
        </div>

        {/* Carousel Dots + Prev/Next Controls */}
        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="สไลด์โปรโมชัน">
            {PROMO_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === slideIdx}
                aria-label={`โปรที่ ${idx + 1}: ${s.title}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === slideIdx ? "w-7 bg-amber-400" : "w-2 bg-white/25 hover:bg-white/45"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="โปรก่อนหน้า"
              onClick={() => setSlideIdx((cur) => (cur - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length)}
              className="inline-flex size-8 items-center justify-center rounded-xl border border-white/15 bg-black/35 text-white/80 hover:text-white"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              aria-label="โปรถัดไป"
              onClick={() => setSlideIdx((cur) => (cur + 1) % PROMO_SLIDES.length)}
              className="inline-flex size-8 items-center justify-center rounded-xl border border-white/15 bg-black/35 text-white/80 hover:text-white"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Tesla/Tempura 3-Shortcut Marketing Action Bar */}
      <div className="grid grid-cols-3 gap-2" id="marketing-quick-actions">
        <button
          type="button"
          id="mkt-btn-promos"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            setActiveModal("promos");
          }}
          className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-[#171206] to-[#0b0d0b] px-2 py-2 text-center transition hover:border-amber-300 active:scale-95 sm:flex-row sm:gap-2"
        >
          <TicketPercent size={17} className="shrink-0 text-amber-300" />
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold text-amber-200 sm:text-sm">โค้ดส่วนลด</p>
            <p className="hidden text-[10px] text-amber-100/65 sm:block">แจกฟรี {promos.length} โค้ด</p>
          </div>
        </button>

        <button
          type="button"
          id="mkt-btn-ai-concierge"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            setActiveModal("concierge");
            if (!aiRec && !aiLoading) {
              void runAiConcierge(CONCIERGE_PRESETS[0]);
            }
          }}
          className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-400/45 bg-gradient-to-b from-[#072617] to-[#08120d] px-2 py-2 text-center transition hover:border-emerald-300 active:scale-95 sm:flex-row sm:gap-2"
        >
          <Sparkles size={17} className="shrink-0 text-emerald-300" />
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold text-emerald-200 sm:text-sm">AI จัดเซตคืนนี้</p>
            <p className="hidden text-[10px] text-emerald-100/65 sm:block">Gemini 4 แนะนำคุ้มสุด</p>
          </div>
        </button>

        <button
          type="button"
          id="mkt-btn-referral"
          onClick={() => {
            unlockSfx();
            playSfx("tap");
            setActiveModal("referral");
          }}
          className="flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border border-purple-400/40 bg-gradient-to-b from-[#170c26] to-[#0a0c10] px-2 py-2 text-center transition hover:border-purple-300 active:scale-95 sm:flex-row sm:gap-2"
        >
          <Users size={17} className="shrink-0 text-purple-300" />
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold text-purple-200 sm:text-sm">ชวนเพื่อน</p>
            <p className="hidden text-[10px] text-purple-100/65 sm:block">แชร์ลิงก์รับโบนัส</p>
          </div>
        </button>
      </div>

      {/* 3. "ฮิตสุดคืนนี้ · Hot Meter %" Horizontal Carousel (Real 7-Day Sales) */}
      {feed && feed.hotItems.length > 0 && (
        <div
          id="hot-meter-carousel"
          className="rounded-3xl border border-emerald-400/30 bg-gradient-to-b from-[#061b10]/95 to-[#050e09]/95 p-3.5 sm:p-4"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
                <Flame size={16} />
              </span>
              <div>
                <h3 className="font-display text-sm font-black text-white sm:text-base">
                  ฮิตติดชาร์ตคืนนี้ · <span className="text-amber-300">HOT METER</span>
                </h3>
                <p className="text-[11px] text-emerald-100/65">จัดอันดับจากยอดสั่งจริง 7 วันล่าสุด · แตะบวกหยิบด่วน</p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
              LIVE TOP {feed.hotItems.length}
            </span>
          </div>

          <div className="-mx-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {feed.hotItems.map((item, idx) => (
              <article
                key={item.id}
                data-hot-item={item.id}
                className="flex w-[166px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-white/12 bg-black/45 p-2.5 transition hover:border-amber-400/45 sm:w-[184px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-300">
                      #{idx + 1}
                    </span>
                    <span className="truncate text-[10px] font-bold text-emerald-300">{item.tag}</span>
                  </div>

                  <div className="my-2 flex h-20 items-center justify-center">
                    <img
                      src={item.image}
                      alt={item.name}
                      width={88}
                      height={88}
                      loading="lazy"
                      decoding="async"
                      className="max-h-20 w-auto object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.7)]"
                    />
                  </div>

                  <p className="line-clamp-1 font-display text-xs font-extrabold text-white sm:text-sm">{item.name}</p>

                  {/* Tesla/Tempura-style Hot Meter % Bar */}
                  <div className="mt-1.5">
                    <div className="flex items-center justify-between text-[10px] font-extrabold">
                      <span className="text-amber-300">ความฮิต</span>
                      <span className="font-mono text-emerald-300">{item.hotPct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-amber-500"
                        style={{ width: `${item.hotPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="font-mono text-sm font-black text-amber-300">฿{item.price}</span>
                  <button
                    type="button"
                    aria-label={`หยิบ ${item.name}`}
                    onClick={() => cart.add(item.id)}
                    className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow transition hover:bg-emerald-500 active:scale-95"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Portaled Modals to document.body so ancestor CSS transforms never offset fixed positioning */}
      {typeof document !== "undefined" &&
        activeModal !== null &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs"
            onClick={() => setActiveModal(null)}
          >
            {/* Modal 1: Promo Codes Hub */}
            {activeModal === "promos" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="โค้ดส่วนลดคืนนี้"
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-400/50 bg-[#07130d] p-5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TicketPercent size={20} className="text-amber-300" />
                    <h3 className="font-display text-lg font-black text-amber-200">โค้ดส่วนลดคืนนี้</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดหน้าต่างโค้ดส่วนลด"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/5"
                  >
                    <X size={16} />
                  </button>
                </div>
                <p className="mt-1 text-xs text-emerald-100/70">แตะ “ใช้โค้ดนี้” ระบบจะกรอกเข้าตะกร้าให้อัตโนมัติทันที</p>

                <div className="mt-3.5 grid gap-2.5">
                  {promos.map((p) => (
                    <div
                      key={p.code}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-black/40 p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-amber-400/20 px-2 py-0.5 font-mono text-xs font-black text-amber-300">
                            {p.code}
                          </span>
                          <span className="text-xs font-extrabold text-emerald-300">ลด ฿{p.discountThb}</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-white">{p.title}</p>
                        <p className="text-[11px] text-white/60">ยอดสั่งขั้นต่ำ ฿{p.minSubtotal}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopyAndApplyPromo(p.code);
                          setActiveModal(null);
                          cart.setCartOpen(true);
                        }}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 transition active:scale-95"
                      >
                        ใช้โค้ดนี้
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Modal 2: Gemini 4 Hydrogen AI Night Concierge */}
            {activeModal === "concierge" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="AI จัดเซตโปรคืนนี้"
                onClick={(e) => e.stopPropagation()}
                id="ai-concierge-modal"
                className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-emerald-400/50 bg-[#07140e] p-5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles size={20} className="text-emerald-300" />
                    <div>
                      <h3 className="font-display text-lg font-black text-white">AI บัดดี้จัดเซตคืนนี้</h3>
                      <p className="text-[11px] text-emerald-200/75">
                        เลือกงบหรือสไตล์ แล้วหยิบทั้งเซตพร้อมโค้ดลดใน 1 แตะ
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดผู้ช่วย AI"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {CONCIERGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setAiPrompt(preset);
                        void runAiConcierge(preset);
                      }}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        aiPrompt === preset
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-white/12 bg-white/5 text-white/75 hover:border-emerald-400/40"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <form
                  className="mt-2.5 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAiConcierge(aiPrompt);
                  }}
                >
                  <input
                    type="text"
                    value={aiPrompt}
                    maxLength={160}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="พิมพ์งบหรือฟีล เช่น งบ 200 เอาสูตรแดงกับดอกหอมๆ..."
                    className="min-h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/45 px-3 text-xs text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>จัดเซต</span>
                  </button>
                </form>

                {aiErr && <p className="mt-2 text-xs font-semibold text-amber-300">{aiErr}</p>}

                {aiLoading && !aiRec ? (
                  <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-black/35 py-8 text-xs text-emerald-200">
                    <Loader2 size={16} className="animate-spin" />
                    <span>กำลังคำนวณเซตที่คุ้มที่สุดให้คุณ...</span>
                  </div>
                ) : aiRec ? (
                  <div className="mt-3.5 rounded-2xl border border-amber-400/35 bg-black/45 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-black text-amber-300">{aiRec.headline}</p>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        {aiRec.providerLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/80">{aiRec.reason}</p>

                    <ul className="mt-2.5 grid gap-1.5">
                      {aiRec.items.map((it) => (
                        <li
                          key={it.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img src={it.image} alt="" width={28} height={28} className="size-7 rounded object-contain" />
                            <span className="truncate font-semibold text-white">
                              {it.name} ×{it.qty}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-amber-300">฿{it.price * it.qty}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                      <div>
                        <p className="text-[11px] text-white/65">
                          {aiRec.suggestedPromoCode
                            ? `รวม ฿${aiRec.subtotal} · โค้ด ${aiRec.suggestedPromoCode} ลด -฿${aiRec.promoDiscountThb}`
                            : `รวมทั้งหมด`}
                        </p>
                        <p className="font-mono text-lg font-black text-emerald-300">
                          สุทธิ ฿{aiRec.finalTotal}{" "}
                          {aiRec.freeShippingUnlocked && (
                            <span className="text-xs font-bold text-amber-300">· ส่งฟรี!</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        id="ai-concierge-accept"
                        onClick={acceptAiBundle}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 text-xs font-black text-zinc-950 shadow transition active:scale-95"
                      >
                        <Plus size={15} /> หยิบทั้งเซตลงตะกร้า
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Modal 3: Referral Share Hub */}
            {activeModal === "referral" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="ชวนเพื่อนรับแต้มโบนัส"
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-purple-400/50 bg-[#091210] p-5 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users size={20} className="text-purple-300" />
                    <h3 className="font-display text-lg font-black text-white">ชวนเพื่อนสั่ง · รับแต้มคู่</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดหน้าต่างชวนเพื่อน"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/5"
                  >
                    <X size={16} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  ใส่ชื่อเล่นหรือเบอร์สมาชิกของคุณเพื่อสร้างลิงก์ชวนเพื่อน เมื่อเพื่อนสั่งผ่านลิงก์นี้ ระบบจะบันทึกชื่อผู้แนะนำลงบิลอัตโนมัติ รับแต้มสะสมพิเศษที่หน้าร้าน!
                </p>

                <label className="mt-3 grid gap-1 text-xs font-semibold text-emerald-200">
                  ชื่อเล่นสมาชิกของคุณ (ใช้สร้างลิงก์ชวนเพื่อน)
                  <input
                    type="text"
                    value={myRefInput}
                    maxLength={20}
                    onChange={(e) => setMyRefInput(e.target.value)}
                    placeholder={user?.displayName || "เช่น บอสปากน้ำ, เอกบุญศิริ..."}
                    className="min-h-10 rounded-xl border border-white/15 bg-black/45 px-3 text-sm text-white placeholder:text-white/40 focus:border-amber-400 focus:outline-none"
                  />
                </label>

                <div className="mt-3 rounded-2xl border border-white/12 bg-black/45 p-3">
                  <p className="text-[10px] font-bold text-amber-300">ลิงก์ชวนเพื่อนส่วนตัวของคุณ</p>
                  <p className="mt-0.5 break-all font-mono text-xs text-white/90">{shareUrl}</p>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void copyReferralLink()}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-black text-zinc-950 transition active:scale-95"
                  >
                    {refCopied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{refCopied ? "คัดลอกแล้ว!" : "คัดลอกลิงก์ชวน"}</span>
                  </button>
                  <a
                    href={`${LINE_URL}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-600/25 px-3 text-xs font-extrabold text-emerald-200 no-underline transition hover:bg-emerald-600/35"
                  >
                    <Share2 size={15} />
                    <span>ส่งให้แอดมิน LINE</span>
                  </a>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
