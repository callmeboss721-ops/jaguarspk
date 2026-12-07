import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import {
  AssertionFailure,
  SkipTestError,
  assertCleanRuntime,
} from "./assertions.mjs";
import { VIEWPORTS, verifyChromeExecutable } from "./config.mjs";

/**
 * Verified Chromium flags for headless Chrome in this Linux sandbox.
 * Note: --in-process-gpu and --single-process crash on launch and MUST NOT be used.
 */
export const CHROME_SANDBOX_ARGS = Object.freeze([
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu-compositing",
  "--disable-gpu-rasterization",
  "--disable-accelerated-2d-canvas",
]);

export const CHROMIUM_CRASH_RE =
  /Page crashed|Target crashed|Target page, context or browser has been closed|Session closed|Browser has been closed/i;

let cpuAffinityApplied = false;

/**
 * On Linux multi-vCPU hosts using the `tsc` clocksource, cross-vCPU monotonic clock skew
 * triggers Chromium TimeTicks SIGTRAP crashes in renderer and NetworkService processes.
 * Pinning this runner process to CPU 0 (inherited by all spawned Chrome child processes)
 * eliminates cross-core TSC skew while leaving other vCPUs free for the Vite dev server.
 * Opt-out via E2E_PIN_CPU=0.
 */
function ensureSingleCpuAffinityOnLinux() {
  if (cpuAffinityApplied) return;
  cpuAffinityApplied = true;
  if (process.platform !== "linux" || process.env.E2E_PIN_CPU === "0") return;
  if ((os.cpus()?.length || 0) <= 1) return;
  try {
    const cs = fs
      .readFileSync(
        "/sys/devices/system/clocksource/clocksource0/current_clocksource",
        "utf8",
      )
      .trim();
    if (cs && cs !== "tsc") return;
  } catch {
    // Proceed with best-effort taskset if sysfs clocksource is unreadable
  }
  try {
    execFileSync("taskset", ["-cp", "0", String(process.pid)], {
      stdio: "ignore",
      timeout: 2000,
    });
  } catch {
    // Non-fatal on environments without util-linux taskset
  }
}

export function isChromiumCrashError(err) {
  if (!err) return false;
  if (err instanceof AssertionFailure || err instanceof SkipTestError) {
    return false;
  }
  return CHROMIUM_CRASH_RE.test(String(err.message || err));
}

/**
 * Injected via page.addInitScript to observe real Web Audio API oscillator synthesis
 * without modifying any application source code.
 */
function audioTrackerInitScript() {
  const log = {
    contexts: 0,
    resumes: 0,
    oscStarts: [],
  };
  window.__E2E_AUDIO_LOG__ = log;

  const wrapAudioCtor = (Orig) => {
    if (!Orig || Orig.__e2eWrapped) return Orig;
    class TrackedAudioContext extends Orig {
      constructor(...args) {
        super(...args);
        log.contexts += 1;
      }
      resume(...args) {
        log.resumes += 1;
        return super.resume(...args);
      }
      createOscillator(...args) {
        const osc = super.createOscillator(...args);
        const origStart = osc.start.bind(osc);
        osc.start = (...startArgs) => {
          log.oscStarts.push({
            t: Date.now(),
            type: osc.type,
            freq: osc.frequency?.value ?? null,
          });
          return origStart(...startArgs);
        };
        return osc;
      }
    }
    TrackedAudioContext.__e2eWrapped = true;
    return TrackedAudioContext;
  };

  if (typeof window.AudioContext === "function") {
    window.AudioContext = wrapAudioCtor(window.AudioContext);
  }
  if (typeof window.webkitAudioContext === "function") {
    window.webkitAudioContext = wrapAudioCtor(window.webkitAudioContext);
  }
}

export function createBrowserManager(config) {
  let browser = null;

  async function launch() {
    verifyChromeExecutable(config.chromePath);
    ensureSingleCpuAffinityOnLinux();
    browser = await chromium.launch({
      executablePath: config.chromePath,
      headless: true,
      args: [...CHROME_SANDBOX_ARGS],
    });
    return browser;
  }

  async function getBrowser() {
    if (browser && browser.isConnected()) {
      return browser;
    }
    if (browser) {
      await browser.close().catch(() => {});
      browser = null;
    }
    return launch();
  }

  async function resetBrowser() {
    if (browser) {
      await browser.close().catch(() => {});
      browser = null;
    }
    return launch();
  }

  async function close() {
    if (browser) {
      await browser.close().catch(() => {});
      browser = null;
    }
  }

  return { getBrowser, resetBrowser, close };
}

/**
 * Navigates cleanly using domcontentloaded (NEVER networkidle, because Vite HMR
 * and live dashboard polling keep long-lived network connections open), then waits
 * for React client hydration to commit before returning.
 */
export async function gotoPage(page, url, { timeout = 30000 } = {}) {
  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout,
  });
  // Wait for React 19 hydration + any initial #staff-gate check or workspace Suspense
  // fallback to settle before returning (prevents local Vite unbundled ESM loads from
  // running clicks/assertions/offline toggles/screenshots mid-hydration or mid-lazy-load).
  try {
    await page.waitForFunction(
      () => {
        if (document.contentType && !/html/i.test(document.contentType)) return true;
        const docHydrated = Object.keys(document).some((k) =>
          k.startsWith("__reactContainer$"),
        );
        if (!docHydrated) return false;
        const body = document.body;
        if (!body) return false;
        let hasFiber = false;
        for (const el of body.querySelectorAll("main, header, div, section, form")) {
          if (Object.keys(el).some((k) => k.startsWith("__reactFiber$"))) {
            hasFiber = true;
            break;
          }
        }
        if (!hasFiber) return false;

        // If #staff-gate is still checking the HttpOnly cookie (no #staff-pin / #staff-off yet), wait.
        const gateEl = document.querySelector("#staff-gate");
        if (gateEl) {
          const pinEl = document.querySelector("#staff-pin");
          const offEl = document.querySelector("#staff-off");
          const unconfigured = (gateEl.innerText || "").includes("ยังไม่ได้ตั้งรหัส PIN");
          if (!pinEl && !offEl && !unconfigured) return false;
        }

        // Wait for lazy-loaded workspace Suspense fallback to resolve.
        if (document.querySelector('[role="status"][aria-busy="true"]')) {
          return false;
        }
        return true;
      },
      { timeout: Math.min(10000, timeout) },
    );
  } catch (err) {
    if (isChromiumCrashError(err)) {
      throw err;
    }
    // Non-fatal fallback for non-React documents (e.g. robots.txt / static XML)
  }
  // Brief settle for mount useEffects (e.g. offline listeners, post-hydration eager icons)
  await page.waitForTimeout(250);
  return response;
}

/**
 * Executes an isolated browser page workflow with:
 * - Console error, pageerror, and HTTP 5xx telemetry collection
 * - Optional Web Audio API init tracker & pre-accepted AgeGate
 * - Automatic 1-retry strictly on Chromium renderer/transport crash (NEVER on assertions/skips)
 */
export async function withPage(runCtx, opts, fn) {
  const {
    viewport = VIEWPORTS.DESKTOP_1440,
    trackAudio = false,
    acceptAge = false,
    grantClipboard = false,
    allowExpectedErrors = false,
    allowConsolePatterns = [],
    allowServer5xx = false,
    label = "page",
  } = opts || {};

  const maxAttempts = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let context = null;
    try {
      const browser =
        attempt === 1
          ? await runCtx.browserManager.getBrowser()
          : await runCtx.browserManager.resetBrowser();

      context = await browser.newContext({
        viewport: viewport.viewport,
        deviceScaleFactor: viewport.deviceScaleFactor,
        hasTouch: viewport.hasTouch,
        isMobile: viewport.isMobile,
        locale: "th-TH",
        timezoneId: "Asia/Bangkok",
      });

      if (grantClipboard) {
        await context
          .grantPermissions(["clipboard-read", "clipboard-write"])
          .catch(() => {});
      }

      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(30000);

      if (trackAudio) {
        await page.addInitScript(audioTrackerInitScript);
      }
      if (acceptAge) {
        await page.addInitScript(() => {
          try {
            window.localStorage.setItem("jaguar-spk-age-ok-v1", "1");
          } catch {
            // ignore storage errors on opaque origins
          }
        });
      }

      const telemetry = {
        pageErrors: [],
        consoleErrors: [],
        server5xx: [],
        attempt,
      };

      page.on("pageerror", (err) => {
        telemetry.pageErrors.push(String(err?.message || err));
      });
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          telemetry.consoleErrors.push(msg.text());
        }
      });
      page.on("response", (res) => {
        if (res.status() >= 500) {
          telemetry.server5xx.push({
            status: res.status(),
            url: res.url(),
          });
        }
      });

      const result = await fn(page, telemetry, context);

      if (!allowExpectedErrors) {
        assertCleanRuntime(telemetry, {
          label,
          allowConsolePatterns,
          allowServer5xx,
        });
      }

      return result;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isChromiumCrashError(err)) {
        runCtx.stats.chromiumCrashRetries += 1;
        continue;
      }
      throw err;
    } finally {
      if (context) {
        await context.close().catch(() => {});
      }
    }
  }

  throw lastError;
}

export async function captureScreenshot(page, config, slug, { fullPage = false } = {}) {
  if (config.noScreenshots) return null;
  const safeSlug = String(slug || "capture")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  fs.mkdirSync(config.screenshotDir, { recursive: true });
  const filePath = path.join(config.screenshotDir, `${safeSlug}.png`);
  // Pass caret: "initial" so Playwright never mutates live <input style="caret-color: transparent">
  await page.screenshot({ path: filePath, fullPage, caret: "initial" });
  return filePath;
}
