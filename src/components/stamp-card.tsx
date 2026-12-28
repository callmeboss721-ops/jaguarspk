import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Crown, Gift, History, Loader2, LogOut, QrCode, RefreshCw, ShoppingBag } from "lucide-react";
import { JaguarIcon3D } from "@/components/ui/jaguar-icon-3d";
import { QrNight } from "@/components/qr-night";
import { MemberAuthForm } from "@/components/member-auth-form";
import { useHoloTilt } from "@/components/ui/holo-tilt";
import { signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { getMemberPortalUrl, getStorefrontHref, isMemberCardHost } from "@/lib/domain-mode";
import { STAMP_GOAL, type StampEvent } from "@/lib/loyalty-api";
import { useMyCard } from "@/lib/use-my-card";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { playSfx, unlockSfx } from "@/lib/sfx";

const COPY = {
  title: "บัตรน้ำสมุนไพร 1L",
  kicker: "บัตร VIP น้ำสมุนไพร",
  unit: "ขวด",
  skin: "skin-kratom",
};

function getTier(points: number) {
  if (points >= STAMP_GOAL) return { name: "VIP แลกฟรี", cls: "tier-vip", hint: "ครบ 10 แล้ว! กดแสดง QR รับฟรีได้เลยค่ะ" };
  if (points >= 7) return { name: "VIP ทอง", cls: "tier-gold", hint: `ใกล้ครบแล้ว! อีกแค่ ${STAMP_GOAL - points} แต้มรับฟรี 1 ค่ะ` };
  if (points >= 4) return { name: "ระดับเงิน", cls: "tier-silver", hint: `มาครึ่งทางแล้ว อีก ${STAMP_GOAL - points} แต้มรับฟรี 1 ค่ะ` };
  return { name: "สมาชิก", cls: "tier-member", hint: `น้ำสมุนไพร 1 ขวด = 1 แต้ม · อีก ${STAMP_GOAL - points} แต้มรับฟรี 1 ค่ะ` };
}

function coinSrc(index: number, points: number) {
  return index <= points
    ? BRAND_ASSETS.screens_front.stamp_coin_active
    : BRAND_ASSETS.screens_front.stamp_slot_empty;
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

export function StampCard() {
  const kind = "kratom" as const;
  const copy = COPY;
  const holo = useHoloTilt<HTMLDivElement>(6);
  const [night, setNight] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [canSignOut, setCanSignOut] = useState(true);
  const [onMemberDomain, setOnMemberDomain] = useState(false);
  const [cardLinkCopied, setCardLinkCopied] = useState(false);
  const my = useMyCard(night ? 3000 : 20000);
  const points = my.card?.balances[kind] ?? 0;
  const legacyPoints = my.card?.balances.cannabis ?? 0;
  const pct = Math.min(100, Math.round((points / STAMP_GOAL) * 100));
  const ready = points >= STAMP_GOAL;
  const tier = getTier(points);
  const [flash, setFlash] = useState<string | null>(null);
  const prev = useRef<number | null>(null);

  useEffect(() => {
    setCanSignOut(!hasGateSessionMarker());
    setOnMemberDomain(isMemberCardHost());
  }, [my.card]);

  useEffect(() => {
    if (!my.card) return;
    const before = prev.current;
    prev.current = points;
    if (before === null || before === points) return;
    if (points >= STAMP_GOAL && before < STAMP_GOAL) playSfx("vipFanfare");
    else if (points > before) playSfx("stamp");
    else playSfx("tap");
    setFlash(points > before ? `+${points - before} แต้ม!` : points === 0 && before >= STAMP_GOAL ? "แลกของฟรีแล้ว!" : "อัปเดตแต้มแล้ว");
    const t = window.setTimeout(() => setFlash(null), 3200);
    return () => window.clearTimeout(t);
  }, [my.card, points]);

  const handleRefresh = async () => {
    setSyncing(true);
    try {
      await my.refresh();
    } finally {
      window.setTimeout(() => setSyncing(false), 400);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    unlockSfx();
    playSfx("tap");
    setSigningOut(true);
    const returnTo = "/card";
    try {
      await signOut(returnTo);
    } catch {
      window.location.assign(returnTo);
    }
  };

  const handleCopyCardLink = async () => {
    unlockSfx();
    playSfx("tap");
    const cardPath = "/card";
    const targetUrl = getMemberPortalUrl(cardPath);
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCardLinkCopied(true);
      window.setTimeout(() => setCardLinkCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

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
      <section className="panel relative mx-auto max-w-lg overflow-hidden p-6 text-center" id="card-signin">
        <img
          src="/brand/fx/03_brand_fx_webp/fx-06-neothai-corner-brackets.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={342}
          loading="lazy"
          decoding="async"
          className="pointer-events-none absolute inset-x-3 top-3 w-[calc(100%-1.5rem)] select-none object-contain opacity-75 mix-blend-screen"
        />
        <img
          src="/brand/mascot/3062.webp"
          alt="มาสคอตเสือ JAGUAR SPK ถือขวดล้วงกระเป๋า"
          width={900}
          height={900}
          decoding="async"
          className="relative z-10 mx-auto h-40 w-36 object-contain drop-shadow-[0_14px_26px_rgba(0,0,0,0.75)]"
        />
        <img
          src="/brand/master-2026/02_mascots_and_props/prop-neothai-kranok-divider.webp"
          alt=""
          aria-hidden="true"
          width={720}
          height={250}
          loading="lazy"
          decoding="async"
          className="pointer-events-none relative z-10 mx-auto mt-2 h-6 w-auto select-none object-contain opacity-90"
        />
        <p className="kicker relative z-10 mt-2">คลับสมาชิก VIP · JAGUAR SPK</p>
        <h1 className="jg-type-display is-emerald-gold relative z-10 mt-1 text-3xl">{copy.title}</h1>
        <p className="lede relative z-10 mt-2 text-sm">เข้าสู่ระบบเลือกกรอกแค่ 1 อย่าง (PIN 6 หลัก · ชื่อเล่น · หรือเบอร์โทร) แต้มไม่หายแม้เปลี่ยนเครื่อง</p>
        <div className="relative z-10 mt-5">
          <MemberAuthForm onDone={() => window.location.reload()} />
        </div>
        <p className="relative z-10 mt-3 text-xs text-muted">น้ำสมุนไพร 1 ขวด = 1 แต้ม · ครบ {STAMP_GOAL} ฟรี 1 · พนักงานเป็นผู้ปั๊มแต้ม</p>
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
      {/* ── Left Column: VIP Card Switcher + Mascot + Holographic Card ── */}
      <div className="grid gap-4">
        {/* New VIP Holographic Tiered Card */}
        <div
          ref={holo.ref}
          {...holo.handlers}
          className={`vip-stage vip-card-v2 holo-tilt-card ${copy.skin} ${ready ? "is-ready" : ""}`}
          style={{
            backgroundImage: `url(${ready ? BRAND_ASSETS.decor_front.card_vip_gold : BRAND_ASSETS.decor_front.card_vip_emerald})`,
          }}
        >
          <div className="vip-scrim" />
          <div className="vip-shine" aria-hidden="true" />
          <span className="holo-foil" aria-hidden="true" />
          <span className="holo-glare" aria-hidden="true" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-4">
            {/* Card Header: Mascot (3062 normal / 3066 VIP) + Title + Tier Badge */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <img
                  src={points >= 7 ? "/brand/mascot/3066.webp" : "/brand/mascot/3062.webp"}
                  alt="มาสคอตบัตรสมาชิก JAGUAR SPK"
                  width={900}
                  height={900}
                  decoding="async"
                  className="h-18 w-16 shrink-0 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <img
                      src={BRAND_ASSETS.decor_front.badge_vip}
                      alt=""
                      aria-hidden="true"
                      width={22}
                      height={22}
                      className="size-5.5 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(255,215,0,0.45)]"
                    />
                    <span className={`vip-tier-pill ${tier.cls}`}>
                      <Crown size={11} /> {tier.name}
                    </span>
                    <span className="text-[11px] font-bold text-em-hi">{copy.kicker}</span>
                  </div>
                  <h1 className="mt-0.5 font-display text-2xl leading-tight font-extrabold">{copy.title}</h1>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-2xl leading-none font-extrabold text-gold" id="card-points">
                  {points}
                  <span className="text-sm font-semibold text-white/60">/{STAMP_GOAL}</span>
                </p>
                <p className="mt-0.5 text-[10px] font-bold text-em-hi">{pct}%</p>
              </div>
            </div>

            {/* Cyber Neon Progress Bar Frame (ui-progress-neon-bar.png) */}
            <div>
              <div className="relative h-8 w-full overflow-hidden rounded-full">
                <img
                  src={BRAND_ASSETS.ui_chrome.progress_neon_bar}
                  alt=""
                  aria-hidden="true"
                  width={692}
                  height={191}
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none h-full w-full select-none object-fill opacity-55"
                />
                <div
                  className="pointer-events-none absolute inset-y-[22%] left-[7%] rounded-full bg-gradient-to-r from-[#00A651] via-[#A6FF00] to-[#FFC400] shadow-[0_0_14px_rgba(166,255,0,0.65)] transition-all duration-300"
                  style={{ width: `${Math.round(pct * 0.86)}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs font-medium text-white/90" id="coupon-status">
                {tier.hint}
              </p>
            </div>

            {/* 10-Stamp Grid */}
            <div className="grid grid-cols-5 gap-2 rounded-2xl border border-[#A6FF00]/25 bg-black/50 p-2.5">
              {Array.from({ length: STAMP_GOAL }, (_, i) => {
                const n = i + 1;
                const src = coinSrc(n, points);
                const stamped = n <= points;
                return (
                  <div key={`${n}-${stamped ? "on" : "off"}`} className={`vip-slot relative ${stamped ? "is-stamped" : ""} ${n === STAMP_GOAL ? "is-free" : ""}`}>
                    <img
                      src={src}
                      alt={n === STAMP_GOAL ? "ช่องแถมฟรี" : stamped ? `แต้มที่ ${n} ปั๊มแล้ว` : `ช่องที่ ${n} ว่าง`}
                      width={200}
                      height={200}
                      loading="lazy"
                      decoding="async"
                      className="aspect-square w-full object-contain"
                    />
                    {!stamped && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[11px] font-black ${
                          n === STAMP_GOAL ? "text-[#FFC400]" : "text-white/45"
                        }`}
                      >
                        {n === STAMP_GOAL ? "FREE" : n}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Card Footer: Nickname / Phone Identity + Refresh + Direct Sign Out */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div
                className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-emerald-400/35 bg-black/45 px-3 py-1.5 font-bold text-ink/95"
                id="member-code"
                data-selectable="true"
              >
                <span className="truncate">{my.card.memberCode}</span>
                {my.card.phone && my.card.nickname && (
                  <span className="font-mono text-[11px] font-semibold text-white/55">
                    · {my.card.phone.slice(0, 3)}-{my.card.phone.slice(3, 6)}-{my.card.phone.slice(6)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-2 text-xs font-semibold text-ink/85 transition active:scale-95"
                  id="card-refresh"
                >
                  <JaguarIcon3D name="data-refresh-sync" size="xs" alt="อัปเดต" className={syncing ? "animate-spin" : ""} /> อัปเดต
                </button>
                {canSignOut && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    disabled={signingOut}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-rose-400/35 bg-[#1F0D0D]/90 px-3 py-2 text-xs font-bold text-rose-200 transition hover:border-rose-400/65 active:scale-95 disabled:opacity-50"
                    id="card-signout"
                  >
                    <LogOut size={13} />
                    <span>{signingOut ? "กำลังออก..." : "สลับบัญชี / ออก"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right Column: Primary QR Action + Quick Order + Dedicated Card Link + Free Ticket + History ── */}
      <div className="grid gap-4">
        {/* Main Action Buttons */}
        <div className="panel grid gap-3 p-4">
          <button
            type="button"
            className="bounce-qr plate plate-em h-14 w-full text-base"
            onClick={() => setNight(true)}
            id="open-qr"
          >
            <QrCode size={20} className="mr-2" /> {ready ? "แสดง QR รับของฟรีทันที!" : "แสดง QR ให้พนักงานสแกนปั๊มแต้ม"}
          </button>

          <div className="grid grid-cols-1 gap-2.5">
            {onMemberDomain ? (
              <a href={getStorefrontHref("/#menu")} className="btn btn-gold !min-h-11 !text-sm" id="card-order-more">
                <ShoppingBag size={16} /> สั่งของหน้าร้าน
              </a>
            ) : (
              <Link to="/" hash="menu" className="btn btn-gold !min-h-11 !text-sm" id="card-order-more">
                <ShoppingBag size={16} /> สั่งเพิ่มสะสมแต้ม
              </Link>
            )}
          </div>

          {/* Dedicated Stamp Card Direct Link + Easy Account Exit Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00A651]/30 bg-[#050816]/85 px-3 py-2 text-xs">
            <span className="text-[#94A3B8]">ลิงก์ตรงหน้าบัตรสะสมแต้ม (บันทึกไว้เข้า-ออกง่าย)</span>
            <button
              type="button"
              onClick={() => void handleCopyCardLink()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#FFC400]/40 bg-[#111D16] px-3 py-1 text-[11px] font-bold text-[#FFC400] transition hover:border-[#FFC400]/70 active:scale-95"
              id="card-copy-portal-url"
            >
              {cardLinkCopied ? <Check size={13} className="text-[#A6FF00]" /> : <Copy size={13} />}
              <span>{cardLinkCopied ? "คัดลอกลิงก์บัตรแล้ว" : "คัดลอกลิงก์หน้าบัตร"}</span>
            </button>
          </div>

          {/* Reward Ticket (Octane 3D Die-Cut Gold/Emerald Voucher) */}
          <div className={`relative overflow-hidden rounded-2xl border p-3 transition ${ready ? "border-amber-400/70 bg-amber-500/10" : "border-white/10 bg-black/25"}`}>
            <img
              src="/brand/fx/03_brand_fx_webp/fx-07-vip-stamp-starburst.webp"
              alt=""
              aria-hidden="true"
              width={720}
              height={605}
              loading="lazy"
              decoding="async"
              className={`pointer-events-none absolute -right-8 -top-8 size-36 select-none object-contain mix-blend-screen transition ${ready ? "opacity-70" : "opacity-35"}`}
            />
            <div className="relative z-10 flex items-center gap-3">
              <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${ready ? "bg-amber-400 text-black" : "bg-white/5 text-gold"}`}>
                <Gift size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-ink">
                  {ready ? "คูปองแถมฟรี 1 พร้อมใช้แล้ว!" : `คูปองแถมฟรี 1 ${copy.unit}`}
                </p>
                <p className="text-xs text-muted">
                  {ready ? "กดปุ่มด้านบนเพื่อแสดง QR ให้พนักงานแลกฟรี" : `สะสมอีก ${STAMP_GOAL - points} แต้มเพื่อปลดล็อก`}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${ready ? "bg-amber-400 text-black" : "bg-white/10 text-muted"}`}>
                {ready ? "พร้อมแลก" : `${points}/${STAMP_GOAL}`}
              </span>
            </div>
            <img
              src="/brand/ui/ticket-free-1-street.webp"
              alt="คูปองแถมฟรี 1"
              width={540}
              height={190}
              className={`mt-3 w-full rounded-xl object-contain transition ${ready ? "opacity-100 drop-shadow-[0_6px_16px_rgb(250_204_21/0.35)]" : "opacity-55"}`}
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>

        {/* Read-only balance left on the retired second card, so members can still claim it */}
        {legacyPoints > 0 && (
          <div className="panel flex items-center justify-between gap-3 p-4" id="card-legacy-points">
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink">แต้มสะสมจากบัตรเดิม</p>
              <p className="mt-0.5 text-xs text-muted">
                {legacyPoints >= STAMP_GOAL
                  ? "ครบแล้ว · แจ้งพนักงานที่หน้าร้านเพื่อใช้สิทธิ์"
                  : "แต้มยังอยู่ครบ · สอบถามพนักงานที่หน้าร้านได้เลย"}
              </p>
            </div>
            <span className="price shrink-0 text-lg font-extrabold text-gold">
              {legacyPoints}/{STAMP_GOAL}
            </span>
          </div>
        )}

        {/* Stamp History (Detailed Timeline) */}
        <div className="panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-display font-semibold">
              <History size={16} className="text-gold" /> ประวัติแต้ม &amp; การแลกฟรีล่าสุด
            </p>
            <span className="rounded-full bg-white/5 px-2.5 py-0.5 font-sans tabular-nums text-[10px] font-bold text-em-hi">
              {history.length} รายการ
            </span>
          </div>
          {history.length === 0 ? (
            <p className="mt-2.5 text-sm text-muted">ยังไม่มีรายการ — ซื้อน้ำสมุนไพร 1 ขวดแล้วให้พนักงานสแกน QR ได้เลยค่ะ</p>
          ) : (
            <ul className="mt-3 grid gap-2 text-sm" id="card-history">
              {history.map((e) => {
                const isRedeem = e.action === "redeem";
                const isPlus = e.delta > 0;
                return (
                  <li
                    key={e.id}
                    className={`relative overflow-hidden rounded-2xl border p-3 ${
                      isRedeem
                        ? "border-amber-400/45 bg-amber-500/10"
                        : isPlus
                          ? "border-emerald-400/25 bg-black/35"
                          : "border-rose-400/25 bg-rose-500/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              isRedeem
                                ? "bg-amber-400 text-black"
                                : isPlus
                                  ? "bg-emerald-500/20 text-em-hi"
                                  : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {isRedeem ? (
                              <span className="inline-flex items-center gap-1">
                                <img
                                  src="/brand/v4/png/128/reward-gift.png"
                                  alt=""
                                  width={14}
                                  height={14}
                                  loading="lazy"
                                  decoding="async"
                                  className="size-3.5 object-contain"
                                />
                                แลกของฟรี
                              </span>
                            ) : (
                              ACTION_LABEL[e.action]
                            )}
                          </span>
                          <span className="font-sans tabular-nums text-[11px] font-bold text-ink/75">
                            สะสม {e.pointsAfter}/{STAMP_GOAL}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {when(e.createdAt)}
                          {e.staffLabel ? ` · พนักงาน: ${e.staffLabel}` : ""}
                        </p>
                      </div>
                      <span
                        className={`price shrink-0 text-lg font-extrabold ${
                          isRedeem ? "text-gold" : isPlus ? "text-em-hi" : "text-rose-300"
                        }`}
                      >
                        {isPlus ? `+${e.delta}` : e.delta} แต้ม
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {flash && !night && (
        <div className="toast" role="status" id="card-flash">
          {flash}
        </div>
      )}

      <QrNight
        points={points}
        memberLabel={my.card.memberCode}
        qrKey={my.card.qrKey}
        open={night}
        flash={flash}
        onClose={() => setNight(false)}
      />
    </section>
  );
}
