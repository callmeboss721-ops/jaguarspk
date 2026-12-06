/**
 * Dimensional layered-gradient SVG icons for JAGUAR SPK POS & Backoffice.
 * Zero external image requests, razor-sharp at any DPI, and instant load on mobile.
 */

export type ItemIconKind = "all" | "bottle" | "flower" | "smoke" | "combo";

export function formatShortCode(index: number): string {
  return `JSPK-${index + 1}`;
}

export function CategorySvgIcon({
  kind,
  className = "size-8",
}: {
  kind: ItemIconKind;
  className?: string;
}) {
  switch (kind) {
    case "bottle":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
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
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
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
          <circle cx="24" cy="23" r="4.5" fill="url(#jg-flw-hi)" fillOpacity="0.85" />
          <circle cx="24" cy="23" r="2" fill="#ffffff" fillOpacity="0.9" />
        </svg>
      );

    case "smoke":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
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
          <path d="M21 8c0-2 2-2 2-4M27 9c0-2 2-2 2-4" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case "combo":
      return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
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
          <rect x="19" y="19" width="10" height="10" rx="3" fill="url(#jg-all-bg)" stroke="#fff" strokeWidth="2" />
        </svg>
      );
  }
}
