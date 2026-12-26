import React, { useEffect, useState } from "react";

/**
 * Fixes TWO critical live bugs on `https://jaguarspk-ops.vercel.app/staff`:
 * 1. Mounts the missing `"jg-action-fx"` listener stage so every POS sale, VIP stamp,
 *    OCR slip verify, shift close, vault deposit, JG01 boil, expense, low-stock alert,
 *    and Telegram dispatch renders real 60fps De-matted Optical FX + VP9 Alpha WebM / iOS GIF fallback.
 * 2. Replaces the 0-height `<JaguarSectionBackdrop>{null}</JaguarSectionBackdrop>` bug
 *    with `<JaguarFixedStaffBackdrop activeView={activeView} />` (`fixed inset-0 -z-10`).
 */

export type JaguarActionFxKind =
  | "addToCart"
  | "vipStamp"
  | "slipOcr"
  | "freeReward"
  | "posCheckout"
  | "shiftClose"
  | "lowStock"
  | "telegram"
  | "expense"
  | "vault"
  | "boil"
  | "orderSent"
  | "saved";

interface FxVisualSpec {
  defaultLabel: string;
  accent: string;
  icon3d: string;
  opticalOverlay: string;
  webmSrc?: string;
  gifFallback?: string;
}

const FX_SPECS: Record<JaguarActionFxKind, FxVisualSpec> = {
  posCheckout: {
    defaultLabel: "ชำระเงิน POS สำเร็จ · ตัดสต็อกแล้ว",
    accent: "#A6FF00",
    icon3d: "/assets/ui/user-style/staff-pos/pos-terminal-emerald-gold.webp",
    opticalOverlay: "/assets/fx/fx-emerald-plasma-ring.webp",
    webmSrc: "/assets/ui/motion/webm/fx-payment-emerald-halo.webm",
    gifFallback: "/assets/ui/motion/gif/fx-payment-emerald-halo.gif",
  },
  vipStamp: {
    defaultLabel: "ปั๊มแต้มสมาชิก VIP สำเร็จ",
    accent: "#FFC400",
    icon3d: "/assets/ui/user-style/products-ops/crown-24k-emerald-gems.webp",
    opticalOverlay: "/assets/fx/fx-gold-crown-foil-burst.webp",
    webmSrc: "/assets/ui/motion/webm/fx-vip-gold-ripple.webm",
    gifFallback: "/assets/ui/motion/gif/fx-vip-gold-ripple.gif",
  },
  freeReward: {
    defaultLabel: "ครบ 10 แต้ม · แลกสิทธิ์ฟรี 1 ขวดสำเร็จ",
    accent: "#FFC400",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-vip-seal-24k.webp",
    opticalOverlay: "/assets/fx/fx-gold-crown-foil-burst.webp",
    webmSrc: "/assets/ui/motion/webm/fx-vip-gold-ripple.webm",
    gifFallback: "/assets/ui/motion/gif/fx-vip-gold-ripple.gif",
  },
  slipOcr: {
    defaultLabel: "ตรวจสลิป AI OCR ผ่านเรียบร้อย",
    accent: "#0088FF",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-qr-slip-blue-laser.webp",
    opticalOverlay: "/assets/fx/fx-cyan-laser-prism.webp",
    webmSrc: "/assets/ui/motion/webm/fx-ocr-cyan-laser-reticle.webm",
    gifFallback: "/assets/ui/motion/gif/fx-ocr-cyan-laser-reticle.gif",
  },
  shiftClose: {
    defaultLabel: "ปิดกะ · ซีลยอดเข้าตู้เซฟเรียบร้อย",
    accent: "#FFC400",
    icon3d: "/assets/ui/user-style/staff-pos/padlock-shift-24k-gold.webp",
    opticalOverlay: "/assets/fx/fx-gold-crown-foil-burst.webp",
    webmSrc: "/assets/ui/motion/webm/btn-gold-shimmer-loop.webm",
    gifFallback: "/assets/ui/motion/gif/btn-gold-shimmer-loop.gif",
  },
  vault: {
    defaultLabel: "อัปเดตยอดตู้เซฟ 24K เรียบร้อย",
    accent: "#FFC400",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-safe-box-24k.webp",
    opticalOverlay: "/assets/fx/fx-gold-crown-foil-burst.webp",
    webmSrc: "/assets/ui/motion/webm/fx-vip-gold-ripple.webm",
    gifFallback: "/assets/ui/motion/gif/fx-vip-gold-ripple.gif",
  },
  expense: {
    defaultLabel: "บันทึกรายจ่ายเรียบร้อย",
    accent: "#FF453A",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-expense-red-arrow.webp",
    opticalOverlay: "/assets/fx/fx-coral-alert-pulse.webp",
  },
  lowStock: {
    defaultLabel: "แจ้งเตือนสต็อกใกล้หมด (<= 3 ชิ้น)",
    accent: "#FF453A",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-stock-pallet-purple.webp",
    opticalOverlay: "/assets/fx/fx-coral-alert-pulse.webp",
    webmSrc: "/assets/ui/motion/webm/fx-low-stock-red-radar.webm",
    gifFallback: "/assets/ui/motion/gif/fx-low-stock-red-radar.gif",
  },
  boil: {
    defaultLabel: "บันทึกรอบต้มสมุนไพร JG01 สำเร็จ",
    accent: "#A855F7",
    icon3d: "/assets/ui/user-style/products-ops/pot-jg01-emerald-gold.webp",
    opticalOverlay: "/assets/fx/fx-violet-prism-aura.webp",
  },
  telegram: {
    defaultLabel: "ส่งรายงานเข้า Telegram Bot แล้ว",
    accent: "#0088FF",
    icon3d: "/assets/ui/user-style/staff-pos/telegram-plane-neon-glass.webp",
    opticalOverlay: "/assets/fx/fx-cyan-laser-prism.webp",
  },
  orderSent: {
    defaultLabel: "อัปเดตคิวจัดส่งออเดอร์แล้ว",
    accent: "#A6FF00",
    icon3d: "/assets/ui/user-style/fintech-ops/ops-scooter-delivery.webp",
    opticalOverlay: "/assets/fx/fx-emerald-plasma-ring.webp",
    webmSrc: "/assets/ui/motion/webm/fx-fab-lime-shockwave.webm",
    gifFallback: "/assets/ui/motion/gif/fx-fab-lime-shockwave.gif",
  },
  addToCart: {
    defaultLabel: "เพิ่มรายการเข้าบิลขายแล้ว",
    accent: "#A6FF00",
    icon3d: "/assets/ui/user-style/products-ops/bottle-amber-clear-1l.webp",
    opticalOverlay: "/assets/fx/fx-amber-ice-caustic.webp",
  },
  saved: {
    defaultLabel: "บันทึกข้อมูลเรียบร้อย",
    accent: "#00A651",
    icon3d: "/assets/ui/user-style/products-ops/jar-3g-gold-lid.webp",
    opticalOverlay: "/assets/fx/fx-emerald-plasma-ring.webp",
  },
};

export const JaguarStaffActionFxStage: React.FC = () => {
  const [burst, setBurst] = useState<{ id: number; kind: JaguarActionFxKind; label?: string } | null>(null);

  useEffect(() => {
    const onFx = (ev: Event) => {
      const detail = (ev as CustomEvent<{ kind?: JaguarActionFxKind; label?: string }>).detail;
      const kind = detail?.kind && detail.kind in FX_SPECS ? detail.kind : "saved";
      setBurst({ id: Date.now(), kind, label: detail?.label });
    };
    window.addEventListener("jg-action-fx", onFx);
    return () => window.removeEventListener("jg-action-fx", onFx);
  }, []);

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 1350);
    return () => window.clearTimeout(timer);
  }, [burst]);

  if (!burst) return null;
  const spec = FX_SPECS[burst.kind];

  return (
    <div
      key={burst.id}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-14 z-[90] flex justify-center px-3"
    >
      <div
        className="relative flex items-center gap-3 overflow-hidden rounded-2xl border bg-[#050816]/92 px-4 py-2.5 shadow-2xl backdrop-blur-xl"
        style={{
          borderColor: `${spec.accent}88`,
          boxShadow: `0 16px 40px -10px ${spec.accent}66, inset 0 1px 0 rgba(255,255,255,0.22)`,
        }}
      >
        <img
          src={spec.opticalOverlay}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-6 -top-6 h-24 w-24 object-contain opacity-80 mix-blend-screen"
        />
        <div className="relative grid size-11 shrink-0 place-items-center">
          {spec.webmSrc && (
            <video
              autoPlay
              loop
              muted
              playsInline
              poster={spec.gifFallback}
              className="pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-screen"
            >
              <source src={spec.webmSrc} type="video/webm" />
            </video>
          )}
          <img
            src={spec.icon3d}
            alt=""
            aria-hidden="true"
            width={36}
            height={36}
            className="relative z-10 size-9 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
          />
        </div>
        <div className="relative z-10 min-w-0 pr-1">
          <p className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: spec.accent }}>
            JAGUAR SPK · 60FPS LIVE FX
          </p>
          <p className="truncate text-xs font-extrabold text-white sm:text-sm">
            {burst.label || spec.defaultLabel}
          </p>
        </div>
      </div>
    </div>
  );
};

export const JaguarFixedStaffBackdrop: React.FC<{ activeView: string; theme?: string }> = React.memo(
  ({ activeView, theme = "dark" }) => {
    if (theme !== "dark") return null;
    const isFinanceZone =
      activeView === "dash" || activeView === "shift" || activeView === "vault" || activeView === "ledger";
    const isVipZone = activeView === "stamp";
    const desktopWebp = isVipZone
      ? "/assets/ui/backgrounds/sections/bg-04-vip-card-24k-crown-pass.webp"
      : isFinanceZone
      ? "/assets/ui/backgrounds/sections/bg-07-owner-finance-ledger-audit.webp"
      : "/assets/ui/backgrounds/sections/bg-06-staff-pos-command-grid.webp";
    const mobileWebp = isVipZone
      ? "/assets/ui/backgrounds/sections-mobile/bg-04-vip-card-24k-crown-pass-mobile.webp"
      : isFinanceZone
      ? "/assets/ui/backgrounds/sections-mobile/bg-07-owner-finance-ledger-audit-mobile.webp"
      : "/assets/ui/backgrounds/sections-mobile/bg-06-staff-pos-command-grid-mobile.webp";

    return (
      <div aria-hidden="true" className="staff-fixed-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#050816]">
        <picture>
          <source media="(max-width: 767px)" srcSet={mobileWebp} type="image/webp" />
          <img
            src={desktopWebp}
            alt=""
            decoding="async"
            className="h-full w-full object-cover object-top opacity-52 transition-opacity duration-300"
          />
        </picture>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 14% 8%, rgba(166,255,0,0.10), transparent 42%), radial-gradient(circle at 88% 10%, rgba(255,196,0,0.09), transparent 38%), linear-gradient(180deg, rgba(5,8,22,0.58) 0%, rgba(13,31,16,0.82) 100%)",
          }}
        />
      </div>
    );
  }
);
JaguarFixedStaffBackdrop.displayName = "JaguarFixedStaffBackdrop";
