import type { ReactNode } from "react";

/**
 * JAGUAR SPK — Signature Thai Luxury Street Typography System
 *
 * Font Pairings:
 *  - Display / Hero / Section: `Kanit` (800/900 italic & upright, tight optical tracking)
 *  - Thai UI Body / Descriptions: `Prompt` + `IBM Plex Sans Thai` (generous Thai vowel/tone line-height)
 *  - Prices / Codes / Timers: `JetBrains Mono` + `Kanit` tabular numerals (`font-variant-numeric: tabular-nums`)
 */

export function BrandEyebrow({
  children,
  icon,
  tone = "emerald",
  className = "",
}: {
  children: ReactNode;
  icon?: ReactNode;
  tone?: "emerald" | "gold";
  className?: string;
}) {
  return (
    <span className={`jg-type-eyebrow is-${tone} ${className}`}>
      {icon}
      {children}
    </span>
  );
}

export function BrandDisplay({
  children,
  as: Tag = "h1",
  gradient = "emerald-gold",
  className = "",
  id,
}: {
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "p";
  gradient?: "emerald-gold" | "gold" | "white";
  className?: string;
  id?: string;
}) {
  return (
    <Tag id={id} className={`jg-type-display is-${gradient} ${className}`}>
      {children}
    </Tag>
  );
}

export function BrandPrice({
  amount,
  unit,
  size = "md",
  className = "",
}: {
  amount: number | string;
  unit?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  return (
    <span className={`jg-type-price is-${size} ${className}`}>
      <span className="jg-baht">฿</span>
      <span>{typeof amount === "number" ? amount.toLocaleString("th-TH") : amount}</span>
      {unit && <span className="jg-price-unit">/{unit}</span>}
    </span>
  );
}

export function BrandCodeBadge({
  code,
  className = "",
}: {
  code: string;
  className?: string;
}) {
  return <code className={`jg-type-code ${className}`}>{code}</code>;
}
