import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { authEnabled } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { MemberAuthForm } from "@/components/member-auth-form";
import { JaguarMascot } from "@/components/jaguar-mascot";

type Search = { next?: string };

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const next = typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//") ? s.next : undefined;
    return { next };
  },
  head: () => ({
    meta: [
      { title: "เข้าสู่ระบบ · JAGUAR SPK" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "เข้าสู่ระบบหรือสมัครสมาชิกบัตรสะสมแต้ม JAGUAR SPK ง่ายใน 10 วินาที",
      },
    ],
  }),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const dest = next ?? "/card";
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();

  useEffect(() => {
    if (!isPending && user) void navigate({ to: dest });
  }, [isPending, user, dest, navigate]);

  return (
    <div className="wrap max-w-md py-8">
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-ink" id="login-back">
        <ArrowLeft size={16} /> กลับหน้าแรก
      </Link>
      <div className="gate-card relative mx-auto mt-14 w-full" style={{ animation: "none" }}>
        <JaguarMascot
          variant="admin"
          className="mx-auto -mt-20 h-32 w-28"
          autoWink
          tapLine="ยินดีต้อนรับค่ะ"
        />
        <p className="kicker mt-3">คลับสมาชิก VIP · JAGUAR SPK</p>
        <h1 className="jg-type-display is-emerald-gold mt-1 text-3xl">บัตรสะสมแต้ม</h1>
        <p className="lede mt-1.5 text-sm">เข้าไวสุด! เลือกกรอกแค่ 1 อย่าง: PIN 6 หลัก · ชื่อเล่น · หรือเบอร์โทร</p>
        <div className="mt-5">
          {authEnabled ? (
            <MemberAuthForm onDone={() => window.location.assign(dest)} />
          ) : (
            <p className="text-sm text-gold">ระบบสมาชิกปิดอยู่</p>
          )}
        </div>
      </div>
    </div>
  );
}
