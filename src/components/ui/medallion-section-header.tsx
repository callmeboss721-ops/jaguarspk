import type { ReactNode } from "react";

interface MedallionSectionHeaderProps {
  /** Kept for backwards prop compatibility across workspaces */
  icon?: string;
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
 * Pure Corbel minimalist typographic workspace header — zero decorative icon boxes.
 */
export function MedallionSectionHeader({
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
      <div className="min-w-0">
        <h1 className="truncate font-display text-lg font-bold tracking-tight text-[var(--fy-fg)] sm:text-xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-0.5 truncate text-xs text-[var(--fy-fg-m)]">{subtitle}</p>
        )}
      </div>

      {(badge || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {badge && (
            <span className="shrink-0 rounded-full border border-[var(--fy-border)] bg-[var(--fy-card)] px-3 py-1 font-mono text-xs font-semibold text-[var(--fy-fg-m)]">
              {badge}
            </span>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
