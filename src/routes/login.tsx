import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Loader2, Lock, Mail, User } from "lucide-react";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

type Search = { next?: string };

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const next = typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//") ? s.next : undefined;
    return { next };
  },
  head: () => ({ meta: [{ title: "เข้าสู่ระบบ · JAGUAR SPK" }] }),
  component: Login,
});

/** Same key the auth client reads; the preview iframe can't keep cookies, so keep the bearer. */
const BEARER_KEY = "grok-auth.bearer-token";

const ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  USER_ALREADY_EXISTS: "อีเมลนี้สมัครแล้ว — เข้าสู่ระบบแทน",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "อีเมลนี้สมัครแล้ว — เข้าสู่ระบบแทน",
  PASSWORD_TOO_SHORT: "รหัสผ่านอย่างน้อย 8 ตัวอักษร",
  INVALID_EMAIL: "รูปแบบอีเมลไม่ถูกต้อง",
};

function Login() {
  const { next } = Route.useSearch();
  const dest = next ?? "/card";
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPending && user) void navigate({ to: dest });
  }, [isPending, user, dest, navigate]);

  const keepBearer = {
    onSuccess: (ctx: { response: Response }) => {
      const token = ctx.response.headers.get("set-auth-token");
      if (token) {
        try {
          sessionStorage.setItem(BEARER_KEY, token);
        } catch {
          /* storage blocked — cookie session still works when not embedded */
        }
      }
    },
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy("email");
    const res =
      mode === "signup"
        ? await authClient.signUp.email({ name: name.trim() || email.split("@")[0], email: email.trim(), password }, keepBearer)
        : await authClient.signIn.email({ email: email.trim(), password }, keepBearer);
    if (res.error) {
      setError(ERRORS[res.error.code ?? ""] ?? res.error.message ?? "เข้าสู่ระบบไม่สำเร็จ");
      setBusy(null);
      return;
    }
    await authClient.getSession().catch(() => null);
    setBusy(null);
    void navigate({ to: dest });
  };

  const social = async (providerId: string) => {
    setError(null);
    setBusy(providerId);
    try {
      await signIn(providerId, { callbackURL: dest, errorCallbackURL: "/login" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="wrap max-w-md py-8">
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="login-back">
        <ArrowLeft size={16} /> กลับหน้าแรก
      </Link>
      <div className="gate-card relative mx-auto mt-14 w-full" style={{ animation: "none" }}>
        <img
          src="/brand/street/mascot-kratom.webp"
          alt=""
          className="mx-auto -mt-20 h-32 w-auto object-contain drop-shadow-[0_10px_14px_rgb(0_0_0/0.7)]"
        />
        <p className="kicker mt-3">Jaguar Club</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold italic">
          {mode === "signin" ? "เข้าสู่ระบบสมาชิก" : "สมัครสมาชิกฟรี"}
        </h1>
        <p className="lede mt-1 text-sm">สะสมแต้มบนบัตร ใช้ได้ทุกเครื่อง ครบ 10 แถม 1</p>

        {!authEnabled ? (
          <p className="mt-6 text-sm text-gold">ระบบสมาชิกปิดอยู่</p>
        ) : (
          <>
            <div className="mt-6 grid gap-2.5">
              {GROK_PROVIDERS.map((p) => (
                <button
                  key={p.providerId}
                  type="button"
                  className="btn btn-ghost w-full"
                  disabled={busy !== null}
                  onClick={() => void social(p.providerId)}
                  id={`login-${p.idp}`}
                >
                  {busy === p.providerId ? <Loader2 size={18} className="animate-spin" /> : <ProviderMark idp={p.idp} />}
                  ดำเนินการต่อด้วย {p.label}
                </button>
              ))}
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" /> หรือใช้อีเมล <span className="h-px flex-1 bg-line" />
            </div>

            <form className="grid gap-2.5 text-left" onSubmit={(e) => void submit(e)}>
              {mode === "signup" && (
                <Field icon={<User size={16} />} label="ชื่อเล่น">
                  <input id="login-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" maxLength={40} placeholder="เช่น ต้น" />
                </Field>
              )}
              <Field icon={<Mail size={16} />} label="อีเมล">
                <input id="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@email.com" />
              </Field>
              <Field icon={<Lock size={16} />} label="รหัสผ่าน">
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                />
              </Field>
              {error && (
                <p className="rounded-xl bg-bg/60 p-2.5 text-sm text-gold ring-1 ring-line" role="alert" id="login-error">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary mt-2 w-full" disabled={busy !== null} id="login-submit">
                {busy === "email" && <Loader2 size={18} className="animate-spin" />}
                {mode === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
              </button>
            </form>

            <button
              type="button"
              className="mt-4 min-h-11 text-sm text-em-hi hover:underline"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setError(null);
              }}
              id="login-toggle"
            >
              {mode === "signin" ? "ยังไม่มีบัญชี? สมัครสมาชิกฟรี" : "มีบัญชีแล้ว? เข้าสู่ระบบ"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Field({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="sr-only">{label}</span>
      <span className="text-muted">{icon}</span>
      {children}
    </label>
  );
}

function ProviderMark({ idp }: { idp: string }) {
  if (idp === "google") return <span className="grid size-6 place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-bg">G</span>;
  return <span className="grid size-6 place-items-center rounded-full bg-ink font-display text-sm font-extrabold text-bg">X</span>;
}
