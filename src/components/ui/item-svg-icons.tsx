/**
 * Material Two-Tone + Animated SVG Icon System for JAGUAR SPK (/staff POS & Backoffice).
 * Inspired by Material Design geometric precision & subtle micro-animations.
 * Zero external requests, razor-sharp at any DPI, GPU-accelerated, prefers-reduced-motion safe.
 */
import type { OwnerView } from "@/components/ui/jaguar-owner-dashboard";

export type ItemIconKind = "all" | "bottle" | "flower" | "smoke" | "combo";

export function formatShortCode(index: number): string {
  return `JSPK-${index + 1}`;
}

const ANIM_STYLE = `
@keyframes jgSvgFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes jgSvgPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.14);opacity:.85}}
@keyframes jgSvgSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes jgSvgBar{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.62)}}
@keyframes jgSvgWiggle{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
.jg-svg-float{animation:jgSvgFloat 2s ease-in-out infinite}
.jg-svg-pulse{animation:jgSvgPulse 1.8s ease-in-out infinite;transform-origin:center}
.jg-svg-spin{animation:jgSvgSpin 8s linear infinite;transform-origin:center}
.jg-svg-bar{animation:jgSvgBar 1.6s ease-in-out infinite;transform-origin:bottom}
.jg-svg-wiggle{animation:jgSvgWiggle 1.8s ease-in-out infinite;transform-origin:center}
@media (prefers-reduced-motion:reduce){
  .jg-svg-float,.jg-svg-pulse,.jg-svg-spin,.jg-svg-bar,.jg-svg-wiggle{animation:none!important}
}
`;

export function SvgIconAnimStyles() {
  return <style>{ANIM_STYLE}</style>;
}

/**
 * Material Two-Tone + Animated SVG icons for all 10 /staff navigation workspaces.
 */
export function StaffNavSvgIcon({
  view,
  active = false,
  className = "size-5",
}: {
  view: OwnerView;
  active?: boolean;
  className?: string;
}) {
  switch (view) {
    case "dash":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fillOpacity="0.16" />
          <rect
            x="6.5"
            y="12"
            width="2.6"
            height="6"
            rx="1.2"
            fill="currentColor"
            className={active ? "jg-svg-bar" : ""}
            style={active ? { animationDelay: "0ms" } : undefined}
          />
          <rect
            x="10.7"
            y="8.5"
            width="2.6"
            height="9.5"
            rx="1.2"
            fill="currentColor"
            className={active ? "jg-svg-bar" : ""}
            style={active ? { animationDelay: "180ms" } : undefined}
          />
          <rect
            x="14.9"
            y="6"
            width="2.6"
            height="12"
            rx="1.2"
            fill="currentColor"
            className={active ? "jg-svg-bar" : ""}
            style={active ? { animationDelay: "360ms" } : undefined}
          />
        </svg>
      );

    case "pos":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="3.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 10h18" stroke="currentColor" strokeWidth="1.8" />
          <rect x="6.5" y="13" width="5" height="2.6" rx="1" fill="currentColor" />
          <circle cx="16.5" cy="14.3" r="1.7" fill="currentColor" className={active ? "jg-svg-pulse" : ""} />
        </svg>
      );

    case "orders":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path d="M8 9.5h8M8 13h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.5" cy="15.5" r="2.2" fill="currentColor" className={active ? "jg-svg-pulse" : ""} />
        </svg>
      );

    case "stamp":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5 14.5 8.6l5.6.8-4 3.9.9 5.6L12 16.2 7 18.9l.9-5.6-4-3.9 5.6-.8L12 3.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            className={active ? "jg-svg-wiggle" : ""}
          />
        </svg>
      );

    case "stock":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3.5 20 7.8v8.4L12 20.5 4 16.2V7.8L12 3.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            className={active ? "jg-svg-float" : ""}
          />
          <path d="M12 12v8.5M12 12 20 7.8M12 12 4 7.8" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );

    case "menu":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="4" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.7" />
          <rect x="13" y="4" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.7" />
          <rect x="4" y="13" width="7" height="7" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.7" />
          <rect
            x="13"
            y="13"
            width="7"
            height="7"
            rx="2"
            fill="currentColor"
            className={active ? "jg-svg-pulse" : ""}
          />
        </svg>
      );

    case "ledger":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="3.5" width="16" height="17" rx="3" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 8.5h8M8 12.5h8M8 16.5h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.2" cy="16.5" r="1.4" fill="currentColor" className={active ? "jg-svg-pulse" : ""} />
        </svg>
      );

    case "vault":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3.6" stroke="currentColor" strokeWidth="1.8" className={active ? "jg-svg-spin" : ""} />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
        </svg>
      );

    case "shift":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "settings":
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <g className={active ? "jg-svg-spin" : ""}>
            <circle cx="12" cy="12" r="7.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3.5 2.5" />
          </g>
          <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
}

/**
 * Dimensional Material + Animated SVG icons for POS product categories.
 */
export function CategorySvgIcon({
  kind,
  active = false,
  className = "size-8",
}: {
  kind: ItemIconKind;
  active?: boolean;
  className?: string;
}) {
  switch (kind) {
    case "bottle":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={`${className} ${active ? "jg-svg-float" : ""}`} aria-hidden="true">
          <defs>
            <linearGradient id="jg-bot-body" x1="14" y1="12" x2="34" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="55%" stopColor="#059669" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
            <linearGradient id="jg-bot-cap" x1="18" y1="4" x2="30" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <ellipse cx="24" cy="43" rx="12" ry="3" fill="#000" fillOpacity="0.18" />
          <rect x="19" y="5" width="10" height="5" rx="2" fill="url(#jg-bot-cap)" />
          <path
            d="M20 10h8v4.5l4.8 4.2A4 4 0 0 1 34 21.7V38a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V21.7a4 4 0 0 1 1.2-3L20 14.5V10Z"
            fill="url(#jg-bot-body)"
          />
          <rect x="17" y="23" width="14" height="9" rx="2.5" fill="#ecfdf5" fillOpacity="0.92" />
          <path d="M21 27.5h6M24 25v5" stroke="#059669" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 19.5c0-1.5 1-2.5 2-3.5" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7" />
        </svg>
      );

    case "flower":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={`${className} ${active ? "jg-svg-float" : ""}`} aria-hidden="true">
          <defs>
            <linearGradient id="jg-flw-main" x1="10" y1="8" x2="38" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e879f9" />
              <stop offset="55%" stopColor="#9333ea" />
              <stop offset="100%" stopColor="#581c87" />
            </linearGradient>
            <linearGradient id="jg-flw-hi" x1="16" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f5d0fe" />
              <stop offset="100%" stopColor="#c084fc" />
            </linearGradient>
          </defs>
          <ellipse cx="24" cy="43" rx="11" ry="3" fill="#000" fillOpacity="0.18" />
          <path
            d="M24 6c2.5 6 4 11 4 16 4-3 8-4 12-3-2 4.5-5 8-9 10 3 1 5.5 3 7 6-4.5 1-8.5.5-12-1.5V41h-4v-7.5C18.5 35.5 14.5 36 10 35c1.5-3 4-5 7-6-4-2-7-5.5-9-10 4-1 8 0 12 3 0-5 1.5-10 4-16Z"
            fill="url(#jg-flw-main)"
          />
          <circle cx="24" cy="23" r="4.5" fill="url(#jg-flw-hi)" fillOpacity="0.85" className={active ? "jg-svg-pulse" : ""} />
          <circle cx="24" cy="23" r="2" fill="#ffffff" fillOpacity="0.9" />
        </svg>
      );

    case "smoke":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={`${className} ${active ? "jg-svg-float" : ""}`} aria-hidden="true">
          <defs>
            <linearGradient id="jg-smk-box" x1="12" y1="10" x2="36" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="60%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
            <linearGradient id="jg-smk-top" x1="14" y1="8" x2="34" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#7dd3fc" />
            </linearGradient>
          </defs>
          <ellipse cx="24" cy="43" rx="12" ry="3" fill="#000" fillOpacity="0.18" />
          <rect x="13" y="13" width="22" height="29" rx="4" fill="url(#jg-smk-box)" />
          <path d="M13 17a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v4H13v-4Z" fill="url(#jg-smk-top)" />
          <rect x="18" y="25" width="12" height="4" rx="2" fill="#e0f2fe" fillOpacity="0.9" />
          <path d="M21 8c0-2 2-2 2-4M27 9c0-2 2-2 2-4" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" className={active ? "jg-svg-pulse" : ""} />
        </svg>
      );

    case "combo":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={`${className} ${active ? "jg-svg-wiggle" : ""}`} aria-hidden="true">
          <defs>
            <linearGradient id="jg-cmb-bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
          </defs>
          <ellipse cx="24" cy="43" rx="13" ry="3" fill="#000" fillOpacity="0.18" />
          <rect x="9" y="13" width="30" height="27" rx="6" fill="url(#jg-cmb-bg)" />
          <path d="M9 21h30" stroke="#fef3c7" strokeWidth="3.5" />
          <path d="M24 13v27" stroke="#fef3c7" strokeWidth="3.5" />
          <path d="M24 13c-3.5-5-9-4.5-9-1 0 2.5 4.5 1 9 1Zm0 0c3.5-5 9-4.5 9-1 0 2.5-4.5 1-9 1Z" fill="#fde68a" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="jg-all-bg" x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <rect x="8" y="8" width="14" height="14" rx="4" fill="#10b981" />
          <rect x="26" y="8" width="14" height="14" rx="4" fill="#a855f7" />
          <rect x="8" y="26" width="14" height="14" rx="4" fill="#0ea5e9" />
          <rect x="26" y="26" width="14" height="14" rx="4" fill="#f59e0b" />
          <rect x="19" y="19" width="10" height="10" rx="3" fill="url(#jg-all-bg)" stroke="#fff" strokeWidth="2" className={active ? "jg-svg-pulse" : ""} />
        </svg>
      );
  }
}
