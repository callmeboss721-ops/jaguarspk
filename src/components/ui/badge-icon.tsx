import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";
import {
  BADGE_ICON_NAMES,
  PRODUCT_BADGE_ICON,
  badgeIconSrc,
  expenseCategoryIcon,
  productBadgeIconName,
  type BadgeIconName,
  type BadgeIconSize,
} from "@/lib/badge-icons";
import { JaguarMiniIcon, type JaguarMiniIconSize } from "@/components/ui/jaguar-mini-icon";

export {
  BADGE_ICON_NAMES,
  PRODUCT_BADGE_ICON,
  badgeIconSrc,
  expenseCategoryIcon,
  productBadgeIconName,
  type BadgeIconName,
  type BadgeIconSize,
};

const SIZE_MAP: Record<BadgeIconSize, { px: number; cls: string }> = {
  "2xs": { px: 14, cls: "size-3.5" },
  xs: { px: 18, cls: "size-[18px]" },
  sm: { px: 22, cls: "size-[22px]" },
  md: { px: 28, cls: "size-7" },
  lg: { px: 40, cls: "size-10" },
  xl: { px: 52, cls: "size-[52px]" },
};

export interface BadgeIconProps extends Omit<ComponentPropsWithoutRef<"img">, "src" | "width" | "height"> {
  name: BadgeIconName;
  size?: BadgeIconSize;
  alt?: string;
}

export function BadgeIcon({
  name,
  size = "md",
  alt = "",
  className,
  loading = "lazy",
  decoding = "async",
  ...rest
}: BadgeIconProps) {
  if (name === "raw-ice" || name === "raw-syrup" || name === "raw-leaf") {
    const miniName = name === "raw-ice" ? "น้ำแข็ง" : name === "raw-syrup" ? "มิกเซอร์" : "สมุนไพร";
    const miniSize: JaguarMiniIconSize =
      size === "sm" ? "nav" : size === "md" ? "kpi" : size === "lg" || size === "xl" ? "thumb" : "chip";
    return (
      <JaguarMiniIcon
        {...rest}
        name={miniName}
        size={miniSize}
        alt={alt}
        loading={loading}
        decoding={decoding}
        className={cn("pointer-events-none shrink-0 select-none object-contain", className)}
      />
    );
  }
  const s = SIZE_MAP[size] ?? SIZE_MAP.md;
  return (
    <img
      src={badgeIconSrc(name)}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      width={s.px}
      height={s.px}
      loading={loading}
      decoding={decoding}
      className={cn(
        "pointer-events-none shrink-0 select-none object-contain",
        s.cls,
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Crisp CSS Green-Yellow dual color blocks (replaces Unicode emoji squares with sharp UI chips).
 */
export function GreenYellowChips({
  reverse = false,
  size = "sm",
  className,
}: {
  reverse?: boolean;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const boxCls =
    size === "xs"
      ? "size-2 rounded-[2.5px]"
      : size === "md"
        ? "size-3 rounded-[3.5px]"
        : "size-2.5 rounded-[3px]";
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center gap-0.5 align-middle", className)}
    >
      <span
        className={cn(
          "inline-block border border-black/15 shadow-2xs",
          boxCls,
          reverse ? "bg-[#FFC400]" : "bg-[#00A651]",
        )}
      />
      <span
        className={cn(
          "inline-block border border-black/15 shadow-2xs",
          boxCls,
          reverse ? "bg-[#00A651]" : "bg-[#FFC400]",
        )}
      />
    </span>
  );
}

/**
 * Clean 2026 Brand Wordmark ("JAGUAR" Emerald + "SPK" Royal Gold + 24K Gold Crown, zero leaves)
 * paired optionally with the circular crowned jaguar medallion avatar.
 */
export function CleanWordmark({
  showAvatar = false,
  showCrown = true,
  avatarSize,
  compact = false,
  className,
}: {
  showAvatar?: boolean;
  showCrown?: boolean;
  avatarSize?: number;
  compact?: boolean;
  className?: string;
}) {
  const resolvedAvatarSize = avatarSize ?? (compact ? 30 : 36);
  return (
    <span className={cn("inline-flex items-center select-none", compact ? "gap-2" : "gap-2.5", className)}>
      {showAvatar && (
        <img
          src="/brand/mascot/avatar-medallion-2026.webp"
          alt="JAGUAR SPK"
          width={resolvedAvatarSize}
          height={resolvedAvatarSize}
          loading="lazy"
          decoding="async"
          className="shrink-0 rounded-full object-contain drop-shadow-[0_2px_4px_rgba(10,31,20,0.18)]"
          style={{ width: resolvedAvatarSize, height: resolvedAvatarSize }}
        />
      )}
      <span className="inline-flex items-center gap-1.5 leading-none">
        <span
          className={cn(
            "font-display font-black italic tracking-wide bg-gradient-to-b from-[#00B858] to-[#007538] bg-clip-text text-transparent",
            compact ? "text-base sm:text-lg" : "text-lg sm:text-xl",
          )}
        >
          JAGUAR
        </span>
        <span
          className={cn(
            "font-display font-black italic tracking-wide text-[#C88700]",
            compact ? "text-base sm:text-lg" : "text-lg sm:text-xl",
          )}
        >
          SPK
        </span>
        {showCrown && <BadgeIcon name="ui-crown" size={compact ? "xs" : "sm"} />}
      </span>
    </span>
  );
}
