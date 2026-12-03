/**
 * JAGUAR SPK — Official 5-Pose Mascot Animation Spec (Lottie / Rive / After Effects Ready)
 * Maps directly to /brand/mascot/pose-*.webp & Floating Mascot avatar.
 */
export const JAGUAR_MASCOT_ANIMATION_SPEC = {
  brand: "JAGUAR SPK",
  fps: 60,
  floatingAvatar: "/brand/mascot/floating-avatar.webp",
  states: {
    idle: {
      asset: "/brand/mascot/pose-idle.webp",
      loopMs: 3000,
      blinkEveryMs: [4000, 5000],
      keyframes: {
        tailSwingDeg: [-4, 4],
        chestBreatheScaleY: [1.0, 1.018],
        bottleHandBobPx: [0, -3],
      },
      prompt:
        "Idle loop (3.0s seamless): tail sways gently left-right (-4° to +4°), subtle chest breathing (scaleY 1.0 -> 1.018), hand holding iced JAGUAR SPK kratom bottle bobs 3px, natural eye blink every 4–5s.",
    },
    celebrate: {
      asset: "/brand/mascot/pose-celebrate.webp",
      durationMs: 1200,
      returnTo: "idle",
      keyframes: {
        jumpTranslateYPx: [0, -14, 0],
        armsRaiseScale: [0.96, 1.08, 1.0],
        winkEye: "left",
        particles: ["#4ade80", "#facc15", "#fef08a"],
      },
      prompt:
        "Celebrate burst (1.2s one-shot -> return to Idle): fast raise both arms, single upbeat hop (-14px Y), iced bottle emits emerald-and-gold sparkle particles, wide fang grin + one-eye wink, ease-out back to Idle at 1.2s.",
    },
    confused: {
      asset: "/brand/mascot/pose-confused.webp",
      loopMs: 2800,
      keyframes: {
        headTiltDeg: [-6, -2],
        scratchHandBobPx: [0, -2],
        questionMarkFloatPx: [0, -8],
      },
      prompt:
        "Confused loop (2.8s): head tilts to one side (-6°), right paw scratches back of head, left paw open & empty (no bottle), raised brow + slightly widened eyes, soft glowing '?' floating above head.",
    },
    pointing: {
      asset: "/brand/mascot/pose-pointing.webp",
      loopMs: 2600,
      keyframes: {
        leanForwardScale: [1.0, 1.03],
        fingerGlowColor: "rgba(74, 222, 128, 0.75)",
        bottleRhythmBobPx: [0, -4],
      },
      prompt:
        "Pointing loop (2.6s): pointing arm extends toward viewer with soft neon-emerald glow on index finger, torso leans slightly forward with confident grin, iced bottle in other paw bobs to the beat.",
    },
    chill: {
      asset: "/brand/mascot/pose-chill.webp",
      loopMs: 5200,
      activeHoursBangkok: "22:00-05:00",
      keyframes: {
        tailSlowSwingDeg: [-2.5, 2.5],
        shoulderRelaxPx: [0, 2],
        neonAuraColor: "rgba(34, 197, 94, 0.38)",
      },
      prompt:
        "Chill Late-Night loop (5.2s): sunglasses pushed up on forehead showing relaxed green eyes, dropped relaxed shoulders, ultra-slow tail sway, soft ambient emerald neon aura around silhouette.",
    },
  },
} as const;
