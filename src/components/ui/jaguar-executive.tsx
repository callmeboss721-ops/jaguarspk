import * as React from "react";
import { cn } from "@/lib/utils";

export type JgTone = "emerald" | "blue" | "gold" | "amber" | "purple" | "coral" | "slate";
export type JgButtonTone = "primary" | "blue" | "gold" | "danger" | "ghost" | "purple";

const TONE_VARIABLES: Record<JgTone, string> = {
  emerald: "var(--jg-pos-emerald)",
  blue: "var(--jg-qr-blue)",
  gold: "var(--jg-safe-gold)",
  amber: "var(--jg-amber-tea)",
  purple: "var(--jg-stock-purple)",
  coral: "var(--jg-danger-coral)",
  slate: "var(--jg-system-silver)",
};

export function JgCard({
  className,
  elevated = false,
  ...props
}: React.ComponentProps<"div"> & { elevated?: boolean }) {
  return (
    <div
      data-slot={elevated ? "jg-card-elevated" : "jg-card"}
      className={cn(elevated ? "jg-card-elevated" : "jg-card", className)}
      {...props}
    />
  );
}

export function JgPill({
  tone = "slate",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: JgTone }) {
  return (
    <span
      data-slot="jg-pill"
      className={cn("jg-pill", `jg-pill--${tone}`, className)}
      {...props}
    />
  );
}

export function JgButton({
  tone = "primary",
  className,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & { tone?: JgButtonTone }) {
  return (
    <button
      data-slot="jg-button"
      type={type}
      className={cn("jg-btn", `jg-btn--${tone}`, className)}
      {...props}
    />
  );
}

export function JgSectionHeader({
  title,
  action,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-2", className)}>
      <h3 className="jg-heading text-sm font-semibold text-[var(--jg-text-primary)]">{title}</h3>
      {action}
    </div>
  );
}

export function JgKpiTile({
  title,
  value,
  period,
  tone = "emerald",
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  title: React.ReactNode;
  value: React.ReactNode;
  period?: React.ReactNode;
  tone?: JgTone;
}) {
  return (
    <JgCard
      className={cn("jg-kpi-tile jg-card--compact relative overflow-hidden", className)}
      style={
        {
          "--jg-kpi-accent": TONE_VARIABLES[tone],
          ...style,
        } as React.CSSProperties
      }
      {...props}
    >
      <span aria-hidden="true" className="jg-kpi-accent" />
      <div className="flex items-start justify-between gap-1">
        <p className="font-sans text-xs font-semibold text-[var(--jg-text-secondary)]">{title}</p>
        {period != null && (
          <JgPill tone="slate" className="shrink-0 px-1.5 py-0.5 text-[10px] font-medium">
            {period}
          </JgPill>
        )}
      </div>
      <p className="jg-num mt-1.5 truncate text-xl font-bold" style={{ color: "var(--jg-kpi-accent)" }}>
        {value}
      </p>
      {children}
    </JgCard>
  );
}
