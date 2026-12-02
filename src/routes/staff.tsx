import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BarChart3, Camera, CameraOff, Delete, Gift, Loader2, LogOut, Minus, Package, Search, ShieldCheck, Stamp, UserRound, UtensilsCrossed } from "lucide-react";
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
import { StaffDashboardPanel, StaffMenuPanel, StaffOrdersPanel } from "@/components/staff-panels";

export const Route = createFileRoute("/staff")({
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
    setSession(readSession());
    setReady(true);
    getStaffMode()
      .then(setMode)
      .catch(() => setMode({ configured: false, previewPin: null }));
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setSession(null);
  }, []);

  return (
    <div className="wrap max-w-lg py-6 pb-16">
      <div className="flex items-center justify-between gap-2">
        <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="staff-back">
          <ArrowLeft size={16} /> หน้าร้าน
        </Link>
        {session && (
          <button type="button" className="btn btn-ghost min-h-11 px-4 text-sm" onClick={logout} id="staff-logout">
            <LogOut size={16} /> ล็อกเครื่อง
          </button>
        )}
      </div>
      <p className="kicker mt-4 flex items-center gap-1.5">
        <ShieldCheck size={14} /> Staff only
      </p>
      <h1 className="mt-1 font-display text-3xl font-extrabold italic">ระบบจัดการร้าน</h1>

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

function PinScreen({ previewPin, onUnlock }: { previewPin: string | null; onUnlock: (s: Session) => void }) {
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

type StaffTab = "stamp" | "orders" | "dash" | "menu";

function Console({ session, onExpired, setToast }: { session: Session; onExpired: () => void; setToast: (t: Toast) => void }) {
  const [tab, setTab] = useState<StaffTab>("stamp");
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
      setToast({ msg: "รหัสสมาชิกไม่ถูกต้อง (JG-XXXXXX)", error: true });
      return;
    }
    setCode(parsed);
    setBusy("lookup");
    try {
      setMember(await staffLookup({ data: { token: session.token, code: parsed } }));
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
        data: { token: session.token, code: member.memberCode, kind, action, count, staffLabel: staffName },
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

  const tabs: { id: StaffTab; label: string; icon: typeof Stamp }[] = [
    { id: "stamp", label: "ปั๊มแต้ม", icon: Stamp },
    { id: "orders", label: "ออเดอร์", icon: Package },
    { id: "dash", label: "แดชบอร์ด", icon: BarChart3 },
    { id: "menu", label: "เมนู/ราคา", icon: UtensilsCrossed },
  ];

  return (
    <div className="mt-5">
      <div className="staff-tabs" role="tablist" aria-label="เมนูพนักงาน">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className="staff-tab"
              onClick={() => setTab(t.id)}
              id={`staff-tab-${t.id}`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "orders" ? (
        <StaffOrdersPanel token={session.token} staffName={staffName} onError={fail} setToast={setToast} />
      ) : tab === "dash" ? (
        <StaffDashboardPanel
          token={session.token}
          onError={fail}
          onPickMember={(memberCode) => {
            setTab("stamp");
            void lookup(memberCode);
          }}
        />
      ) : tab === "menu" ? (
        <StaffMenuPanel token={session.token} onError={fail} setToast={setToast} />
      ) : (
        <div className="mt-5 grid gap-4">
          <label className="field">
        <span className="sr-only">ชื่อพนักงาน</span>
        <UserRound size={16} className="text-muted" />
        <input
          id="staff-name"
          value={staffName}
          maxLength={40}
          placeholder="ชื่อพนักงาน (บันทึกในประวัติ)"
          onChange={(e) => {
            setStaffName(e.target.value);
            sessionStorage.setItem(NAME_KEY, e.target.value);
          }}
        />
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
        <button type="button" className="btn btn-primary w-full" onClick={() => setScanning(true)} id="staff-scan">
          <Camera size={18} /> สแกน QR ลูกค้า
        </button>
      )}

      <form className="flex gap-2" onSubmit={onSubmit}>
        <label className="field flex-1">
          <span className="sr-only">รหัสสมาชิก</span>
          <Search size={16} className="text-muted" />
          <input
            id="staff-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="หรือพิมพ์รหัส JG-XXXXXX"
            autoCapitalize="characters"
            autoComplete="off"
          />
        </label>
        <button type="submit" className="btn btn-ghost px-5" disabled={busy !== null} id="staff-lookup">
          {busy === "lookup" ? <Loader2 size={18} className="animate-spin" /> : "ค้นหา"}
        </button>
      </form>

      {member && (
        <div className="grid gap-3" id="staff-member">
          <p className="text-sm text-muted">
            สมาชิก <b className="font-display text-lg text-ink" id="staff-member-code">{member.memberCode}</b>
          </p>
          {KINDS.map((kind) => (
            <KindPanel key={kind} kind={kind} points={member.balances[kind]} busy={busy} onApply={apply} />
          ))}
          {member.history.length > 0 && (
            <div className="rounded-2xl border-2 border-black bg-surface p-4">
              <p className="kicker">ล่าสุด</p>
              <ul className="mt-2 grid gap-1.5 text-sm" id="staff-history">
                {member.history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-2">
                    <span>
                      {ACTION_LABEL[h.action]} {h.delta > 0 ? `+${h.delta}` : h.delta} · {KIND_LABEL[h.kind]}
                      {h.staffLabel ? <span className="text-muted"> · {h.staffLabel}</span> : null}
                    </span>
                    <span className="shrink-0 text-muted">{h.createdAt.slice(11, 16)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
        </div>
      )}
    </div>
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
          if (hit?.data && parseMemberCode(hit.data)) {
            done.current = true;
            onCode(hit.data);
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
