import { useCallback, useEffect, useState } from "react";
import type { BadgeIconName } from "./badge-icons";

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
      playSfx("toggleOn");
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
  | "newOrder"
  // 2026-12 — one recognisable sound per back-office function
  | "nav"
  | "drawerOpen"
  | "drawerClose"
  | "filter"
  | "toggleOn"
  | "toggleOff"
  | "refresh"
  | "export"
  | "copy"
  | "unlock"
  | "lock"
  | "cash"
  | "qr"
  | "send"
  | "shiftClose"
  | "stockIn"
  | "stockOut"
  | "warning"
  | "keypad";

export interface SfxCatalogEntry {
  kind: SfxKind;
  label: string;
  hint: string;
  icon: BadgeIconName;
}

/** Human-readable map (Thai) of every function sound — drives the Settings "ทดลองเสียง" preview. */
export const SFX_CATALOG: readonly SfxCatalogEntry[] = [
  { kind: "nav", label: "สลับหน้า", hint: "โน้ตต่างกันตามแต่ละหน้า", icon: "ui-menu" },
  { kind: "drawerOpen", label: "เปิดเมนูเพิ่ม", hint: "สไลด์ขึ้น", icon: "ui-list" },
  { kind: "filter", label: "เลือกตัวกรอง", hint: "ติ๊กเบา ๆ", icon: "ui-search" },
  { kind: "cashier", label: "ขายสำเร็จ (POS)", hint: "กระดิ่งแคชเชียร์", icon: "ui-store" },
  { kind: "cash", label: "รับเงินสด", hint: "เหรียญตกเก๊ะ", icon: "ui-cash" },
  { kind: "qr", label: "โอน / QR", hint: "บี๊บดิจิทัล", icon: "ui-qr-scan" },
  { kind: "newOrder", label: "ออเดอร์ใหม่เข้า", hint: "แจ้งเตือน 3 โน้ต", icon: "ui-bell" },
  { kind: "stamp", label: "ปั๊มแต้มสมาชิก", hint: "เหรียญกริ๊ง", icon: "ui-stamp" },
  { kind: "vipFanfare", label: "ครบ 10 แต้ม / VIP", hint: "แตรฉลอง", icon: "ui-crown" },
  { kind: "stockIn", label: "รับของเข้าสต๊อก", hint: "ตึ้ก + เสียงขึ้น", icon: "ui-box-in" },
  { kind: "stockOut", label: "ตัดสต๊อก / ตัดเสีย", hint: "เสียงลง", icon: "ui-trash-red" },
  { kind: "keypad", label: "แป้นตัวเลข", hint: "คลิกปุ่มกด", icon: "ui-keypad" },
  { kind: "shiftClose", label: "ปิดกะ", hint: "ระฆัง + คอร์ด", icon: "ui-shift" },
  { kind: "save", label: "บันทึก", hint: "ยืนยัน 2 โน้ต", icon: "ui-verify" },
  { kind: "remove", label: "ลบรายการ", hint: "เสียงหล่น", icon: "ui-cancel" },
  { kind: "refresh", label: "รีเฟรชข้อมูล", hint: "หมุนวน", icon: "ui-refresh" },
  { kind: "export", label: "ส่งออก CSV", hint: "ดาวน์โหลดไล่โน้ต", icon: "ui-export" },
  { kind: "send", label: "ส่ง Telegram", hint: "ฟิ้ววว ขึ้น", icon: "ui-telegram" },
  { kind: "unlock", label: "เข้าระบบ (PIN)", hint: "ปลดล็อก", icon: "ui-unlock" },
  { kind: "lock", label: "ออกจากระบบ", hint: "ล็อก", icon: "ui-logout-red" },
  { kind: "toggleOn", label: "เปิดสวิตช์", hint: "ป๊อปขึ้น", icon: "ui-eye" },
  { kind: "warning", label: "แจ้งเตือนใกล้หมด", hint: "เตือน 2 ครั้ง", icon: "ui-hourglass" },
  { kind: "error", label: "ผิดพลาด", hint: "ตึ้บต่ำ", icon: "ui-close" },
];

/** Stable per-view pitch so each back-office page has its own recognisable navigation note. */
const NAV_PITCH: Record<string, number> = {
  dash: 1,
  pos: 1.122,
  orders: 1.26,
  stamp: 1.335,
  shift: 1.498,
  stock: 0.891,
  menu: 0.944,
  ledger: 0.841,
  vault: 0.794,
  bot: 1.682,
  settings: 0.749,
};

export function playNavSfx(view: string): void {
  playSfx("nav", { pitch: NAV_PITCH[view] ?? 1 });
}

export function playSfx(kind: SfxKind, opts?: { pitch?: number }): void {
  if (isSfxMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const p = opts?.pitch && Number.isFinite(opts.pitch) && opts.pitch > 0 ? opts.pitch : 1;

  try {
    const t = ctx.currentTime;

    const tone = (
      freqIn: number,
      endFreqIn: number,
      startOffset: number,
      dur: number,
      vol = 0.08,
      type: OscillatorType = "sine",
    ) => {
      const freq = freqIn * p;
      const endFreq = endFreqIn * p;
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
      case "nav":
        // Soft two-step marimba note — pitch set per view via playNavSfx()
        tone(523.25, 523.25, 0, 0.06, 0.05, "triangle");
        tone(784, 784, 0.045, 0.1, 0.045, "sine");
        break;

      case "drawerOpen":
        tone(330, 660, 0, 0.12, 0.05, "sine");
        tone(880, 990, 0.08, 0.07, 0.035, "triangle");
        break;

      case "drawerClose":
        tone(660, 330, 0, 0.11, 0.045, "sine");
        break;

      case "filter":
        // Very short soft tick
        tone(1320, 1180, 0, 0.035, 0.04, "triangle");
        break;

      case "toggleOn":
        tone(600, 900, 0, 0.06, 0.05, "square");
        tone(1200, 1200, 0.05, 0.06, 0.035, "sine");
        break;

      case "toggleOff":
        tone(900, 600, 0, 0.06, 0.045, "square");
        tone(450, 450, 0.05, 0.06, 0.03, "sine");
        break;

      case "refresh":
        // Quick circular whirl
        tone(500, 1000, 0, 0.09, 0.045, "sine");
        tone(1000, 700, 0.08, 0.09, 0.04, "sine");
        tone(700, 1100, 0.16, 0.1, 0.04, "sine");
        break;

      case "export":
        // Descending download arpeggio landing on a ding
        tone(1046.5, 1046.5, 0, 0.06, 0.05, "triangle");
        tone(880, 880, 0.06, 0.06, 0.05, "triangle");
        tone(698.46, 698.46, 0.12, 0.06, 0.05, "triangle");
        tone(1396.9, 1396.9, 0.19, 0.2, 0.06, "sine");
        break;

      case "copy":
        tone(1568, 1568, 0, 0.04, 0.045, "triangle");
        tone(2093, 2093, 0.04, 0.06, 0.04, "sine");
        break;

      case "unlock":
        // Mechanical click + bright rising open
        tone(1800, 1200, 0, 0.025, 0.05, "square");
        tone(523.25, 1046.5, 0.04, 0.18, 0.065, "sine");
        break;

      case "lock":
        tone(1046.5, 392, 0, 0.16, 0.06, "sine");
        tone(1500, 1000, 0.15, 0.025, 0.05, "square");
        break;

      case "cash":
        // Coin drop: two metallic pings + bounce
        tone(2637, 2637, 0, 0.05, 0.05, "triangle");
        tone(3136, 3136, 0.06, 0.07, 0.045, "triangle");
        tone(2349, 2349, 0.14, 0.12, 0.04, "sine");
        break;

      case "qr":
        // Digital scanner double blip
        tone(1760, 1760, 0, 0.045, 0.05, "square");
        tone(2349, 2349, 0.06, 0.07, 0.045, "square");
        break;

      case "send":
        // Telegram whoosh-up
        tone(300, 1800, 0, 0.18, 0.05, "sine");
        tone(1800, 2400, 0.16, 0.06, 0.03, "triangle");
        break;

      case "shiftClose":
        // Bell strike + warm major chord
        tone(1318.5, 1318.5, 0, 0.12, 0.07, "triangle");
        tone(523.25, 523.25, 0.1, 0.45, 0.05, "sine");
        tone(659.25, 659.25, 0.1, 0.45, 0.045, "sine");
        tone(783.99, 783.99, 0.1, 0.45, 0.045, "sine");
        break;

      case "stockIn":
        // Box thud then rising confirmation
        tone(140, 90, 0, 0.1, 0.09, "sine");
        tone(587.33, 880, 0.08, 0.14, 0.06, "triangle");
        break;

      case "stockOut":
        tone(740, 370, 0, 0.12, 0.055, "triangle");
        tone(120, 80, 0.1, 0.09, 0.07, "sine");
        break;

      case "warning":
        tone(880, 880, 0, 0.09, 0.06, "square");
        tone(880, 880, 0.15, 0.09, 0.06, "square");
        break;

      case "keypad":
        tone(1200, 1000, 0, 0.03, 0.045, "triangle");
        break;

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
