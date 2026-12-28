import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Flame,
  Gift,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { COMBO, COMBO_TRIO, LINE_URL } from "@/lib/catalog";
import {
  askNightConciergeAi,
  cleanReferralCode,
  type ConciergeRecommendation,
} from "@/lib/marketing-api";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useShopCart } from "@/lib/loyalty";
import { playSfx, unlockSfx } from "@/lib/sfx";

export const ACTIVE_PROMO_STORAGE_KEY = "jg-active-promo-code";
export const REFERRAL_STORAGE_KEY = "jg-referral-code";
export const PROMO_APPLY_EVENT = "jg-promo-apply";

type PromoSlide = {
  id: string;
  badge: string;
  title: string;
  highlight: string;
  desc: string;
  addSku?: string;
  ctaLabel: string;
  image: string;
  accentCls: string;
};

const PROMO_SLIDES: readonly PromoSlide[] = [
  {
    id: "combo-150",
    badge: "HOT DEAL",
    title: "ชุดคอมโบหน้าร้าน ฿150",
    highlight: "น้ำ 1L + ดอกคัดเกรด · รับที่ร้าน 24 ชม.",
    desc: "เลือกสูตรน้ำสมุนไพร 1L (แดง/เงิน/ไก่) คู่ดอกคัดเกรด (ซุปเปอร์บูฟ/โมชิ/คิง/ไมอามี่/ทริม) รับที่หน้าร้านซอยบุญศิริ 6",
    addSku: COMBO.id,
    ctaLabel: "หยิบชุดคอมโบ ฿150",
    image: "/assets/icons/products_modern/ic-combo-150.png",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#fef9e7] border-emerald-500/35",
  },
  {
    id: "promo-gy-150",
    badge: "PROMO SET",
    title: "เซตโปรเขียว-เหลือง ฿150",
    highlight: "แคป 2 แผง + ฟาเทค 1 ขวด",
    desc: "หมวดโปรเขียว-เหลืองสุดคุ้ม แวะรับหน้าร้านเปิด 24 ชม.",
    addSku: "set-150-cap2fa1",
    ctaLabel: "หยิบเซต 150 (แคป2ฟา1)",
    image: "/icons/3d/pro-set-150.webp",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#fef9e7] border-amber-400/50",
  },
  {
    id: "party-trio",
    badge: "PARTY PACK",
    title: "เซต 3 ขวดคละสูตร",
    highlight: "ต้มสดแช่เย็น · รับหน้าร้าน 24 ชม.",
    desc: "จัดยกแก๊งคละสูตรแดง เงิน ไก่ พร้อมหยิบที่หน้าร้านซอยบุญศิริ 6",
    addSku: COMBO_TRIO.id,
    ctaLabel: "หยิบเซต 3 ขวด",
    image: "/icons/3d/krt-gold-fire.webp",
    accentCls: "from-[#f6faf7] via-[#ffffff] to-[#e8f8ee] border-emerald-500/40",
  },
] as const;

const CONCIERGE_PRESETS = [
  "งบ 150 คุ้มสุด แวะรับหน้าร้านคืนนี้",
  "จัดเซตโปรเขียว-เหลือง คุ้มๆ",
  "สายเขียวคัดเกรด เน้นหอมคุ้ม",
  "สายดื่มง่าย ผสมน้ำตาลสดเย็นๆ",
] as const;

export function TeslaMarketingShowcase({ showComboPromo = false }: { showComboPromo?: boolean }) {
  const cart = useShopCart();
  const { user } = useCurrentUserState();
  const [slideIdx, setSlideIdx] = useState(0);
  const visibleSlides = showComboPromo
    ? PROMO_SLIDES
    : PROMO_SLIDES.filter((s) => s.id !== "combo-150");

  // Modals: "concierge" | "referral" | null
  const [activeModal, setActiveModal] = useState<"concierge" | "referral" | null>(null);
  const [referredBy, setReferredBy] = useState<string | null>(null);
  const [myRefInput, setMyRefInput] = useState("");
  const [refCopied, setRefCopied] = useState(false);

  // AI Concierge state
  const [aiPrompt, setAiPrompt] = useState<string>(CONCIERGE_PRESETS[0]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRec, setAiRec] = useState<ConciergeRecommendation | null>(null);
  const [aiErr, setAiErr] = useState<string | null>(null);

  // Capture `?ref=` query param & clear any legacy stored promo code
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem(ACTIVE_PROMO_STORAGE_KEY);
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
  }, []);

  // Auto-advance banner every 5.5s unless modal open
  useEffect(() => {
    if (activeModal || visibleSlides.length <= 1) return;
    const t = window.setInterval(() => {
      setSlideIdx((cur) => (cur + 1) % visibleSlides.length);
    }, 5500);
    return () => window.clearInterval(t);
  }, [activeModal, visibleSlides.length]);

  const handleSlideAction = (slide: PromoSlide) => {
    unlockSfx();
    playSfx("tap");
    if (slide.addSku) {
      cart.add(slide.addSku);
    }
    cart.setCartOpen(true);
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
    setActiveModal(null);
    cart.setCartOpen(true);
  };

  const derivedRefCode =
    cleanReferralCode(myRefInput) ||
    cleanReferralCode(user?.displayName) ||
    "VIPSPK";
  const shareUrl = `https://jaguarspk420.netlify.app/?ref=${encodeURIComponent(derivedRefCode)}`;

  const copyReferralLink = async () => {
    unlockSfx();
    playSfx("tap");
    try {
      await navigator.clipboard.writeText(
        `แวะรับน้ำสมุนไพร 1L โปรเขียว-เหลือง & ดอกคัดเกรด 24 ชม. ที่หน้าร้าน JAGUAR SPK ซอยบุญศิริ 6 (${derivedRefCode}) สะสม 10 แถม 1!\n${shareUrl}`,
      );
      setRefCopied(true);
      window.setTimeout(() => setRefCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const activeSlide = visibleSlides[slideIdx % Math.max(1, visibleSlides.length)] ?? visibleSlides[0];

  return (
    <section id="tesla-marketing-hub" aria-label="สิทธิพิเศษและเครื่องมือช่วยเลือกหน้าร้าน" className="mt-4 grid gap-2.5">
      {/* Referred-by Welcome Strip (when opened via ?ref=...) */}
      {referredBy && (
        <div
          id="referral-welcome-strip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#FFC400]/45 bg-[#0D1F10]/85 px-3.5 py-2 text-xs text-amber-200 backdrop-blur-md"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Gift size={14} className="text-[#FFC400]" />
            <span>ลิงก์ชวนเพื่อนจาก <b>{referredBy}</b> · แวะรับหน้าร้านเปิด 24 ชม. + สะสมแต้ม 10 แถม 1</span>
          </span>
        </div>
      )}

      {/* Slim Single-Strip Bundle Highlight & AI Concierge Bar */}
      <div
        id="promo-banner-slider"
        className="flex min-w-0 flex-col justify-between gap-2.5 overflow-hidden rounded-2xl border border-[#A6FF00]/20 bg-[#0D1F10]/75 p-3 shadow-2xs backdrop-blur-md sm:flex-row sm:items-center sm:px-4"
      >
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:justify-start">
          <button
            type="button"
            onClick={() => handleSlideAction(activeSlide)}
            id={`promo-slide-cta-${activeSlide.id}`}
            className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 text-left transition hover:opacity-90 sm:flex-initial"
          >
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#FFC400]/45 bg-[#FFC400]/15 px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#FFC400] sm:px-2.5 sm:text-[11px]">
              <Flame size={11} />
              {activeSlide.badge}
            </span>
            <span className="min-w-0 truncate text-xs font-extrabold text-[#F4F9F5] sm:text-sm">
              {activeSlide.title} · <span className="text-[#A6FF00]">{activeSlide.highlight}</span>
            </span>
          </button>
        </div>

        <div className="grid w-full min-w-0 grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:shrink-0 sm:items-center" id="marketing-quick-actions">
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
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-[#A6FF00]/35 bg-[#00A651]/20 px-2.5 text-[11px] font-extrabold text-[#A6FF00] transition hover:bg-[#00A651]/30 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Sparkles size={13} className="shrink-0 text-[#A6FF00]" />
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
            className="inline-flex min-h-[36px] min-w-0 items-center justify-center gap-1 rounded-full border border-white/15 bg-[#050816]/80 px-2.5 text-[11px] font-bold text-slate-200 transition hover:border-[#A6FF00]/45 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Users size={13} className="shrink-0 text-[#FFC400]" />
            <span className="truncate">ชวนเพื่อน</span>
          </button>
        </div>
      </div>

      {/* Portaled Modals to document.body */}
      {typeof document !== "undefined" &&
        activeModal !== null &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-xs"
            onClick={() => setActiveModal(null)}
          >
            {/* Modal: AI Night Concierge */}
            {activeModal === "concierge" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="AI จัดเซตโปรหน้าร้าน"
                onClick={(e) => e.stopPropagation()}
                id="ai-concierge-modal"
                className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-emerald-600/30 bg-white p-5 text-[#0A1F14] shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles size={20} className="text-[#00A651]" />
                    <div>
                      <h3 className="font-display text-lg font-black text-[#0A1F14]">AI บัดดี้จัดเซตหน้าร้าน</h3>
                      <p className="text-[11px] font-medium text-slate-600">
                        เลือกงบหรือสไตล์ แล้วหยิบทั้งเซตลงตะกร้ารับที่หน้าร้านใน 1 แตะ
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดผู้ช่วย AI"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-[#F6FAF7] text-slate-700"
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
                          ? "border-[#00A651] bg-[#A6FF00] text-[#0A1F14]"
                          : "border-slate-200 bg-[#F6FAF7] text-slate-700 hover:border-emerald-500/50"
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
                    placeholder="พิมพ์งบหรือฟีล เช่น งบ 200 เอาโปรเขียว-เหลือง หรือสูตรแดง..."
                    className="min-h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-[#F6FAF7] px-3 text-base text-[#0A1F14] placeholder:text-slate-400 focus:border-[#00A651] focus:outline-none sm:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#00A651] px-3.5 text-xs font-extrabold text-white transition hover:brightness-105 disabled:opacity-50"
                  >
                    {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>จัดเซต</span>
                  </button>
                </form>

                {aiErr && <p className="mt-2 text-xs font-semibold text-rose-700">{aiErr}</p>}

                {aiLoading && !aiRec ? (
                  <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-emerald-600/20 bg-[#F6FAF7] py-8 text-xs font-semibold text-[#008744]">
                    <Loader2 size={16} className="animate-spin" />
                    <span>กำลังคำนวณเซตที่คุ้มที่สุดให้คุณ...</span>
                  </div>
                ) : aiRec ? (
                  <div className="mt-3.5 rounded-2xl border border-emerald-600/25 bg-[#F6FAF7] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-black text-amber-900">{aiRec.headline}</p>
                      <span className="rounded-full border border-emerald-600/35 bg-[#E8F8EE] px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                        {aiRec.providerLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{aiRec.reason}</p>

                    <ul className="mt-2.5 grid gap-1.5">
                      {aiRec.items.map((it) => (
                        <li
                          key={it.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-600/15 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <img src={it.image} alt="" width={28} height={28} className="size-7 rounded object-contain" />
                            <span className="truncate font-bold text-[#0A1F14]">
                              {it.name} ×{it.qty}
                            </span>
                          </div>
                          <span className="font-sans tabular-nums font-bold text-amber-800">฿{it.price * it.qty}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-600/15 pt-2.5">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">ยอดรับที่หน้าร้าน</p>
                        <p className="font-sans tabular-nums text-lg font-black text-[#008744]">
                          สุทธิ ฿{aiRec.subtotal}{" "}
                          <span className="text-xs font-bold text-amber-800">· รับที่หน้าร้าน 24 ชม.</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        id="ai-concierge-accept"
                        onClick={acceptAiBundle}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#00A651] bg-[#A6FF00] px-4 text-xs font-black text-[#0A1F14] shadow-xs transition active:scale-95"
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
                className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-emerald-600/30 bg-white p-5 text-[#0A1F14] shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users size={20} className="text-[#00A651]" />
                    <h3 className="font-display text-lg font-black text-[#0A1F14]">ชวนเพื่อนแวะร้าน · รับแต้มคู่</h3>
                  </div>
                  <button
                    type="button"
                    aria-label="ปิดหน้าต่างชวนเพื่อน"
                    onClick={() => setActiveModal(null)}
                    className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-[#F6FAF7] text-slate-700"
                  >
                    <X size={16} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  ใส่ชื่อเล่นหรือเบอร์สมาชิกของคุณเพื่อสร้างลิงก์ชวนเพื่อน เมื่อเพื่อนสั่งจองผ่านลิงก์นี้แวะรับที่หน้าร้าน ระบบจะบันทึกชื่อผู้แนะนำลงบิลอัตโนมัติ!
                </p>

                <label className="mt-3 grid gap-1 text-xs font-bold text-[#0A1F14]">
                  ชื่อเล่นสมาชิกของคุณ (ใช้สร้างลิงก์ชวนเพื่อน)
                  <input
                    type="text"
                    value={myRefInput}
                    maxLength={20}
                    onChange={(e) => setMyRefInput(e.target.value)}
                    placeholder={user?.displayName || "เช่น บอสปากน้ำ, เอกบุญศิริ..."}
                    className="min-h-10 rounded-xl border border-slate-300 bg-[#F6FAF7] px-3 text-base text-[#0A1F14] placeholder:text-slate-400 focus:border-[#00A651] focus:outline-none sm:text-sm"
                  />
                </label>

                <div className="mt-3 rounded-2xl border border-emerald-600/20 bg-[#F6FAF7] p-3">
                  <p className="text-[10px] font-bold text-amber-800">ลิงก์ชวนเพื่อนส่วนตัวของคุณ</p>
                  <p className="mt-0.5 break-all font-mono text-xs font-semibold text-[#0A1F14]">{shareUrl}</p>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void copyReferralLink()}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-amber-400 bg-amber-400 px-3 text-xs font-black text-zinc-950 transition active:scale-95"
                  >
                    {refCopied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{refCopied ? "คัดลอกแล้ว!" : "คัดลอกลิงก์ชวน"}</span>
                  </button>
                  <a
                    href={`${LINE_URL}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-600/35 bg-[#E8F8EE] px-3 text-xs font-extrabold text-emerald-950 no-underline transition hover:bg-emerald-100"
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
