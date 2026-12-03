import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { History, Loader2, QrCode, RefreshCw, ShieldCheck } from "lucide-react";
import { QrNight } from "@/components/qr-night";
import { MemberAuthForm } from "@/components/member-auth-form";
import { JaguarMascot } from "@/components/jaguar-mascot";
import { STAMP_GOAL, type StampEvent, type StampKind } from "@/lib/loyalty-api";
import { useMyCard } from "@/lib/use-my-card";

const COPY: Record<
  StampKind,
  { title: string; kicker: string; skin: string; otherLabel: string; otherTo: "/card" | "/cannabis-card"; next: string }
> = {
  kratom: {
    title: "บัตรกระท่อม",
    kicker: "น้ำกระท่อม 1L",
    skin: "skin-kratom",
    otherLabel: "ไปบัตรกัญชา",
    otherTo: "/cannabis-card",
    next: "/card",
  },
  cannabis: {
    title: "บัตรกัญชา",
    kicker: "ดอกสมุนไพร",
    skin: "skin-flower",
    otherLabel: "ไปบัตรกระท่อม",
    otherTo: "/card",
    next: "/cannabis-card",
  },
};

function coinSrc(index: number, points: number) {
  if (index === STAMP_GOAL) return "/ui/street-emerald-2026/stamps/stamp-free-10-street.png";
  if (index <= points) return "/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png";
  return `/ui/street-emerald-2026/stamps/stamp-0${index}-street.png`;
}

const ACTION_LABEL: Record<StampEvent["action"], string> = {
  stamp: "ปั๊มแต้ม",
  redeem: "แลกของฟรี",
  adjust: "แก้ไขแต้ม",
};

function when(ts: string) {
  const d = new Date(ts.includes("T") ? ts : ts.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return ts;
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

export function StampCard({ kind }: { kind: StampKind }) {
  const copy = COPY[kind];
  const [night, setNight] = useState(false);
  const my = useMyCard(night ? 3000 : 20000);
  const points = my.card?.balances[kind] ?? 0;
  const ready = points >= STAMP_GOAL;
  const [flash, setFlash] = useState<string | null>(null);
  const prev = useRef<number | null>(null);

  // Celebrate when staff stamps while the customer is watching.
  useEffect(() => {
    if (!my.card) return;
    const before = prev.current;
    prev.current = points;
    if (before === null || before === points) return;
    setFlash(points > before ? `+${points - before} แต้ม!` : points === 0 && before >= STAMP_GOAL ? "แลกของฟรีแล้ว!" : "อัปเดตแต้มแล้ว");
    const t = window.setTimeout(() => setFlash(null), 3200);
    return () => window.clearTimeout(t);
  }, [my.card, points]);

  if (my.loading) {
    return (
      <section className="grid gap-6 lg:grid-cols-2" aria-busy="true">
        <div className="panel grid min-h-60 place-items-center p-6 text-muted">
          <Loader2 className="animate-spin" />
        </div>
        <div className="vip-stage skin-kratom opacity-40" />
      </section>
    );
  }

  if (my.signedOut) {
    return (
      <section className="panel mx-auto max-w-lg p-6 text-center" id="card-signin">
        <JaguarMascot className="mx-auto h-36 w-28" autoWink tapLine="สมัครง่าย 10 วิ! ⚡" />
        <p className="kicker mt-3">Jaguar Club</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold italic">{copy.title}</h1>
        <p className="lede mt-2 text-sm">สมัครครั้งเดียว ใช้เบอร์โทร + ชื่อเล่น + PIN 6 หลัก แต้มไม่หายแม้เปลี่ยนมือถือ</p>
        <div className="mt-5">
          <MemberAuthForm onDone={() => window.location.reload()} />
        </div>
        <p className="mt-3 text-xs text-muted">ทุก ฿100 = 1 แต้ม · ครบ {STAMP_GOAL} แถมฟรี 1 · พนักงานเป็นผู้ปั๊มแต้ม</p>
      </section>
    );
  }

  if (!my.card) {
    return (
      <section className="panel mx-auto max-w-lg p-6 text-center" role="alert">
        <p className="font-display text-xl">โหลดบัตรไม่สำเร็จ</p>
        <p className="lede mt-1 text-sm">{my.error ?? "ลองใหม่อีกครั้ง"}</p>
        <button type="button" className="btn btn-ghost mt-4" onClick={() => void my.refresh()} id="card-retry">
          <RefreshCw size={16} /> ลองใหม่
        </button>
      </section>
    );
  }

  const history = my.card.history.filter((e) => e.kind === kind);

  return (
    <section className="grid items-start gap-6 lg:grid-cols-2">
      <div>
        <p className="kicker" id="member-code">
          สมาชิก {my.card.memberCode}
        </p>
        <h1 className="mt-3 font-display text-4xl font-extrabold italic leading-none">{copy.title}</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
          ทุก ฿100 = 1 แต้ม · ปั๊มครบ {STAMP_GOAL} ช่องรับฟรี 1 · แสดง QR ให้พนักงานสแกนเพื่อปั๊มแต้มหรือแลกของ
        </p>
        <button type="button" className="bounce-qr plate plate-em mt-5 h-14 w-full max-w-sm text-base" onClick={() => setNight(true)} id="open-qr">
          <QrCode size={20} className="mr-2" /> {ready ? "แสดง QR รับของฟรี" : "แสดง QR ให้พนักงานสแกน"}
        </button>
        <img
          src="/ui/street-emerald-2026/wallet_cards/ticket-free-1-street.png"
          alt="คูปอง FREE แถมฟรี 1"
          className={`mt-5 w-full max-w-sm transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-40"}`}
        />
        <p className="mt-2 text-xs font-semibold text-gold" id="coupon-status">
          {ready ? "ครบ 10 แล้ว! แสดง QR ให้พนักงานเพื่อรับของฟรี" : `อีก ${STAMP_GOAL - points} แต้ม รับฟรี 1`}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link to={copy.otherTo} className="plate plate-cream h-12 px-5 text-sm" id="card-other">
            {copy.otherLabel}
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        <div className={`vip-stage ${copy.skin}`}>
          <div className="vip-scrim" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <JaguarMascot
                  className="h-16 w-14 shrink-0"
                  celebrate={Boolean(flash) || ready}
                  tapLine={ready ? "ครบ 10 แถมฟรี 1! 🎉" : `สะสมแล้ว ${points}/10`}
                />
                <div>
                  <p className="text-xs font-bold text-em-hi">{copy.kicker}</p>
                  <p className="font-display text-xl font-extrabold">บัตรสะสมแต้ม</p>
                </div>
              </div>
              <p className="font-display text-lg font-extrabold text-gold" id="card-points">
                {points} / {STAMP_GOAL}
              </p>
            </div>
            <div className="grid grid-cols-5 gap-2 rounded-2xl bg-bg/55 p-2.5 backdrop-blur-sm">
              {Array.from({ length: STAMP_GOAL }, (_, i) => {
                const n = i + 1;
                const src = coinSrc(n, points);
                return (
                  <img
                    key={src + n}
                    src={src}
                    alt={n === STAMP_GOAL ? "ช่องแถมฟรี" : n <= points ? `แต้มที่ ${n} ปั๊มแล้ว` : `ช่องที่ ${n} ว่าง`}
                    className="aspect-square w-full object-contain"
                  />
                );
              })}
            </div>
            <p className="text-xs text-ink/80">JAGUAR SPK · {my.card.memberCode} · SAMUT PRAKAN</p>
          </div>
        </div>

        <div className="panel p-4">
          <p className="flex items-center gap-2 font-display font-semibold">
            <History size={16} className="text-gold" /> ประวัติแต้ม
          </p>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-muted">ยังไม่มีรายการ — สั่งครบ ฿100 แล้วให้พนักงานสแกน QR</p>
          ) : (
            <ul className="mt-2 divide-y divide-line text-sm" id="card-history">
              {history.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {ACTION_LABEL[e.action]}
                    <span className="block text-xs text-muted">{when(e.createdAt)}{e.staffLabel ? ` · ${e.staffLabel}` : ""}</span>
                  </span>
                  <span className={`price ${e.delta > 0 ? "text-em-hi" : "text-gold"}`}>
                    {e.delta > 0 ? `+${e.delta}` : e.delta}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {flash && !night && (
        <div className="toast" role="status" id="card-flash">
          {flash}
        </div>
      )}

      <QrNight kind={kind} points={points} memberCode={my.card.memberCode} open={night} flash={flash} onClose={() => setNight(false)} />
    </section>
  );
}
