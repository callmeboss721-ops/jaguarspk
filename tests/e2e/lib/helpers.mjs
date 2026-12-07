import {
  AssertionFailure,
  SkipTestError,
  assert,
  assertEqual,
  assertMatch,
} from "./assertions.mjs";
import { gotoPage, isChromiumCrashError } from "./browser.mjs";

export class PreflightError extends Error {
  constructor(message) {
    super(message);
    this.name = "PreflightError";
    this.exitCode = 2;
  }
}

/**
 * Genuine waiting visibility check (Playwright's locator.isVisible({ timeout })
 * ignores timeout and evaluates immediately; waitFor({ state: "visible" }) genuinely waits).
 */
export async function waitVisible(locator, timeout = 5000) {
  try {
    await locator.waitFor({ state: "visible", timeout });
    return true;
  } catch {
    return false;
  }
}

export async function safeFetch(
  url,
  { method = "GET", headers = {}, body = undefined, timeoutMs = 15000, redirect = "follow" } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      redirect,
      signal: controller.signal,
    });
    const text = method === "HEAD" ? "" : await res.text();
    return {
      ok: res.ok,
      status: res.status,
      url: res.url,
      headers: res.headers,
      text,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithRetry(url, opts, retries = 2) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await safeFetch(url, opts);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

/**
 * Checks Storefront and Backoffice reachability (with >= 12s timeout & 2 retries
 * for cold Vite SSR warmup) and discovers /api/staff-pin state.
 */
export async function preflightTarget(config) {
  let storefrontStatus = null;
  try {
    const sf = await fetchWithRetry(
      `${config.storefrontUrl}/`,
      { timeoutMs: 15000 },
      2,
    );
    storefrontStatus = sf.status;
    if (sf.status >= 500) {
      throw new PreflightError(
        `Storefront ${config.storefrontUrl}/ returned HTTP ${sf.status}.`,
      );
    }
  } catch (err) {
    if (err instanceof PreflightError) throw err;
    throw new PreflightError(
      `Storefront unreachable at ${config.storefrontUrl}/: ${err?.message || err}`,
    );
  }

  let staffPinInfo = null;
  try {
    const pinRes = await fetchWithRetry(
      `${config.backofficeUrl}/api/staff-pin`,
      { timeoutMs: 15000 },
      2,
    );
    if (pinRes.status >= 500) {
      throw new PreflightError(
        `Backoffice ${config.backofficeUrl}/api/staff-pin returned HTTP ${pinRes.status}.`,
      );
    }
    try {
      staffPinInfo = JSON.parse(pinRes.text);
    } catch {
      staffPinInfo = null;
    }
  } catch (err) {
    if (err instanceof PreflightError) throw err;
    throw new PreflightError(
      `Backoffice unreachable at ${config.backofficeUrl}/api/staff-pin: ${err?.message || err}`,
    );
  }

  return {
    storefrontStatus,
    staffPinInfo,
  };
}

/**
 * Enforces non-destructive default in --mode=live unless ALLOW_LIVE_MUTATIONS=1.
 */
export function requireMutationsAllowed(config, reason = "database mutation") {
  if (!config.allowMutations) {
    throw new SkipTestError(
      `Live non-destructive guard: skipped "${reason}" (set ALLOW_LIVE_MUTATIONS=1 to enable live mutations).`,
    );
  }
}

/**
 * Resolves a valid PIN for the requested role ("staff" or "owner") without guessing.
 * Throws SkipTestError ONLY when the required credential is unavailable for this mode/server.
 */
export function resolvePin(runCtx, role = "staff") {
  const { config, preflight } = runCtx;
  if (role === "owner") {
    if (config.ownerPin) return config.ownerPin;
    throw new SkipTestError(
      `OWNER_PIN is not configured for mode="${config.mode}" (set OWNER_PIN to run owner-gated tests).`,
    );
  }

  if (config.staffPin) return config.staffPin;
  if (config.ownerPin) return config.ownerPin;
  if (config.mode === "local" && preflight?.staffPinInfo?.previewPin) {
    return String(preflight.staffPinInfo.previewPin);
  }

  throw new SkipTestError(
    `STAFF_PIN is not provided in mode="${config.mode}" (set STAFF_PIN to run authenticated backoffice tests).`,
  );
}

export function hasPinAvailable(runCtx, role = "staff") {
  try {
    resolvePin(runCtx, role);
    return true;
  } catch {
    return false;
  }
}

const BACKOFFICE_SHELL_SELECTOR = [
  'nav[aria-label="เมนูหลักหลังบ้าน"]',
  "#mobile-bottom-nav",
  "#staff-direct-nav",
  'nav[aria-label="เมนูจัดการร้าน"]',
  ".admin-nav-scroll",
  'a[id^="admin-tab-"]',
  "#pos-register",
  "#staff-pos-panel",
  "#staff-orders-panel",
  "#staff-settings-panel",
  "#staff-stock-panel",
  "#staff-dash-panel",
  "#staff-ledger-panel",
  "#staff-vault-panel",
  "#staff-shift-panel",
  "#staff-member",
].join(", ");

/**
 * Waits until #staff-gate / /staff resolves out of its initial loading spinner into one of:
 * - "locked": #staff-pin keypad/form is visible
 * - "unconfigured": #staff-off is visible OR #staff-gate displays unconfigured PIN warning
 * - "open": neither #staff-gate nor #staff-pin exists and an authenticated backoffice shell is visible
 */
export async function waitForBackofficeGateSettled(page, timeout = 12000) {
  try {
    const handle = await page.waitForFunction(
      (shellSel) => {
        const isVis = (el) => {
          if (!el) return false;
          const st = window.getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            st.display !== "none" &&
            st.visibility !== "hidden" &&
            r.width > 0 &&
            r.height > 0
          );
        };

        const pinEl = document.querySelector("#staff-pin");
        if (isVis(pinEl)) return "locked";

        const offEl = document.querySelector("#staff-off");
        if (isVis(offEl)) return "unconfigured";

        const gateEl = document.querySelector("#staff-gate");
        if (gateEl) {
          const txt = gateEl.innerText || "";
          if (txt.includes("ยังไม่ได้ตั้งรหัส PIN")) return "unconfigured";
          return null;
        }

        const shells = [...document.querySelectorAll(shellSel)];
        if (shells.some(isVis)) return "open";
        return null;
      },
      BACKOFFICE_SHELL_SELECTOR,
      { timeout },
    );
    return await handle.jsonValue();
  } catch (err) {
    if (isChromiumCrashError(err)) {
      throw err;
    }
    const diag = await page
      .evaluate(() => ({
        hasGate: Boolean(document.querySelector("#staff-gate")),
        hasPin: Boolean(document.querySelector("#staff-pin")),
        hasOff: Boolean(document.querySelector("#staff-off")),
        snippet: (document.body?.innerText || "").trim().slice(0, 180),
      }))
      .catch(() => ({}));
    throw new AssertionFailure(
      `[waitForBackofficeGateSettled] Backoffice gate did not settle within ${timeout}ms: ${err?.message || err}`,
      diag,
    );
  }
}

/**
 * Unlocks the backoffice via the genuine #staff-pin UI keypad/keyboard flow
 * and observes the real POST /api/staff-pin response.
 */
export async function unlockBackoffice(
  page,
  runCtx,
  { role = "staff", view = null, routePath = "/staff" } = {},
) {
  const pin = resolvePin(runCtx, role);
  const url = `${runCtx.config.backofficeUrl}${routePath}${
    view ? `?view=${encodeURIComponent(view)}` : ""
  }`;

  await gotoPage(page, url);

  const gateState = await waitForBackofficeGateSettled(page, 12000);
  assert(
    gateState !== "unconfigured",
    `[unlockBackoffice] Backoffice server reports PIN is unconfigured ("ยังไม่ได้ตั้งรหัส PIN") at ${url}.`,
  );

  let grantedRole = null;

  if (gateState === "locked") {
    const pinForm = page.locator("#staff-pin").first();
    await pinForm.waitFor({ state: "visible", timeout: 5000 });

    // Enter PIN through visible keypad buttons (#pin-0..#pin-9) if present, else keyboard
    const hasKeypad = await waitVisible(page.locator("#pin-0"), 3000);

    if (hasKeypad) {
      for (const ch of pin) {
        await page.locator(`#pin-${ch}`).click();
      }
    } else {
      await page.keyboard.type(pin);
    }

    const submitBtn = page
      .locator("#pin-ok")
      .or(page.getByRole("button", { name: /ยืนยัน/ }))
      .first();

    const responsePromise = page
      .waitForResponse(
        (res) =>
          res.url().includes("/api/staff-pin") &&
          res.request().method() === "POST",
        { timeout: 15000 },
      )
      .catch(() => null);

    await submitBtn.click();
    const res = await responsePromise;

    assert(
      Boolean(res),
      `[unlockBackoffice] Expected POST /api/staff-pin request after submitting PIN on ${url}.`,
    );

    const status = res.status();
    let payload = {};
    try {
      payload = await res.json();
    } catch {
      payload = {};
    }

    assert(
      status === 200 && payload?.ok === true,
      `[unlockBackoffice] Backoffice PIN rejected (HTTP ${status}): ${JSON.stringify(payload)}`,
      { status, payload },
    );

    grantedRole =
      payload.role ||
      (typeof payload.token === "string" && payload.token.startsWith("owner.")
        ? "owner"
        : null);

    await page.waitForFunction(
      () =>
        !document.querySelector("#staff-pin") &&
        !document.querySelector("#staff-gate"),
      undefined,
      { timeout: 15000 },
    );
    const settledAfterUnlock = await waitForBackofficeGateSettled(page, 15000);
    assert(
      settledAfterUnlock === "open",
      `[unlockBackoffice] Expected authenticated backoffice shell to mount after PIN unlock on ${url}, got "${settledAfterUnlock}".`,
    );
    await page.waitForTimeout(250);
  } else {
    // Already unlocked in this browser context; read stored role or derive from token prefix
    grantedRole = await page.evaluate(() => {
      try {
        const raw = window.sessionStorage.getItem("jg-staff-token");
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.role) return parsed.role;
        if (typeof parsed?.token === "string") {
          return parsed.token.startsWith("owner.") ? "owner" : "staff";
        }
        return null;
      } catch {
        return null;
      }
    });
  }

  if (role === "owner" && grantedRole !== "owner") {
    throw new AssertionFailure(
      `[unlockBackoffice] Expected OWNER_PIN to grant role="owner", but server returned role="${grantedRole}".`,
    );
  }

  return { role: grantedRole || "staff", pin };
}

/**
 * Logs out of the backoffice through visible UI controls and verifies session cleared.
 */
export async function logoutBackoffice(page) {
  const directLogout = page
    .locator('#staff-logout, button[aria-label="ออกจากระบบ"]')
    .first();

  if (await waitVisible(directLogout, 2500)) {
    await directLogout.click();
  } else {
    const mobileMore = page
      .locator('#mobile-header-more, button[aria-label="เมนูเพิ่มเติม"]')
      .first();
    assert(
      await waitVisible(mobileMore, 3500),
      "[logoutBackoffice] Could not find desktop logout button or mobile more menu.",
    );
    await mobileMore.click();
    const logoutItem = page.getByRole("button", { name: /ออกจากระบบ/ }).first();
    await logoutItem.waitFor({ state: "visible", timeout: 5000 });
    await logoutItem.click();
  }

  await page.locator("#staff-pin").first().waitFor({
    state: "visible",
    timeout: 10000,
  });

  const tokenAfter = await page.evaluate(() =>
    window.sessionStorage.getItem("jg-staff-token"),
  );
  assert(
    tokenAfter === null,
    `[logoutBackoffice] Expected sessionStorage["jg-staff-token"] to be cleared after logout, got: ${tokenAfter}`,
  );
}

/**
 * Safely tests ONE single invalid 4-digit PIN attempt across the entire suite run,
 * protecting production/local staff_pin_failures (MAX_FAILURES=5 / 15m) from lockout.
 */
export async function attemptSingleInvalidPin(page, runCtx) {
  if (runCtx.state.invalidPinAttemptsUsed >= 1) {
    return { skippedDueToBudget: true };
  }

  const forbidden = new Set([
    runCtx.config.staffPin,
    runCtx.config.ownerPin,
    runCtx.preflight?.staffPinInfo?.previewPin || "",
    "2468",
  ]);
  const candidates = ["0000", "9999", "1357", "8642", "3141"];
  const wrongPin = candidates.find((c) => !forbidden.has(c)) || "0001";

  await gotoPage(page, `${runCtx.config.backofficeUrl}/staff`);
  const gateState = await waitForBackofficeGateSettled(page, 12000);
  assertEqual(
    gateState,
    "locked",
    "[attemptSingleInvalidPin] Expected backoffice PIN gate (#staff-pin) to be locked before testing invalid PIN",
  );

  const pinForm = page.locator("#staff-pin").first();
  await pinForm.waitFor({ state: "visible", timeout: 5000 });
  const hasKeypad = await waitVisible(page.locator("#pin-0"), 3000);

  if (hasKeypad) {
    for (const ch of wrongPin) {
      await page.locator(`#pin-${ch}`).click();
    }
  } else {
    await page.keyboard.type(wrongPin);
  }

  const resPromise = page.waitForResponse(
    (res) =>
      res.url().includes("/api/staff-pin") &&
      res.request().method() === "POST",
    { timeout: 15000 },
  );

  runCtx.state.invalidPinAttemptsUsed += 1;

  await page
    .locator("#pin-ok")
    .or(page.getByRole("button", { name: /ยืนยัน/ }))
    .first()
    .click();

  const res = await resPromise;
  const status = res.status();
  assert(
    status === 401,
    `[attemptSingleInvalidPin] Expected HTTP 401 for wrong PIN, got HTTP ${status}.`,
  );

  const alertEl = page.locator('#staff-pin-error, [role="alert"]').first();
  await alertEl.waitFor({ state: "visible", timeout: 5000 });
  const alertText = (await alertEl.innerText()).trim();
  assertMatch(
    alertText,
    /รหัส\s*PIN\s*ไม่ถูกต้อง|ไม่ถูกต้อง/,
    "[attemptSingleInvalidPin] Expected Thai invalid-PIN error alert",
  );
  assert(
    await pinForm.isVisible(),
    "[attemptSingleInvalidPin] Backoffice PIN gate (#staff-pin) must remain locked after wrong PIN.",
  );

  return { skippedDueToBudget: false, status, alertText };
}

/**
 * Accepts the 20+ AgeGate via visible UI button and verifies localStorage persistence.
 */
export async function acceptAgeGate(page) {
  const alreadyAccepted = await page.evaluate(() => {
    try {
      return window.localStorage.getItem("jaguar-spk-age-ok-v1") === "1";
    } catch {
      return false;
    }
  });
  if (alreadyAccepted) return;

  const confirmBtn = page
    .locator("#age-yes")
    .or(page.getByRole("button", { name: /ใช่.*20\+/ }))
    .first();

  if (await waitVisible(confirmBtn, 8000)) {
    await confirmBtn.click();
    await confirmBtn.waitFor({ state: "hidden", timeout: 8000 });
    await page.waitForTimeout(250);
  }

  const stored = await page.evaluate(() =>
    window.localStorage.getItem("jaguar-spk-age-ok-v1"),
  );
  assert(
    stored === "1",
    `[acceptAgeGate] Expected localStorage["jaguar-spk-age-ok-v1"] === "1", got ${JSON.stringify(stored)}`,
  );
}

export async function readAudioLog(page) {
  return page.evaluate(
    () =>
      window.__E2E_AUDIO_LOG__ || { contexts: 0, resumes: 0, oscStarts: [] },
  );
}

export async function readSfxMuted(page) {
  return page.evaluate(() => window.localStorage.getItem("jg-sfx-muted"));
}

/**
 * Clicks the Backoffice header SFX mute toggle (desktop or mobile more popover).
 */
export async function toggleBackofficeMute(page) {
  const desktopBtn = page
    .locator('#owner-sound-toggle, button[aria-label*="เสียง"]')
    .first();
  if (await waitVisible(desktopBtn, 2500)) {
    await desktopBtn.click();
    await page.waitForTimeout(200);
    return;
  }
  const mobileMore = page
    .locator('#mobile-header-more, button[aria-label="เมนูเพิ่มเติม"]')
    .first();
  assert(
    await waitVisible(mobileMore, 3500),
    "[toggleBackofficeMute] Could not find Backoffice mute toggle button.",
  );
  await mobileMore.click();
  const muteItem = page
    .getByRole("button", { name: /ปิดเสียง|เปิดเสียง|เสียง/ })
    .first();
  await muteItem.waitFor({ state: "visible", timeout: 5000 });
  await muteItem.click();
  await page.waitForTimeout(200);
}

/**
 * Resolves the enclosing feature card/section around a MedallionSectionHeader heading.
 * Walks nearest-first within #staff-dash-panel / <main> (never escaping to page shells),
 * skips MedallionSectionHeader's depth-3 root <div> even when `actions` has 3–7+ buttons,
 * and supports both semantic <section>/<article> and plain .fy-card <div> containers.
 */
export function findSectionContainer(headingLocator) {
  return headingLocator
    .locator(
      "xpath=ancestor::*[" +
        "not(@id='staff-dash-panel') and not(.//*[@id='staff-dash-panel'])" +
        " and not(@id='root') and not(.//*[@id='root'])" +
        " and not(self::main) and not(.//main)" +
        " and count(.//button | .//*[@role='tab'] | .//*[@role='radio']) >= 3" +
        " and (" +
          "self::section or self::article" +
          " or (" +
            "self::div" +
            " and not(count(./div) <= 2 and ./div[1]/div/img and count(.//p | .//h2 | .//h3 | .//h4 | .//table | .//ul | .//article | .//*[@role='grid'] | .//*[@data-heatmap-cell] | .//*[@data-radar-card]) <= 2)" +
            " and (" +
              "(position() >= 4 and count(./*) >= 2)" +
              " or count(.//p | .//h2 | .//h3 | .//h4 | .//table | .//ul | .//article | .//*[@role='grid'] | .//*[@data-heatmap-cell] | .//*[@data-radar-card]) >= 3" +
            ")" +
          ")" +
        ")" +
      "][1]",
    )
    .first();
}

/**
 * Matches an interactive button, tab, or radio control by accessible name inside `scope`.
 */
export function findControl(scope, nameRe) {
  return scope
    .getByRole("button", { name: nameRe })
    .or(scope.getByRole("tab", { name: nameRe }))
    .or(scope.getByRole("radio", { name: nameRe }))
    .first();
}

/**
 * Matches consolidated workspace sub-tabs regardless of ARIA pattern (role="tab" or button[aria-pressed]).
 */
export function findSubTab(page, nameRe) {
  return page
    .locator('[role="tablist"] button, [role="tab"], button[aria-pressed]')
    .filter({ hasText: nameRe })
    .first();
}

/**
 * Matches the currently active consolidated workspace sub-tab.
 */
export function findActiveSubTab(page, nameRe) {
  return page
    .locator(
      '[role="tab"][aria-selected="true"], button[aria-pressed="true"], [role="tablist"] [aria-current="page"]',
    )
    .filter({ hasText: nameRe })
    .first();
}

/**
 * Extracts pagination status ("หน้า X / Y"), rendered member row summaries, and clean
 * primary member names from the 10/page Member Directory & Stamp Console (M3).
 */
export async function inspectMemberPagination(page) {
  return page.evaluate(() => {
    const bodyText = document.body?.innerText || "";
    const pageMatch = bodyText.match(/หน้า\s*(\d+)\s*\/\s*(\d+)/);
    const totalMatch =
      bodyText.match(/ทั้งหมด\s*(\d+)\s*คน/) ||
      bodyText.match(/(\d+)\s*สมาชิก/) ||
      bodyText.match(/(\d+)\s*รายการ/);

    // Locate member rows via semantic attributes or table rows / cards inside member console
    const explicitRows = [
      ...document.querySelectorAll(
        "[data-member-row], [data-testid='member-row'], [data-member-id]",
      ),
    ].filter((el) => {
      const st = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return st.display !== "none" && r.width > 0 && r.height > 0;
    });

    let rows = explicitRows;
    if (rows.length === 0) {
      const tableRows = [...document.querySelectorAll("table tbody tr")].filter(
        (tr) => {
          const st = window.getComputedStyle(tr);
          const text = (tr.innerText || "").trim();
          return (
            st.display !== "none" &&
            text.length > 0 &&
            !/ไม่พบสมาชิก|ยังไม่มีสมาชิก/.test(text)
          );
        },
      );
      if (tableRows.length > 0) {
        rows = tableRows;
      }
    }

    if (rows.length === 0) {
      // Fallback: cards containing stamp fraction (X/10) and member actions inside main area
      const candidates = [
        ...document.querySelectorAll("main li, main article, [role='listitem']"),
      ].filter((el) => {
        const st = window.getComputedStyle(el);
        const text = (el.innerText || "").trim();
        return (
          st.display !== "none" &&
          /\d+\s*\/\s*10/.test(text) &&
          text.length < 400
        );
      });
      rows = candidates;
    }

    const rowSummaries = rows.map((el) =>
      (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120),
    );

    const staticLabelNoise =
      /\b(?:VIP|PIN|QR|SPK)\b|แต้ม|ปั๊ม|แก้ไข|พร้อมแลก|กระท่อม|กัญชา|ตอกบัตร|\d+\s*\/\s*10|0\d{2}[-\s]?\d{3}[-\s]?\d{4}/gi;
    const primaryNames = [];
    for (const el of rows) {
      const nameNode = el.querySelector(
        "[data-member-name], h3, h4, strong, b, td:first-child",
      );
      const raw = (
        nameNode?.innerText ||
        (el.innerText || "").split("\n")[0] ||
        ""
      )
        .replace(staticLabelNoise, " ")
        .replace(/[^\u0E00-\u0E7FA-Za-z0-9\s_-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (raw.length >= 2) {
        primaryNames.push(raw);
      }
    }

    return {
      hasPageIndicator: Boolean(pageMatch),
      currentPage: pageMatch ? Number(pageMatch[1]) : null,
      totalPages: pageMatch ? Number(pageMatch[2]) : null,
      reportedTotal: totalMatch ? Number(totalMatch[1]) : null,
      rowCount: rows.length,
      rowSummaries,
      primaryNames,
    };
  });
}

/**
 * Waits for async member pagination indicator ("หน้า X / Y") to load and optionally settle
 * on an expected page number or changed first-row summary before returning inspectMemberPagination().
 */
export async function waitForMemberPagination(
  page,
  { expectedPage = null, expectChangedFrom = null, timeout = 10000 } = {},
) {
  await page
    .waitForFunction(
      ({ expPage, prevFirst }) => {
        const bodyText = document.body?.innerText || "";
        const m = bodyText.match(/หน้า\s*(\d+)\s*\/\s*(\d+)/);
        if (!m) return false;
        const cur = Number(m[1]);
        if (expPage !== null && cur !== expPage) return false;
        if (prevFirst !== null) {
          const rows = [
            ...document.querySelectorAll(
              "[data-member-row], [data-testid='member-row'], [data-member-id], table tbody tr",
            ),
          ].filter((el) => {
            const st = window.getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return st.display !== "none" && r.width > 0 && r.height > 0;
          });
          const firstSummary = rows[0]
            ? (rows[0].innerText || "").replace(/\s+/g, " ").trim().slice(0, 120)
            : "";
          if (firstSummary === prevFirst) return false;
        }
        return true;
      },
      { expPage: expectedPage, prevFirst: expectChangedFrom },
      { timeout },
    )
    .catch(() => {});

  return inspectMemberPagination(page);
}

/**
 * Resolves the exact stamp-punch container for a target member (never blindly clicking page-wide .first()).
 */
export async function findMemberStampScope(
  page,
  memberNick = null,
  { preferKind = "kratom" } = {},
) {
  const detailPanel = page
    .locator("#staff-member, [data-member-detail]")
    .first();
  const detailVisible = await waitVisible(detailPanel, 1500);

  if (detailVisible) {
    let matchesNick = true;
    if (memberNick) {
      const detailText = await detailPanel.innerText().catch(() => "");
      matchesNick = detailText.includes(memberNick);
    }
    if (matchesNick) {
      if (preferKind === "kratom") {
        const kratomInDetail = detailPanel
          .locator('#panel-kratom, [data-stamp-kind="kratom"]')
          .first();
        if (await waitVisible(kratomInDetail, 800)) {
          return kratomInDetail;
        }
      }
      return detailPanel;
    }
  }

  if (preferKind === "kratom") {
    const standaloneKratom = page.locator("#panel-kratom").first();
    if (await waitVisible(standaloneKratom, 1200)) {
      if (!memberNick) return standaloneKratom;
      const bodyText = await page.locator("main, body").first().innerText().catch(() => "");
      if (bodyText.includes(memberNick)) return standaloneKratom;
    }
  }

  if (memberNick) {
    const memberRow = page
      .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
      .filter({ hasText: memberNick })
      .first();
    if (await waitVisible(memberRow, 3000)) {
      return memberRow;
    }
  }

  throw new AssertionFailure(
    `[findMemberStampScope] Could not locate scoped stamp container for member "${memberNick || "(active)"}" (preferKind=${preferKind}).`,
  );
}

/**
 * Reads the current POS list total from #pos-actual-total (inputValue or placeholder) or #pos-total.
 */
export async function readPosListTotal(page) {
  const actualInput = page.locator("#pos-actual-total").first();
  let val = NaN;

  if (await waitVisible(actualInput, 3000)) {
    const rawVal = (await actualInput.inputValue().catch(() => "")).trim();
    if (rawVal) {
      val = Number(rawVal.replace(/[^\d.]/g, ""));
    }
    if (!Number.isFinite(val) || val <= 0) {
      const placeholder = (
        (await actualInput.getAttribute("placeholder").catch(() => "")) || ""
      ).trim();
      if (placeholder) {
        val = Number(placeholder.replace(/[^\d.]/g, ""));
      }
    }
  }

  if (!Number.isFinite(val) || val <= 0) {
    const posTotalEl = page.locator("#pos-total").first();
    if (await waitVisible(posTotalEl, 2000)) {
      const txt = (await posTotalEl.innerText().catch(() => "")).trim();
      val = Number(txt.replace(/[^\d.]/g, ""));
    }
  }

  assert(
    Number.isFinite(val) && val > 0,
    `[readPosListTotal] Failed to read positive POS list total from #pos-actual-total / #pos-total (got ${val}).`,
  );
  return val;
}

/**
 * Generates a unique valid Thai 10-digit phone number (08XXXXXXXX) for synthetic local E2E members.
 */
export function makeUniqueThaiPhone(seed = 0) {
  const stamp = String(Date.now() + seed * 7919).slice(-8);
  return `08${stamp}`;
}

/**
 * Registers a member via the Counter Registration UI in /staff?view=stamp.
 */
export async function createMemberViaConsole(
  page,
  { nickname, phone, note = "", vipTag = "", pin = "", onBeforeSubmit = null },
) {
  const openBtn = page
    .getByRole("button", { name: /เพิ่มสมาชิก|สมัครสมาชิก|ลงทะเบียนสมาชิก/ })
    .first();
  assert(
    await waitVisible(openBtn, 6000),
    "[createMemberViaConsole] Could not find Add Member button (/เพิ่มสมาชิก|สมัครสมาชิก/) on Member/Stamp console.",
  );
  await openBtn.click();

  const nickSelector =
    'input[name="nickname"], input[placeholder*="ชื่อเล่น"], input[aria-label*="ชื่อเล่น"]';
  const dialogCandidate = page
    .locator('[role="dialog"]')
    .filter({ has: page.locator(nickSelector) })
    .last();
  const formCandidate = page
    .locator("form")
    .filter({ has: page.locator(nickSelector) })
    .last();
  const dialog = (await waitVisible(dialogCandidate, 4000))
    ? dialogCandidate
    : formCandidate;
  await dialog.waitFor({ state: "visible", timeout: 6000 });

  const nickInput = dialog.locator(nickSelector).first();
  await nickInput.waitFor({ state: "visible", timeout: 5000 });
  await nickInput.fill(nickname);

  const phoneInput = dialog
    .locator(
      'input[name="phone"], input[type="tel"], input[placeholder*="เบอร์"], input[aria-label*="เบอร์"]',
    )
    .first();
  await phoneInput.waitFor({ state: "visible", timeout: 5000 });
  await phoneInput.fill(phone);

  if (pin) {
    const pinInput = dialog
      .locator(
        'input[name="pin"], input[placeholder*="PIN" i], input[aria-label*="PIN" i], input[placeholder*="รหัส"], input[aria-label*="รหัส"]',
      )
      .first();
    assert(
      await waitVisible(pinInput, 2000),
      "[createMemberViaConsole] Expected visible PIN input inside registration form when explicit PIN is supplied.",
    );
    await pinInput.fill(pin);
  }

  if (note) {
    const noteInput = dialog
      .locator(
        'textarea[name="note"], input[name="note"], textarea[placeholder*="หมายเหตุ"], input[placeholder*="หมายเหตุ"], [aria-label*="หมายเหตุ"]',
      )
      .first();
    if (await waitVisible(noteInput, 1500)) {
      await noteInput.fill(note);
    }
  }

  if (vipTag) {
    const tagInput = dialog
      .locator(
        'input[name="vipTag"], input[placeholder*="VIP"], input[placeholder*="แท็ก"], [aria-label*="แท็ก"]',
      )
      .first();
    if (await waitVisible(tagInput, 1500)) {
      await tagInput.fill(vipTag);
    }
  }

  const submitBtn = dialog
    .getByRole("button", { name: /บันทึก|สร้างสมาชิก|สมัครสมาชิก|ยืนยัน/ })
    .last();

  if (typeof onBeforeSubmit === "function") {
    await onBeforeSubmit();
  }

  await submitBtn.click();

  const deadline = Date.now() + 6000;
  while (Date.now() < deadline) {
    const alertInDialog = dialog.locator('[role="alert"]').first();
    if (await alertInDialog.isVisible().catch(() => false)) {
      const alertMsg = (await alertInDialog.innerText().catch(() => "")).trim();
      if (alertMsg && !/สำเร็จ|เรียบร้อย/.test(alertMsg)) {
        throw new AssertionFailure(
          `[createMemberViaConsole] Member registration failed with alert: ${alertMsg}`,
          { nickname, phone, alertMsg },
        );
      }
    }
    if (!(await dialog.isVisible().catch(() => false))) {
      break;
    }
    await page.waitForTimeout(150);
  }

  // RegisterMemberModal intentionally transitions to a one-time PIN confirmation view
  // inside #staff-register-member-modal after successful creation; dismiss it cleanly.
  const confirmModal = page
    .locator("#staff-register-member-modal")
    .or(
      page
        .locator('[role="dialog"]')
        .filter({ hasText: /สมัครสมาชิกสำเร็จ|เริ่มตอกบัตรเลย|คัดลอก PIN/ }),
    )
    .last();
  if (await confirmModal.isVisible().catch(() => false)) {
    const startBtn = confirmModal
      .getByRole("button", { name: /เริ่มตอกบัตรเลย|ปิด|เสร็จสิ้น|ตกลง/ })
      .first();
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click();
    } else {
      await page.keyboard.press("Escape");
    }
    await confirmModal.waitFor({ state: "hidden", timeout: 5000 }).catch(async () => {
      await page.keyboard.press("Escape");
      await confirmModal.waitFor({ state: "hidden", timeout: 3000 });
    });
  }

  await page.waitForTimeout(300);
}

/**
 * Ensures at least `minCount` (default 11) members exist in local/mutating mode so
 * strict 10-per-page pagination (page 1 = 10 rows, page 2 >= 1 row) is authentically tested.
 */
export async function ensureEnoughMembersForPagination(
  page,
  runCtx,
  minCount = 11,
) {
  requireMutationsAllowed(
    runCtx.config,
    `seeding members to verify ${minCount}+ pagination`,
  );

  let info = await waitForMemberPagination(page);
  const knownTotal =
    info.reportedTotal ??
    (info.totalPages && info.totalPages > 1 ? minCount : info.rowCount);

  if (knownTotal >= minCount && (info.totalPages === null || info.totalPages >= 2)) {
    return info;
  }

  const needed = Math.min(minCount, Math.max(0, minCount - knownTotal));
  const batchTag = String(Date.now()).slice(-4);
  for (let i = 0; i < needed; i += 1) {
    await createMemberViaConsole(page, {
      nickname: `อีทูอีเพจ${batchTag}_${i + 1}`,
      phone: makeUniqueThaiPhone(i + 1),
      note: `ทดสอบแบ่งหน้า ${i + 1}`,
      vipTag: i === 0 ? "VIP-E2E" : "",
    });
  }

  await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
  info = await waitForMemberPagination(page);
  return info;
}
