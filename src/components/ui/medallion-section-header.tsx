import type { ReactNode } from "react";

interface MedallionSectionHeaderProps {
  /** Icon path (rendered subtly when provided) */
  icon: string;
  /** Main section title */
  title: string;
  /** Calm subtitle */
  subtitle?: string;
  /** Right-side status pill badge */
  badge?: string;
  /** Optional right-side action buttons */
  actions?: ReactNode;
  className?: string;
  id?: string;
}

/**
 * Clean Corbel-inspired minimal workspace header (replaces heavy gold-bordered banner).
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
      className={`flex flex-wrap items-center justify-between gap-3 pb-1 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          src={icon}
          alt=""
          aria-hidden="true"
          width={28}
          height={28}
          decoding="async"
          className="size-7 shrink-0 rounded-lg border border-[var(--fy-border)] bg-[var(--fy-card)] object-contain p-0.5"
        />
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-bold tracking-tight text-[var(--fy-fg)] sm:text-lg">
            {title}
          </h1>
          {subtitle && (
            <p className="truncate text-xs text-[var(--fy-fg-m)]">{subtitle}</p>
          )}
        </div>
      </div>

      {(badge || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {badge && (
            <span className="shrink-0 rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--fy-fg-m)]">
              {badge}
            </span>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
