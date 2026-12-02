import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { QrNight } from "@/components/qr-night";
import { STAMP_GOAL } from "@/lib/catalog";
import { useShop, type CardKind } from "@/lib/loyalty";

const COPY: Record<
  CardKind,
  { title: string; kicker: string; skin: string; other: CardKind; otherLabel: string; otherTo: "/card" | "/cannabis-card" }
> = {
  kratom: {
    title: "บัตรกระท่อม",
    kicker: "น้ำกระท่อม 1L",
    skin: "skin-kratom",
    other: "cannabis",
    otherLabel: "ไปบัตรกัญชา",
    otherTo: "/cannabis-card",
  },
  cannabis: {
    title: "บัตรกัญชา",
    kicker: "ดอกสมุนไพร",
    skin: "skin-flower",
    other: "kratom",
    otherLabel: "ไปบัตรกระท่อม",
    otherTo: "/card",
  },
};

function coinSrc(index: number, points: number) {
  if (index === STAMP_GOAL) return "/ui/street-emerald-2026/stamps/stamp-free-10-street.png";
  if (index <= points) return "/ui/street-emerald-2026/stamps/stamp-stamped-emerald.png";
  return `/ui/street-emerald-2026/stamps/stamp-0${index}-street.png`;
}

export function StampCard({ kind }: { kind: CardKind }) {
  const shop = useShop();
  const copy = COPY[kind];
  const points = shop.stamps[kind];
  const ready = points >= STAMP_GOAL;
  const [night, setNight] = useState(false);

  return (
    <section className="grid items-start gap-6 lg:grid-cols-2">
      <div>
        <p className="kicker">สมาชิก {shop.member || "····"}</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold leading-none">{copy.title}</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
          ปั๊มครบ 10 ช่อง รับคูปองแถมฟรี 1 · ครบ 100฿ = 1 แต้ม · 97/56 ซอยบุญศิริ 6 สมุทรปราการ
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {ready ? (
            <button type="button" className="plate plate-cream h-12 w-44 text-sm" onClick={() => shop.redeem(kind)}>
              ใช้คูปองฟรี 1
            </button>
          ) : (
            <button type="button" className="plate plate-em h-12 w-44 text-sm" onClick={() => shop.pump(kind)}>
              + ปั๊ม 1 แต้ม
            </button>
          )}
          <Link to={copy.otherTo} className="plate plate-cream h-12 w-44 text-sm">
            {copy.otherLabel}
          </Link>
        </div>
        <button
          type="button"
          className="bounce-qr plate plate-em mt-4 h-14 w-full max-w-sm text-base"
          onClick={() => setNight(true)}
        >
          เปิด QR สแกนกลางคืน
        </button>
        <img
          src="/ui/street-emerald-2026/wallet_cards/ticket-free-1-street.png"
          alt="คูปอง FREE แถมฟรี 1"
          className={`mt-5 w-full max-w-sm transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-40"}`}
        />
        <p className="mt-2 text-xs font-semibold text-gold">
          {ready ? "คูปองพร้อมใช้ · แสดง QR ให้พนักงานสแกน" : "คูปองจะสว่างเมื่อครบ 10 แต้ม"}
        </p>
      </div>

      <div className={`vip-stage ${copy.skin}`}>
        <div className="vip-scrim" />
        <div className="relative z-10 flex h-full flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-em-hi">{copy.kicker}</p>
              <p className="font-display text-xl font-extrabold">บัตรสะสมแต้ม</p>
            </div>
            <p className="font-display text-lg font-extrabold text-gold">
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
          <p className="text-xs text-ink/80">JAGUAR SPK · SAMUT PRAKAN · 24H</p>
        </div>
      </div>

      <QrNight
        kind={kind}
        points={points}
        member={shop.member}
        open={night}
        onClose={() => setNight(false)}
      />
    </section>
  );
}
