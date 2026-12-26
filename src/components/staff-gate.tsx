import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Delete, Loader2 } from "lucide-react";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";
import { getStorefrontHref } from "@/lib/domain-mode";
import { safeSessionStorageSet } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { StatusPill } from "@/components/ui/status-pill";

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
/** One-shot notice shown above the PIN screen (e.g. session expired). */
export const STAFF_NOTICE_KEY = "jg-staff-notice";
export type StaffSession = { token: string; expiresAt: number; role?: "staff" | "owner" };

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "รหัส PIN ไม่ถูกต้อง";
}

let restrictedFallbackSession: StaffSession | null = null;

export type StaffPinStatus = {
  configured: boolean;
  previewPin: string | null;
  session: StaffSession | null;
  /** True when neither the API nor the fallback could be reached (network down). */
  unreachable?: boolean;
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
      if (!res.ok) throw new Error(`staff-pin HTTP ${res.status}`);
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
      return { configured: false, previewPin: null, session: readStaffSession(), unreachable: true };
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
      playSfx(data.role === "owner" ? "vipFanfare" : "unlock");
      // Loaded on demand: the voice pack is only needed after a successful unlock.
      void import("@/lib/voice").then((m) => m.announceVoice("staff_welcome", { delayMs: 220 }));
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
        playSfx("keypad");
        setPin((p) => (p.length < 12 ? p + e.key : p));
      } else if (e.key === "Backspace") {
        unlockSfx();
        playSfx("remove");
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
    playSfx("keypad");
    setPin((p) => (p.length < 12 ? p + d : p));
  };

  const tapDelete = () => {
    unlockSfx();
    playSfx("remove");
    setPin((p) => p.slice(0, -1));
  };

  return (
    <div
      className="mx-auto mt-5 w-full max-w-sm rounded-[24px] border border-white/12 bg-[#131C20]/94 p-6 text-center text-[#F1F6F4] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl"
      id="staff-pin"
    >
      <img
        src="/assets/screens/back_pin_ocr_status/staff-pin-shield.png"
        alt="ตรายืนยันสิทธิ์พนักงาน JAGUAR SPK"
        width={88}
        height={88}
        decoding="async"
        className="mx-auto mb-2.5 size-20 select-none object-contain drop-shadow-[0_10px_22px_rgba(0,212,255,0.3)]"
      />
      <StatusPill status="pin" id="staff-pin-locked-pill" className="mb-2" />
      <p className="font-display text-lg font-bold tracking-tight text-white">ใส่รหัส PIN ร้าน / เจ้าของ</p>
      <p className="mt-1 text-xs font-medium text-[#9AB0A8]">
        ปลดล็อกด้วยรหัสพนักงาน หรือรหัสเจ้าของร้าน <span className="whitespace-nowrap">(12 ชม.)</span>
      </p>
      <div className="pin-dots mt-5" aria-label={`ใส่แล้ว ${pin.length} หลัก`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <i
            key={i}
            className={
              i < pin.length
                ? "on !border-[#A6FF00] !bg-[#A6FF00]"
                : "!border-white/20 !bg-[#0B1114]"
            }
          />
        ))}
      </div>
      {error && (
        <p className="mt-4 rounded-xl border border-rose-500/45 bg-rose-500/15 p-2.5 text-xs font-bold text-rose-200" role="alert" id="staff-pin-error">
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
          className="pin-ok-btn !rounded-full !border-[#00E676]/55 !bg-[#A6FF00] !font-extrabold !text-[#050816] hover:brightness-105"
          disabled={pin.length < 4 || busy}
          onClick={() => void submit()}
          id="pin-ok"
        >
          {busy ? <Loader2 className="mx-auto animate-spin" size={20} /> : "ตกลง"}
        </button>
      </div>
      {previewPin && (
        <p className="mt-4 text-xs font-medium text-[#9AB0A8]" id="staff-preview-pin">
          โหมดพรีวิว: PIN ทดลอง <b className="font-mono tabular-nums text-[#A6FF00]">{previewPin}</b> (ใช้ไม่ได้บนเว็บจริง)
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
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isStaffPath = isBackofficePath(pathname);
  const getModeRef = useRef(getMode);
  getModeRef.current = getMode;

  useEffect(() => {
    if (!isStaffPath) return;

    let active = true;
    const readNotice = () => {
      try {
        const n = sessionStorage.getItem(STAFF_NOTICE_KEY);
        if (n) {
          sessionStorage.removeItem(STAFF_NOTICE_KEY);
          if (active) setNotice(n);
        }
      } catch {
        /* ignore restricted storage */
      }
    };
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
        setLoadError(false);
      } else if (!local) {
        setState("locked");
        setLoadError(Boolean(status.unreachable));
        readNotice();
      }
    };

    void syncCookieAndStorage();
    const checkLocal = () => {
      if (!active) return;
      const open = Boolean(readStaffSession());
      setState(open ? "open" : "locked");
      if (!open) readNotice();
    };
    window.addEventListener(STAFF_EVENT, checkLocal);
    window.addEventListener("focus", checkLocal);
    return () => {
      active = false;
      window.removeEventListener(STAFF_EVENT, checkLocal);
      window.removeEventListener("focus", checkLocal);
    };
  }, [isStaffPath, retryNonce]);

  if (state === "open" || !isStaffPath) return <>{children}</>;
  return (
    <div
      className="relative flex min-h-screen w-full flex-col items-center justify-center bg-[#080F14] bg-[url('/assets/backgrounds/bg-staff-mobile-dark.webp')] bg-cover bg-center px-4 pt-16 pb-10 text-[#F1F6F4] md:bg-[url('/assets/backgrounds/bg-staff-desktop-dark.webp')]"
      id="staff-gate"
    >
      <a
        href={getStorefrontHref("/")}
        id="staff-back-home"
        className="fixed top-3 left-3 z-40 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#00D4FF]/30 bg-[#131C20]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#F1F6F4] no-underline shadow-md transition hover:border-[#A6FF00] active:scale-95 md:top-6 md:left-6 md:min-h-11 md:px-3.5 md:py-1 md:text-xs"
      >
        <BadgeIcon name="ui-back" size="sm" />
        <span>กลับหน้าหลัก</span>
      </a>
      <div className="flex justify-center">
        <CleanWordmark compact showAvatar showCrown avatarSize={32} />
      </div>
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#00D4FF]/35 bg-[#131C20]/90 px-3 py-1 text-[11px] font-extrabold text-[#00D4FF] md:mt-4">
        <BadgeIcon name="ui-unlock" size="2xs" />
        <span>เฉพาะพนักงานหน้าร้าน &amp; เจ้าของร้าน</span>
      </p>
      <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">JAGUAR SPK · หลังบ้านร้าน</h1>
      {state === "loading" || !mode ? (
        <div className="mt-8 text-[#00E676]">
          <Loader2 className="animate-spin" />
        </div>
      ) : loadError ? (
        <div
          id="staff-offline"
          role="alert"
          className="mx-auto mt-6 w-full max-w-sm rounded-[24px] border border-white/15 bg-[#131C20] p-6 text-center"
        >
          <p className="font-display text-lg font-bold text-white">เชื่อมต่อเซิร์ฟเวอร์ไม่ได้</p>
          <p className="mt-2 text-sm text-[#9AB0A8]">
            ตรวจสอบการเชื่อมต่อ แล้วลองใหม่อีกครั้ง (session ที่ยังใช้งานได้จะไม่ถูกล็อกออก)
          </p>
          <button
            type="button"
            id="staff-retry"
            className="mt-4 min-h-11 w-full rounded-xl border border-[#A6FF00]/55 bg-[#A6FF00] px-4 text-sm font-extrabold text-[#050816] transition active:scale-95"
            onClick={() => {
              setLoadError(false);
              setState("loading");
              setRetryNonce((n) => n + 1);
            }}
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      ) : !mode.configured ? (
        <p id="staff-off" className="mt-6 text-sm font-medium text-[#9AB0A8]">ยังไม่ได้ตั้งรหัส PIN ในระบบ</p>
      ) : (
        <>
          {notice && (
            <p
              role="status"
              id="staff-notice"
              className="mt-4 max-w-sm rounded-xl border border-amber-400/45 bg-amber-400/15 px-4 py-2 text-center text-xs font-bold text-amber-200"
            >
              {notice}
            </p>
          )}
          <PinScreen
            previewPin={mode.previewPin}
            onUnlock={(s) => {
              writeStaffSession(s);
              setState("open");
              window.dispatchEvent(new Event(STAFF_EVENT));
            }}
          />
        </>
      )}
    </div>
  );
}
