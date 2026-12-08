import * as React from "react";
import { cn } from "@/lib/utils";

export type Jaguar3DButtonVariant = "neon" | "emerald" | "gold" | "crimson";
export type Jaguar3DPillStatus = "neon" | "amber" | "crimson";
export type Jaguar3DTileVariant = "obsidian-gold" | "delete-crimson";

export type Jaguar3DIconName =
  | "herbal-bottles-1l"
  | "brewing-pot"
  | "delivery-rider"
  | "stamp-vip-card"
  | "bottle-return"
  | "stock-crate"
  | "qr-promptpay-cash"
  | "profit-vault"
  | "cash-inflow"
  | "qr-transfer-plaque"
  | "expense-outflow"
  | "thai-banknotes-pack"
  | "drink-1l-stamp"
  | "flower-jar-stash"
  | "vip-member-shield"
  | "edit-stylus-pad";

const BUTTON_SRC: Record<Jaguar3DButtonVariant, string> = {
  neon: "/brand/3d/btn-primary-neon.png",
  emerald: "/brand/3d/btn-emerald-accent.png",
  gold: "/brand/3d/btn-gold-vip.png",
  crimson: "/brand/3d/tile-delete-crimson.png",
};

const BUTTON_TEXT_CLASS: Record<Jaguar3DButtonVariant, string> = {
  neon: "text-[#041a0d] font-bold drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]",
  emerald: "text-[#e9fff2] font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]",
  gold: "text-[#f8e7b2] font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]",
  crimson: "text-[#ffe9eb] font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]",
};

const PILL_SRC: Record<Jaguar3DPillStatus, string> = {
  neon: "/brand/3d/pill-status-neon.png",
  amber: "/brand/3d/pill-status-amber.png",
  crimson: "/brand/3d/pill-status-crimson.png",
};

const PILL_TEXT_CLASS: Record<Jaguar3DPillStatus, string> = {
  neon: "text-[#c8ffde]",
  amber: "text-[#ffe7a6]",
  crimson: "text-[#ffd2d7]",
};

const TILE_SRC: Record<Jaguar3DTileVariant, string> = {
  "obsidian-gold": "/brand/3d/tile-obsidian-gold.png",
  "delete-crimson": "/brand/3d/tile-delete-crimson.png",
};

const ICON_SRC: Record<Jaguar3DIconName, string> = {
  "herbal-bottles-1l": "/brand/3d/icons/01-herbal-bottles-1l.png",
  "brewing-pot": "/brand/3d/icons/02-brewing-pot.png",
  "delivery-rider": "/brand/3d/icons/03-delivery-rider.png",
  "stamp-vip-card": "/brand/3d/icons/04-stamp-vip-card.png",
  "bottle-return": "/brand/3d/icons/05-bottle-return.png",
  "stock-crate": "/brand/3d/icons/06-stock-crate.png",
  "qr-promptpay-cash": "/brand/3d/icons/07-qr-promptpay-cash.png",
  "profit-vault": "/brand/3d/icons/08-profit-vault.png",
  "cash-inflow": "/brand/3d/icons/09-cash-inflow.png",
  "qr-transfer-plaque": "/brand/3d/icons/10-qr-transfer-plaque.png",
  "expense-outflow": "/brand/3d/icons/11-expense-outflow.png",
  "thai-banknotes-pack": "/brand/3d/icons/12-thai-banknotes-pack.png",
  "drink-1l-stamp": "/brand/3d/icons/13-drink-1l-stamp.png",
  "flower-jar-stash": "/brand/3d/icons/14-flower-jar-stash.png",
  "vip-member-shield": "/brand/3d/icons/15-vip-member-shield.png",
  "edit-stylus-pad": "/brand/3d/icons/16-edit-stylus-pad.png",
};

export interface Jaguar3DButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Jaguar3DButtonVariant;
  size?: "sm" | "md" | "lg";
}

export function Jaguar3DButton({
  variant = "neon",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: Jaguar3DButtonProps) {
  const sizeClass =
    size === "sm"
      ? "h-9 px-4 text-xs"
      : size === "lg"
        ? "h-12 px-7 text-base"
        : "h-10 px-5 text-sm";

  return (
    <button
      type={type}
      className={cn(
        "group relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full bg-transparent select-none transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        sizeClass,
        className
      )}
      {...props}
    >
      <img
        src={BUTTON_SRC[variant]}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-fill transition-[filter] duration-150 group-hover:brightness-110"
      />
      <span
        className={cn(
          "relative z-10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap",
          variant === "emerald" && "pl-2",
          BUTTON_TEXT_CLASS[variant]
        )}
      >
        {children}
      </span>
    </button>
  );
}

export interface Jaguar3DPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  status?: Jaguar3DPillStatus;
  size?: "xs" | "sm" | "md";
}

export function Jaguar3DPill({
  status = "neon",
  size = "sm",
  className,
  children,
  ...props
}: Jaguar3DPillProps) {
  const sizeClass =
    size === "xs"
      ? "h-6 min-w-[84px] pl-7 pr-2.5 text-[11px]"
      : size === "md"
        ? "h-8 min-w-[116px] pl-9 pr-4 text-xs"
        : "h-7 min-w-[98px] pl-8 pr-3 text-[11px]";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-tight whitespace-nowrap select-none",
        sizeClass,
        PILL_TEXT_CLASS[status],
        className
      )}
      {...props}
    >
      <img
        src={PILL_SRC[status]}
        alt=""
        aria-hidden="true"
        draggable={false}
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-fill"
      />
      <span className="relative z-10 inline-flex items-center gap-1 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        {children}
      </span>
    </span>
  );
}

export interface Jaguar3DMedallionProps
  extends React.HTMLAttributes<HTMLDivElement> {
  size?: number;
}

export function Jaguar3DMedallion({
  size = 44,
  className,
  children,
  ...props
}: Jaguar3DMedallionProps) {
  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center select-none",
        className
      )}
      {...props}
    >
      <img
        src="/brand/3d/medallion-emerald-gold.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />
      <div className="relative z-10 flex items-center justify-center text-[#f7e5b0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
        {children}
      </div>
    </div>
  );
}

export interface Jaguar3DTileProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: Jaguar3DTileVariant;
}

export function Jaguar3DTile({
  variant = "obsidian-gold",
  className,
  children,
  ...props
}: Jaguar3DTileProps) {
  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center overflow-hidden select-none",
        className
      )}
      {...props}
    >
      <img
        src={TILE_SRC[variant]}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-fill"
      />
      <div className="relative z-10 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export interface Jaguar3DIconProps
  extends React.ImgHTMLAttributes<HTMLImageElement> {
  name: Jaguar3DIconName;
  size?: number;
}

export function Jaguar3DIcon({
  name,
  size = 24,
  alt = "",
  className,
  ...props
}: Jaguar3DIconProps) {
  return (
    <img
      src={ICON_SRC[name]}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{ width: size, height: size }}
      className={cn("inline-block shrink-0 object-contain select-none", className)}
      {...props}
    />
  );
}

export type BackofficeIconName =
  | "01-btn-back"
  | "02-btn-open-bill-plus"
  | "03-btn-drawer-menu"
  | "04-btn-close-x"
  | "05-role-owner-crown"
  | "06-role-staff-shield"
  | "07-btn-enable-write"
  | "08-btn-close-shift"
  | "09-btn-export-csv"
  | "10-btn-view-list"
  | "11-btn-view-table"
  | "12-btn-edit-pencil"
  | "13-btn-delete-trash"
  | "14-btn-refresh-sync"
  | "15-btn-search"
  | "16-btn-scan-qr"
  | "17-btn-stamp-drink-plus1"
  | "18-btn-stamp-flower-plus1"
  | "19-btn-member-card-stamp"
  | "20-btn-toggle-visibility"
  | "21-btn-theme-mode"
  | "22-btn-sound-toggle"
  | "23-btn-telegram-send"
  | "24-btn-logout";

export function BackofficeIcon({
  name,
  size = 20,
  alt = "",
  className,
  ...props
}: React.ImgHTMLAttributes<HTMLImageElement> & { name: BackofficeIconName; size?: number }) {
  const folder = size <= 32 ? "png_64" : "png_128";
  return (
    <img
      src={`/brand/backoffice-icons/${folder}/${name}.png`}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      style={{ width: size, height: size }}
      className={cn("inline-block shrink-0 object-contain select-none", className)}
      {...props}
    />
  );
}
