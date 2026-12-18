import type { HTMLAttributes, ReactNode } from "react";

const accentMap = {
  lime: "bg-[#A6FF00]",
  gold: "bg-[#FFC400]",
  cyan: "bg-[#00E5FF]",
  purple: "bg-[#A855F7]",
  coral: "bg-[#FF5A5F]",
  slate: "bg-[#94A3B8]",
  none: "",
} as const;

type Accent = keyof typeof accentMap;

interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  accent?: Accent;
  intensity?: "soft" | "medium" | "strong";
  children?: ReactNode;
}

export function GlassPanel({
  className = "",
  accent = "none",
  intensity = "medium",
  children,
  ...props
}: GlassPanelProps) {
  const shadow =
    intensity === "strong"
      ? "shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
      : intensity === "soft"
        ? "shadow-[0_4px_20px_rgba(0,0,0,0.3)]"
        : "shadow-[0_8px_32px_rgba(0,0,0,0.45)]";

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-white/[0.07] to-transparent backdrop-blur-xl border border-white/10 ${shadow} ${className}`}
      {...props}
    >
      {/* specular highlight */}
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-gradient-to-br from-white/10 via-transparent to-transparent opacity-60" />

      {/* left accent bar */}
      {accent !== "none" && (
        <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${accentMap[accent]}`} />
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
}
