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
    <section id="tesla-marketing-hub" aria-label="สิทธิพิเศษและเครื่องมือช่วยเลือกคืนนี้" className="mt-4 grid gap-2.5">
      {/* Referred-by Welcome Strip (when opened via ?ref=...) */}
      {referredBy && (
        <div
          id="referral-welcome-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-[#0d1912] px-3.5 py-2 text-xs text-amber-100"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Gift size={14} className="text-amber-300" />
            <span>ลิงก์ชวนเพื่อนจาก <b>{referredBy}</b> · รับสิทธิ์ใช้โค้ด NIGHT20 ลด ฿20</span>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyAndApplyPromo("NIGHT20")}
            className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-zinc-950"
          >
            ใช้โค้ด NIGHT20
          </button>
        </div>
      )}

      {/* Slim Corbel-Inspired Single-Strip Promo & Concierge Bar (Zero Clutter) */}
      <div
        id="promo-banner-slider"
        className="flex min-w-0 flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-white/10 bg-[#0b1510]/90 p-3 backdrop-blur-md sm:flex-row sm:items-center sm:px-4"
      >
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:justify-start">
          <button
            type="button"
            onClick={() => handleSlideAction(activeSlide)}
            id={`promo-slide-cta-${activeSlide.id}`}
            className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left transition hover:opacity-90 sm:flex-initial"
          >
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 sm:px-2.5 sm:text-[11px]">
              <Flame size={11} />
              {activeSlide.promoCode ?? "DEAL"}
            </span>
            <span className="min-w-0 truncate text-xs font-semibold text-white sm:text-sm">
              {activeSlide.title} · <span className="text-emerald-300">{activeSlide.highlight}</span>
            </span>
          </button>

          {activeSlide.promoCode && (
            <button
              type="button"
              onClick={() => void handleCopyAndApplyPromo(activeSlide.promoCode!)}
              className="inline-flex min-h-[36px] shrink-0 items-center rounded-full border border-white/15 bg-white/5 px-3 font-mono text-[11px] font-semibold text-amber-200 transition hover:border-amber-300/50"
            >
              {copiedCode === activeSlide.promoCode ? "ใช้แล้ว ✓" : "เก็บโค้ด"}
            </button>
          )}
        </div>

        <div className="grid w-full min-w-0 grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:shrink-0 sm:items-center" id="marketing-quick-actions">
          <button
            type="button"
            id="mkt-btn-promos"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setActiveModal("promos");
            }}
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 text-[11px] font-semibold text-amber-200 transition hover:bg-white/10 active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <TicketPercent size={13} className="shrink-0 text-amber-300" />
            <span className="truncate">โค้ดลด ({promos.length})</span>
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
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20 active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <Sparkles size={13} className="shrink-0 text-emerald-300" />
            <span className="truncate">AI จัดเซต</span>
          </button>

          <button
            type="button"
            id="mkt-btn-referral"
            onClick={() => {
              unlockSfx();
              playSfx("tap");
              setActiveModal("referral");
            }}
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 text-[11px] font-semibold text-white/85 transition hover:bg-white/10 active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <Users size={13} className="shrink-0 text-emerald-300" />
            <span className="truncate">ชวนเพื่อน</span>
          </button>
        </div>
      </div>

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
