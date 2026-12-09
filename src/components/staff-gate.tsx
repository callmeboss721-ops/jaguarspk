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

export type StaffPinStatus = {
  configured: boolean;
  previewPin: string | null;
  session: StaffSession | null;
};

let cachedPinMode: { configured: boolean; previewPin: string | null; at: number } | null = null;
let inflightPinStatus: Promise<StaffPinStatus> | null = null;
const PIN_CACHE_TTL_MS = 15_000;

export function readCachedPinMode(): { configured: boolean; previewPin: string | null } | null {
  if (cachedPinMode && Date.now() - cachedPinMode.at < PIN_CACHE_TTL_MS) {
    return { configured: cachedPinMode.configured, previewPin: cachedPinMode.previewPin };
  }
  return null;
}

export function primeCachedPinMode(mode: { configured: boolean; previewPin: string | null }) {
  cachedPinMode = { ...mode, at: Date.now() };
}

export function fetchStaffPinStatus(
  fallbackGetMode?: () => Promise<{ previewPin: string | null; configured: boolean }>,
  force = false,
): Promise<StaffPinStatus> {
  if (!force && inflightPinStatus) return inflightPinStatus;

  const p = (async (): Promise<StaffPinStatus> => {
    try {
      const res = await fetch("/api/staff-pin", { credentials: "include" });
      const data = (await res.json()) as {
        configured?: boolean;
        previewPin?: string | null;
        authenticated?: boolean;
        token?: string | null;
        expiresAt?: number | null;
        role?: "staff" | "owner" | null;
      };
      const mode = { configured: Boolean(data.configured), previewPin: data.previewPin ?? null };
      primeCachedPinMode(mode);
      if (data.authenticated && data.token && data.expiresAt) {
        const role: "staff" | "owner" =
          data.role === "owner" || data.role === "staff"
            ? data.role
            : data.token.startsWith("owner.")
              ? "owner"
              : "staff";
        const session: StaffSession = { token: data.token, expiresAt: data.expiresAt, role };
        writeStaffSession(session);
        return { ...mode, session };
      }
      return { ...mode, session: null };
    } catch {
      if (fallbackGetMode) {
        try {
          const m = await fallbackGetMode();
          primeCachedPinMode(m);
          return { ...m, session: readStaffSession() };
        } catch {
          /* fall through */
        }
      }
      return { configured: false, previewPin: null, session: readStaffSession() };
    }
  })().finally(() => {
    if (inflightPinStatus === p) inflightPinStatus = null;
  });

  inflightPinStatus = p;
  return p;
}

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
  inflightPinStatus = null;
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
      className="mx-auto mt-6 w-full max-w-sm rounded-[26px] border border-[#d8b75e]/28 bg-gradient-to-b from-[#101c17]/95 to-[#070d0b]/96 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_24px_60px_rgba(0,0,0,0.65)]"
      id="staff-pin"
    >
      <p className="font-display text-lg font-bold tracking-tight text-[#F8FAFC]">ใส่รหัส PIN ร้าน / เจ้าของ</p>
      <p className="mt-1 text-xs text-[#94A3B8]">
        ปลดล็อกด้วยรหัสพนักงาน หรือรหัสเจ้าของร้าน <span className="whitespace-nowrap">(12 ชม.)</span>
      </p>
      <div className="pin-dots mt-5" aria-label={`ใส่แล้ว ${pin.length} หลัก`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <i
            key={i}
            className={
              i < pin.length
                ? "on !border-[#6ef5a9] !bg-[#10b981] shadow-[0_0_12px_rgba(16,185,129,0.75)]"
                : "!border-[#2a3b34]"
            }
          />
        ))}
      </div>
      {error && (
        <p className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/12 p-2.5 text-xs font-medium text-rose-200" role="alert" id="staff-pin-error">
          {error}
        </p>
      )}
      <div className="pinpad mt-5">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => tapDigit(d)} id={`pin-${d}`} className="tabular-nums">
            {d}
          </button>
        ))}
        <button type="button" aria-label="ลบ" onClick={tapDelete} id="pin-del">
          <Delete className="mx-auto" size={20} />
        </button>
        <button type="button" onClick={() => tapDigit("0")} id="pin-0" className="tabular-nums">
          0
        </button>
        <button
          type="button"
          aria-label="ยืนยัน"
          className="pin-ok-btn !rounded-full !border-[#76f5ad]/65 !bg-gradient-to-b !from-[#49e88f] !via-[#10b981] !to-[#05875a] !font-bold !text-[#03140b] shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_8px_20px_-6px_rgba(16,185,129,0.7)] hover:brightness-105"
          disabled={pin.length < 4 || busy}
          onClick={() => void submit()}
          id="pin-ok"
        >
          {busy ? <Loader2 className="mx-auto animate-spin" size={20} /> : "ตกลง"}
        </button>
      </div>
      {previewPin && (
        <p className="mt-4 text-xs text-[#94A3B8]" id="staff-preview-pin">
          โหมดพรีวิว: PIN ทดลอง <b className="font-mono tabular-nums text-[#F8FAFC]">{previewPin}</b> (ใช้ไม่ได้บนเว็บจริง)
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
      const cachedMode = readCachedPinMode();
      if (cachedMode && active) setMode(cachedMode);
      const local = readStaffSession();
      if (local) {
        if (active) setState("open");
      } else if (active) {
        setState("loading");
      }
      const status = await fetchStaffPinStatus(() => getModeRef.current());
      if (!active) return;
      setMode({ configured: status.configured, previewPin: status.previewPin });
      if (status.session) {
        setState("open");
      } else if (!local) {
        setState("locked");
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
    <div
      className="relative flex min-h-screen w-full flex-col items-center justify-center bg-[#060a08] bg-cover bg-center px-4 pb-10 pt-16 text-[#F8FAFC]"
      id="staff-gate"
    >
      <Link
        to="/"
        id="staff-back-home"
        className="fixed left-4 top-4 z-40 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#d8b75e]/45 bg-gradient-to-b from-[#231d12] to-[#100d08] px-4 py-1.5 text-xs font-semibold text-[#f7e5b0] no-underline shadow-[inset_0_1px_0_rgba(255,236,179,0.28),0_6px_16px_rgba(0,0,0,0.45)] transition hover:border-[#ebd082] hover:brightness-110 sm:left-6 sm:top-6"
      >
        <img
          src="/brand/backoffice-icons/png_64/01-btn-back.png"
          alt=""
          aria-hidden="true"
          width={20}
          height={20}
          decoding="async"
          className="pointer-events-none size-5 shrink-0 select-none object-contain"
        />
        <span>กลับหน้าร้าน</span>
      </Link>
      <img
        src="/brand/master-2026/02_mascots_and_props/prop-crown-24k-gold.webp"
        alt=""
        aria-hidden="true"
        width={360}
        height={244}
        decoding="async"
        className="pointer-events-none -mb-2 h-9 w-auto select-none object-contain drop-shadow-[0_6px_16px_rgba(255,196,0,0.4)]"
      />
      <img
        src="/icons/icon-192.png"
        alt="JAGUAR SPK"
        width={56}
        height={56}
        decoding="async"
        className="size-14 rounded-2xl border border-[#252C3D] object-cover shadow-md"
        onError={(e) => (e.currentTarget.style.display = "none")}
      />
      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#2D5BFF]/35 bg-[#2D5BFF]/14 px-3 py-1 text-[11px] font-semibold text-[#93B4FF]">
        <ShieldCheck size={13} /> เฉพาะพนักงาน &amp; เจ้าของร้าน
      </p>
      <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">JAGUAR SPK · หลังบ้านร้าน</h1>
      {state === "loading" || !mode ? (
        <div className="mt-8 text-[#2D5BFF]">
          <Loader2 className="animate-spin" />
        </div>
      ) : !mode.configured ? (
        <p className="mt-6 text-sm text-[#94A3B8]">ยังไม่ได้ตั้งรหัส PIN ในระบบ</p>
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
