/**
 * Jaguar Action FX — data-driven visual bursts for buttons/menu.
 * Menu keys stay editable: only map string keys → preset; UI structure can change freely.
 */

import { WEBAPP_AUX_ASSETS } from "@/components/ui/JaguarWebAppAssets";

export type JaguarActionFxPreset =
  | "fabShockwave"
  | "vipRipple"
  | "ocrLaser"
  | "iceBurst"
  | "paymentHalo"
  | "lowStockRadar"
  | "rewardConfetti"
  | "craftAura";

export const ACTION_FX_SRC: Record<JaguarActionFxPreset, string> = {
  fabShockwave: WEBAPP_AUX_ASSETS.fx.fabLimeShockwave,
  vipRipple: WEBAPP_AUX_ASSETS.fx.vipGoldRipple,
  ocrLaser: WEBAPP_AUX_ASSETS.fx.ocrCyanLaser,
  iceBurst: WEBAPP_AUX_ASSETS.fx.chilledIceBurst,
  paymentHalo: WEBAPP_AUX_ASSETS.fx.paymentEmeraldHalo,
  lowStockRadar: WEBAPP_AUX_ASSETS.fx.lowStockRedRadar,
  rewardConfetti: WEBAPP_AUX_ASSETS.fx.reward24kConfetti,
  craftAura: WEBAPP_AUX_ASSETS.fx.craftPurpleCyanAura,
};

/** Map menu/nav action keys → FX. Edit this table when menu labels/order change. */
export const ACTION_KEY_FX: Record<string, JaguarActionFxPreset> = {
  // Center FAB / nav
  pos: "fabShockwave",
  overview: "craftAura",
  orders: "ocrLaser",
  shift: "vipRipple",
  ledger: "paymentHalo",
  stock: "lowStockRadar",
  menu: "craftAura",
  // Staff menu sheet keys (editable)
  "pos-new": "fabShockwave",
  "qr-scan": "ocrLaser",
  "check-orders": "ocrLaser",
  "shift-close": "vipRipple",
  expense: "paymentHalo",
  "safe-drawer": "rewardConfetti",
  "stock-count": "lowStockRadar",
  "jg01-recipe": "iceBurst",
  "telegram-alert": "craftAura",
  // Member nav
  cart: "fabShockwave",
  store: "craftAura",
  promo: "iceBurst",
  track: "ocrLaser",
  vip: "vipRipple",
};

export type JaguarActionFxDetail = {
  preset: JaguarActionFxPreset;
  x?: number;
  y?: number;
  durationMs?: number;
};

const EVENT = "jg-action-fx";

export function resolveActionFx(key: string): JaguarActionFxPreset | null {
  return ACTION_KEY_FX[key] ?? null;
}

/** Fire a burst. Pass clientX/clientY from the click for origin-aware FX. */
export function playActionFx(
  keyOrPreset: string,
  origin?: { x?: number; y?: number; durationMs?: number },
): void {
  if (typeof window === "undefined") return;
  const preset =
    (ACTION_FX_SRC as Record<string, string>)[keyOrPreset] != null
      ? (keyOrPreset as JaguarActionFxPreset)
      : resolveActionFx(keyOrPreset);
  if (!preset || !ACTION_FX_SRC[preset]) return;
  window.dispatchEvent(
    new CustomEvent<JaguarActionFxDetail>(EVENT, {
      detail: {
        preset,
        x: origin?.x,
        y: origin?.y,
        durationMs: origin?.durationMs ?? (preset === "fabShockwave" ? 520 : 420),
      },
    }),
  );
}

export function subscribeActionFx(handler: (d: JaguarActionFxDetail) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const fn = (e: Event) => {
    const ce = e as CustomEvent<JaguarActionFxDetail>;
    if (ce.detail) handler(ce.detail);
  };
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
