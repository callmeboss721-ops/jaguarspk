import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Camera, CameraOff, Delete, Gift, Loader2, Minus, Search, ShieldCheck, Stamp, UserRound } from "lucide-react";
import {
  KINDS,
  STAMP_GOAL,
  getStaffMode,
  parseMemberCode,
  staffApply,
  staffLogin,
  staffLookup,
  type StaffMemberView,
  type StampAction,
  type StampKind,
} from "@/lib/loyalty-api";
import { PinScreen, STAFF_EVENT, logoutStaffSession } from "@/components/staff-gate";
import { JaguarOwnerDashboard, type OwnerView } from "@/components/ui/jaguar-owner-dashboard";

export const Route = createFileRoute("/staff")({
  validateSearch: (s: Record<string, unknown>): { view?: OwnerView } => {
    const v = typeof s.view === "string" ? s.view : undefined;
    const allowed: OwnerView[] = [
      "stamp",
      "pos",
      "dash",
      "orders",
      "shift",
      "menu",
      "stock",
      "ledger",
      "vault",
      "settings",
    ];
    return { view: v && allowed.includes(v as OwnerView) ? (v as OwnerView) : undefined };
  },
  head: () => ({ meta: [{ title: "พนักงาน · ปั๊มแต้ม · JAGUAR SPK" }, { name: "robots", content: "noindex" }] }),
  component: StaffPage,
});

const TOKEN_KEY = "jg-staff-token";
const NAME_KEY = "jg-staff-name";
const KIND_LABEL: Record<StampKind, string> = { kratom: "บัตรน้ำกระท่อม", cannabis: "บัตรกัญชา" };
const ACTION_LABEL: Record<StampAction, string> = { stamp: "ปั๊ม", redeem: "แลกของฟรี", adjust: "แก้ไข" };

type Session = { token: string; expiresAt: number };
type Toast = { msg: string; error?: boolean } | null;

function msgOf(e: unknown) {
  return e instanceof Error ? e.message : "เกิดข้อผิดพลาด ลองใหม่";
}
function isExpired(msg: string) {
  return msg.includes("PIN ใหม่");
}

function readSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? "null") as Session | null;
    return s && s.expiresAt > Date.now() ? s : null;
  } catch {
    return null;
  }
}

function StaffPage() {
  const [mode, setMode] = useState<{ configured: boolean; previewPin: string | null } | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast>(null);

  useEffect(() => {
    const local = readSession();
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
        }) => {
          setMode({ configured: Boolean(d.configured), previewPin: d.previewPin ?? null });
          if (d.authenticated && d.token && d.expiresAt) {
            const s = { token: d.token, expiresAt: d.expiresAt };
            sessionStorage.setItem(TOKEN_KEY, JSON.stringify(s));
            setSession(s);
          }
          setReady(true);
        },
      )
      .catch(() => {
        getStaffMode()
          .then(setMode)
          .catch(() => setMode({ configured: false, previewPin: null }))
          .finally(() => setReady(true));
      });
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

  return (
    <div className={session ? "w-full min-h-dvh p-0 md:mx-auto md:max-w-[86rem] md:px-4 md:py-4" : "wrap max-w-lg py-6 pb-20"}>
      {!session && (
        <>
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="staff-back">
              <ArrowLeft size={16} /> หน้าร้าน
            </Link>
          </div>
          <p className="kicker mt-3 flex items-center gap-1.5">
            <ShieldCheck size={14} /> JAGUAR SPK · BACKOFFICE
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold italic">ระบบหลังบ้านร้าน</h1>
        </>
      )}

      {!ready || !mode ? (
        <div className="mt-10 flex justify-center text-muted">
          <Loader2 className="animate-spin" />
        </div>
      ) : !mode.configured ? (
        <div className="gate-card mt-8 text-left" style={{ animation: "none" }} id="staff-off">
          <p className="font-display text-lg font-bold">ระบบพนักงานยังไม่เปิด</p>
          <p className="mt-2 text-sm text-muted">เจ้าของร้านต้องตั้งรหัส PIN พนักงาน (STAFF_PIN, ตัวเลข 4–12 หลัก) ในการตั้งค่าโปรเจกต์ก่อน</p>
        </div>
      ) : session ? (
        <Console
          session={session}
          onLogout={logout}
          onExpired={() => {
            logout();
            setToast({ msg: "หมดเวลาใช้งาน ใส่ PIN ใหม่", error: true });
          }}
          setToast={setToast}
        />
      ) : (
        <PinScreen
          previewPin={mode.previewPin}
          onUnlock={(s) => {
            sessionStorage.setItem(TOKEN_KEY, JSON.stringify(s));
            setSession(s);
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
  session: Session;
  onLogout: () => void;
  onExpired: () => void;
  setToast: (t: Toast) => void;
}) {
  const { view } = Route.useSearch();
  const isOwnerSession = session.token.startsWith("owner.");
  const [tab, setTab] = useState<OwnerView>(view ?? (isOwnerSession ? "dash" : "stamp"));
  const [staffName, setStaffName] = useState("");
  const [code, setCode] = useState("");
  const [member, setMember] = useState<StaffMemberView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    setStaffName(sessionStorage.getItem(NAME_KEY) ?? "");
  }, []);

  const fail = useCallback(
    (e: unknown) => {
      const m = msgOf(e);
      if (isExpired(m)) onExpired();
      else setToast({ msg: m, error: true });
    },
    [onExpired, setToast],
  );

  const lookup = async (raw: string) => {
    const parsed = parseMemberCode(raw);
    if (!parsed) {
      setToast({ msg: "กรอกชื่อเล่น เบอร์โทร หรือรหัส 6 หลัก", error: true });
      return;
    }
    setCode(parsed.startsWith("JAGUARSPK|") ? "" : parsed);
    setBusy("lookup");
    try {
      const found = await staffLookup({ data: { token: session.token, code: parsed } });
      setMember(found);
      setCode(found.memberCode);
    } catch (e) {
      setMember(null);
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const apply = async (kind: StampKind, action: StampAction, count = 1) => {
    if (!member) return;
    setBusy(`${kind}-${action}`);
    try {
      const next = await staffApply({
        data: { token: session.token, code: member.qrKey, kind, action, count, staffLabel: staffName },
      });
      setMember(next);
      setToast({
        msg:
          action === "stamp"
            ? `ปั๊ม +${count} ${KIND_LABEL[kind]} → ${next.balances[kind]}/${STAMP_GOAL}`
            : action === "redeem"
              ? `แลกของฟรีแล้ว · ${KIND_LABEL[kind]} เริ่มใหม่`
              : `แก้ไข −1 → ${next.balances[kind]}/${STAMP_GOAL}`,
      });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookup(code);
  };

  const stampConsole = (
    <div className="mx-auto grid max-w-xl gap-4">
      <div className="fy-card grid gap-3 p-4 sm:p-5">
        <label className="grid gap-1 text-xs font-bold text-[var(--fy-fg-m)]">
          <span>ชื่อพนักงานผู้ทำรายการ</span>
          <div className="relative">
            <UserRound size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
            <input
              id="staff-name"
              value={staffName}
              maxLength={40}
              placeholder="ชื่อพนักงาน (บันทึกในประวัติ)"
              onChange={(e) => {
                setStaffName(e.target.value);
                sessionStorage.setItem(NAME_KEY, e.target.value);
              }}
              className="min-h-11 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-sm text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </label>

        {scanning ? (
          <Scanner
            onCode={(text) => {
              setScanning(false);
              void lookup(text);
            }}
            onClose={() => setScanning(false)}
            onError={(m) => {
              setScanning(false);
              setToast({ msg: m, error: true });
            }}
          />
        ) : (
          <button type="button" className="fy-pill-btn w-full !min-h-12 !text-sm" onClick={() => setScanning(true)} id="staff-scan">
            <Camera size={18} /> สแกน QR ลูกค้า
          </button>
        )}

        <form className="flex min-w-0 gap-2" onSubmit={onSubmit}>
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fy-fg-m)]" />
            <input
              id="staff-code"
              className="min-h-11 w-full rounded-xl border border-[var(--fy-border)] bg-[var(--fy-muted)] pl-9 pr-3 text-sm text-[var(--fy-fg)] placeholder:text-[var(--fy-fg-m)] focus:border-emerald-500 focus:outline-none"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ชื่อเล่น / เบอร์ / PIN 6 หลัก"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="fy-ghost-btn shrink-0 !min-h-11 !px-4 !text-sm" disabled={busy !== null} id="staff-lookup">
            {busy === "lookup" ? <Loader2 size={18} className="animate-spin" /> : "ค้นหา"}
          </button>
        </form>
      </div>

      {member && (
        <div className="grid gap-3" id="staff-member">
          <div className="fy-card flex flex-wrap items-center justify-between gap-2 border-emerald-500/35 bg-emerald-500/10 px-4 py-3">
            <p className="text-sm text-[var(--fy-fg-m)]">
              ลูกค้า <b className="font-display text-lg text-[var(--fy-fg)]" id="staff-member-code">{member.memberCode}</b>
            </p>
            {member.phone && member.nickname && (
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {member.phone.slice(0, 3)}-{member.phone.slice(3, 6)}-{member.phone.slice(6)}
              </span>
            )}
          </div>
          {KINDS.map((kind) => (
            <KindPanel key={kind} kind={kind} points={member.balances[kind]} busy={busy} onApply={apply} />
          ))}
          {member.history.length > 0 && (
            <div className="fy-card p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--fy-fg-m)]">ประวัติปั๊มล่าสุดของลูกค้า</p>
              <ul className="mt-2 divide-y divide-[var(--fy-border)] text-sm" id="staff-history">
                {member.history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-2 py-2">
                    <span className="text-[var(--fy-fg)]">
                      {ACTION_LABEL[h.action]} {h.delta > 0 ? `+${h.delta}` : h.delta} · {KIND_LABEL[h.kind]}
                      {h.staffLabel ? <span className="text-[var(--fy-fg-m)]"> · {h.staffLabel}</span> : null}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-[var(--fy-fg-m)]">{h.createdAt.slice(11, 16)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <JaguarOwnerDashboard
      token={session.token}
      staffName={staffName}
      onStaffNameChange={(name) => {
        setStaffName(name);
        sessionStorage.setItem(NAME_KEY, name);
      }}
      onLogout={onLogout}
      onError={fail}
      setToast={setToast}
      onPickMember={(memberCode) => {
        setTab("stamp");
        void lookup(memberCode);
      }}
      stampConsole={stampConsole}
      activeView={tab}
      onViewChange={setTab}
    />
  );
}

function KindPanel({
  kind,
  points,
  busy,
  onApply,
}: {
  kind: StampKind;
  points: number;
  busy: string | null;
  onApply: (kind: StampKind, action: StampAction, count?: number) => Promise<void>;
}) {
  const [count, setCount] = useState(1);
  const room = STAMP_GOAL - points;
  const full = points >= STAMP_GOAL;
  return (
    <section className={`pass ${kind === "kratom" ? "pass-kratom" : "pass-flower"} !min-h-0 gap-3`} id={`panel-${kind}`}>
      <div className="relative flex items-center justify-between">
        <p className="font-display text-lg font-bold">{KIND_LABEL[kind]}</p>
        <p className="font-display text-xl font-extrabold" id={`points-${kind}`}>
          {points}/{STAMP_GOAL}
        </p>
      </div>
      <div className="pips relative">
        {Array.from({ length: STAMP_GOAL }, (_, i) => (
          <i key={i} className={i < points ? "on" : ""} />
        ))}
      </div>
      {full ? (
        <button type="button" className="btn btn-primary relative w-full" disabled={busy !== null} onClick={() => void onApply(kind, "redeem")} id={`redeem-${kind}`}>
          <Gift size={18} /> ครบแล้ว · แลกของฟรี 1 ชิ้น
        </button>
      ) : (
        <div className="relative flex flex-wrap items-center gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className="chip"
              aria-pressed={count === n}
              disabled={n > room}
              onClick={() => setCount(n)}
              id={`count-${kind}-${n}`}
            >
              {n}
            </button>
          ))}
          <button
            type="button"
            className="btn btn-primary ml-auto px-5"
            disabled={busy !== null || count > room}
            onClick={() => void onApply(kind, "stamp", Math.min(count, room))}
            id={`stamp-${kind}`}
          >
            {busy === `${kind}-stamp` ? <Loader2 size={18} className="animate-spin" /> : <Stamp size={18} />} ปั๊ม +{Math.min(count, room)}
          </button>
        </div>
      )}
      {points > 0 && (
        <button
          type="button"
          className="relative inline-flex min-h-11 items-center gap-1 self-start text-sm text-ink/80 hover:underline"
          disabled={busy !== null}
          onClick={() => void onApply(kind, "adjust")}
          id={`adjust-${kind}`}
        >
          <Minus size={14} /> แก้ไข −1 (ปั๊มผิด)
        </button>
      )}
    </section>
  );
}

function Scanner({ onCode, onClose, onError }: { onCode: (text: string) => void; onClose: () => void; onError: (m: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onError("อุปกรณ์นี้เปิดกล้องไม่ได้ — พิมพ์รหัสแทน");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch {
        onError("ไม่ได้รับอนุญาตใช้กล้อง — พิมพ์รหัสแทน");
        return;
      }
      if (stopped) return;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      const { default: jsQR } = await import("jsqr");
      const tick = () => {
        if (stopped || done.current) return;
        if (ctx && video.readyState >= 2 && video.videoWidth) {
          const w = Math.min(640, video.videoWidth);
          const h = Math.round((video.videoHeight / video.videoWidth) * w);
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          if (hit?.data && /^JAGUARSPK\|M\|.+/i.test(hit.data.trim())) {
            done.current = true;
            onCode(hit.data.trim());
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid gap-2" id="staff-scanner">
      <div className="scan-view">
        <video ref={videoRef} muted playsInline />
      </div>
      <button type="button" className="btn btn-ghost w-full" onClick={onClose} id="staff-scan-close">
        <CameraOff size={18} /> ปิดกล้อง
      </button>
    </div>
  );
}
