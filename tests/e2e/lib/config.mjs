import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../../..");

export class CliUsageError extends Error {
  constructor(message) {
    super(message);
    this.name = "CliUsageError";
    this.exitCode = 2;
  }
}

export const VIEWPORTS = Object.freeze({
  MOBILE_390: Object.freeze({
    name: "mobile-390x844",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  }),
  MOBILE_360: Object.freeze({
    name: "mobile-360x780",
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  }),
  DESKTOP_1440: Object.freeze({
    name: "desktop-1440x900",
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    hasTouch: false,
    isMobile: false,
  }),
});

export const VALID_TIERS = new Set(["1", "2", "3", "4", "5", "all"]);
export const VALID_MODES = new Set(["local", "live"]);

export const DEFAULT_URLS = Object.freeze({
  local: Object.freeze({
    storefront: "http://127.0.0.1:8080",
    backoffice: "http://127.0.0.1:8080",
  }),
  live: Object.freeze({
    storefront: "https://jaguarspk.vercel.app",
    backoffice: "https://jaguarspk-ops.vercel.app",
  }),
});

export const DEFAULT_CHROME_PATH = "/usr/bin/google-chrome-stable";

function normalizeBaseUrl(raw, label) {
  const trimmed = String(raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) {
    throw new CliUsageError(`${label} must be a non-empty URL.`);
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new CliUsageError(`Invalid ${label} URL: "${trimmed}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CliUsageError(
      `${label} must use http:// or https:// protocol (got "${parsed.protocol}").`,
    );
  }
  return trimmed;
}

export function resolveSafeScreenshotDir(mode, rawDir) {
  const defaultDir = path.join(REPO_ROOT, "screenshots", "e2e", mode);
  const candidate = rawDir ? path.resolve(REPO_ROOT, rawDir) : defaultDir;

  // Hard safety guard: NEVER allow writing QA screenshots to /tmp or outside the workspace.
  const normalized = path.resolve(candidate);
  if (
    normalized === "/tmp" ||
    normalized.startsWith("/tmp/") ||
    normalized.startsWith("/var/tmp/")
  ) {
    throw new CliUsageError(
      `SCREENSHOT_DIR refuses temporary paths ("${normalized}"). Use a path under "${path.join(REPO_ROOT, "screenshots", "e2e")}".`,
    );
  }

  const allowedRoot = path.resolve(REPO_ROOT, "screenshots");
  const rel = path.relative(allowedRoot, normalized);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new CliUsageError(
      `SCREENSHOT_DIR ("${normalized}") must reside inside "${allowedRoot}".`,
    );
  }
  return normalized;
}

export function parseCliArgs(argv = process.argv.slice(2), env = process.env) {
  let tier = "all";
  let mode = (env.TEST_MODE || "local").trim().toLowerCase();
  let dryRun = false;
  let json = false;
  let filter = "";
  let strict = false;
  let noScreenshots = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg === "--no-screenshots") {
      noScreenshots = true;
    } else if (arg.startsWith("--tier=")) {
      tier = arg.slice("--tier=".length).trim().toLowerCase();
    } else if (arg === "--tier") {
      const next = argv[++i];
      if (!next) throw new CliUsageError("Missing value for --tier.");
      tier = next.trim().toLowerCase();
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length).trim().toLowerCase();
    } else if (arg === "--mode") {
      const next = argv[++i];
      if (!next) throw new CliUsageError("Missing value for --mode.");
      mode = next.trim().toLowerCase();
    } else if (arg.startsWith("--filter=")) {
      filter = arg.slice("--filter=".length).trim();
    } else if (arg === "--filter") {
      const next = argv[++i];
      if (!next) throw new CliUsageError("Missing value for --filter.");
      filter = next.trim();
    } else {
      throw new CliUsageError(
        `Unknown argument: "${arg}". Run with --help for valid options.`,
      );
    }
  }

  if (!VALID_TIERS.has(tier)) {
    throw new CliUsageError(
      `Invalid --tier="${tier}". Expected one of: 1, 2, 3, 4, 5, all.`,
    );
  }
  if (!VALID_MODES.has(mode)) {
    throw new CliUsageError(
      `Invalid --mode="${mode}". Expected one of: local, live.`,
    );
  }

  const defaults = DEFAULT_URLS[mode];
  const storefrontUrl = normalizeBaseUrl(
    env.STOREFRONT_URL || defaults.storefront,
    "STOREFRONT_URL",
  );
  const backofficeUrl = normalizeBaseUrl(
    env.BACKOFFICE_URL || defaults.backoffice,
    "BACKOFFICE_URL",
  );

  const staffPin =
    env.STAFF_PIN !== undefined
      ? String(env.STAFF_PIN).trim()
      : mode === "local"
        ? "2468"
        : "";
  const ownerPin =
    env.OWNER_PIN !== undefined ? String(env.OWNER_PIN).trim() : "";

  if (staffPin && !/^\d{4,12}$/.test(staffPin)) {
    throw new CliUsageError(
      `STAFF_PIN must be 4-12 numeric digits (received invalid format).`,
    );
  }
  if (ownerPin && !/^\d{4,12}$/.test(ownerPin)) {
    throw new CliUsageError(
      `OWNER_PIN must be 4-12 numeric digits (received invalid format).`,
    );
  }

  const chromePath = String(env.CHROME_PATH || DEFAULT_CHROME_PATH).trim();
  const allowMutations =
    mode === "local" ? true : env.ALLOW_LIVE_MUTATIONS === "1";
  const screenshotDir = resolveSafeScreenshotDir(mode, env.SCREENSHOT_DIR);

  return {
    tier,
    mode,
    dryRun,
    json,
    filter,
    strict,
    noScreenshots,
    help,
    storefrontUrl,
    backofficeUrl,
    staffPin,
    ownerPin,
    chromePath,
    allowMutations,
    screenshotDir,
    repoRoot: REPO_ROOT,
  };
}

export function verifyChromeExecutable(chromePath) {
  if (!chromePath || !fs.existsSync(chromePath)) {
    throw new CliUsageError(
      `Chrome executable not found at "${chromePath}". Set CHROME_PATH to a valid Chromium/Chrome binary (expected "${DEFAULT_CHROME_PATH}").`,
    );
  }
  let stat;
  try {
    stat = fs.statSync(chromePath);
  } catch (err) {
    throw new CliUsageError(
      `Cannot stat CHROME_PATH "${chromePath}": ${err?.message || err}`,
    );
  }
  if (!stat.isFile()) {
    throw new CliUsageError(
      `CHROME_PATH "${chromePath}" is not a regular file (e.g., directory rejected). Set CHROME_PATH to a valid Chromium/Chrome executable.`,
    );
  }
  try {
    fs.accessSync(chromePath, fs.constants.X_OK);
  } catch {
    throw new CliUsageError(
      `CHROME_PATH "${chromePath}" is not executable. Set CHROME_PATH to an executable Chromium/Chrome binary.`,
    );
  }
}

export function formatUsage() {
  return [
    "JAGUAR SPK Opaque-Box E2E Test Suite (Tiers 1-5)",
    "",
    "Usage:",
    "  node tests/e2e/run.mjs --tier=1|2|3|4|5|all [options]",
    "",
    "Options:",
    "  --tier=1|2|3|4|5|all Tier to run (default: all = Tiers 1-4; 5 = Tier 5 adversarial)",
    "  --mode=local|live    Execution mode (default: TEST_MODE or local)",
    "  --dry-run            List matched tests without launching Chrome or hitting network",
    "  --json               Print structured JSON report to stdout",
    "  --filter=<pattern>   Filter test IDs/names by case-insensitive substring or regex",
    "  --strict             Fail (exit 1) if any matched test is SKIPPED",
    "  --no-screenshots     Disable PNG screenshot capture",
    "  --help, -h           Show this help message",
    "",
    "Environment Variables:",
    "  STOREFRONT_URL       Storefront base URL (local: http://127.0.0.1:8080, live: https://jaguarspk.vercel.app)",
    "  BACKOFFICE_URL       Backoffice base URL (local: http://127.0.0.1:8080, live: https://jaguarspk-ops.vercel.app)",
    "  STAFF_PIN            Backoffice Staff PIN (local default: 2468; live default: unset -> skip auth tests)",
    "  OWNER_PIN            Backoffice Owner PIN (optional; enables owner-gated assertions)",
    "  CHROME_PATH          Chrome binary path (default: /usr/bin/google-chrome-stable)",
    "  TEST_MODE            Default mode if --mode omitted (local | live)",
    "  ALLOW_LIVE_MUTATIONS Set to '1' to permit mutating tests in --mode=live (default: off)",
    "  SCREENSHOT_DIR       Output folder inside <repo>/screenshots/ (refuses /tmp)",
    "",
    "Exit Codes:",
    "  0  All executed tests passed (and 0 skipped if --strict)",
    "  1  One or more tests failed (or skipped under --strict)",
    "  2  CLI usage, configuration, Chrome path, or preflight error",
  ].join("\n");
}
