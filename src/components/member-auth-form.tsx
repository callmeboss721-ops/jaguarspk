import { useEffect, useRef, useState, type FormEvent } from "react";
import { KeyRound, Loader2, Phone, User } from "lucide-react";
import { authClient } from "@/lib/auth/client";

const BEARER_KEY = "grok-auth.bearer-token";
const LAST_ID_KEY = "jg-member-id";

const CODE_MSG: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "รหัส PIN ไม่ถูกต้อง",
  USER_ALREADY_EXISTS: "เบอร์นี้สมัครแล้ว — กด “เข้าสู่ระบบ” แล้วใส่ PIN",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "เบอร์นี้สมัครแล้ว — กด “เข้าสู่ระบบ” แล้วใส่ PIN",
};

/**
 * One-screen member sign-up / sign-in for QR walk-ins.
 * Sign up: phone + nickname + 6-digit PIN. Sign in: phone OR nickname + PIN.
 * The last identifier is remembered so returning customers only type the PIN.
 */
export function MemberAuthForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pinRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_ID_KEY);
      if (last) {
        setId(last);
        setMode("signin");
        window.setTimeout(() => pinRef.current?.focus(), 50);
      }
    } catch {
      /* storage blocked */
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const payload =
      mode === "signup" ? { action: "signup", phone, nickname: nick, pin } : { action: "signin", id, pin };
    try {
      const res = await fetch("/api/member", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const token = res.headers.get("set-auth-token");
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? CODE_MSG[data.code ?? ""] ?? data.message ?? "ไม่สำเร็จ ลองใหม่อีกครั้ง");
        setBusy(false);
        return;
      }
      try {
        if (token) window.sessionStorage.setItem(BEARER_KEY, token);
        window.localStorage.setItem(LAST_ID_KEY, mode === "signup" ? phone.replace(/\D/g, "") : id.trim());
      } catch {
        /* storage blocked */
      }
      await authClient.getSession().catch(() => null);
      onDone();
    } catch {
      setError("เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง");
      setBusy(false);
    }
  };

  const pinField = (
    <label className="field">
      <span className="sr-only">รหัส PIN 6 หลัก</span>
      <span className="text-muted">
        <KeyRound size={16} />
      </span>
      <input
        ref={pinRef}
        id="member-pin"
        type="password"
        inputMode="numeric"
        pattern="\d{6}"
        maxLength={6}
        required
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
        placeholder={mode === "signup" ? "ตั้งรหัส PIN 6 หลัก" : "รหัส PIN 6 หลัก"}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="tracking-[0.4em]"
      />
    </label>
  );

  return (
    <div className="text-left">
      <div className="seg grid grid-cols-2" role="tablist" aria-label="สมัครหรือเข้าสู่ระบบ">
        <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => { setMode("signup"); setError(null); }} id="member-tab-signup">
          สมัครใหม่
        </button>
        <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => { setMode("signin"); setError(null); }} id="member-tab-signin">
          เป็นสมาชิกแล้ว
        </button>
      </div>

      <form className="mt-4 grid gap-2.5" onSubmit={(e) => void submit(e)}>
        {mode === "signup" ? (
          <>
            <label className="field">
              <span className="sr-only">เบอร์โทร</span>
              <span className="text-muted"><Phone size={16} /></span>
              <input id="member-phone" type="tel" inputMode="numeric" required autoComplete="tel" placeholder="เบอร์โทร เช่น 0812345678" maxLength={12} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="field">
              <span className="sr-only">ชื่อเล่น</span>
              <span className="text-muted"><User size={16} /></span>
              <input id="member-nick" required autoComplete="nickname" placeholder="ชื่อเล่น (ห้ามซ้ำ) เช่น ต้นบางพลี" maxLength={30} value={nick} onChange={(e) => setNick(e.target.value)} />
            </label>
          </>
        ) : (
          <label className="field">
            <span className="sr-only">เบอร์โทร หรือ ชื่อเล่น</span>
            <span className="text-muted"><User size={16} /></span>
            <input id="member-id" required autoComplete="username" placeholder="เบอร์โทร หรือ ชื่อเล่น" maxLength={30} value={id} onChange={(e) => setId(e.target.value)} />
          </label>
        )}
        {pinField}
        {error && (
          <p className="rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="member-error">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary mt-1 w-full" disabled={busy || pin.length !== 6} id="member-submit">
          {busy && <Loader2 size={18} className="animate-spin" />}
          {mode === "signup" ? "สมัครและเปิดบัตรเลย" : "เปิดบัตรสะสมแต้ม"}
        </button>
        <p className="text-center text-xs text-muted">ไม่ต้องรอ OTP · ใช้เวลาไม่ถึง 10 วินาที</p>
      </form>
    </div>
  );
}
