import { useState, type ReactNode } from "react";
import { Trophy } from "lucide-react";

/**
 * JAGUAR SPK — /staff icon system.
 * Fixes the old small/hollow/colorless outline icons: prefers the colorful 3D
 * PNG/WebP set in /public/icons/3d (1:1, transparent) and falls back to a solid
 * filled SVG tinted by variant. Sizes are never below 24px so tabs and buttons
 * stay legible on mobile.
 */

export type StaffIconVariant = "solid" | "gold" | "neon" | "danger";
export type StaffIconSize = "sm" | "md" | "lg";

const SIZE_PX: Record<StaffIconSize, number> = {
  sm: 24,
  md: 28,
  lg: 32,
};

const VARIANT_COLOR: Record<StaffIconVariant, string> = {
  solid: "#00A651",
  gold: "#FFC400",
  neon: "#A6FF00",
  danger: "#EF4444",
};

/** Basenames of the 1:1 transparent files in /public/icons/3d (all ship as .webp). */
const STAFF_3D_ICONS: ReadonlySet<string> = new Set([
  "badge-20plus",
  "bag-kraft",
  "cnb-3g-jar",
  "cnb-cat",
  "cnb-preroll",
  "cnb-scale",
  "cnb-top-bud",
  "cnb-trim-tray",
  "exp-labor",
  "exp-marketing",
  "exp-misc",
  "exp-rent",
  "exp-safe",
  "exp-utility",
  "fin-cashier",
  "fin-reserve",
  "fin-safe-edit",
  "fin-safe-in",
  "fin-safe-out",
  "fin-setup",
  "fin-transfer",
  "glass-tumbler",
  "ice-cube",
  "krt-gold-fire",
  "krt-red",
  "krt-silver",
  "pot-boil",
  "pro-cap-gy",
  "pro-cat-gy",
  "pro-fatech",
  "pro-set-150",
  "pro-set-200",
  "pt-plus-gold",
  "pt-plus-neon",
  "raw-bottles",
  "raw-ice",
  "raw-leaf",
  "raw-syrup",
  "set-combo150",
  "smk-krongthip",
  "smk-texas-blue",
  "smk-vess-green",
  "smk-vess-red",
  "staff-cashbox",
  "staff-chart",
  "staff-delivery",
  "staff-pos",
  "ui-back",
  "ui-bell",
  "ui-box-in",
  "ui-calendar",
  "ui-cancel",
  "ui-cash",
  "ui-chart",
  "ui-chat",
  "ui-clock",
  "ui-close",
  "ui-crown",
  "ui-delivery",
  "ui-edit",
  "ui-export",
  "ui-eye",
  "ui-gear",
  "ui-globe",
  "ui-hourglass",
  "ui-keypad",
  "ui-ledger",
  "ui-list",
  "ui-logout-red",
  "ui-menu",
  "ui-plus",
  "ui-qr-scan",
  "ui-radar",
  "ui-refresh",
  "ui-search",
  "ui-shift",
  "ui-slip",
  "ui-sound",
  "ui-stamp",
  "ui-store",
  "ui-table",
  "ui-telegram",
  "ui-trash-red",
  "ui-unlock",
  "ui-verify",
]);

/** Solid filled fallbacks (24x24) — used when no 3D asset exists or it fails to load. */
const FILLED_PATHS: Record<string, ReactNode> = {
  pos: (
    <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
  ),
  orders: (
    <path d="M6 2h12a1 1 0 0 1 1 1v19l-2.5-1.5L14 23l-2-1.5L10 23l-2.5-1.5L5 23V3a1 1 0 0 1 1-1zm2 4v2h8V6H8zm0 4v2h8v-2H8zm0 4v2h5v-2H8z" />
  ),
  stock: <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />,
  box: <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />,
  cash: (
    <path
      fillRule="evenodd"
      d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z"
    />
  ),
  cart: (
    <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z" />
  ),
  plus: <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />,
  waste: (
    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
  ),
  check: (
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
  ),
  clock: (
    <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
  ),
  crown: <path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.6 10H4.6L3 8zm2 12h14v2H5v-2z" />,
  chart: <path d="M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z" />,
  bottle: (
    <path d="M9 2h6v2h-1v3l1.8 2.9c.2.4.2.9.2 1.6V20a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-8.5c0-.7 0-1.2.2-1.6L10 7V4H9V2z" />
  ),
  leaf: <path d="M20 4C10.5 4 4 10.5 4 20c9.5 0 16-6.5 16-16z" />,
  sound: (
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
  ),
  menu: <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />,
  shift: (
    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
  ),
  search: (
    <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
  ),
  user: (
    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
  ),
  home: <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />,
  bell: (
    <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
  ),
  gift: (
    <path d="M20 6h-2.18c.11-.31.18-.65.18-1a2.996 2.996 0 0 0-5.5-1.65l-.5.66-.5-.66C10.63 2.9 9.26 2 8 2 5.79 2 4 3.79 4 6c0 .35.07.69.18 1H2v4h2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10h2V6zm-6 0h-4v2h4V6zM8 6c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm6 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zM10 14H8v-2h2v2zm0 4H8v-2h2v2zm4 0h-2v-2h2v2zm0-4h-2v-2h2v2z" />
  ),
  lounge: <path d="M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4a3 3 0 0 1 2 2.83V19h-2v-2H7v2H5v-5.17A3 3 0 0 1 5 11z" />,
  delivery: (
    <path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
  ),
};

/** Map a 3D asset basename to the semantic fallback shown if the image fails. */
const FALLBACK_KEY: Record<string, string> = {
  "staff-pos": "pos",
  "staff-delivery": "delivery",
  "staff-chart": "chart",
  "staff-cashbox": "cash",
  "ui-store": "pos",
  "ui-table": "pos",
  "ui-list": "orders",
  "ui-slip": "orders",
  "ui-ledger": "orders",
  "ui-box-in": "stock",
  "cnb-scale": "stock",
  "ui-cash": "cash",
  "fin-cashier": "cash",
  "fin-transfer": "cash",
  "ui-trash-red": "waste",
  "ui-cancel": "waste",
  "ui-logout-red": "waste",
  "ui-verify": "check",
  "ui-unlock": "check",
  "ui-clock": "clock",
  "ui-hourglass": "clock",
  "ui-crown": "crown",
  "badge-20plus": "crown",
  "ui-chart": "chart",
  "ui-sound": "sound",
  "ui-menu": "menu",
  "ui-gear": "menu",
  "ui-shift": "shift",
  "ui-search": "search",
  "ui-plus": "plus",
  "ui-bell": "bell",
  "ui-delivery": "delivery",
  "pot-boil": "bottle",
  "krt-gold-fire": "bottle",
  "krt-red": "bottle",
  "krt-silver": "bottle",
  "raw-leaf": "leaf",
  "cnb-top-bud": "leaf",
  "ui-qr-scan": "pos",
  "ui-keypad": "cash",
  "ui-refresh": "check",
};

export interface StaffIconProps {
  name: string;
  variant?: StaffIconVariant;
  size?: StaffIconSize;
  alt?: string;
  className?: string;
}

export function StaffIcon({
  name,
  variant = "solid",
  size = "md",
  alt = "",
  className = "",
}: StaffIconProps) {
  const px = SIZE_PX[size];
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src3d = STAFF_3D_ICONS.has(name) ? `/icons/3d/${name}.webp` : null;

  if (name === "award-2026") {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-hidden={alt ? undefined : true}
        aria-label={alt || undefined}
        title="Best Websites Award 2026"
        data-staff-icon={name}
        data-variant={variant}
        className={`pointer-events-none relative inline-flex shrink-0 select-none items-center justify-center ${className}`.trim()}
        style={{ width: px, height: px }}
      >
        <Trophy
          size={px}
          strokeWidth={1.8}
          fill="currentColor"
          className="text-[#FFC400] drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        />
        <span
          aria-hidden="true"
          className="absolute -right-1 -bottom-1 rounded-full bg-[#FFC400] px-1 py-px font-mono text-[5px] leading-none font-black text-[#0A0A0A] ring-1 ring-[#0A0A0A]/30"
        >
          2026
        </span>
      </span>
    );
  }

  if (src3d && failedSrc !== src3d) {
    return (
      <img
        src={src3d}
        alt={alt}
        aria-hidden={alt === "" ? true : undefined}
        width={px}
        height={px}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setFailedSrc(src3d)}
        className={`pointer-events-none shrink-0 select-none object-contain ${className}`.trim()}
        style={{ width: px, height: px }}
        data-staff-icon={name}
        data-variant={variant}
      />
    );
  }

  const fallbackKey = FALLBACK_KEY[name] ?? (FILLED_PATHS[name] ? name : "box");
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill={VARIANT_COLOR[variant]}
      role={alt ? "img" : undefined}
      aria-hidden={alt ? undefined : true}
      aria-label={alt || undefined}
      className={`pointer-events-none shrink-0 select-none ${className}`.trim()}
      data-staff-icon={name}
      data-variant={variant}
    >
      {FILLED_PATHS[fallbackKey] ?? FILLED_PATHS.box}
    </svg>
  );
}

export default StaffIcon;
