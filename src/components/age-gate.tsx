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
        className="w-full max-w-md max-h-[38vh] overflow-y-auto rounded-t-3xl border border-[#d8b75e]/35 bg-gradient-to-b from-[#0e1915]/98 to-[#060a08]/98 px-5 py-4 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_-12px_40px_rgba(0,0,0,0.8)] sm:rounded-3xl"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFC400]">
          JAGUAR SPK · เฉพาะผู้มีอายุ 20 ปีขึ้นไป
        </p>
        <h2 id="gate-title" className="mt-1 font-display text-lg font-bold text-[#F3EEE3]">
          ยืนยันอายุ 20 ปีบริบูรณ์ก่อนเข้าดูเมนู
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#98A39D]">
          จำหน่ายเฉพาะผู้มีอายุ 20+ (ไม่จำหน่ายแก่สตรีมีครรภ์/ให้นมบุตร) · แสดงบัตรประชาชนเมื่อรับสินค้า
        </p>
        {denied ? (
          <p className="mt-3 rounded-xl bg-black/50 p-2.5 text-xs text-[#FFC400] ring-1 ring-[#1F2824]">
            ขออภัย เราให้บริการเฉพาะผู้มีอายุ 20 ปีขึ้นไปเท่านั้น
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="btn btn-primary h-10 flex-1 px-4 text-sm font-bold"
              onClick={accept}
              id="age-yes"
            >
              <ShieldCheck size={16} /> ยืนยันอายุ 20+ เข้าดูเมนู
            </button>
            <button
              type="button"
              className="btn btn-ghost h-10 px-4 text-xs"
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
