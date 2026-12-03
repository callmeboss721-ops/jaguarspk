import type { ReactNode } from "react";

export type BentoSpan = "sm" | "wide" | "tall" | "hero";

const SPAN_CLS: Record<BentoSpan, string> = {
  sm: "col-span-1 row-span-1",
  wide: "col-span-2 row-span-1",
  tall: "col-span-1 sm:row-span-2",
  hero: "col-span-2 sm:row-span-2",
};

/**
 * NameThatUI Bento Grid:
 *  - Single CSS Grid (`grid-cols-2 lg:grid-cols-4`, `grid-auto-flow: dense`)
 *  - Uniform gap across all compartments (never per-tile margins)
 *  - Shared corner radius & opaque layered compartments
 */
export function BentoGrid({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={`grid grid-flow-row-dense grid-cols-2 gap-3 lg:grid-cols-4 ${className}`}
    >
      {children}
    </div>
  );
}

export function BentoTile({
  span = "sm",
  tone = "default",
  children,
  className = "",
  id,
}: {
  span?: BentoSpan;
  tone?: "default" | "emerald" | "gold" | "purple" | "sky" | "rose";
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const toneCls =
    tone === "emerald"
      ? "border-emerald-400/35 bg-gradient-to-br from-[#072616] to-[#08150e]"
      : tone === "gold"
        ? "border-amber-400/45 bg-gradient-to-br from-[#231906] to-[#120e05]"
        : tone === "purple"
          ? "border-fuchsia-400/35 bg-gradient-to-br from-[#21102a] to-[#110a17]"
          : tone === "sky"
            ? "border-sky-400/35 bg-gradient-to-br from-[#0b1f2e] to-[#08121a]"
            : tone === "rose"
              ? "border-rose-400/35 bg-gradient-to-br from-[#261016] to-[#14090c]"
              : "border-[var(--fy-border,#233128)] bg-[var(--fy-card,#121b15)]";

  return (
    <div
      id={id}
      className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border p-4 shadow-[0_12px_28px_rgb(0_0_0/0.45)] ${SPAN_CLS[span]} ${toneCls} ${className}`}
    >
      {children}
    </div>
  );
}
