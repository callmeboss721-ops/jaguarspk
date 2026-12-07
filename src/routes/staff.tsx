import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { getStaffMode } from "@/lib/loyalty-api";
import { parsePageParam } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { isLegacyOrOwnerView, type LegacyOwnerView } from "@/lib/staff-views";
import {
  PinScreen,
  STAFF_TOKEN_KEY,
  logoutStaffSession,
  readStaffSession,
  type StaffSession,
} from "@/components/staff-gate";

const JaguarOwnerDashboard = lazy(() =>
  import("@/components/ui/jaguar-owner-dashboard").then((m) => ({
    default: m.JaguarOwnerDashboard,
  })),
);

const StaffMemberConsole = lazy(() =>
  import("@/components/staff-member-console").then((m) => ({
    default: m.StaffMemberConsole,
  })),
);

export type StaffSearchParams = {
  view?: LegacyOwnerView;
  pick?: string;
  page?: number;
};

export const Route = createFileRoute("/staff")({
  validateSearch: (s: Record<string, unknown>): StaffSearchParams => {
    const view = isLegacyOrOwnerView(s.view) ? s.view : undefined;
    const toSearchStr = (val: unknown): string | undefined => {
      if (typeof val === "string") return val.trim().slice(0, 64) || undefined;
      if (typeof val === "number" && Number.isFinite(val)) return String(val).trim().slice(0, 64) || undefined;
      return undefined;
    };
    const pick = toSearchStr(s.pick) ?? toSearchStr(s.member);
    const page = parsePageParam(s.page);
    const out: StaffSearchParams = {};
    if (view) out.view = view;
    if (pick) out.pick = pick;
    if (page !== undefined) out.page = page;
    return out;
  },
  head: () => ({ meta: [{ title: "พนักงาน · ปั๊มแต้ม · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: StaffPage,
});

const NAME_KEY = "jg-staff-name";

type Toast = { msg: string; error?: boolean } | null;

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";
}

function isExpired(msg: string) {
  return msg.includes("PIN ใหม่");
}

function safeSaveSession(session: StaffSession) {
  try {
    sessionStorage.setItem(STAFF_TOKEN_KEY, JSON.stringify(session));
  } catch {
    /* ignore storage write errors in restricted browsing contexts */
  }
}

function safeReadStaffName(): string {
  try {
    return sessionStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function safeSaveStaffName(name: string) {
  try {
    sessionStorage.setItem(NAME_KEY, name);
  } catch {
    /* ignore */
  }
}

function BackofficeLoadingFallback({ label = "กำลังโหลดระบบหลังบ้าน..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 rounded-2xl border border-[#252C3D] bg-[#161B26] px-6 py-12 text-center text-[#F8FAFC]"
    >
      <div className="flex size-12 items-center justify-center rounded-2xl border border-[#2D5BFF]/35 bg-[#2D5BFF]/14 text-[#7DA0FF]">
        <ShieldCheck size={22} />
      </div>
      <div className="flex items-center gap-2 text-sm font-semibold text-[#94A3B8]">
        <Loader2 size={16} className="animate-spin text-[#2D5BFF]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

function StaffPage() {
  const [mode, setMode] = useState<{ configured: boolean; previewPin: string | null } | null>(null);
  const [session, setSession] = useState<StaffSession | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  useEffect(() => {
    unlockSfx();
  }, []);

  useEffect(() => {
    let active = true;
    const local = readStaffSession();
    if (local) setSession(local);
    fetch("/api/staff-pin", { credentials: "include" })
      .then((r) => r.json())
      .then(
        (d: {
          configured?: boolean;
          previewPin?: string | null;
          authenticated?: boolean;
          token?: string | null;
          expiresAt?: number | null;
          role?: "staff" | "owner" | null;
        }) => {
          if (!active) return;
          setMode({ configured: Boolean(d.configured), previewPin: d.previewPin ?? null });
          if (d.authenticated && d.token && d.expiresAt) {
            const role: "staff" | "owner" =
              d.role === "owner" || d.role === "staff"
                ? d.role
                : d.token.startsWith("owner.")
                  ? "owner"
                  : "staff";
            const s: StaffSession = { token: d.token, expiresAt: d.expiresAt, role };
            safeSaveSession(s);
            setSession(s);
          }
          setReady(true);
        },
      )
      .catch(() => {
        getStaffMode()
          .then((m) => {
            if (active) setMode(m);
          })
          .catch(() => {
            if (active) setMode({ configured: false, previewPin: null });
          })
          .finally(() => {
            if (active) setReady(true);
          });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const logout = useCallback(() => {
    void logoutStaffSession().finally(() => {
      setSession(null);
    });
  }, []);

  const handleExpired = useCallback(() => {
    logout();
    setToast({ msg: "หมดเวลาใช้งาน กรุณาใส่ PIN ใหม่", error: true });
  }, [logout]);

  return (
    <div
      className={
        session
          ? "min-h-dvh w-full p-0"
          : "relative flex min-h-dvh w-full flex-col items-center justify-center bg-[#090D0B] bg-cover bg-center px-4 pb-16 pt-16 text-[#F8FAFC]"
      }
      style={
        session
          ? undefined
          : {
              backgroundImage:
                'linear-gradient(180deg, rgba(9,13,11,0.72), rgba(9,13,11,0.88)), url("/brand/locked/bg-mobile-jaguar-neon.png")',
            }
      }
    >
      {!session && (
        <>
          <Link
            to="/"
            onClick={() => playSfx("tap")}
            className="fixed left-4 top-4 z-40 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#252C3D] bg-[#161B26] px-4 py-1.5 text-xs font-semibold text-[#F8FAFC] no-underline transition hover:border-[#2D5BFF]/45 hover:bg-[#1F2636] sm:left-6 sm:top-6"
            id="staff-back"
          >
            <ArrowLeft size={15} /> หน้าร้าน
          </Link>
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
            <ShieldCheck size={13} /> JAGUAR SPK · ระบบหลังบ้านร้าน
          </p>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">เข้าสู่ระบบพนักงาน &amp; เจ้าของร้าน</h1>
        </>
      )}

      {!ready || !mode ? (
        <div
          role="status"
          aria-busy="true"
          className="mt-10 flex items-center justify-center gap-2 text-sm text-[#94A3B8]"
        >
          <Loader2 className="animate-spin text-[#2D5BFF]" size={18} />
          <span>กำลังตรวจสอบสิทธิ์...</span>
        </div>
      ) : !mode.configured ? (
        <div className="mx-auto mt-8 w-full max-w-sm rounded-[24px] border border-[#252C3D] bg-[#161B26] p-6 text-left" id="staff-off">
          <p className="font-display text-lg font-bold text-[#F8FAFC]">ระบบพนักงานยังไม่เปิด</p>
          <p className="mt-2 text-sm text-[#94A3B8]">
            เจ้าของร้านต้องตั้งรหัส PIN พนักงาน (ตัวเลข 4–12 หลัก) ในการตั้งค่าโปรเจกต์ก่อน
          </p>
        </div>
      ) : session ? (
        <Console
          session={session}
          onLogout={logout}
          onExpired={handleExpired}
          setToast={setToast}
        />
      ) : (
        <PinScreen
          previewPin={mode.previewPin}
          onUnlock={(s) => {
            const normalized: StaffSession = {
              token: s.token,
              expiresAt: s.expiresAt,
              role: s.role ?? (s.token.startsWith("owner.") ? "owner" : "staff"),
            };
            safeSaveSession(normalized);
            setSession(normalized);
          }}
        />
      )}

      {toast && (
        <div className={`toast ${toast.error ? "is-error" : ""}`} role="status" id="staff-toast">
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Console({
  session,
  onLogout,
  onExpired,
  setToast,
}: {
  session: StaffSession;
  onLogout: () => void;
  onExpired: () => void;
  setToast: (t: Toast) => void;
}) {
  const { view, pick, page } = Route.useSearch();
  const navigate = Route.useNavigate();
  const role: "owner" | "staff" =
    session.role === "owner" || session.token.startsWith("owner.") ? "owner" : "staff";
  const [tab, setTab] = useState<LegacyOwnerView>(view ?? (pick ? "stamp" : role === "owner" ? "dash" : "stamp"));
  const [staffName, setStaffName] = useState("");
  const pickSeqRef = useRef(pick ? 1 : 0);
  const [pickedMember, setPickedMember] = useState<{ key: string; seq: number } | null>(() =>
    pick ? { key: pick, seq: 1 } : null,
  );
  const lastRoutePickRef = useRef<string | undefined>(pick);

  useEffect(() => {
    setStaffName(safeReadStaffName());
  }, []);

  useEffect(() => {
    if (view) {
      setTab(view);
    }
  }, [view]);

  useEffect(() => {
    if (pick && pick !== lastRoutePickRef.current) {
      lastRoutePickRef.current = pick;
      if (!view || view === "stamp") {
        setTab("stamp");
      }
      pickSeqRef.current += 1;
      setPickedMember({ key: pick, seq: pickSeqRef.current });
    } else if (!pick) {
      lastRoutePickRef.current = undefined;
    }
  }, [pick, view]);

  const handleStaffNameChange = useCallback((name: string) => {
    setStaffName(name);
    safeSaveStaffName(name);
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      playSfx("error");
      const m = msgOf(e);
      if (isExpired(m)) onExpired();
      else setToast({ msg: m, error: true });
    },
    [onExpired, setToast],
  );

  const handlePickMember = useCallback(
    (memberCode: string) => {
      const clean = memberCode.trim();
      if (!clean) return;
      pickSeqRef.current += 1;
      const nextSeq = pickSeqRef.current;
      setTab("stamp");
      setPickedMember({ key: clean, seq: nextSeq });
      if (page !== undefined) {
        void navigate({
          search: (prev) => {
            const next: StaffSearchParams = { ...prev, view: "stamp" };
            delete next.page;
            return next;
          },
          replace: true,
        });
      }
    },
    [navigate, page],
  );

  const handlePickConsumed = useCallback(() => {
    setPickedMember(null);
  }, []);

  const handleViewChange = useCallback(
    (nextView: LegacyOwnerView) => {
      setTab(nextView);
      if (nextView !== "stamp") {
        setPickedMember(null);
      }
      if (page !== undefined) {
        void navigate({
          search: (prev) => {
            const next: StaffSearchParams = { ...prev, view: nextView };
            delete next.page;
            if (nextView !== "stamp") {
              delete next.pick;
            }
            return next;
          },
          replace: true,
        });
      }
    },
    [navigate, page],
  );

  const stampConsole = (
    <Suspense fallback={<BackofficeLoadingFallback label="กำลังโหลดระบบสมาชิกและตอกบัตร..." />}>
      <StaffMemberConsole
        token={session.token}
        role={role}
        staffName={staffName}
        onStaffNameChange={handleStaffNameChange}
        onError={fail}
        setToast={setToast}
        selectedLookupKey={pickedMember?.key}
        pickSeq={pickedMember?.seq}
        onPickConsumed={handlePickConsumed}
        initialPage={page}
      />
    </Suspense>
  );

  return (
    <Suspense fallback={<BackofficeLoadingFallback label="กำลังโหลดระบบหลังบ้าน..." />}>
      <JaguarOwnerDashboard
        token={session.token}
        staffName={staffName}
        onStaffNameChange={handleStaffNameChange}
        onLogout={onLogout}
        onError={fail}
        setToast={setToast}
        onPickMember={handlePickMember}
        stampConsole={stampConsole}
        activeView={tab}
        onViewChange={handleViewChange}
      />
    </Suspense>
  );
}
