import { useEffect, useRef, useState, type FormEvent } from "react";
import { KeyRound, Loader2, Phone, Sparkles, User } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { playSfx } from "@/lib/sfx";

const BEARER_KEY = "grok-auth.bearer-token";
const LAST_ID_KEY = "jg-member-id";

type SigninChannel = "any" | "pin" | "nick" | "phone";

const CODE_MSG: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง",
  USER_ALREADY_EXISTS: "เบอร์นี้สมัครแล้ว — กดแท็บ “เป็นสมาชิกแล้ว” ได้เลยครับ",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "เบอร์นี้สมัครแล้ว — กดแท็บ “เป็นสมาชิกแล้ว” ได้เลยครับ",
};

/**
 * Ultra-fast 1-of-3 Member Auth Form:
 *  - Sign in: enter ONLY 1 field — PIN 6 หลัก OR ชื่อเล่น OR เบอร์โทร!
 *  - Sign up: Phone + Nickname + 6-digit PIN (no OTP).
 */
export function MemberAuthForm({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [channel, setChannel] = useState<SigninChannel>("any");
  const [quickKey, setQuickKey] = useState("");
  const [needLegacyPin, setNeedLegacyPin] = useState(false);
  const [legacyPin, setLegacyPin] = useState("");

  // Sign-up fields
  const [phone, setPhone] = useState("");
  const [nick, setNick] = useState("");
  const [pin, setPin] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const last = window.localStorage.getItem(LAST_ID_KEY);
      if (last) {
        setQuickKey(last);
        setMode("signin");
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
      mode === "signup"
        ? { action: "signup", phone, nickname: nick, pin }
        : {
            action: "signin",
            key: quickKey.trim(),
            ...(needLegacyPin && legacyPin ? { pin: legacyPin } : {}),
          };

    try {
      const res = await fetch("/api/member", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const token = res.headers.get("set-auth-token");
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        message?: string;
        need_pin?: boolean;
        need_id?: boolean;
      };

      if (!res.ok) {
        playSfx("error");
        if (data.need_pin) setNeedLegacyPin(true);
        if (data.need_id) {
          setChannel("nick");
          setQuickKey("");
        }
        setError(data.error ?? CODE_MSG[data.code ?? ""] ?? data.message ?? "ไม่สำเร็จ ลองใหม่อีกครั้ง");
        setBusy(false);
        return;
      }

      playSfx(mode === "signup" ? "vipFanfare" : "stamp");
      try {
        if (token) window.sessionStorage.setItem(BEARER_KEY, token);
        const remember = mode === "signup" ? nick.trim() || phone.replace(/\D/g, "") : quickKey.trim();
        // Don't store raw 6-digit PIN in plain localStorage if they logged in by PIN
        if (remember && !/^\d{6}$/.test(remember)) {
          window.localStorage.setItem(LAST_ID_KEY, remember);
        }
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

  const selectChannel = (c: SigninChannel) => {
    setChannel(c);
    setError(null);
    setNeedLegacyPin(false);
    setQuickKey("");
    window.setTimeout(() => keyInputRef.current?.focus(), 40);
  };

  const placeholderByChannel: Record<SigninChannel, string> = {
    any: "พิมพ์ ชื่อเล่น หรือ เบอร์โทร หรือ PIN 6 หลัก",
    pin: "กรอกรหัส PIN 6 หลักของคุณ",
    nick: "กรอกชื่อเล่น เช่น ต้นบางพลี",
    phone: "กรอกเบอร์โทร 10 หลัก เช่น 0812345678",
  };

  return (
    <div className="text-left">
      {/* Main Mode Tabs: Sign-In vs Sign-Up */}
      <div className="seg grid grid-cols-2" role="tablist" aria-label="เข้าสู่ระบบหรือสมัครสมาชิกใหม่">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          id="member-tab-signin"
        >
          เข้าสู่ระบบไว
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          id="member-tab-signup"
        >
          สมัครสมาชิกใหม่
        </button>
      </div>

      <form className="mt-4 grid gap-2.5" onSubmit={(e) => void submit(e)}>
        {mode === "signin" ? (
          <>
            {/* Quick 1-of-3 Selector Chips */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-em-hi">
                <Sparkles size={12} /> ใส่อย่างเดียวเข้าได้เลย:
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกวิธีกรอก 1 อย่าง">
                {(
                  [
                    { id: "pin", label: "PIN 6 หลัก" },
                    { id: "nick", label: "ชื่อเล่น" },
                    { id: "phone", label: "เบอร์โทร" },
                  ] as const
                ).map((chip) => {
                  const on = channel === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => selectChannel(on ? "any" : chip.id)}
                      className={`inline-flex min-h-11 items-center rounded-full px-3 py-2 text-xs font-bold transition ${
                        on
                          ? "bg-emerald-500 text-[#03180c] shadow"
                          : "border border-emerald-400/30 bg-black/35 text-emerald-200/85"
                      }`}
                      id={`signin-chip-${chip.id}`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Single Smart Input Field */}
            <label className="field">
              <span className="sr-only">กรอก PIN 6 หลัก หรือ ชื่อเล่น หรือ เบอร์โทร</span>
              <span className="text-gold">
                {channel === "pin" ? (
                  <KeyRound size={17} />
                ) : channel === "phone" ? (
                  <Phone size={17} />
                ) : (
                  <User size={17} />
                )}
              </span>
              <input
                ref={keyInputRef}
                id="member-quick-key"
                type={channel === "pin" ? "password" : channel === "phone" ? "tel" : "text"}
                inputMode={channel === "pin" || channel === "phone" ? "numeric" : "text"}
                maxLength={channel === "pin" ? 6 : channel === "phone" ? 12 : 30}
                required
                autoComplete="off"
                placeholder={placeholderByChannel[channel]}
                value={quickKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuickKey(channel === "pin" ? val.replace(/\D/g, "").slice(0, 6) : val);
                }}
                className={channel === "pin" ? "font-mono text-lg font-bold tracking-[0.35em]" : "font-medium"}
              />
            </label>

            {/* One-time fallback PIN field ONLY if an older account hasn't been synced yet */}
            {needLegacyPin && (
              <label className="field">
                <span className="sr-only">ยืนยัน PIN 6 หลักครั้งแรก</span>
                <span className="text-gold">
                  <KeyRound size={16} />
                </span>
                <input
                  id="member-legacy-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="ใส่รหัส PIN 6 หลักอีกครั้งเดียว"
                  value={legacyPin}
                  onChange={(e) => setLegacyPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="font-mono tracking-[0.35em]"
                />
              </label>
            )}
          </>
        ) : (
          <>
            <label className="field">
              <span className="sr-only">เบอร์โทร</span>
              <span className="text-muted">
                <Phone size={16} />
              </span>
              <input
                id="member-phone"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel"
                placeholder="เบอร์โทร 10 หลัก เช่น 0812345678"
                maxLength={12}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="sr-only">ชื่อเล่น</span>
              <span className="text-muted">
                <User size={16} />
              </span>
              <input
                id="member-nick"
                required
                autoComplete="nickname"
                placeholder="ชื่อเล่น (ห้ามซ้ำ) เช่น ต้นบางพลี"
                maxLength={30}
                value={nick}
                onChange={(e) => setNick(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="sr-only">ตั้งรหัส PIN 6 หลัก</span>
              <span className="text-muted">
                <KeyRound size={16} />
              </span>
              <input
                id="member-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                autoComplete="new-password"
                placeholder="ตั้งรหัส PIN 6 หลัก (จำง่ายๆ)"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="font-mono tracking-[0.35em]"
              />
            </label>
          </>
        )}

        {error && (
          <p className="rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="member-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary mt-1 w-full"
          disabled={busy || (mode === "signup" ? pin.length !== 6 : quickKey.trim().length < 1)}
          id="member-submit"
        >
          {busy && <Loader2 size={18} className="animate-spin" />}
          {mode === "signup" ? "สมัครและเปิดบัตรเลย" : "เปิดบัตรสะสมแต้มทันที"}
        </button>

        <p className="text-center text-xs text-muted">
          {mode === "signin"
            ? "เลือกกรอกแค่ 1 อย่าง: PIN 6 หลัก · ชื่อเล่น · หรือเบอร์โทร"
            : "สมัครครั้งเดียว รอบหน้าใช้แค่ชื่อเล่น เบอร์ หรือ PIN อย่างเดียวได้เลย"}
        </p>
      </form>
    </div>
  );
}
