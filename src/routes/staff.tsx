import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "@/components/staff/StaffLucide3DBridge";
import { parsePageParam } from "@/lib/ops-validators";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  isLegacyOrOwnerView,
  withStaffPick,
  withStaffView,
  withoutStaffPick,
  type LegacyOwnerView,
  type StaffSearchShape,
} from "@/lib/staff-views";
import {
  STAFF_NOTICE_KEY,
  logoutStaffSession,
  readStaffSession,
  type StaffSession,
} from "@/components/staff-gate";
import { BadgeIcon } from "@/components/ui/badge-icon";

const StaffMemberConsole = lazy(() =>
  import("@/components/staff-member-console").then((m) => ({
    default: m.StaffMemberConsole,
  })),
);

// The dashboard pulls in the heaviest backoffice graph (transaction history,
// charts, voice, …). It is only needed after PIN unlock, so keep it out of the
// initial modulepreload graph and load it on demand behind the PIN screen.
const JaguarOwnerDashboard = lazy(() =>
  import("@/components/ui/jaguar-owner-dashboard").then((m) => ({
    default: m.JaguarOwnerDashboard,
  })),
);

export type StaffSearchParams = StaffSearchShape;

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
  head: () => ({
    meta: [{ title: "พนักงาน · ระบบหลังบ้าน · JAGUAR SPK" }, { name: "robots", content: "noindex" }],
    links: [
      { rel: "preload", as: "image", href: "/assets/icons/extra_ops/ic-overview.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-pos-tablet.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-orders-list.png" },
      { rel: "preload", as: "image", href: "/assets/icons/ops_modern/ic-shift-safe.png" },
      { rel: "preload", as: "image", href: "/assets/icons/extra_ops/ic-settings.png" },
    ],
  }),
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
      className="flex min-h-[55dvh] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#0D1F10]/95 px-6 py-12 text-center text-white shadow-sm"
    >
      <BadgeIcon name="ui-crown" size="lg" />
      <div className="flex items-center gap-2 text-sm font-bold text-white/70">
        <Loader2 size={16} className="animate-spin text-[#A6FF00]" />
        <span>{label}</span>
      </div>
    </div>
  );
}

/**
 * The PIN gate itself lives in the global `StaffGate` (`__root.tsx`), which
 * locks every backoffice path before this route ever renders. This page only
 * consumes the stored session; when it is gone, StaffGate shows the PIN screen.
 */
function StaffPage() {
  const [session, setSession] = useState<StaffSession | null>(() => readStaffSession());
  const [toast, setToast] = useState<Toast>(null);

  useEffect(() => {
    unlockSfx();
  }, []);

  // Wave-staggered SWR & chunk prefetch after PIN unlock keeps first paint fast and bottom tabs instant
  useEffect(() => {
    if (!session) return;
    void import("@/lib/staff-query").then((m) => m.prefetchAllStaffCoreTabs(session.token, false));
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
    // StaffGate unmounts this page on lock, so hand it the expiry reason to
    // display above the PIN screen instead of a toast that would never show.
    try {
      sessionStorage.setItem(STAFF_NOTICE_KEY, "หมดเวลาใช้งาน กรุณาใส่ PIN ใหม่");
    } catch {
      /* ignore restricted storage */
    }
    logout();
  }, [logout]);

  if (!session) return null;

  return (
    <div className="min-h-dvh w-full p-0">
      <Console session={session} onLogout={logout} onExpired={handleExpired} setToast={setToast} />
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
  const role: "owner" | "staff" = session.role === "owner" ? "owner" : "staff";
  const [tab, setTab] = useState<LegacyOwnerView>(view ?? (pick ? "stamp" : "dash"));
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
      // Self-authored: keep the route-pick effect from applying it twice.
      lastRoutePickRef.current = clean;
      void navigate({ search: (prev) => withStaffPick(prev, clean), replace: true });
    },
    [navigate],
  );

  const handlePickConsumed = useCallback(() => {
    setPickedMember(null);
    lastRoutePickRef.current = undefined;
    void navigate({ search: (prev) => withoutStaffPick(prev), replace: true });
  }, [navigate]);

  const handleViewChange = useCallback(
    (nextView: LegacyOwnerView) => {
      setTab((prev) => (prev === nextView ? prev : nextView));
      if (nextView !== "stamp") {
        setPickedMember(null);
        lastRoutePickRef.current = undefined;
      }
      void navigate({ search: (prev) => withStaffView(prev, nextView), replace: true });
    },
    [navigate],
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
    <Suspense fallback={<BackofficeLoadingFallback />}>
      <JaguarOwnerDashboard
        token={session.token}
        role={role}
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
