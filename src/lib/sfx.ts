import { useEffect, useState } from "react";

/**
 * JAGUAR SPK — Lightweight Zero-Latency Web Audio SFX Engine
 * Pure synthesized sound effects (0 KB network overhead, 60fps friendly, user-mutable).
 */
const SFX_MUTE_KEY = "jg-sfx-muted";
const SFX_EVENT = "jg-sfx-change";

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx) sharedCtx = new Ctor();
    if (sharedCtx.state === "suspended") void sharedCtx.resume();
    return sharedCtx;
  } catch {
    return null;
  }
}

export function isSfxMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SFX_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SFX_MUTE_KEY, muted ? "1" : "0");
    window.dispatchEvent(new Event(SFX_EVENT));
  } catch {
    /* ignore */
  }
}

export function useSfxMuted(): [boolean, () => void] {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const sync = () => setMuted(isSfxMuted());
    sync();
    window.addEventListener(SFX_EVENT, sync);
    return () => window.removeEventListener(SFX_EVENT, sync);
  }, []);

  const toggle = () => {
    const next = !isSfxMuted();
    setSfxMuted(next);
    if (!next) playSfx("tap");
  };

  return [muted, toggle];
}

export type SfxKind = "tap" | "icePop" | "cheers" | "stamp" | "vipFanfare" | "cashier" | "error";

export function playSfx(kind: SfxKind) {
  if (isSfxMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;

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
  }
}
