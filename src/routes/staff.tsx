import { Suspense, lazy, startTransition, useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { getStaffMode } from "@/lib/loyalty-api";
import { parsePageParam } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { isLegacyOrOwnerView, type LegacyOwnerView } from "@/lib/staff-views";
import {
  PinScreen,
  STAFF_TOKEN_KEY,
  fetchStaffPinStatus,
  logoutStaffSession,
  readCachedPinMode,
  readStaffSession,
  type StaffSession,
} from "@/components/staff-gate";
import { BadgeIcon, CleanWordmark } from "@/components/ui/badge-icon";
import { JaguarOwnerDashboard } from "@/components/ui/jaguar-owner-dashboard";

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
      className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 rounded-2xl border border-[#00A651]/25 bg-[#0C1510] px-6 py-12 text-center text-white"
    >
      <BadgeIcon name="ui-crown" size="lg" />
      <div className="flex items-center gap-2 text-sm font-semibold text-[#94A3B8]">
        <Loader2 size={16} className="animate-spin text-[#00A651]" />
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
    const cachedMode = readCachedPinMode();
    const local = readStaffSession();
    if (cachedMode) setMode(cachedMode);
    if (local) {
      setSession(local);
      setMode((prev) => prev ?? cachedMode ?? { configured: true, previewPin: null });
      setReady(true);
    } else if (cachedMode) {
      setReady(true);
    }
    fetchStaffPinStatus(getStaffMode)
      .then((status) => {
        if (!active) return;
        setMode({ configured: status.configured, previewPin: status.previewPin });
        if (status.session) {
          safeSaveSession(status.session);
          setSession(status.session);
        }
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Preload core daily backoffice chunks on idle once unlocked so tab switching is 0ms instant
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => {
      void import("@/components/ui/jaguar-owner-executive").catch(() => {});
      void import("@/components/ui/jaguar-pos-counter").catch(() => {});
      void import("@/components/staff-member-console").catch(() => {});
    }, 120);
    return () => window.clearTimeout(timer);
  }, [session]);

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
          : "relative flex min-h-dvh w-full flex-col items-center justify-center bg-[#060B08] px-4 pb-16 pt-16 text-white"
      }
    >
      {!session && (
        <>
          <Link
            to="/"
            onClick={() => playSfx("tap")}
            className="fixed left-4 top-4 z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#FFC400]/25 bg-[#111D16] px-3.5 py-1 text-xs font-semibold text-white no-underline transition hover:border-[#FFC400]/50 active:scale-95 sm:left-6 sm:top-6"
            id="staff-back"
          >
            <BadgeIcon name="ui-back" size="sm" />
            <span>กลับหน้าหลัก</span>
          </Link>
          <CleanWordmark showAvatar showCrown />
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#00A651]/35 bg-[#0C1510] px-3 py-1 text-[11px] font-semibold text-[#A6FF00]">
            <BadgeIcon name="ui-unlock" size="2xs" />
            <span>JAGUAR SPK · ระบบหลังบ้านร้าน</span>
          </p>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-white">เข้าสู่ระบบพนักงาน &amp; เจ้าของร้าน</h1>
        </>
      )}

      {!ready || !mode ? (
        <div
          role="status"
          aria-busy="true"
          className="mt-10 flex items-center justify-center gap-2 text-sm text-[#94A3B8]"
        >
          <Loader2 className="animate-spin text-[#00A651]" size={18} />
          <span>กำลังตรวจสอบสิทธิ์...</span>
        </div>
      ) : !mode.configured ? (
        <div className="mx-auto mt-8 w-full max-w-sm rounded-[24px] border border-[#00A651]/25 bg-[#0C1510] p-6 text-left" id="staff-off">
          <p className="font-display text-lg font-bold text-white">ระบบพนักงานยังไม่เปิด</p>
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
      startTransition(() => {
        setTab(nextView);
        if (nextView !== "stamp") {
          setPickedMember(null);
        }
      });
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
  );
}
