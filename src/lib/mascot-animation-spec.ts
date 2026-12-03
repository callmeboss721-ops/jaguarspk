/**
 * JAGUAR SPK — Exact 30fps Animation Timing & Rive State Machine Spec
 * Calibrated frame-for-frame to the official Animation Timing Details table.
 */
export const JAGUAR_MASCOT_ANIMATION_SPEC = {
  brand: "JAGUAR SPK",
  fps: 30,
  easings: {
    easeInOutSine: [0.37, 0, 0.63, 1],
    easeOutBack: [0.34, 1.56, 0.64, 1],
    easeOut: [0, 0, 0.2, 1],
    easeInOut: [0.42, 0, 0.58, 1],
  },
  floatingAvatar: "/brand/mascot/floating-avatar.webp",
  riveStateMachine: {
    name: "JaguarSPK_StateMachine",
    inputs: [
      { name: "trigCelebrate", type: "Trigger" },
      { name: "trigPointing", type: "Trigger" },
      { name: "isConfused", type: "Boolean", default: false },
      { name: "isLateNight", type: "Boolean", default: false },
    ],
    transitions: [
      { from: "Entry", to: "Idle", condition: "isLateNight == false" },
      { from: "Entry", to: "Chill", condition: "isLateNight == true" },
      { from: "Any", to: "Celebrate", condition: "trigCelebrate", exitTimeSec: 1.35, returnTo: "IdleOrChill" },
      { from: "Any", to: "Pointing", condition: "trigPointing", exitTimeSec: 1.1, returnTo: "IdleOrChill" },
      { from: "Any", to: "Confused", condition: "isConfused == true", durationSec: 1.6, holdAfter: true },
      { from: "Confused", to: "IdleOrChill", condition: "isConfused == false", blendSec: 0.4 },
    ],
  },
  states: {
    idle: {
      asset: "/brand/mascot/pose-idle.webp",
      mode: "loop",
      durationSec: 3.0,
      frames: 90,
      easing: "easeInOutSine",
      segments: {
        tailSwingRightSec: [0.0, 1.5],
        tailSwingLeftSec: [1.5, 3.0],
        chestScaleY: [1.0, 1.03, 1.0],
        blinkIntervalSec: [4.2, 4.8],
        blinkCloseSec: 0.12,
        bottleHandBobPx: [2, 3],
      },
    },
    celebrate: {
      asset: "/brand/mascot/pose-celebrate.webp",
      mode: "oneshot",
      durationSec: 1.35,
      frames: 41,
      segments: {
        anticipation: { rangeSec: [0.0, 0.18], scaleY: 0.96, easing: "easeOut" },
        jumpAndRaise: { rangeSec: [0.18, 0.45], peakSec: 0.38, easing: "easeOutBack" },
        holdCelebrate: { rangeSec: [0.45, 0.75] },
        returnToIdle: { rangeSec: [0.75, 1.35], easing: "easeInOut" },
        sparkles: { startSec: 0.35, durationSec: 0.6, endSec: 0.95 },
      },
    },
    confused: {
      asset: "/brand/mascot/pose-confused.webp",
      mode: "oneshot_hold",
      durationSec: 1.6,
      frames: 48,
      segments: {
        headTilt: { rangeSec: [0.0, 0.25], rotateDeg: 9 },
        scratchHead: { rangeSec: [0.2, 0.55] },
        holdFingerTap: { rangeSec: [0.55, 1.2] },
        optionalReturn: { rangeSec: [1.2, 1.6] },
        questionMark: { startSec: 0.4, fadeOut: true },
      },
    },
    pointing: {
      asset: "/brand/mascot/pose-pointing.webp",
      mode: "oneshot",
      durationSec: 1.1,
      frames: 33,
      segments: {
        anticipationLeanBack: { rangeSec: [0.0, 0.15] },
        armExtendOvershoot: { rangeSec: [0.15, 0.45], easing: "easeOutBack" },
        holdPoint: { rangeSec: [0.45, 0.85] },
        returnToRest: { rangeSec: [0.85, 1.1] },
        fingerGlow: { fadeInSec: 0.3, peakSec: 0.5, fadeOutSec: 0.9 },
      },
    },
    chill: {
      asset: "/brand/mascot/pose-chill.webp",
      mode: "loop",
      durationSec: 4.5,
      frames: 135,
      activeHoursBangkok: "22:00-05:00",
      easing: "easeInOutSine",
      segments: {
        tailSlowSwingSec: 4.5,
        breatheScale: [1.0, 1.02, 1.0],
        blinkIntervalSec: [5.0, 6.0],
        blinkCloseSec: 0.18,
        neonGlowOpacity: [0.6, 0.85, 0.6],
      },
    },
  },
} as const;
