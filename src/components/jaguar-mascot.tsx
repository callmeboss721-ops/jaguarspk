import { useEffect, useState } from "react";

interface JaguarMascotProps {
  className?: string;
  alt?: string;
  width?: number;
  height?: number;
  /** Periodically wink & cheers with the iced bottle so the mascot feels alive. */
  autoWink?: boolean;
  /** Trigger celebratory cheers pose + sparkles (e.g. on stamp earn). */
  celebrate?: boolean;
  /** Optional speech hint shown briefly when tapped. */
  tapLine?: string;
}

const COOL_SRC = "/brand/street/mascot-jaguar-cool.webp";
const CHEERS_SRC = "/brand/street/mascot-jaguar-cheers.webp";

export function JaguarMascot({
  className = "",
  alt = "มาสคอตเสือจากัวร์ JAGUAR SPK ถือขวดน้ำกระท่อมเย็นๆ",
  width,
  height,
  autoWink = false,
  celebrate = false,
  tapLine,
}: JaguarMascotProps) {
  const [cheers, setCheers] = useState(false);
  const [popText, setPopText] = useState(false);

  // Periodic natural wink/cheers cycle when enabled
  useEffect(() => {
    if (!autoWink) return;
    let hold: number | undefined;
    const id = window.setInterval(() => {
      setCheers(true);
      hold = window.setTimeout(() => setCheers(false), 1500);
    }, 7500);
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
    }, 1600);
  };

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="แตะมาสคอตเสือ JAGUAR SPK"
      onClick={handleTap}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && handleTap()}
      className={`jg-mascot-wrap ${active ? "is-cheers" : ""} ${className}`}
    >
      <img
        src={COOL_SRC}
        alt={alt}
        width={width}
        height={height}
        className="jg-mascot-layer jg-mascot-cool"
        draggable={false}
      />
      <img
        src={CHEERS_SRC}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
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
