import { useEffect, useRef, useState } from "react";
import { playSfx } from "@/lib/sfx";

export type MascotVariant = "jaguar" | "admin" | "admin-vip";
export type JaguarPose = "idle" | "celebrate" | "confused" | "pointing" | "chill";

interface JaguarMascotProps {
  variant?: MascotVariant;
  /** Explicit starting/active pose for the 5-pose Jaguar state machine. */
  pose?: JaguarPose;
  className?: string;
  alt?: string;
  width?: number;
  height?: number;
  /** Load eagerly without `loading="lazy"` (use ONLY for above-the-fold hero mascot). */
  eager?: boolean;
  /** Periodically cycle poses / wink so the mascot feels alive. */
  autoWink?: boolean;
  /** Switch to Late-Night Chill pose automatically between 22:00–05:00 Bangkok time. */
  autoNightChill?: boolean;
  /** Trigger celebratory jump + emerald-gold sparkles (returns to base in 1.2s). */
  celebrate?: boolean;
  /** Trigger confused head-tilt + floating '?' (e.g. not-found / empty state). */
  confused?: boolean;
  /** Optional speech hint shown briefly when tapped. */
  tapLine?: string;
}

const JAGUAR_POSE_SRC: Record<JaguarPose, string> = {
  idle: "/brand/mascot/pose-idle.webp",
  celebrate: "/brand/mascot/pose-celebrate.webp",
  confused: "/brand/mascot/pose-confused.webp",
  pointing: "/brand/mascot/pose-pointing.webp",
  chill: "/brand/mascot/pose-chill.webp",
};

const JAGUAR_POSE_DIMS: Record<JaguarPose, { w: number; h: number }> = {
  idle: { w: 504, h: 760 },
  celebrate: { w: 520, h: 760 },
  confused: { w: 540, h: 747 },
  pointing: { w: 527, h: 760 },
  chill: { w: 514, h: 760 },
};

const ADMIN_PAIRS: Record<
  Exclude<MascotVariant, "jaguar">,
  {
    base: string;
    baseDims: { w: number; h: number };
    altPose: string;
    altDims: { w: number; h: number };
    defaultAlt: string;
  }
> = {
  admin: {
    base: "/brand/street/mascot-admin-girl.webp",
    baseDims: { w: 491, h: 740 },
    altPose: "/brand/street/mascot-admin-vip.webp",
    altDims: { w: 560, h: 694 },
    defaultAlt: "แอดมินสาว JAGUAR SPK ถือขวดน้ำกระท่อมเย็นๆ",
  },
  "admin-vip": {
    base: "/brand/street/mascot-admin-vip.webp",
    baseDims: { w: 560, h: 694 },
    altPose: "/brand/street/mascot-admin-girl.webp",
    altDims: { w: 491, h: 740 },
    defaultAlt: "แอดมินสาว JAGUAR SPK ถือบัตรสะสมแต้ม VIP",
  },
};

function isBangkokLateNight() {
  try {
    const h = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Bangkok" }).format(new Date()),
    );
    return h >= 22 || h < 5;
  } catch {
    return false;
  }
}

export function JaguarMascot({
  variant = "jaguar",
  pose = "idle",
  className = "",
  alt,
  width,
  height,
  eager = false,
  autoWink = false,
  autoNightChill = false,
  celebrate = false,
  confused = false,
  tapLine,
}: JaguarMascotProps) {
  const [nightChill, setNightChill] = useState(false);
  const [tempPose, setTempPose] = useState<JaguarPose | null>(null);
  const [adminCheers, setAdminCheers] = useState(false);
  const [popText, setPopText] = useState(false);
  const tapTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== undefined) {
        window.clearTimeout(tapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (autoNightChill) setNightChill(isBangkokLateNight());
  }, [autoNightChill]);

  // Periodic natural pose cycle: Idle/Chill -> Pointing -> Celebrate (1.2s) -> Idle
  useEffect(() => {
    if (!autoWink) return;
    const reducedMq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (reducedMq?.matches) return;

    if (variant !== "jaguar") {
      let hold: number | undefined;
      const id = window.setInterval(() => {
        if (document.visibilityState !== "visible" || reducedMq?.matches) return;
        setAdminCheers(true);
        hold = window.setTimeout(() => setAdminCheers(false), 1400);
      }, 8000);
      return () => {
        window.clearInterval(id);
        if (hold) window.clearTimeout(hold);
      };
    }
    let step = 0;
    let hold: number | undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible" || reducedMq?.matches) return;
      step = (step + 1) % 2;
      const next: JaguarPose = step === 0 ? "pointing" : "celebrate";
      setTempPose(next);
      // Exact one-shot durations: Celebrate = 1.35s, Pointing = 1.10s
      hold = window.setTimeout(() => setTempPose(null), next === "celebrate" ? 1350 : 1100);
    }, 6500);
    return () => {
      window.clearInterval(id);
      if (hold) window.clearTimeout(hold);
    };
  }, [autoWink, variant]);

  // Admin Girl / Admin VIP 2-pose path
  if (variant !== "jaguar") {
    const pair = ADMIN_PAIRS[variant];
    const active = celebrate || adminCheers;
    const onTap = () => {
      playSfx("cheers");
      setAdminCheers(true);
      if (tapLine) setPopText(true);
      if (tapTimerRef.current !== undefined) window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = window.setTimeout(() => {
        setAdminCheers(false);
        setPopText(false);
      }, 1500);
    };
    return (
      <span
        role="button"
        tabIndex={0}
        aria-label={alt ?? pair.defaultAlt}
        onClick={onTap}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onTap()}
        className={`jg-mascot-wrap ${active ? "is-cheers" : ""} ${className}`}
      >
        <img
          src={pair.base}
          alt={alt ?? pair.defaultAlt}
          width={width ?? pair.baseDims.w}
          height={height ?? pair.baseDims.h}
          loading={eager ? undefined : "lazy"}
          decoding="async"
          className="jg-mascot-layer jg-mascot-cool"
          draggable={false}
        />
        <img
          src={pair.altPose}
          alt=""
          aria-hidden="true"
          width={pair.altDims.w}
          height={pair.altDims.h}
          decoding="async"
          loading="lazy"
          className="jg-mascot-layer jg-mascot-cheers"
          draggable={false}
        />
        {active && (
          <span className="jg-mascot-sparks" aria-hidden="true"><i /><i /><i /><i /></span>
        )}
        {popText && tapLine && <span className="jg-mascot-pop">{tapLine}</span>}
      </span>
    );
  }

  // 5-Pose Official Jaguar State Machine
  const basePose: JaguarPose = nightChill && pose === "idle" ? "chill" : pose;
  const activePose: JaguarPose = celebrate
    ? "celebrate"
    : confused
      ? "confused"
      : tempPose ?? basePose;

  const handleJaguarTap = () => {
    playSfx("cheers");
    setTempPose("celebrate");
    if (tapLine) setPopText(true);
    if (tapTimerRef.current !== undefined) window.clearTimeout(tapTimerRef.current);
    // Spec #2 Celebrate: exact 1.35s one-shot -> return to Idle/Chill
    tapTimerRef.current = window.setTimeout(() => {
      setTempPose(null);
      setPopText(false);
    }, 1350);
  };

  const poseDims = JAGUAR_POSE_DIMS[activePose];

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={alt ?? "มาสคอตเสือจากัวร์ JAGUAR SPK"}
      onClick={handleJaguarTap}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && handleJaguarTap()}
      data-pose={activePose}
      className={`jg-mascot-wrap jg-pose-${activePose} ${className}`}
    >
      <img
        src={JAGUAR_POSE_SRC[activePose]}
        alt={alt ?? "มาสคอตเสือจากัวร์ JAGUAR SPK"}
        width={width ?? poseDims.w}
        height={height ?? poseDims.h}
        loading={eager ? undefined : "lazy"}
        decoding="async"
        className="jg-mascot-layer jg-pose-img"
        draggable={false}
      />

      {/* Spec #4 Pointing: subtle emerald finger glow */}
      {activePose === "pointing" && <span className="jg-point-glow" aria-hidden="true" />}

      {/* Spec #2 Celebrate: emerald-gold bottle sparkles */}
      {activePose === "celebrate" && (
        <span className="jg-mascot-sparks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}

      {/* Spec #3 Confused: floating '?' above head */}
      {activePose === "confused" && (
        <span className="jg-confused-q" aria-hidden="true">?</span>
      )}

      {popText && tapLine && <span className="jg-mascot-pop">{tapLine}</span>}
    </span>
  );
}
