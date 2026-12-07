import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Delete, Loader2, ShieldCheck } from "lucide-react";
import { safeSessionStorageSet } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";

// Staff backoffice pages are PIN-locked; every customer page is public.
export const BACKOFFICE_PATHS = [
  "/staff",
  "/dashboard",
  "/products",
  "/orders",
  "/bot-settings",
  "/customers",
  "/inventory",
  "/reports",
  "/logs",
];

export function isBackofficePath(pathname: string) {
  return BACKOFFICE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const STAFF_TOKEN_KEY = "jg-staff-token";
export const STAFF_EVENT = "jg-staff-change";
export type StaffSession = { token: string; expiresAt: number; role?: "staff" | "owner" };

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "รหัส PIN ไม่ถูกต้อง";
}

let restrictedFallbackSession: StaffSession | null = null;

function writeStaffSession(s: StaffSession) {
  const persisted =
    typeof sessionStorage !== "undefined" &&
    safeSessionStorageSet(sessionStorage, STAFF_TOKEN_KEY, JSON.stringify(s));
  // Keep in-memory fallback strictly when sessionStorage is blocked (e.g. Safari Private / iframe).
  restrictedFallbackSession = persisted ? null : s;
}

export function readStaffSession(): StaffSession | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(STAFF_TOKEN_KEY) ?? "null") as StaffSession | null;
    if (s && s.expiresAt > Date.now()) return s;
  } catch {
    /* ignore restricted storage; fall back to in-memory session if present */
  }
  return restrictedFallbackSession && restrictedFallbackSession.expiresAt > Date.now()
    ? restrictedFallbackSession
    : null;
}

export async function logoutStaffSession() {
  restrictedFallbackSession = null;
  try {
    sessionStorage.removeItem(STAFF_TOKEN_KEY);
  } catch {
    /* ignore */
  }
  await fetch("/api/staff-pin", { method: "DELETE", credentials: "include" }).catch(() => null);
  window.dispatchEvent(new Event(STAFF_EVENT));
}

export function PinScreen({ previewPin, onUnlock }: { previewPin: string | null; onUnlock: (s: StaffSession) => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (value = pin) => {
    if (value.length < 4 || busy) return;
    unlockSfx();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/staff-pin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pin: value }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        role?: "staff" | "owner";
        expiresAt?: number;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token || !data.expiresAt) {
        playSfx("error");
        setError(data.error ?? "รหัส PIN ไม่ถูกต้อง");
        setPin("");
        return;
      }
      playSfx(data.role === "owner" ? "vipFanfare" : "stamp");
      onUnlock({ token: data.token, expiresAt: data.expiresAt, role: data.role });
    } catch (e) {
      playSfx("error");
      setError(msgOf(e));
      setPin("");
    } finally {
      setBusy(false);
    }
  };

  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        unlockSfx();
        playSfx("tap");
        setPin((p) => (p.length < 12 ? p + e.key : p));
      } else if (e.key === "Backspace") {
        unlockSfx();
        playSfx("tap");
        setPin((p) => p.slice(0, -1));
      } else if (e.key === "Enter") {
        void submitRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const tapDigit = (d: string) => {
    unlockSfx();
    playSfx("tap");
    setPin((p) => (p.length < 12 ? p + d : p));
  };

  const tapDelete = () => {
    unlockSfx();
    playSfx("tap");
    setPin((p) => p.slice(0, -1));
  };

  return (
    <div
      className="staff-pin-glass mx-auto mt-7 w-full max-w-sm rounded-3xl border border-[#D4AF37]/45 bg-[#0b120e]/85 p-6 text-center shadow-[0_0_40px_rgba(0,166,81,0.18)] backdrop-blur-xl"
      id="staff-pin"
    >
      <p className="font-display text-lg font-bold text-[#F3EFE6]">ใส่รหัส PIN ร้าน / เจ้าของ</p>
      <p className="mt-1 text-sm text-muted">ปลดล็อกด้วยรหัสพนักงาน หรือ รหัสเจ้าของร้าน (12 ชม.)</p>
      <div className="pin-dots mt-5" aria-label={`ใส่แล้ว ${pin.length} หลัก`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <i key={i} className={i < pin.length ? "on" : ""} />
        ))}
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-[#D4AF37]/35" role="alert" id="staff-pin-error">
          {error}
        </p>
      )}
      <div className="pinpad mt-5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => tapDigit(d)} id={`pin-${d}`}>
            {d}
          </button>
        ))}
        <button type="button" aria-label="ลบ" onClick={tapDelete} id="pin-del">
          <Delete className="mx-auto" size={22} />
        </button>
        <button type="button" onClick={() => tapDigit("0")} id="pin-0">
          0
        </button>
        <button
          type="button"
          aria-label="ยืนยัน"
          className="pin-ok-btn !bg-em !text-white"
          disabled={pin.length < 4 || busy}
          onClick={() => void submit()}
          id="pin-ok"
        >
          {busy ? <Loader2 className="mx-auto animate-spin" size={22} /> : "ตกลง"}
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

export function StaffGate({
  children,
  getMode,
}: {
  children: ReactNode;
  getMode: () => Promise<{ previewPin: string | null; configured: boolean }>;
}) {
  const [state, setState] = useState<"loading" | "locked" | "open">("loading");
  const [mode, setMode] = useState<{ previewPin: string | null; configured: boolean } | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isStaffPath = isBackofficePath(pathname);
  const getModeRef = useRef(getMode);
  getModeRef.current = getMode;

  useEffect(() => {
    if (!isStaffPath) return;

    let active = true;
    const syncCookieAndStorage = async () => {
      const local = readStaffSession();
      if (local) {
        if (active) setState("open");
      } else if (active) {
        setState("loading");
      }
      // Verify server-side HttpOnly cookie via /api/staff-pin
      try {
        const res = await fetch("/api/staff-pin", { credentials: "include" });
        const data = (await res.json()) as {
          configured: boolean;
          previewPin: string | null;
          authenticated?: boolean;
          token?: string | null;
          expiresAt?: number | null;
          role?: "staff" | "owner" | null;
        };
        if (!active) return;
        setMode({ configured: Boolean(data.configured), previewPin: data.previewPin ?? null });
        if (data.authenticated && data.token && data.expiresAt) {
          writeStaffSession({ token: data.token, expiresAt: data.expiresAt, role: data.role ?? undefined });
          setState("open");
        } else if (!local) {
          setState("locked");
        }
      } catch {
        getModeRef
          .current()
          .then((m) => {
            if (active) setMode(m);
          })
          .catch(() => {
            if (active) setMode({ configured: false, previewPin: null });
          });
        if (active && !local) setState("locked");
      }
    };

    void syncCookieAndStorage();
    const checkLocal = () => {
      if (active) setState(readStaffSession() ? "open" : "locked");
    };
    window.addEventListener(STAFF_EVENT, checkLocal);
    window.addEventListener("focus", checkLocal);
    return () => {
      active = false;
      window.removeEventListener(STAFF_EVENT, checkLocal);
      window.removeEventListener("focus", checkLocal);
    };
  }, [isStaffPath]);

  if (state === "open" || !isStaffPath) return <>{children}</>;
  return (
    <div className="wrap relative flex min-h-screen max-w-lg flex-col items-center justify-center pb-10 pt-16" id="staff-gate">
      <Link
        to="/"
        id="staff-back-home"
        className="staff-back-btn fixed left-4 top-4 z-40 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#D4AF37]/45 bg-[#0b120e]/85 px-4 py-1.5 text-xs font-semibold text-[#F3EFE6] no-underline shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md transition hover:border-[#D4AF37]/80 hover:text-[#FFF0A8] sm:left-6 sm:top-6 sm:text-sm"
      >
        <span aria-hidden="true">←</span>
        <span>กลับหน้าหลัก</span>
      </Link>
      <img
        src="/brand/logo-hd-2026/logo-hero.webp"
        alt="JAGUAR SPK"
        width={720}
        height={318}
        decoding="async"
        className="h-24 w-auto"
        onError={(e) => (e.currentTarget.style.display = "none")}
      />
      <p className="kicker mt-4 flex items-center gap-1.5">
        <ShieldCheck size={14} /> เฉพาะพนักงาน &amp; เจ้าของร้าน
      </p>
      <h1 className="mt-1 font-display text-2xl font-extrabold italic">JAGUAR SPK ระบบภายในร้าน</h1>
      {state === "loading" || !mode ? (
        <div className="mt-10 text-muted">
          <Loader2 className="animate-spin" />
        </div>
      ) : !mode.configured ? (
        <p className="mt-6 text-sm text-muted">ยังไม่ได้ตั้งรหัส PIN ในระบบ</p>
      ) : (
        <PinScreen
          previewPin={mode.previewPin}
          onUnlock={(s) => {
            writeStaffSession(s);
            setState("open");
            window.dispatchEvent(new Event(STAFF_EVENT));
          }}
        />
      )}
    </div>
  );
}
