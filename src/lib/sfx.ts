import { useCallback, useEffect, useState } from "react";

/**
 * JAGUAR SPK — Lightweight Zero-Latency Web Audio SFX Engine
 * Pure synthesized sound effects (0 KB network overhead, 60fps friendly, user-mutable).
 */
const SFX_MUTE_KEY = "jg-sfx-muted";
const SFX_EVENT = "jg-sfx-change";

let sharedCtx: AudioContext | null = null;
let sharedCtor: unknown = null;
let unlockBound = false;
let unlockTarget: Window | null = null;
let memoryMuted: boolean | null = null;
let storageWriteFailed = false;
let storageFailedWindow: Window | null = null;
const silentUnlockedCtx = new WeakSet<AudioContext>();

function safeResume(ctx: AudioContext): void {
  try {
    const res = ctx.resume();
    if (res && typeof (res as PromiseLike<unknown>).then === "function") {
      void Promise.resolve(res).catch(() => {});
    }
  } catch {
    /* ignore */
  }
}

function ensureCtx(autoResume: boolean): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx || sharedCtx.state === "closed" || sharedCtor !== Ctor) {
      sharedCtx = new Ctor();
      sharedCtor = Ctor;
    }
    if (autoResume && sharedCtx.state === "suspended") {
      safeResume(sharedCtx);
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function getCtx(): AudioContext | null {
  return ensureCtx(true);
}

function trySilentBufferUnlock(ctx: AudioContext): void {
  if (silentUnlockedCtx.has(ctx)) return;
  try {
    if (typeof ctx.createBuffer === "function" && typeof ctx.createBufferSource === "function") {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
    silentUnlockedCtx.add(ctx);
  } catch {
    /* ignore */
  }
}

/**
 * Idempotent mobile/desktop Web Audio unlock.
 * - If AudioContext is already `running`, plays the 1-sample silent buffer once and returns without binding listeners.
 * - If AudioContext is `suspended` or unavailable outside a user gesture (e.g. called during mount), binds one-time
 *   `pointerdown` / `touchstart` / `keydown` listeners once and cleans all 3 up on first gesture, resuming once and
 *   playing the 1-sample iOS Safari WebKit silent buffer inside the actual gesture handler.
 */
export function unlockSfx(): void {
  if (typeof window === "undefined") return;
  if (unlockBound && unlockTarget === window) return;

  const ctx = ensureCtx(false);
  if (ctx && ctx.state === "running") {
    trySilentBufferUnlock(ctx);
    return;
  }

  const win = window;
  unlockBound = true;
  unlockTarget = win;

  const events = ["pointerdown", "touchstart", "keydown"] as const;
  const onGesture = () => {
    for (const ev of events) {
      win.removeEventListener(ev, onGesture, { capture: true });
    }
    if (unlockTarget === win) {
      unlockBound = false;
      unlockTarget = null;
    }
    const unlocked = ensureCtx(false);
    if (unlocked) {
      if (unlocked.state === "suspended") {
        safeResume(unlocked);
      }
      trySilentBufferUnlock(unlocked);
    }
  };

  for (const ev of events) {
    win.addEventListener(ev, onGesture, { capture: true, passive: true });
  }
}

export function isSfxMuted(): boolean {
  if (typeof window === "undefined") return false;
  if (storageWriteFailed) {
    if (storageFailedWindow === window && memoryMuted !== null) {
      return memoryMuted;
    }
    storageWriteFailed = false;
    storageFailedWindow = null;
  }
  try {
    const muted = localStorage.getItem(SFX_MUTE_KEY) === "1";
    memoryMuted = muted;
    return muted;
  } catch {
    return memoryMuted ?? false;
  }
}

export function setSfxMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  memoryMuted = muted;
  try {
    localStorage.setItem(SFX_MUTE_KEY, muted ? "1" : "0");
    storageWriteFailed = false;
    storageFailedWindow = null;
  } catch {
    /* fallback to in-memory mute flag when storage writes fail (SecurityError / QuotaExceededError) */
    storageWriteFailed = true;
    storageFailedWindow = window;
  }
  try {
    window.dispatchEvent(new Event(SFX_EVENT));
  } catch {
    /* ignore */
  }
}

export function toggleSfxMuted(): boolean {
  const next = !isSfxMuted();
  setSfxMuted(next);
  return next;
}

export function useSfxMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const sync = () => setMuted(isSfxMuted());
    const onStorage = (e: StorageEvent) => {
      if (e.key === SFX_MUTE_KEY || e.key === null) {
        storageWriteFailed = false;
        storageFailedWindow = null;
        sync();
      }
    };
    sync();
    window.addEventListener(SFX_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SFX_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggle = useCallback(() => {
    const next = toggleSfxMuted();
    if (!next) {
      unlockSfx();
      playSfx("tap");
    }
  }, []);

  return [muted, toggle];
}

export type SfxKind =
  | "tap"
  | "icePop"
  | "cheers"
  | "stamp"
  | "vipFanfare"
  | "cashier"
  | "error"
  | "remove"
  | "save"
  | "newOrder";

export function playSfx(kind: SfxKind): void {
  if (isSfxMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;

    const tone = (
      freq: number,
      endFreq: number,
      startOffset: number,
      dur: number,
      vol = 0.08,
      type: OscillatorType = "sine",
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + startOffset);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + startOffset + dur);
      }
      gain.gain.setValueAtTime(0.0001, t + startOffset);
      gain.gain.linearRampToValueAtTime(vol, t + startOffset + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + startOffset);
      osc.stop(t + startOffset + dur + 0.01);
    };

    switch (kind) {
      case "tap":
        // Subtle crisp emerald UI tick
        tone(660, 880, 0, 0.055, 0.055, "sine");
        break;

      case "icePop":
        // Crisp ice-cube clink + upward sparkle when adding item to cart
        tone(520, 980, 0, 0.08, 0.075, "triangle");
        tone(1180, 1560, 0.045, 0.09, 0.055, "sine");
        break;

      case "cheers":
        // Playful 2-note bottle clink when tapping Jaguar / Admin mascot
        tone(784, 1046, 0, 0.09, 0.07, "triangle");
        tone(1318, 1568, 0.065, 0.14, 0.065, "sine");
        break;

      case "stamp":
        // Satisfying coin chime when earning a loyalty stamp
        tone(659.25, 659.25, 0, 0.1, 0.08, "triangle");
        tone(987.77, 1318.5, 0.08, 0.22, 0.085, "sine");
        break;

      case "vipFanfare":
        // Bright emerald-gold triad fanfare on 10/10 VIP free reward or signup
        tone(523.25, 523.25, 0, 0.11, 0.075, "triangle");
        tone(659.25, 659.25, 0.08, 0.12, 0.075, "triangle");
        tone(783.99, 783.99, 0.16, 0.14, 0.08, "triangle");
        tone(1046.5, 1046.5, 0.25, 0.32, 0.09, "sine");
        break;

      case "cashier":
        // Classic clean POS register bell on counter sale / order submit
        tone(880, 880, 0, 0.08, 0.08, "triangle");
        tone(1760, 1760, 0.07, 0.26, 0.085, "sine");
        break;

      case "error":
        // Soft double low thud on invalid PIN / not found
        tone(240, 180, 0, 0.11, 0.07, "sine");
        tone(190, 140, 0.1, 0.14, 0.07, "sine");
        break;

      case "remove":
        // Soft downward plink when removing item from cart or deleting entry
        tone(480, 260, 0, 0.085, 0.065, "triangle");
        break;

      case "save":
        // Crisp 2-note save / update confirmation
        tone(587.33, 587.33, 0, 0.075, 0.065, "triangle");
        tone(880, 1046.5, 0.065, 0.14, 0.075, "sine");
        break;

      case "newOrder":
        // Bright 3-note incoming order dispatch alert
        tone(783.99, 783.99, 0, 0.09, 0.08, "triangle");
        tone(1046.5, 1046.5, 0.09, 0.09, 0.08, "triangle");
        tone(1318.5, 1568, 0.18, 0.22, 0.085, "sine");
        break;
    }
  } catch {
    /* ignore Web Audio scheduling errors on restricted devices */
  }
}
