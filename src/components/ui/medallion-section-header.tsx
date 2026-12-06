import type { ReactNode } from "react";

interface MedallionSectionHeaderProps {
  /** Custom brand PNG/WebP icon path (e.g. /brand/pos/pos-cat-bottle.webp) */
  icon: string;
  /** Main section title (Thai or English) */
  title: string;
  /** Short uppercase English/Thai brand subtitle */
  subtitle?: string;
  /** Right-side gold pill badge text (e.g. "12 รายการ" or "LIVE") */
  badge?: string;
  /** Optional right-side action buttons */
  actions?: ReactNode;
  className?: string;
  id?: string;
}

/**
 * Signature JAGUAR SPK Medallion Emblem Section Header.
 * Brushed-gold circular icon medallion + emerald-obsidian gradient strip + gold pill counter.
 */
export function MedallionSectionHeader({
  icon,
  title,
  subtitle,
  badge,
  actions,
  className = "",
  id,
}: MedallionSectionHeaderProps) {
  return (
    <div
      id={id}
      className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-[#091f14] via-[#0e2a1b] to-[#171c14] px-3.5 py-2.5 text-white shadow-sm ${className}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/80 bg-black/50 p-0.5 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
          <img src={icon} alt="" aria-hidden="true" className="h-full w-full rounded-full object-cover" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-black uppercase italic tracking-wider text-amber-300 sm:text-base">
            {title}
          </p>
          {subtitle && (
            <p className="truncate text-[10px] font-bold tracking-[0.14em] text-emerald-300/85">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {(badge || actions) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {badge && (
            <span className="shrink-0 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-black text-amber-300">
              {badge}
            </span>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
