import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ShieldCheck } from "lucide-react";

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

/** Thai law: cannabis & kratom sales are 20+ only. Compact 30-day bottom sheet. */
export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      const h = window.location.hostname.toLowerCase();
      const onCardPortal =
        p === "/card" ||
        p === "/cannabis-card" ||
        p === "/login" ||
        p === "/qr" ||
        h.startsWith("card.") ||
        h.startsWith("member.") ||
        h.startsWith("vip.") ||
        h.startsWith("stamp.") ||
        h.includes("-card.") ||
        h.includes("-member.") ||
        h.includes("-vip.");
      if (onCardPortal) return;
    }
    if (!readAgeAcceptedSync()) setOpen(true);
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
      className="fixed inset-x-0 bottom-0 z-[120] flex justify-center bg-black/55 px-2 pb-[env(safe-area-inset-bottom)] pt-8 sm:items-end sm:px-4 sm:pb-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-title"
      onKeyDown={trap}
      suppressHydrationWarning
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className="w-full max-w-md max-h-[44vh] overflow-y-auto rounded-t-3xl border border-[#00A651]/45 bg-[#0B1220]/98 px-5 py-4 text-center sm:rounded-3xl"
      >
        <div className="flex items-center justify-center gap-3">
          <img
            src="/brand/mascot/3066.png"
            alt="มาสคอต JAGUAR SPK ยืนยันอายุ 20+"
            width={56}
            height={84}
            decoding="async"
            className="h-14 w-auto shrink-0 select-none object-contain"
          />
          <div className="text-left">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FFC400]">
              <img
                src="/icons/3d/badge-20plus.webp"
                alt=""
                aria-hidden="true"
                width={20}
                height={20}
                decoding="async"
                className="size-5 shrink-0 object-contain"
              />
              <span>JAGUAR SPK · เฉพาะผู้มีอายุ 20 ปีขึ้นไป</span>
            </p>
            <h2 id="gate-title" className="mt-0.5 font-display text-base font-bold text-white sm:text-lg">
              ยืนยันอายุ 20 ปีบริบูรณ์ก่อนเข้าดูเมนู
            </h2>
          </div>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
          จำหน่ายเฉพาะผู้มีอายุ 20+ (ไม่จำหน่ายแก่สตรีมีครรภ์/ให้นมบุตร) · แสดงบัตรประชาชนเมื่อรับสินค้า
        </p>
        {denied ? (
          <p className="mt-3 rounded-xl border border-[#00A651]/35 bg-[#050816] p-2.5 text-xs text-[#FFC400]">
            ขออภัย เราให้บริการเฉพาะผู้มีอายุ 20 ปีขึ้นไปเท่านั้น
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#A6FF00] px-4 font-display text-sm font-extrabold text-[#050816] transition hover:brightness-105 active:scale-95"
              onClick={accept}
              id="age-yes"
            >
              <ShieldCheck size={16} /> ยืนยันอายุ 20+ เข้าดูเมนู
            </button>
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#00A651]/35 bg-[#0D1F10] px-4 text-xs font-semibold text-[#94A3B8] transition hover:text-white active:scale-95"
              onClick={() => setDenied(true)}
              id="age-no"
            >
              ยังไม่ถึง
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
