import { useEffect, useState } from "react";

export type MascotVariant = "jaguar" | "admin" | "admin-vip";

interface JaguarMascotProps {
  variant?: MascotVariant;
  className?: string;
  alt?: string;
  width?: number;
  height?: number;
  /** Periodically swap to the secondary pose so the mascot feels alive. */
  autoWink?: boolean;
  /** Trigger celebratory pose + sparkles (e.g. on stamp earn). */
  celebrate?: boolean;
  /** Optional speech hint shown briefly when tapped. */
  tapLine?: string;
}

const PAIRS: Record<MascotVariant, { base: string; altPose: string; defaultAlt: string }> = {
  jaguar: {
    base: "/brand/street/mascot-jaguar-ref.webp",
    altPose: "/brand/street/mascot-jaguar-cheers.webp",
    defaultAlt: "มาสคอตเสือจากัวร์ JAGUAR SPK ใส่แว่นดำฮู้ดดี้ถือขวดน้ำกระท่อมเย็นๆ",
  },
  admin: {
    base: "/brand/street/mascot-admin-girl.webp",
    altPose: "/brand/street/mascot-admin-vip.webp",
    defaultAlt: "แอดมินสาว JAGUAR SPK ถือขวดน้ำกระท่อมเย็นๆ",
  },
  "admin-vip": {
    base: "/brand/street/mascot-admin-vip.webp",
    altPose: "/brand/street/mascot-admin-girl.webp",
    defaultAlt: "แอดมินสาว JAGUAR SPK ถือบัตรสะสมแต้ม VIP",
  },
};

export function JaguarMascot({
  variant = "jaguar",
  className = "",
  alt,
  width,
  height,
  autoWink = false,
  celebrate = false,
  tapLine,
}: JaguarMascotProps) {
  const pair = PAIRS[variant];
  const [cheers, setCheers] = useState(false);
  const [popText, setPopText] = useState(false);

  useEffect(() => {
    if (!autoWink) return;
    let hold: number | undefined;
    const id = window.setInterval(() => {
      setCheers(true);
      hold = window.setTimeout(() => setCheers(false), 1600);
    }, 8000);
    return () => {
      window.clearInterval(id);
      if (hold) window.clearTimeout(hold);
    };
  }, [autoWink]);

  const active = celebrate || cheers;

  const handleTap = () => {
    setCheers(true);
    if (tapLine) setPopText(true);
    window.setTimeout(() => {
      setCheers(false);
      setPopText(false);
    }, 1700);
  };

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={alt ?? pair.defaultAlt}
      onClick={handleTap}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && handleTap()}
      className={`jg-mascot-wrap ${active ? "is-cheers" : ""} ${className}`}
    >
      <img
        src={pair.base}
        alt={alt ?? pair.defaultAlt}
        width={width}
        height={height}
        decoding="async"
        className="jg-mascot-layer jg-mascot-cool"
        draggable={false}
      />
      <img
        src={pair.altPose}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        decoding="async"
        loading="lazy"
        className="jg-mascot-layer jg-mascot-cheers"
        draggable={false}
      />
      {active && (
        <span className="jg-mascot-sparks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      {popText && tapLine && <span className="jg-mascot-pop">{tapLine}</span>}
    </span>
  );
}
