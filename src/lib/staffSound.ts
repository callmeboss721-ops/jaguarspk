import { useCallback, useEffect, useState } from "react";

/**
 * JAGUAR SPK — /staff transaction sounds (Web Audio chime + Thai SpeechSynthesis).
 * Separate from src/lib/sfx.ts (UI clicks) and src/lib/voice.ts (neural MP3 voices):
 * this module covers the five backoffice transaction events with a synthesized
 * chime plus a th-TH spoken confirmation, with its own mute + volume controls
 * surfaced on the /staff header.
 */

export type StaffSoundEvent =
  | "bill_open"
  | "payment_success"
  | "restock"
  | "waste"
  | "lounge_order";

const STAFF_SOUND_KEY = "jg-staff-sound";
const STAFF_SOUND_EVENT = "jg-staff-sound-change";

const EVENT_SPEECH: Record<StaffSoundEvent, string> = {
  bill_open: "เปิดบิลแล้ว",
  payment_success: "ชำระเงินสำเร็จ",
  restock: "เติมสต็อกเรียบร้อย",
  waste: "ตัดเสียแล้ว",
  lounge_order: "มีออเดอร์เลานจ์เข้า",
};

/** Note sequences (Hz) for the synthesized chime of each event. */
const EVENT_CHIME: Record<StaffSoundEvent, readonly number[]> = {
  bill_open: [520, 660],
  payment_success: [523.25, 659.25, 783.99],
  restock: [440, 554.37],
  waste: [220, 164.81],
  lounge_order: [659.25, 987.77],
};

interface StaffSoundSettings {
  muted: boolean;
  volume: number;
}

let memorySettings: StaffSoundSettings = { muted: false, volume: 0.8 };
let storageFailed = false;
let sharedCtx: AudioContext | null = null;

function readSettings(): StaffSoundSettings {
  if (typeof window === "undefined" || storageFailed) return memorySettings;
  try {
    const raw = window.localStorage.getItem(STAFF_SOUND_KEY);
    if (!raw) return memorySettings;
    const parsed = JSON.parse(raw) as Partial<StaffSoundSettings>;
    return {
      muted: typeof parsed.muted === "boolean" ? parsed.muted : memorySettings.muted,
      volume:
        typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
          ? Math.min(1, Math.max(0, parsed.volume))
          : memorySettings.volume,
    };
  } catch {
    return memorySettings;
  }
}

function writeSettings(next: StaffSoundSettings): void {
  memorySettings = next;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STAFF_SOUND_KEY, JSON.stringify(next));
  } catch {
    storageFailed = true;
  }
  window.dispatchEvent(new CustomEvent(STAFF_SOUND_EVENT));
}

function getSettings(): StaffSoundSettings {
  return readSettings();
}

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctor();
    if (sharedCtx.state === "suspended") {
      void Promise.resolve(sharedCtx.resume()).catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playChime(event: StaffSoundEvent, volume: number): void {
  const ctx = ensureCtx();
  if (!ctx || volume <= 0) return;
  const notes = EVENT_CHIME[event];
  const now = ctx.currentTime;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + i * 0.12;
    osc.type = event === "waste" ? "sawtooth" : "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.22 * volume), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}

function speak(event: StaffSoundEvent, volume: number): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(EVENT_SPEECH[event]);
    utter.lang = "th-TH";
    utter.volume = volume;
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  } catch {
    /* speech unavailable */
  }
}

/** Play the chime + Thai voice for a backoffice transaction event. No-op when muted. */
export function playStaffSound(event: StaffSoundEvent): void {
  const { muted, volume } = getSettings();
  if (muted || volume <= 0) return;
  playChime(event, volume);
  speak(event, volume);
}

export function isStaffSoundMuted(): boolean {
  return getSettings().muted;
}

export function getStaffSoundVolume(): number {
  return getSettings().volume;
}

export function setStaffSoundMuted(muted: boolean): void {
  writeSettings({ ...getSettings(), muted });
  if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}

export function toggleStaffSoundMuted(): boolean {
  const next = !getSettings().muted;
  setStaffSoundMuted(next);
  return next;
}

export function setStaffSoundVolume(volume: number): void {
  const clamped = Math.min(1, Math.max(0, volume));
  writeSettings({ ...getSettings(), volume: clamped });
}

export interface StaffSoundControls {
  muted: boolean;
  volume: number;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  setVolume: (volume: number) => void;
  play: (event: StaffSoundEvent) => void;
}

/** React binding for the /staff header sound controls (mute / volume). */
export function useStaffSound(): StaffSoundControls {
  const [settings, setSettings] = useState<StaffSoundSettings>(() => getSettings());

  useEffect(() => {
    const sync = () => setSettings(getSettings());
    window.addEventListener(STAFF_SOUND_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(STAFF_SOUND_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setMuted = useCallback((muted: boolean) => setStaffSoundMuted(muted), []);
  const toggleMuted = useCallback(() => toggleStaffSoundMuted(), []);
  const setVolume = useCallback((volume: number) => setStaffSoundVolume(volume), []);
  const play = useCallback((event: StaffSoundEvent) => playStaffSound(event), []);

  return {
    muted: settings.muted,
    volume: settings.volume,
    setMuted,
    toggleMuted,
    setVolume,
    play,
  };
}
