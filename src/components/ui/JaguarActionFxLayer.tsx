"use client";

import { useEffect, useState } from "react";
import {
  ACTION_FX_SRC,
  subscribeActionFx,
  type JaguarActionFxDetail,
  type JaguarActionFxPreset,
} from "@/lib/jaguar-action-fx";

type Burst = JaguarActionFxDetail & { id: number };

/**
 * Global one-shot FX layer. Mount once in staff / shop shells.
 * Menu can change freely — only action keys in ACTION_KEY_FX matter.
 */
export function JaguarActionFxLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    return subscribeActionFx((detail) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setBursts((prev) => [...prev.slice(-4), { ...detail, id }]);
      const ms = detail.durationMs ?? 480;
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, ms);
    });
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
      {bursts.map((b) => (
        <BurstImg key={b.id} preset={b.preset} x={b.x} y={b.y} durationMs={b.durationMs} />
      ))}
    </div>
  );
}

function BurstImg({
  preset,
  x,
  y,
  durationMs = 480,
}: {
  preset: JaguarActionFxPreset;
  x?: number;
  y?: number;
  durationMs?: number;
}) {
  const src = ACTION_FX_SRC[preset];
  const left = x != null ? x : undefined;
  const top = y != null ? y : undefined;
  const centered = x == null || y == null;

  return (
    <img
      src={src}
      alt=""
      className={
        centered
          ? "jg-action-fx-burst absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 object-contain"
          : "jg-action-fx-burst absolute h-36 w-36 -translate-x-1/2 -translate-y-1/2 object-contain"
      }
      style={
        centered
          ? { animationDuration: `${durationMs}ms` }
          : { left, top, animationDuration: `${durationMs}ms` }
      }
      decoding="async"
    />
  );
}

export default JaguarActionFxLayer;
