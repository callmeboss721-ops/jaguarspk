import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { pushDataLayer } from "@/lib/gtm";
import { isAgeGateRequired } from "@/lib/age-gate-policy";

export const AGE_OK_KEY = "jaguar-spk-age-ok-v1";
export const AGE_OK_EXP_KEY = "jaguar-spk-age-ok-exp-v1";
export const AGE_OK_EVENT = "jg-age-ok";
const AGE_OK_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function readAgeAcceptedSync(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const rawExp = localStorage.getItem(AGE_OK_EXP_KEY);
    if (rawExp) {
      const exp = Number(rawExp);
      if (Number.isFinite(exp) && exp > Date.now()) return true;
    }
    if (localStorage.getItem(AGE_OK_KEY) === "1") {
      localStorage.setItem(AGE_OK_EXP_KEY, String(Date.now() + AGE_OK_TTL_MS));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (isAgeGateRequired(window.location.pathname, window.location.hostname) && !readAgeAcceptedSync()) {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      cardRef.current?.querySelector<HTMLElement>("button")?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [open, denied]);

  if (!open) return null;

  const accept = () => {
    try {
      localStorage.setItem(AGE_OK_KEY, "1");
      localStorage.setItem(AGE_OK_EXP_KEY, String(Date.now() + AGE_OK_TTL_MS));
    } catch {
      /* private mode — just close */
    }
    pushDataLayer("age_gate_confirm");
    setOpen(false);
    try {
      window.dispatchEvent(new Event(AGE_OK_EVENT));
    } catch {
      /* ignore */
    }
  };

  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !cardRef.current) return;
    const items = [...cardRef.current.querySelectorAll<HTMLElement>("button")];
    if (items.length === 0) {
      e.preventDefault();
      cardRef.current.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!cardRef.current.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
      style={{
        backgroundColor: "#050816",
        backgroundImage: `radial-gradient(circle at 50% 50%, rgba(5, 8, 22, 0.34) 0%, rgba(5, 8, 22, 0.06) 72%, rgba(5, 8, 22, 0.14) 100%), url(${BRAND_ASSETS.backgrounds.front_agegate_mobile})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-title"
      onKeyDown={trap}
      suppressHydrationWarning
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#A6FF00]/25 bg-[#0D1F10]/85 px-6 py-6 text-center text-[#F4F9F5] shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-md"
      >
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute -top-1 -left-1 size-16 select-none object-contain opacity-65"
        />
        <img
          src={BRAND_ASSETS.decor_front.icicle_corner}
          alt=""
          aria-hidden="true"
          width={96}
          height={96}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute -top-1 -right-1 size-16 -scale-x-100 select-none object-contain opacity-65"
        />

        <img
          src={BRAND_ASSETS.screens_front.badge_20plus}
          alt="เฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป"
          width={96}
          height={96}
          decoding="async"
          className="mx-auto h-24 w-24 select-none object-contain drop-shadow-[0_10px_24px_rgba(0,166,81,0.45)]"
        />

        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#A6FF00]/30 bg-[#050816]/80 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#FFC400] uppercase">
          JAGUAR SPK · เฉพาะผู้มีอายุ 20 ปีขึ้นไป
        </p>

        <h2 id="gate-title" className="mt-2 font-display text-xl font-extrabold text-white sm:text-2xl">
          ยืนยันอายุ 20 ปีบริบูรณ์ก่อนเข้าดูเมนู
        </h2>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          จำหน่ายหน้าร้านเฉพาะผู้มีอายุ 20+ (ไม่จำหน่ายแก่สตรีมีครรภ์/ให้นมบุตร) · แสดงบัตรประชาชนเมื่อรับสินค้าที่หน้าร้านซอยบุญศิริ 6
        </p>

        {denied ? (
          <p className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-3 text-xs font-bold text-amber-200">
            ขออภัย เราให้บริการเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไปเท่านั้น
          </p>
        ) : (
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={accept}
              id="age-yes"
              style={{
                backgroundImage: `url(${BRAND_ASSETS.ui_chrome.btn_primary})`,
              }}
              className="jg-cyber-chrome-btn mx-auto inline-flex h-[84px] w-[236px] items-center justify-center rounded-full !border-0 bg-[length:100%_100%] bg-center bg-no-repeat px-5 font-display text-xs font-extrabold tracking-wide text-white !outline-none drop-shadow-[0_6px_18px_rgba(0,166,81,0.45)] transition hover:brightness-110 focus-visible:!outline-none focus-visible:ring-2 focus-visible:ring-[#A6FF00]/65 active:scale-95 sm:h-[92px] sm:w-[264px] sm:text-sm"
            >
              <span className="whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                ยืนยันอายุ 20+ เข้าสู่ร้าน
              </span>
            </button>
            <button
              type="button"
              className="mx-auto inline-flex min-h-10 items-center justify-center rounded-full border border-white/15 bg-[#050816]/75 px-5 text-xs font-bold text-slate-300 transition hover:border-white/35 hover:text-white active:scale-95"
              onClick={() => setDenied(true)}
              id="age-no"
            >
              อายุยังไม่ถึง 20 ปี
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
