/**
 * Server-only background task runner + ultra-fast short-TTL memory cache.
 *
 * - `runInBackground` uses Vercel's native request-context `waitUntil` hook when
 *   running on Vercel Serverless Functions so HTTP mutations (POS checkout, order
 *   approval, stock receive, customer order placement) return in ~40ms while
 *   Telegram/Messenger GIF rendering & webhook broadcasts finish reliably in the
 *   background. In persistent Node dev/preview processes, tasks complete naturally
 *   on the event loop.
 * - `invalidatePublicCaches` clears short-lived public menu/stock/marketing read
 *   caches immediately whenever staff or customers mutate orders, stock, or menu.
 */

type VercelRequestContext = {
  waitUntil?: (promise: Promise<unknown>) => void;
};

type VercelContextHolder = {
  get?: () => VercelRequestContext | undefined;
};

const VERCEL_CTX_SYMBOL = Symbol.for("@vercel/request-context");

export function runInBackground(label: string, fn: () => Promise<unknown>): void {
  const promise = Promise.resolve()
    .then(fn)
    .catch((err) => {
      console.error(`[bg:${label}]`, err);
    });

  try {
    const holder = (globalThis as unknown as Record<symbol, VercelContextHolder | undefined>)[
      VERCEL_CTX_SYMBOL
    ];
    const ctx = holder?.get?.();
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(promise);
    }
  } catch {
    /* ignore non-Vercel environments; Node event loop continues running `promise` */
  }
}

let publicCacheEpoch = 0;

export function getPublicCacheEpoch(): number {
  return publicCacheEpoch;
}

export function invalidatePublicCaches(): void {
  publicCacheEpoch += 1;
}
