import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";
import {
  BADGE_ICON_NAMES,
  PRODUCT_BADGE_ICON,
  badgeIconSrc,
  productBadgeIconName,
  type BadgeIconName,
  type BadgeIconSize,
} from "@/lib/badge-icons";

export {
  BADGE_ICON_NAMES,
  PRODUCT_BADGE_ICON,
  badgeIconSrc,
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
        "pointer-events-none shrink-0 select-none object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]",
        s.cls,
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Clean 2026 Brand Wordmark ("JAGUAR" #A6FF00 -> #00A651 + "SPK" #FFC400 + 24K Gold Crown, zero leaves)
 * paired optionally with the circular 3067 mascot avatar.
 */
export function CleanWordmark({
  showAvatar = false,
  showCrown = true,
  avatarSize = 36,
  compact = false,
  className,
}: {
  showAvatar?: boolean;
  showCrown?: boolean;
  avatarSize?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {showAvatar && (
        <img
          src="/brand/mascot/3067.png"
          alt="JAGUAR SPK"
          width={avatarSize}
          height={avatarSize}
          decoding="async"
          className="shrink-0 rounded-full border border-[#FFC400]/55 bg-[#060B08] object-cover"
          style={{ width: avatarSize, height: avatarSize }}
        />
      )}
      <span className="inline-flex items-center gap-1.5 leading-none">
        <span
          className={cn(
            "font-display font-black italic tracking-wider bg-gradient-to-b from-[#A6FF00] to-[#00A651] bg-clip-text text-transparent",
            compact ? "text-base sm:text-lg" : "text-lg sm:text-xl",
          )}
        >
          JAGUAR
        </span>
        <span
          className={cn(
            "font-display font-black italic tracking-wider text-[#FFC400]",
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
