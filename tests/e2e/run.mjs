#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { SkipTestError } from "./lib/assertions.mjs";
import { createBrowserManager } from "./lib/browser.mjs";
import {
  CliUsageError,
  formatUsage,
  parseCliArgs,
  verifyChromeExecutable,
} from "./lib/config.mjs";
import { PreflightError, preflightTarget } from "./lib/helpers.mjs";
import { tier1Tests } from "./tiers/tier1-features.mjs";
import { tier2Tests } from "./tiers/tier2-boundaries.mjs";
import { tier3Tests } from "./tiers/tier3-combinations.mjs";
import { tier4Tests } from "./tiers/tier4-scenarios.mjs";
import { tier5Tests } from "./tiers/tier5-adversarial.mjs";

const ALL_TIERS = {
  1: tier1Tests,
  2: tier2Tests,
  3: tier3Tests,
  4: tier4Tests,
  5: tier5Tests,
};

function selectTests(tier, filter) {
  let list =
    tier === "all"
      ? [...tier1Tests, ...tier2Tests, ...tier3Tests, ...tier4Tests]
      : [...(ALL_TIERS[Number(tier)] || [])];

  if (filter) {
    let matcher;
    try {
      const re = new RegExp(filter, "i");
      matcher = (t) => re.test(t.id) || re.test(t.name);
    } catch {
      const needle = filter.toLowerCase();
      matcher = (t) =>
        t.id.toLowerCase().includes(needle) ||
        t.name.toLowerCase().includes(needle);
    }
    list = list.filter(matcher);
    if (list.length === 0) {
      throw new CliUsageError(
        `--filter="${filter}" matched 0 tests in --tier=${tier}.`,
      );
    }
  }
  return list;
}

function buildTierBreakdown(results) {
  const breakdown = {};
  for (const t of [1, 2, 3, 4, 5]) {
    const items = results.filter((r) => r.tier === t);
    if (items.length === 0) continue;
    breakdown[`tier${t}`] = {
      total: items.length,
      passed: items.filter((r) => r.status === "PASS").length,
      failed: items.filter((r) => r.status === "FAIL").length,
      skipped: items.filter((r) => r.status === "SKIP").length,
    };
  }
  return breakdown;
}

function printHumanSummary(report) {
  console.log("");
  console.log("================================================================");
  console.log(
    ` JAGUAR SPK E2E SUMMARY  [mode=${report.mode} | tier=${report.tier}${
      report.dryRun ? " | DRY-RUN" : ""
    }${report.strict ? " | STRICT" : ""}]`,
  );
  console.log("================================================================");
  console.log(` Storefront : ${report.targets.storefrontUrl}`);
  console.log(` Backoffice : ${report.targets.backofficeUrl}`);
  console.log(` Mutations  : ${report.allowMutations ? "ALLOWED" : "READ-ONLY (non-destructive)"}`);
  console.log(` Chrome     : ${report.chromePath}`);
  console.log(` Screenshots: ${report.noScreenshots ? "disabled" : report.screenshotDir}`);
  console.log("----------------------------------------------------------------");

  for (const r of report.results) {
    const badge =
      r.status === "PASS"
        ? "PASS"
        : r.status === "SKIP"
          ? "SKIP"
          : r.status === "DRY"
            ? "PLAN"
            : "FAIL";
    const dur = typeof r.durationMs === "number" ? ` (${r.durationMs}ms)` : "";
    console.log(` [${badge}] ${r.id} (T${r.tier}) ${r.name}${dur}`);
    if (r.status === "FAIL" && r.error) {
      console.log(`        ↳ ${r.error}`);
    } else if (r.status === "SKIP" && r.reason) {
      console.log(`        ↳ ${r.reason}`);
    }
  }

  console.log("----------------------------------------------------------------");
  if (report.dryRun) {
    console.log(` Planned tests: ${report.summary.total}`);
  } else {
    console.log(
      ` Totals: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.skipped} skipped / ${report.summary.total} total (${report.durationMs}ms)`,
    );
    console.log(
      ` Telemetry: chromiumCrashRetries=${report.telemetry.chromiumCrashRetries}, invalidPinAttemptsUsed=${report.telemetry.invalidPinAttemptsUsed}/1`,
    );
  }
  console.log("================================================================");
}

async function main() {
  const startedAt = Date.now();
  let config;
  try {
    config = parseCliArgs(process.argv.slice(2), process.env);
  } catch (err) {
    if (err instanceof CliUsageError) {
      console.error(`CLI Error: ${err.message}\n`);
      console.error(formatUsage());
      process.exit(2);
    }
    throw err;
  }

  if (config.help) {
    console.log(formatUsage());
    process.exit(0);
  }

  let tests;
  try {
    tests = selectTests(config.tier, config.filter);
  } catch (err) {
    if (err instanceof CliUsageError) {
      console.error(`CLI Error: ${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  // Dry-run: enumerate planned tests cleanly with exit code 0
  if (config.dryRun) {
    const dryReport = {
      ok: true,
      dryRun: true,
      mode: config.mode,
      tier: config.tier,
      strict: config.strict,
      filter: config.filter || null,
      allowMutations: config.allowMutations,
      noScreenshots: config.noScreenshots,
      chromePath: config.chromePath,
      screenshotDir: config.screenshotDir,
      targets: {
        storefrontUrl: config.storefrontUrl,
        backofficeUrl: config.backofficeUrl,
      },
      summary: {
        total: tests.length,
        passed: 0,
        failed: 0,
        skipped: 0,
        byTier: {
          tier1: tests.filter((t) => t.tier === 1).length,
          tier2: tests.filter((t) => t.tier === 2).length,
          tier3: tests.filter((t) => t.tier === 3).length,
          tier4: tests.filter((t) => t.tier === 4).length,
          ...(tests.some((t) => t.tier === 5)
            ? { tier5: tests.filter((t) => t.tier === 5).length }
            : {}),
        },
      },
      results: tests.map((t) => ({
        id: t.id,
        tier: t.tier,
        name: t.name,
        features: t.features,
        mutates: Boolean(t.mutates),
        auth: t.auth,
        status: "DRY",
      })),
    };

    if (config.json) {
      console.log(JSON.stringify(dryReport, null, 2));
    } else {
      printHumanSummary(dryReport);
    }
    process.exit(0);
  }

  // Live / Local execution preflight
  try {
    verifyChromeExecutable(config.chromePath);
  } catch (err) {
    console.error(`Configuration Error: ${err.message}`);
    process.exit(2);
  }

  let preflight;
  try {
    preflight = await preflightTarget(config);
  } catch (err) {
    if (err instanceof PreflightError) {
      console.error(`Preflight Error: ${err.message}`);
      process.exit(2);
    }
    throw err;
  }

  const browserManager = createBrowserManager(config);
  const runCtx = {
    config,
    preflight,
    browserManager,
    state: {
      invalidPinAttemptsUsed: 0,
    },
    stats: {
      chromiumCrashRetries: 0,
    },
  };

  const results = [];
  try {
    for (const testCase of tests) {
      const t0 = Date.now();
      if (!config.json) {
        console.log(`Running ${testCase.id} (T${testCase.tier}): ${testCase.name} ...`);
      }
      try {
        await testCase.run(runCtx);
        results.push({
          id: testCase.id,
          tier: testCase.tier,
          name: testCase.name,
          features: testCase.features,
          mutates: Boolean(testCase.mutates),
          auth: testCase.auth,
          status: "PASS",
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        if (err instanceof SkipTestError) {
          results.push({
            id: testCase.id,
            tier: testCase.tier,
            name: testCase.name,
            features: testCase.features,
            mutates: Boolean(testCase.mutates),
            auth: testCase.auth,
            status: "SKIP",
            reason: err.message,
            durationMs: Date.now() - t0,
          });
        } else {
          results.push({
            id: testCase.id,
            tier: testCase.tier,
            name: testCase.name,
            features: testCase.features,
            mutates: Boolean(testCase.mutates),
            auth: testCase.auth,
            status: "FAIL",
            error: String(err?.message || err),
            details: err?.details ?? undefined,
            durationMs: Date.now() - t0,
          });
        }
      }
    }
  } finally {
    await browserManager.close();
  }

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const skipped = results.filter((r) => r.status === "SKIP").length;
  const ok = failed === 0 && (!config.strict || skipped === 0);

  const report = {
    ok,
    dryRun: false,
    timestamp: new Date().toISOString(),
    mode: config.mode,
    tier: config.tier,
    strict: config.strict,
    filter: config.filter || null,
    allowMutations: config.allowMutations,
    noScreenshots: config.noScreenshots,
    chromePath: config.chromePath,
    screenshotDir: config.screenshotDir,
    targets: {
      storefrontUrl: config.storefrontUrl,
      backofficeUrl: config.backofficeUrl,
    },
    preflight: {
      storefrontStatus: preflight.storefrontStatus,
      staffPinConfigured: Boolean(preflight.staffPinInfo?.configured),
      previewPinExposed: Boolean(preflight.staffPinInfo?.previewPin),
    },
    telemetry: {
      chromiumCrashRetries: runCtx.stats.chromiumCrashRetries,
      invalidPinAttemptsUsed: runCtx.state.invalidPinAttemptsUsed,
    },
    durationMs: Date.now() - startedAt,
    summary: {
      total: results.length,
      passed,
      failed,
      skipped,
      byTier: buildTierBreakdown(results),
    },
    results,
  };

  // Persist last structured report inside gitignored screenshots/e2e/
  try {
    const reportDir = path.join(config.repoRoot, "screenshots", "e2e");
    fs.mkdirSync(reportDir, { recursive: true });
    fs.writeFileSync(
      path.join(reportDir, "last-report.json"),
      JSON.stringify(report, null, 2),
      "utf8",
    );
  } catch {
    // non-fatal report write
  }

  if (config.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanSummary(report);
  }

  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(`Fatal E2E Runner Error: ${err?.stack || err}`);
  process.exit(2);
});
