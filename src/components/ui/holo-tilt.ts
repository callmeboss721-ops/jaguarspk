import { useCallback, useEffect, useRef, type PointerEventHandler } from "react";

type TiltHandlers<T extends HTMLElement> = {
  onPointerEnter: PointerEventHandler<T>;
  onPointerMove: PointerEventHandler<T>;
  onPointerDown: PointerEventHandler<T>;
  onPointerLeave: PointerEventHandler<T>;
  onPointerUp: PointerEventHandler<T>;
  onPointerCancel: PointerEventHandler<T>;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/**
 * Zero-rerender 60fps 3D tilt + holographic pointer position tracker.
 * Drives `--rx`, `--ry`, `--mx`, `--my`, and `--holo-o` CSS variables on the element.
 */
export function useHoloTilt<T extends HTMLElement>(maxTiltDeg = 8): {
  ref: React.RefObject<T | null>;
  handlers: TiltHandlers<T>;
} {
  const ref = useRef<T | null>(null);
  const rafRef = useRef<number | null>(null);
  const coordsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const scheduleUpdate = useCallback(
    (clientX: number, clientY: number) => {
      if (prefersReducedMotion()) return;
      const el = ref.current;
      if (!el) return;

      coordsRef.current = { x: clientX, y: clientY };
      el.setAttribute("data-tilting", "true");

      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const target = ref.current;
        if (!target) return;

        const rect = target.getBoundingClientRect();
        const width = rect.width || 1;
        const height = rect.height || 1;
        const px = Math.max(0, Math.min(1, (coordsRef.current.x - rect.left) / width));
        const py = Math.max(0, Math.min(1, (coordsRef.current.y - rect.top) / height));

        target.style.setProperty("--rx", `${((0.5 - py) * maxTiltDeg).toFixed(2)}deg`);
        target.style.setProperty("--ry", `${((px - 0.5) * maxTiltDeg).toFixed(2)}deg`);
        target.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        target.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        target.style.setProperty("--holo-o", "1");
      });
    },
    [maxTiltDeg],
  );

  const resetTilt = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = ref.current;
    if (!el) return;
    el.removeAttribute("data-tilting");
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--holo-o", "0");
  }, []);

  const onPointerEnter: PointerEventHandler<T> = useCallback(
    (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      scheduleUpdate(e.clientX, e.clientY);
    },
    [scheduleUpdate],
  );
  const onPointerMove: PointerEventHandler<T> = useCallback(
    (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      scheduleUpdate(e.clientX, e.clientY);
    },
    [scheduleUpdate],
  );
  const onPointerDown: PointerEventHandler<T> = useCallback(
    (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      scheduleUpdate(e.clientX, e.clientY);
    },
    [scheduleUpdate],
  );

  return {
    ref,
    handlers: {
      onPointerEnter,
      onPointerMove,
      onPointerDown,
      onPointerLeave: resetTilt,
      onPointerUp: resetTilt,
      onPointerCancel: resetTilt,
    },
  };
}

/**
 * Fold-aware staggered scroll reveal observer for `[data-reveal]` elements.
 * Elements already above or near the fold reveal immediately so initial paint is never hidden.
 */
export function useScrollReveal(depKey?: string) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (nodes.length === 0) return;

    const reduce = prefersReducedMotion();
    const hasIo = typeof window.IntersectionObserver !== "undefined";
    const foldLimit = window.innerHeight * 0.94;

    if (reduce || !hasIo) {
      for (const el of nodes) {
        el.removeAttribute("data-reveal-pending");
        el.setAttribute("data-revealed", "true");
      }
      return;
    }

    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight * 0.94) {
            const el = entry.target as HTMLElement;
            el.removeAttribute("data-reveal-pending");
            el.setAttribute("data-revealed", "true");
            observer.unobserve(el);
          }
        }
      },
      {
        threshold: 0.08,
        rootMargin: "0px 0px -30px 0px",
      },
    );

    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.top <= foldLimit) {
        el.removeAttribute("data-reveal-pending");
        el.setAttribute("data-revealed", "true");
      } else {
        el.removeAttribute("data-revealed");
        el.setAttribute("data-reveal-pending", "true");
        observer.observe(el);
      }
    }

    return () => observer.disconnect();
  }, [depKey]);
}
