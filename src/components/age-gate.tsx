import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ShieldCheck } from "lucide-react";

export const AGE_OK_KEY = "jaguar-spk-age-ok-v1";
export const AGE_OK_EVENT = "jg-age-ok";

/** Thai law: cannabis & kratom sales are 20+ only. Remember the answer per device. */
export function AgeGate() {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Move keyboard focus into the dialog as soon as it appears
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      cardRef.current?.querySelector<HTMLElement>("button")?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [open, denied]);

  useEffect(() => {
    try {
      if (localStorage.getItem(AGE_OK_KEY) !== "1") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  const accept = () => {
    try {
      localStorage.setItem(AGE_OK_KEY, "1");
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

  // Keep Tab / Shift+Tab cycling inside the dialog (focus trap)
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
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title" onKeyDown={trap}>
      <div className="gate-card" ref={cardRef} tabIndex={-1}>
        <img
          src="/brand/mascot/pose-chill.webp"
          alt="มาสคอต JAGUAR SPK"
          width={514}
          height={760}
          loading="lazy"
          decoding="async"
          className="mx-auto -mt-16 h-36 w-auto object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.7)]"
        />
        <p className="kicker mt-4">JAGUAR SPK · เฉพาะผู้มีอายุ 20 ปีขึ้นไป</p>
        <h2 id="gate-title" className="mt-2 font-display text-2xl font-semibold">
          คุณอายุ 20 ปีขึ้นไปหรือไม่?
        </h2>
        <p className="lede mt-2 text-sm">
          เว็บไซต์นี้มีสินค้ากัญชาและเครื่องดื่มสมุนไพร จำหน่ายเฉพาะผู้มีอายุ 20 ปีบริบูรณ์ขึ้นไป
          ไม่จำหน่ายแก่สตรีมีครรภ์และสตรีให้นมบุตร
        </p>
        {denied ? (
          <p className="mt-6 rounded-xl bg-bg/60 p-3 text-sm text-gold ring-1 ring-line">
            ขออภัย เราให้บริการเฉพาะผู้มีอายุ 20 ปีขึ้นไปเท่านั้น
          </p>
        ) : (
          <div className="mt-6 grid gap-2">
            <button type="button" className="btn btn-primary w-full" onClick={accept} id="age-yes">
              <ShieldCheck size={18} /> ใช่ ฉันอายุ 20+ แล้ว
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={() => setDenied(true)} id="age-no">
              ยังไม่ถึง
            </button>
          </div>
        )}
        <p className="mt-4 text-xs text-muted">ต้องแสดงบัตรประชาชนตอนรับสินค้า</p>
      </div>
    </div>
  );
}
