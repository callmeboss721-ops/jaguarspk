import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Delete, Loader2, ShieldCheck } from "lucide-react";
import { staffLogin } from "@/lib/loyalty-api";

/** Customer-facing pages reached by scanning the counter QR — never staff-locked. */
// Only /staff is PIN-locked; every customer page is public.

export const STAFF_TOKEN_KEY = "jg-staff-token";
export const STAFF_EVENT = "jg-staff-change";
export type StaffSession = { token: string; expiresAt: number };

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด ลองใหม่";
}

export function readStaffSession(): StaffSession | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(STAFF_TOKEN_KEY) ?? "null") as StaffSession | null;
    return s && s.expiresAt > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function PinScreen({ previewPin, onUnlock }: { previewPin: string | null; onUnlock: (s: StaffSession) => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (value = pin) => {
    if (value.length < 4 || busy) return;
    setBusy(true);
    setError(null);
    try {
      onUnlock(await staffLogin({ data: { pin: value } }));
    } catch (e) {
      setError(msgOf(e));
      setPin("");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 12 ? p + e.key : p));
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
      else if (e.key === "Enter") void submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="gate-card mx-auto mt-8 w-full max-w-sm" style={{ animation: "none" }} id="staff-pin">
      <p className="font-display text-lg font-bold">ใส่ PIN พนักงาน</p>
      <p className="mt-1 text-sm text-muted">เครื่องนี้จะปลดล็อก 12 ชม. (หนึ่งกะ)</p>
      <div className="pin-dots mt-5" aria-label={`ใส่แล้ว ${pin.length} หลัก`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <i key={i} className={i < pin.length ? "on" : ""} />
        ))}
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="staff-pin-error">
          {error}
        </p>
      )}
      <div className="pinpad mt-5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => setPin((p) => (p.length < 12 ? p + d : p))} id={`pin-${d}`}>
            {d}
          </button>
        ))}
        <button type="button" aria-label="ลบ" onClick={() => setPin((p) => p.slice(0, -1))} id="pin-del">
          <Delete className="mx-auto" size={22} />
        </button>
        <button type="button" onClick={() => setPin((p) => (p.length < 12 ? p + "0" : p))} id="pin-0">
          0
        </button>
        <button
          type="button"
          aria-label="ยืนยัน"
          className="!bg-em !text-white"
          disabled={pin.length < 4 || busy}
          onClick={() => void submit()}
          id="pin-ok"
        >
          {busy ? <Loader2 className="mx-auto animate-spin" size={22} /> : "OK"}
        </button>
      </div>
      {previewPin && (
        <p className="mt-4 text-xs text-muted" id="staff-preview-pin">
          โหมดพรีวิว: PIN ทดลอง <b className="text-ink">{previewPin}</b> (ใช้ไม่ได้บนเว็บจริง)
        </p>
      )}
    </div>
  );
}


/** Whole-site lock: nothing renders until a staff PIN session exists. */
export function StaffGate({ children, getMode }: { children: ReactNode; getMode: () => Promise<{ previewPin: string | null; configured: boolean }> }) {
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [mode, setMode] = useState<{ previewPin: string | null; configured: boolean } | null>(null);

  useEffect(() => {
    const check = () => setState(readStaffSession() ? "open" : "locked");
    check();
    window.addEventListener(STAFF_EVENT, check);
    window.addEventListener("focus", check);
    const id = window.setInterval(check, 15000);
    getMode().then(setMode).catch(() => setMode({ configured: false, previewPin: null }));
    return () => {
      window.removeEventListener(STAFF_EVENT, check);
      window.removeEventListener("focus", check);
      window.clearInterval(id);
    };
  }, [getMode]);

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isStaffPath = ["/staff"].some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (state === "open" || !isStaffPath) return <>{children}</>;
  return (
    <div className="wrap flex min-h-screen max-w-lg flex-col items-center justify-center py-10" id="staff-gate">
      <img src="/brand/logo-hd-2026/logo-hero.webp" alt="JAGUAR SPK" className="h-24 w-auto" onError={(e) => ((e.currentTarget.style.display = "none"))} />
      <p className="kicker mt-4 flex items-center gap-1.5">
        <ShieldCheck size={14} /> เฉพาะพนักงาน · Staff only
      </p>
      <h1 className="mt-1 font-display text-2xl font-extrabold italic">JAGUAR SPK ระบบภายในร้าน</h1>
      {state === "loading" || !mode ? (
        <div className="mt-10 text-muted">
          <Loader2 className="animate-spin" />
        </div>
      ) : !mode.configured ? (
        <p className="mt-6 text-sm text-muted">ยังไม่ได้ตั้งรหัส PIN พนักงาน (STAFF_PIN)</p>
      ) : (
        <PinScreen
          previewPin={mode.previewPin}
          onUnlock={(s) => {
            sessionStorage.setItem(STAFF_TOKEN_KEY, JSON.stringify(s));
            setState("open");
            window.dispatchEvent(new Event(STAFF_EVENT));
          }}
        />
      )}
    </div>
  );
}
