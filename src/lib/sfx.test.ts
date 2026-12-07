import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isSfxMuted,
  playSfx,
  setSfxMuted,
  toggleSfxMuted,
  unlockSfx,
  type SfxKind,
} from "./sfx.ts";

type ListenerMap = Map<string, Set<EventListener>>;

interface MockEnv {
  store: Map<string, string>;
  listeners: ListenerMap;
  dispatchedEvents: string[];
  oscillatorsCreated: number;
  silentBuffersStarted: number;
  resumeCalls: number;
  ctxState: AudioContextState;
  setCtxState: (s: AudioContextState) => void;
  triggerGesture: (type: "pointerdown" | "touchstart" | "keydown") => void;
}

const origWindow = (globalThis as Record<string, unknown>).window;
const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;

function installMockBrowser(initialState: AudioContextState = "running"): MockEnv {
  const store = new Map<string, string>();
  const listeners: ListenerMap = new Map();
  const dispatchedEvents: string[] = [];
  let oscillatorsCreated = 0;
  let silentBuffersStarted = 0;
  let resumeCalls = 0;
  let ctxState: AudioContextState = initialState;

  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };

  class MockAudioContext {
    currentTime = 0;
    destination = {};
    get state() {
      return ctxState;
    }
    resume() {
      resumeCalls++;
      ctxState = "running";
      return Promise.resolve();
    }
    createOscillator() {
      oscillatorsCreated++;
      return {
        type: "sine" as OscillatorType,
        frequency: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: () => {},
          linearRampToValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
        connect: () => {},
      };
    }
    createBuffer() {
      return {};
    }
    createBufferSource() {
      return {
        buffer: null as unknown,
        connect: () => {},
        start: () => {
          silentBuffersStarted++;
        },
      };
    }
  }

  const mockWindow = {
    AudioContext: MockAudioContext,
    addEventListener: (type: string, fn: EventListener) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: EventListener) => {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent: (ev: Event) => {
      dispatchedEvents.push(ev.type);
      for (const fn of [...(listeners.get(ev.type) ?? [])]) {
        fn(ev);
      }
      return true;
    },
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  (globalThis as Record<string, unknown>).localStorage = mockLocalStorage;

  return {
    store,
    listeners,
    dispatchedEvents,
    get oscillatorsCreated() {
      return oscillatorsCreated;
    },
    get silentBuffersStarted() {
      return silentBuffersStarted;
    },
    get resumeCalls() {
      return resumeCalls;
    },
    get ctxState() {
      return ctxState;
    },
    setCtxState: (s: AudioContextState) => {
      ctxState = s;
    },
    triggerGesture: (type) => {
      const ev = new Event(type);
      for (const fn of [...(listeners.get(type) ?? [])]) {
        fn(ev);
      }
    },
  };
}

afterEach(() => {
  if (origWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = origWindow;
  }
  if (origLocalStorage === undefined) {
    delete (globalThis as Record<string, unknown>).localStorage;
  } else {
    (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
  }
});

describe("sfx engine", () => {
  it("is SSR-safe when window is undefined", () => {
    delete (globalThis as Record<string, unknown>).window;
    assert.equal(isSfxMuted(), false);
    assert.doesNotThrow(() => setSfxMuted(true));
    assert.doesNotThrow(() => unlockSfx());
    assert.doesNotThrow(() => playSfx("tap"));
    assert.doesNotThrow(() => playSfx("newOrder"));
  });

  it("persists mute state and dispatches jg-sfx-change on setSfxMuted and toggleSfxMuted", () => {
    const env = installMockBrowser("running");
    assert.equal(isSfxMuted(), false);

    setSfxMuted(true);
    assert.equal(isSfxMuted(), true);
    assert.equal(env.store.get("jg-sfx-muted"), "1");
    assert.deepEqual(env.dispatchedEvents, ["jg-sfx-change"]);

    const nextAfterToggle1 = toggleSfxMuted();
    assert.equal(nextAfterToggle1, false);
    assert.equal(isSfxMuted(), false);
    assert.equal(env.store.get("jg-sfx-muted"), "0");

    const nextAfterToggle2 = toggleSfxMuted();
    assert.equal(nextAfterToggle2, true);
    assert.equal(isSfxMuted(), true);
    assert.equal(env.dispatchedEvents.length, 3);
  });

  it("plays synthesized oscillators for all 10 SfxKind values when unmuted and suppresses all when muted", () => {
    const env = installMockBrowser("running");
    const allKinds: SfxKind[] = [
      "tap",
      "icePop",
      "cheers",
      "stamp",
      "vipFanfare",
      "cashier",
      "error",
      "remove",
      "save",
      "newOrder",
    ];

    setSfxMuted(false);
    let prev = 0;
    for (const kind of allKinds) {
      playSfx(kind);
      assert.ok(env.oscillatorsCreated > prev, `expected playSfx("${kind}") to schedule oscillators`);
      prev = env.oscillatorsCreated;
    }

    // Muted: zero new oscillators created
    setSfxMuted(true);
    const beforeMuted = env.oscillatorsCreated;
    for (const kind of allKinds) {
      playSfx(kind);
    }
    assert.equal(env.oscillatorsCreated, beforeMuted);
  });

  it("unlockSfx waits for actual user gesture before resuming or playing iOS silent buffer, and runs resume() once even when async", async () => {
    const env = installMockBrowser("suspended");
    // Simulate real Web Audio async resume() (state turns "running" asynchronously after microtask)
    const OrigCtor = (globalThis as unknown as { window: { AudioContext: new () => AudioContext } }).window.AudioContext;
    class AsyncResumeAudioContext extends OrigCtor {
      override resume() {
        const p = Promise.resolve().then(() => {
          env.setCtxState("running");
        });
        // Count call synchronously via super? Avoid super setting running synchronously; use own counter via closure below
        return p;
      }
    }
    let asyncResumeCalls = 0;
    class TrackedAsyncAudioContext extends AsyncResumeAudioContext {
      override resume() {
        asyncResumeCalls++;
        return super.resume();
      }
    }
    (globalThis as unknown as { window: { AudioContext: unknown } }).window.AudioContext = TrackedAsyncAudioContext;

    unlockSfx();
    unlockSfx(); // Repeated calls while suspended must be idempotent and NOT spam resume()
    unlockSfx();

    assert.equal(env.listeners.get("pointerdown")?.size, 1);
    assert.equal(env.listeners.get("touchstart")?.size, 1);
    assert.equal(env.listeners.get("keydown")?.size, 1);
    // Critical iOS Safari check: ZERO resume calls and ZERO silent buffers before real user gesture
    assert.equal(asyncResumeCalls, 0);
    assert.equal(env.silentBuffersStarted, 0);

    env.triggerGesture("touchstart");

    // All 3 listeners must be removed immediately on first gesture
    assert.equal(env.listeners.get("pointerdown")?.size, 0);
    assert.equal(env.listeners.get("touchstart")?.size, 0);
    assert.equal(env.listeners.get("keydown")?.size, 0);
    // Resume called EXACTLY ONCE synchronously during gesture, silent buffer played INSIDE gesture
    assert.equal(asyncResumeCalls, 1);
    assert.equal(env.silentBuffersStarted, 1);

    await Promise.resolve();
    assert.equal(env.ctxState, "running");

    // Calling unlockSfx again while running must not re-bind listeners or replay silent buffer
    unlockSfx();
    assert.equal(env.listeners.get("pointerdown")?.size, 0);
    assert.equal(env.silentBuffersStarted, 1);
  });

  it("unlockSfx unlocks synchronously without binding listeners when AudioContext is already running", () => {
    const env = installMockBrowser("running");
    unlockSfx();
    assert.equal(env.listeners.get("pointerdown")?.size ?? 0, 0);
    assert.equal(env.listeners.get("touchstart")?.size ?? 0, 0);
    assert.equal(env.listeners.get("keydown")?.size ?? 0, 0);
    assert.equal(env.silentBuffersStarted, 1);
  });

  it("suppresses rejected AudioContext.resume() promises with zero unhandledRejection events", async () => {
    const env = installMockBrowser("suspended");
    const OrigCtor = (globalThis as unknown as { window: { AudioContext: new () => AudioContext } }).window.AudioContext;
    class RejectingResumeAudioContext extends OrigCtor {
      override resume() {
        return Promise.reject(new Error("NotAllowedError: resume rejected"));
      }
    }
    (globalThis as unknown as { window: { AudioContext: unknown } }).window.AudioContext = RejectingResumeAudioContext;

    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      setSfxMuted(false);
      unlockSfx();
      playSfx("tap");
      env.triggerGesture("pointerdown");
      playSfx("save");
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(unhandled.length, 0);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("falls back to in-memory mute state and still dispatches jg-sfx-change when localStorage throws", () => {
    const env = installMockBrowser("running");
    setSfxMuted(false);
    env.dispatchedEvents.length = 0;

    (globalThis as Record<string, unknown>).localStorage = {
      getItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      setItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      removeItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      clear: () => {
        throw new Error("SecurityError: storage blocked");
      },
    };

    assert.equal(isSfxMuted(), false);
    setSfxMuted(true);
    assert.equal(isSfxMuted(), true);
    assert.deepEqual(env.dispatchedEvents, ["jg-sfx-change"]);

    const beforeMuted = env.oscillatorsCreated;
    playSfx("tap");
    assert.equal(env.oscillatorsCreated, beforeMuted);

    const afterToggle = toggleSfxMuted();
    assert.equal(afterToggle, false);
    assert.equal(isSfxMuted(), false);
    assert.equal(env.dispatchedEvents.length, 2);
  });

  it("keeps in-memory mute state and toggles cleanly under write-only QuotaExceededError (getItem returns null)", () => {
    const env = installMockBrowser("running");
    let quotaFull = true;

    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => env.store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (quotaFull) {
          throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
        }
        env.store.set(k, String(v));
      },
      removeItem: (k: string) => {
        env.store.delete(k);
      },
      clear: () => {
        env.store.clear();
      },
    };

    assert.equal(isSfxMuted(), false);

    setSfxMuted(true);
    assert.equal(env.store.get("jg-sfx-muted"), undefined);
    assert.equal(isSfxMuted(), true);
    assert.deepEqual(env.dispatchedEvents, ["jg-sfx-change"]);

    const beforeMuted = env.oscillatorsCreated;
    playSfx("tap");
    assert.equal(env.oscillatorsCreated, beforeMuted);

    // Toggle true -> false -> true must alternate cleanly instead of snapping back
    assert.equal(toggleSfxMuted(), false);
    assert.equal(isSfxMuted(), false);
    playSfx("tap");
    assert.ok(env.oscillatorsCreated > beforeMuted);

    assert.equal(toggleSfxMuted(), true);
    assert.equal(isSfxMuted(), true);

    // Once quota clears and a write succeeds, storage becomes authoritative again
    quotaFull = false;
    setSfxMuted(false);
    assert.equal(env.store.get("jg-sfx-muted"), "0");
    assert.equal(isSfxMuted(), false);

    env.store.set("jg-sfx-muted", "1");
    assert.equal(isSfxMuted(), true);
  });
});
