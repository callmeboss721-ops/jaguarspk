import {
  assert,
  assertCleanRuntime,
  assertEqual,
} from "../lib/assertions.mjs";
import { captureScreenshot, gotoPage, withPage } from "../lib/browser.mjs";
import { VIEWPORTS } from "../lib/config.mjs";
import {
  acceptAgeGate,
  resolvePin,
  unlockBackoffice,
  waitVisible,
} from "../lib/helpers.mjs";

const TABLET_768 = Object.freeze({
  name: "tablet-768x1024",
  viewport: { width: 768, height: 1024 },
  deviceScaleFactor: 1,
  hasTouch: true,
  isMobile: false,
});

/**
 * Pure bounding-box intersection helper executed inside browser pages.
 * Returns { x, y, area } in CSS px (area === 0 means zero collision).
 */
function rectOverlap(a, b) {
  if (!a || !b) return { x: 0, y: 0, area: 0 };
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return { x, y, area: Math.round(x * y * 10) / 10 };
}

/**
 * Finds and replaces a named numeric field inside a TanStack Start Seroval JSON AST node
 * (`{ t: 10, p: { k: [...], v: [...] } }`) without breaking wire-format references.
 */
function patchSerovalKeyedObject(node, targetKey, updater) {
  if (!node || typeof node !== "object") return false;
  let patched = false;
  if (node.t === 10 && node.p && Array.isArray(node.p.k) && Array.isArray(node.p.v)) {
    const idx = node.p.k.indexOf(targetKey);
    if (idx >= 0) {
      node.p.v[idx] = updater(node.p.v[idx]);
      patched = true;
    }
    for (const child of node.p.v) {
      if (patchSerovalKeyedObject(child, targetKey, updater)) patched = true;
    }
    return patched;
  }
  if (Array.isArray(node.a)) {
    for (const child of node.a) {
      if (patchSerovalKeyedObject(child, targetKey, updater)) patched = true;
    }
  }
  return patched;
}

/**
 * Builds a minimal valid TanStack Start Seroval `OrderView` object node so read-only
 * Tier 5 specs (T5-01, T5-05, T5-06) remain 100% deterministic even on a brand-new empty DB
 * without performing any real database mutation.
 */
function makeSerovalOrderNode(idBase, orderCode, total) {
  const nowIso = new Date().toISOString();
  return {
    t: 10,
    i: idBase,
    p: {
      k: [
        "id",
        "orderCode",
        "items",
        "total",
        "status",
        "area",
        "note",
        "staffLabel",
        "createdAt",
        "updatedAt",
      ],
      v: [
        { t: 0, s: 9901 },
        { t: 1, s: orderCode },
        {
          t: 9,
          i: idBase + 1,
          a: [
            {
              t: 10,
              i: idBase + 2,
              p: {
                k: ["id", "name", "qty", "price"],
                v: [
                  { t: 1, s: "red" },
                  { t: 1, s: "สูตรแดง 1L" },
                  { t: 0, s: 2 },
                  { t: 0, s: 50 },
                ],
              },
            },
          ],
        },
        { t: 0, s: total },
        { t: 1, s: "delivered" },
        { t: 1, s: "เคาน์เตอร์ · เงินสด" },
        { t: 1, s: "สมาชิก 0812345678" },
        { t: 1, s: "บอส" },
        { t: 1, s: nowIso },
        { t: 1, s: nowIso },
      ],
    },
  };
}

/**
 * Builds a minimal valid Seroval `StaffMemberRow` node for deterministic read-only tests
 * when a fresh local DB happens to have 0 members.
 */
function makeSerovalMemberNode(idBase) {
  const nowIso = new Date().toISOString();
  return {
    t: 10,
    i: idBase,
    p: {
      k: [
        "userId",
        "memberCode",
        "displayName",
        "nickname",
        "phone",
        "qrKey",
        "lookupKey",
        "note",
        "vipTag",
        "kratomPoints",
        "cannabisPoints",
        "maxPoints",
        "totalStamps",
        "redeemCount",
        "spend",
        "orderCount",
        "lastStampAt",
        "since",
      ],
      v: [
        { t: 1, s: "u-t5-fixture" },
        { t: 1, s: "0812345678" },
        { t: 1, s: "คุณบอสทดสอบ" },
        { t: 1, s: "คุณบอสทดสอบ" },
        { t: 1, s: "0812345678" },
        { t: 1, s: "0812345678" },
        { t: 1, s: "0812345678" },
        { t: 2, s: 1 },
        { t: 1, s: "VIP" },
        { t: 0, s: 5 },
        { t: 0, s: 2 },
        { t: 0, s: 5 },
        { t: 0, s: 5 },
        { t: 0, s: 0 },
        { t: 0, s: 300 },
        { t: 0, s: 1 },
        { t: 1, s: nowIso },
        { t: 1, s: nowIso },
      ],
    },
  };
}

/**
 * Installs a read-only serverFn response enhancer: if a list endpoint returns empty (`[]`) on a
 * fresh empty DB, injects one deterministic fixture row in-flight without mutating the database.
 */
async function ensureOrdersFixtureIfEmpty(page) {
  await page.route("**/_serverFn/**", async (route) => {
    const req = route.request();
    if (req.method() !== "POST") {
      await route.continue();
      return;
    }
    const res = await route.fetch();
    const ct = res.headers()["content-type"] || "";
    const text = await res.text();
    if (res.ok() && ct.includes("json") && text.includes('"result"')) {
      try {
        const parsed = JSON.parse(text);
        const resultNode = parsed?.p?.v?.[0];
        // Empty top-level array response (`staffListOrders` / `staffRecentOrders`)
        if (resultNode?.t === 9 && Array.isArray(resultNode.a) && resultNode.a.length === 0) {
          resultNode.a.push(makeSerovalOrderNode(500, "SPK-T501", 100));
          await route.fulfill({
            status: res.status(),
            headers: res.headers(),
            body: JSON.stringify(parsed),
          });
          return;
        }
      } catch {
        // pass through untouched
      }
    }
    await route.fulfill({ status: res.status(), headers: res.headers(), body: text });
  });
}

async function ensureMembersFixtureIfEmpty(page) {
  await page.route("**/_serverFn/**", async (route) => {
    const req = route.request();
    if (req.method() !== "POST") {
      await route.continue();
      return;
    }
    const res = await route.fetch();
    const ct = res.headers()["content-type"] || "";
    const text = await res.text();
    if (res.ok() && ct.includes("json") && text.includes('"totalPages"') && text.includes('"counts"')) {
      try {
        const parsed = JSON.parse(text);
        const resultNode = parsed?.p?.v?.[0];
        if (resultNode?.t === 10 && Array.isArray(resultNode.p?.k)) {
          const itemsIdx = resultNode.p.k.indexOf("items");
          const totalIdx = resultNode.p.k.indexOf("total");
          const itemsNode = itemsIdx >= 0 ? resultNode.p.v[itemsIdx] : null;
          if (itemsNode?.t === 9 && Array.isArray(itemsNode.a) && itemsNode.a.length === 0) {
            itemsNode.a.push(makeSerovalMemberNode(700));
            if (totalIdx >= 0) resultNode.p.v[totalIdx] = { t: 0, s: 1 };
            await route.fulfill({
              status: res.status(),
              headers: res.headers(),
              body: JSON.stringify(parsed),
            });
            return;
          }
        }
      } catch {
        // pass through untouched
      }
    }
    await route.fulfill({ status: res.status(), headers: res.headers(), body: text });
  });
}

export const tier5Tests = [
  // =========================================================================
  // T5-01 (GAP-B1): #staff-toast must never overlap or intercept VipSlipModal
  // =========================================================================
  {
    id: "T5-01",
    tier: 5,
    name: "GAP-B1: #staff-toast pointer-events:none & zero interception over VipSlipModal (390x844 & 1440x900)",
    features: ["GAP-B1"],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      resolvePin(runCtx, "staff");

      for (const vp of [VIEWPORTS.MOBILE_390, VIEWPORTS.DESKTOP_1440]) {
        await withPage(runCtx, { viewport: vp }, async (page, telemetry) => {
          await ensureOrdersFixtureIfEmpty(page);
          await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });

          const recentBtn = page.locator("[data-recent-pos-slip]").first();
          assert(
            await waitVisible(recentBtn, 10000),
            `[T5-01@${vp.name}] Expected at least one [data-recent-pos-slip] trigger on POS.`,
          );
          await recentBtn.click();

          const modal = page.locator("#vip-slip-modal");
          assert(await waitVisible(modal, 8000), `[T5-01@${vp.name}] #vip-slip-modal did not open.`);
          assert(
            await waitVisible(page.locator("#vip-slip-preview-img"), 12000),
            `[T5-01@${vp.name}] #vip-slip-preview-img did not render.`,
          );

          // Trigger #staff-toast via #vip-slip-download-btn while modal is open
          const dlBtn = page.locator("#vip-slip-download-btn");
          await dlBtn.click();

          const toast = page.locator("#staff-toast");
          assert(
            await waitVisible(toast, 4000),
            `[T5-01@${vp.name}] Expected #staff-toast to appear after clicking #vip-slip-download-btn.`,
          );

          const check = await page.evaluate(() => {
            const toastEl = document.querySelector("#staff-toast");
            const shareEl = document.querySelector("#vip-slip-share-btn");
            const dlEl = document.querySelector("#vip-slip-download-btn");
            const copyEl = document.querySelector("#vip-slip-copy-btn");

            const rectOf = (el) => {
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
            };
            const hitCheck = (el) => {
              if (!el) return { present: false, hitSelf: false, hitId: null };
              const r = el.getBoundingClientRect();
              const cx = r.left + r.width / 2;
              const cy = r.top + r.height / 2;
              const hit = document.elementFromPoint(cx, cy);
              return {
                present: true,
                hitSelf: Boolean(hit && (hit === el || el.contains(hit))),
                hitInToast: Boolean(hit && hit.closest("#staff-toast")),
                hitDesc: hit ? `${hit.tagName.toLowerCase()}#${hit.id}` : "null",
              };
            };

            return {
              toastPointerEvents: toastEl ? getComputedStyle(toastEl).pointerEvents : null,
              toastRect: rectOf(toastEl),
              shareRect: rectOf(shareEl),
              dlRect: rectOf(dlEl),
              copyRect: rectOf(copyEl),
              hitShare: hitCheck(shareEl),
              hitDl: hitCheck(dlEl),
              hitCopy: hitCheck(copyEl),
            };
          });

          assertEqual(
            check.toastPointerEvents,
            "none",
            `[T5-01@${vp.name}] #staff-toast must have pointer-events: none`,
          );

          for (const [btnName, btnRect, hit] of [
            ["#vip-slip-share-btn", check.shareRect, check.hitShare],
            ["#vip-slip-download-btn", check.dlRect, check.hitDl],
            ["#vip-slip-copy-btn", check.copyRect, check.hitCopy],
          ]) {
            if (!hit.present) continue;
            const ov = rectOverlap(check.toastRect, btnRect);
            assertEqual(
              ov.area,
              0,
              `[T5-01@${vp.name}] #staff-toast overlapped ${btnName} (area=${ov.area}px^2)`,
            );
            assert(
              hit.hitSelf && !hit.hitInToast,
              `[T5-01@${vp.name}] elementFromPoint at center of ${btnName} was intercepted by ${hit.hitDesc}`,
              { check },
            );
          }

          await captureScreenshot(page, runCtx.config, `t5-01-toast-vip-slip-${vp.name}`);
          assertCleanRuntime(telemetry, { label: `T5-01-${vp.name}` });
        });
      }
    },
  },

  // =========================================================================
  // T5-02 (GAP-B2): Storefront bottom-chrome non-collision (360, 390, 768)
  // =========================================================================
  {
    id: "T5-02",
    tier: 5,
    name: "GAP-B2: Storefront zero collision between #dock-cartbar, #floating-mascot-btn, #pwa-install-banner, and .topbar (360/390/768)",
    features: ["GAP-B2"],
    mutates: false,
    auth: "none",
    async run(runCtx) {
      for (const vp of [VIEWPORTS.MOBILE_360, VIEWPORTS.MOBILE_390, TABLET_768]) {
        await withPage(runCtx, { viewport: vp, acceptAge: false }, async (page, telemetry) => {
          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);
          await acceptAgeGate(page);

          // Wait for auto-popup #pwa-install-banner (1200ms post-AgeGate)
          const banner = page.locator("#pwa-install-banner");
          assert(
            await waitVisible(banner, 4000),
            `[T5-02@${vp.name}] #pwa-install-banner did not auto-open after AgeGate dismissal.`,
          );

          // Add 1 product to cart while banner is open (or dismiss & reopen via #header-install)
          const closeBanner = page.locator("#pwa-install-close");
          await closeBanner.click();
          await page.waitForTimeout(200);

          const addBtn = page.locator('button[id^="add-"]').first();
          assert(
            await waitVisible(addBtn, 6000),
            `[T5-02@${vp.name}] Expected at least one product add button on '/'.`,
          );
          await addBtn.click();

          const cartbar = page.locator("#dock-cartbar");
          const mascotBtn = page.locator("#floating-mascot-btn");
          assert(await waitVisible(cartbar, 5000), `[T5-02@${vp.name}] #dock-cartbar not visible after adding item.`);
          assert(await waitVisible(mascotBtn, 5000), `[T5-02@${vp.name}] #floating-mascot-btn not visible.`);

          // Re-open #pwa-install-banner via #header-install while cart has 1 item so ALL 4 surfaces coexist!
          const headerInstall = page.locator("#header-install");
          assert(await waitVisible(headerInstall, 4000), `[T5-02@${vp.name}] #header-install button not visible.`);
          await headerInstall.click();
          assert(await waitVisible(banner, 4000), `[T5-02@${vp.name}] #pwa-install-banner did not reopen via #header-install.`);

          // Allow CSS transition (220ms) + banner entrance (280ms) to settle completely
          await page.waitForTimeout(380);

          const geom = await page.evaluate(() => {
            const rectOf = (sel) => {
              const el = document.querySelector(sel);
              if (!el) return null;
              const r = el.getBoundingClientRect();
              return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height };
            };
            const hitCheck = (sel) => {
              const el = document.querySelector(sel);
              if (!el) return { ok: false, desc: "missing" };
              const r = el.getBoundingClientRect();
              const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return {
                ok: Boolean(hit && (hit === el || el.contains(hit))),
                desc: hit ? `${hit.tagName.toLowerCase()}#${hit.id}` : "null",
              };
            };
            return {
              topbar: rectOf("header.topbar"),
              banner: rectOf("#pwa-install-banner"),
              cartbar: rectOf("#dock-cartbar"),
              mascot: rectOf("#floating-mascot-btn"),
              hitCartbar: hitCheck("#dock-cartbar"),
              hitMascot: hitCheck("#floating-mascot-btn"),
            };
          });

          const pairs = [
            ["#dock-cartbar vs #floating-mascot-btn", geom.cartbar, geom.mascot],
            ["#pwa-install-banner vs #dock-cartbar", geom.banner, geom.cartbar],
            ["#pwa-install-banner vs #floating-mascot-btn", geom.banner, geom.mascot],
            ["#pwa-install-banner vs .topbar", geom.banner, geom.topbar],
          ];
          for (const [label, a, b] of pairs) {
            const ov = rectOverlap(a, b);
            assertEqual(
              ov.area,
              0,
              `[T5-02@${vp.name}] Collision detected for ${label}: overlap=${ov.area}px^2`,
            );
          }

          assert(
            geom.hitCartbar.ok,
            `[T5-02@${vp.name}] #dock-cartbar center intercepted by ${geom.hitCartbar.desc}`,
            { geom },
          );
          assert(
            geom.hitMascot.ok,
            `[T5-02@${vp.name}] #floating-mascot-btn center intercepted by ${geom.hitMascot.desc}`,
            { geom },
          );
          assert(
            geom.mascot.w >= 44 && geom.mascot.h >= 44,
            `[T5-02@${vp.name}] #floating-mascot-btn below 44x44 tap target (${geom.mascot.w}x${geom.mascot.h})`,
          );

          await captureScreenshot(page, runCtx.config, `t5-02-storefront-chrome-${vp.name}`);
          assertCleanRuntime(telemetry, { label: `T5-02-${vp.name}` });
        });
      }
    },
  },

  // =========================================================================
  // T5-03 (GAP-B3): StaffVaultPanel stale async range-switch race guard
  // =========================================================================
  {
    id: "T5-03",
    tier: 5,
    name: "GAP-B3: StaffVaultPanel ignores stale 'today' response after switching to 'all'",
    features: ["GAP-B3"],
    mutates: false,
    auth: "owner",
    async run(runCtx) {
      resolvePin(runCtx, "owner");

      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await unlockBackoffice(page, runCtx, { role: "owner", view: "vault" });

        const kpi = page.locator("#vault-period-net-profit");
        assert(await waitVisible(kpi, 12000), "[T5-03] #vault-period-net-profit did not load on /staff?view=vault.");

        let releaseToday = null;
        let todayIntercepted = false;
        let allIntercepted = false;
        const todayGate = new Promise((resolve) => {
          releaseToday = resolve;
        });

        await page.route("**/_serverFn/**", async (route) => {
          const req = route.request();
          if (req.method() !== "POST") {
            await route.continue();
            return;
          }
          const postBody = req.postData() || "";
          const isToday = postBody.includes('"today"');
          const isAll = postBody.includes('"all"');
          if (!isToday && !isAll) {
            await route.continue();
            return;
          }

          const res = await route.fetch();
          const rawText = await res.text();
          if (!res.ok() || !rawText.includes('"netProfit"')) {
            await route.fulfill({ status: res.status(), headers: res.headers(), body: rawText });
            return;
          }

          let patchedBody = rawText;
          try {
            const ast = JSON.parse(rawText);
            const resultNode = ast?.p?.v?.[0];
            if (resultNode?.t === 10 && Array.isArray(resultNode.p?.k)) {
              const periodIdx = resultNode.p.k.indexOf("period");
              if (periodIdx >= 0) {
                patchSerovalKeyedObject(resultNode.p.v[periodIdx], "netProfit", () => ({
                  t: 0,
                  s: isToday ? 99999 : 1440,
                }));
                patchedBody = JSON.stringify(ast);
              }
            }
          } catch {
            // keep original body
          }

          if (isToday && !todayIntercepted) {
            todayIntercepted = true;
            await todayGate;
            await route.fulfill({ status: res.status(), headers: res.headers(), body: patchedBody });
            return;
          }
          if (isAll) {
            allIntercepted = true;
            await route.fulfill({ status: res.status(), headers: res.headers(), body: patchedBody });
            return;
          }
          await route.fulfill({ status: res.status(), headers: res.headers(), body: rawText });
        });

        // Click "today" (held in flight) then quickly switch to "all" (resolves immediately with ฿1,440)
        await page.locator("#vault-range-today").click();
        await page.waitForTimeout(180);
        await page.locator("#vault-range-all").click();

        await page.waitForFunction(
          () => (document.querySelector("#vault-period-net-profit")?.textContent || "").includes("1,440"),
          { timeout: 8000 },
        );
        const beforeRelease = (await kpi.textContent())?.trim() || "";

        // Release the slow stale "today" (฿99,999) response and verify KPI is NOT overwritten
        releaseToday?.();
        await page.waitForTimeout(450);

        const afterRelease = (await kpi.textContent())?.trim() || "";
        assert(todayIntercepted && allIntercepted, "[T5-03] Expected both 'today' and 'all' vault requests to be intercepted.", {
          todayIntercepted,
          allIntercepted,
        });
        assertEqual(
          afterRelease,
          beforeRelease,
          `[T5-03] Stale 'today' response overwrote active 'all' #vault-period-net-profit`,
        );
        assert(
          afterRelease.includes("1,440") && !afterRelease.includes("99,999"),
          `[T5-03] Expected active 'all' KPI to remain ฿1,440, got "${afterRelease}"`,
        );

        await page.unroute("**/_serverFn/**");
        assertCleanRuntime(telemetry, { label: "T5-03-vault-race" });
      });
    },
  },

  // =========================================================================
  // T5-04 (GAP-B4): Synchronous in-flight double-submit lock (Ledger, POS, Stamp)
  // =========================================================================
  {
    id: "T5-04",
    tier: 5,
    name: "GAP-B4: Synchronous in-flight lock enforces strictly POST count === 1 on Ledger Enter x2, POS checkout, and Stamp +1",
    features: ["GAP-B4"],
    mutates: false,
    auth: "owner",
    async run(runCtx) {
      resolvePin(runCtx, "owner");

      // Valid Seroval `undefined` result envelope (HTTP 200) -> zero DB write, zero browser 4xx/5xx console errors
      const stubbedOkBody = JSON.stringify({
        t: 10,
        i: 0,
        p: {
          k: ["result", "error", "context"],
          v: [
            { t: 10, i: 1, p: { k: ["ok"], v: [{ t: 2, s: 2 }] } },
            { t: 2, s: 0 },
            { t: 10, i: 2, p: { k: [], v: [] } },
          ],
        },
      });

      // 1) Ledger addExpense Enter x2 (50ms apart)
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await unlockBackoffice(page, runCtx, { role: "owner", view: "ledger" });
        const amtInput = page.locator('section.led-card form input[inputmode="decimal"]').first();
        assert(await waitVisible(amtInput, 10000), "[T5-04] Ledger expense amount input not found.");

        let ledgerPosts = 0;
        await page.route("**/_serverFn/**", async (route) => {
          const req = route.request();
          if (req.method() === "POST" && (req.postData() || "").includes('"expense"')) {
            ledgerPosts += 1;
            await new Promise((r) => setTimeout(r, 420));
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: stubbedOkBody,
            });
            return;
          }
          await route.continue();
        });

        await amtInput.fill("100");
        await amtInput.focus();
        await page.keyboard.press("Enter");
        await page.waitForTimeout(50);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(520);

        assertEqual(
          ledgerPosts,
          1,
          "[T5-04] Ledger addExpense Enter x2 (50ms apart) must dispatch strictly 1 POST",
        );
        await page.unroute("**/_serverFn/**");
        assertCleanRuntime(telemetry, { label: "T5-04-ledger" });
      });

      // 2) POS #pos-checkout synchronous double-click
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await unlockBackoffice(page, runCtx, { role: "owner", view: "pos" });
        const firstProduct = page.locator("#pos-quick-top3 button").first();
        assert(await waitVisible(firstProduct, 10000), "[T5-04] POS quick product button (#pos-quick-top3 button) not found.");
        await firstProduct.click();

        const checkoutBtn = page.locator("#pos-checkout");
        assert(await waitVisible(checkoutBtn, 5000), "[T5-04] #pos-checkout not visible.");

        let posPosts = 0;
        await page.route("**/_serverFn/**", async (route) => {
          const req = route.request();
          if (req.method() === "POST" && (req.postData() || "").includes('"paymentMethod"')) {
            posPosts += 1;
            await new Promise((r) => setTimeout(r, 420));
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({
                t: 10,
                i: 0,
                p: {
                  k: ["result", "error", "context"],
                  v: [
                    makeSerovalOrderNode(10, "SPK-LOCK", 50),
                    { t: 2, s: 0 },
                    { t: 10, i: 2, p: { k: [], v: [] } },
                  ],
                },
              }),
            });
            return;
          }
          await route.continue();
        });

        // Dispatch two synchronous clicks in the same JS tick (before React state re-render disables button)
        await page.evaluate(() => {
          const btn = document.querySelector("#pos-checkout");
          btn?.click();
          btn?.click();
        });
        await page.waitForTimeout(550);

        assertEqual(
          posPosts,
          1,
          "[T5-04] POS #pos-checkout synchronous double-click must dispatch strictly 1 POST",
        );
        await page.unroute("**/_serverFn/**");
        assertCleanRuntime(telemetry, { label: "T5-04-pos" });
      });

      // 3) Stamp Console +1 synchronous double-click
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await ensureMembersFixtureIfEmpty(page);
        await unlockBackoffice(page, runCtx, { role: "owner", view: "stamp" });

        const stampBtn = page
          .locator('#staff-member-list button[aria-label^="ปั๊ม +1"]')
          .first();
        assert(
          await waitVisible(stampBtn, 10000),
          "[T5-04] Expected at least one member row +1 stamp button on /staff?view=stamp.",
        );

        let stampPosts = 0;
        await page.route("**/_serverFn/**", async (route) => {
          const req = route.request();
          if (req.method() === "POST" && (req.postData() || "").includes('"stamp"')) {
            stampPosts += 1;
            await new Promise((r) => setTimeout(r, 420));
            // Abort cleanly after hold — we assert strictly 1 POST was dispatched
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({
                t: 10,
                i: 0,
                p: {
                  k: ["result", "error", "context"],
                  v: [
                    {
                      t: 10,
                      i: 1,
                      p: {
                        k: ["userId", "memberCode", "nickname", "phone", "qrKey", "balances", "history", "since"],
                        v: [
                          { t: 1, s: "u-t5-fixture" },
                          { t: 1, s: "0812345678" },
                          { t: 1, s: "คุณบอสทดสอบ" },
                          { t: 1, s: "0812345678" },
                          { t: 1, s: "0812345678" },
                          { t: 10, i: 3, p: { k: ["kratom", "cannabis"], v: [{ t: 0, s: 6 }, { t: 0, s: 2 }] } },
                          { t: 9, i: 4, a: [] },
                          { t: 1, s: new Date().toISOString() },
                        ],
                      },
                    },
                    { t: 2, s: 0 },
                    { t: 10, i: 2, p: { k: [], v: [] } },
                  ],
                },
              }),
            });
            return;
          }
          await route.continue();
        });

        await stampBtn.evaluate((el) => {
          el.click();
          el.click();
        });
        await page.waitForTimeout(550);

        assertEqual(
          stampPosts,
          1,
          "[T5-04] Stamp console +1 synchronous double-click must dispatch strictly 1 POST",
        );
        await page.unroute("**/_serverFn/**");
        assertCleanRuntime(telemetry, { label: "T5-04-stamp" });
      });
    },
  },

  // =========================================================================
  // T5-05 (GAP-B5): TransactionHistoryList preserves edits & toasts error on HTTP 500
  // =========================================================================
  {
    id: "T5-05",
    tier: 5,
    name: "GAP-B5: TransactionHistoryList keeps #tx-edit-form open, preserves note, and shows #staff-toast.is-error on HTTP 500",
    features: ["GAP-B5"],
    mutates: false,
    auth: "owner",
    async run(runCtx) {
      resolvePin(runCtx, "owner");

      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          allowServer5xx: true,
          allowConsolePatterns: [/status of 500|Failed to load resource/i],
          label: "T5-05-tx-edit-500",
        },
        async (page, telemetry) => {
        await ensureOrdersFixtureIfEmpty(page);
        await unlockBackoffice(page, runCtx, { role: "owner", view: "dash" });

        const editBtn = page.locator('button[id^="tx-edit-"]').first();
        assert(
          await waitVisible(editBtn, 12000),
          "[T5-05] Expected at least one tx-edit-* button on /staff?view=dash.",
        );
        await editBtn.click();

        const editForm = page.locator('form[id^="tx-edit-form-"]').first();
        assert(await waitVisible(editForm, 5000), "[T5-05] #tx-edit-form-* did not open.");

        // Note input is the last text input inside the inline edit form
        const noteInput = editForm.locator('input[placeholder*="หมายเหตุ"], input[type="text"]').last();
        const typedNote = "ทดสอบแก้แล้วเซิร์ฟเวอร์พัง-T505";
        await noteInput.fill(typedNote);

        let interceptedSave = 0;
        await page.route("**/_serverFn/**", async (route) => {
          const req = route.request();
          if (req.method() === "POST" && (req.postData() || "").includes(typedNote)) {
            interceptedSave += 1;
            await route.fulfill({
              status: 500,
              contentType: "text/plain; charset=utf-8",
              body: "จำลองฐานข้อมูลขัดข้อง (T5-05)",
            });
            return;
          }
          await route.continue();
        });

        await editForm.locator('button[type="submit"]').click();
        await page.waitForTimeout(450);

        assertEqual(interceptedSave, 1, "[T5-05] Expected exactly 1 intercepted save POST");
        assert(
          await editForm.isVisible(),
          "[T5-05] #tx-edit-form-* must remain visible after HTTP 500 error (must NOT silently discard user edits).",
        );
        const preservedVal = await noteInput.inputValue();
        assertEqual(
          preservedVal,
          typedNote,
          "[T5-05] Typed note value must remain preserved inside #tx-edit-form-* after HTTP 500",
        );

        const errToast = page.locator("#staff-toast.is-error");
        assert(
          await waitVisible(errToast, 4000),
          "[T5-05] Expected error toast (#staff-toast.is-error) after HTTP 500 save failure.",
        );

        await page.unroute("**/_serverFn/**");
        // Only the intentionally simulated 500 response is permitted here; zero uncaught pageerrors allowed.
        assertCleanRuntime(telemetry, {
          label: "T5-05-tx-edit-500",
          allowServer5xx: true,
          allowConsolePatterns: [/status of 500|Failed to load resource/i],
        });
      });
    },
  },

  // =========================================================================
  // T5-06 (GAP-B6): Keyboard A11y (POS combobox) + Modal focus trap & body scroll-lock
  // =========================================================================
  {
    id: "T5-06",
    tier: 5,
    name: "GAP-B6: POS member combobox ArrowDown+Enter/Tab-out & modal focus trap + body scroll-lock (#vip-slip-modal, #staff-edit-member-modal)",
    features: ["GAP-B6"],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      resolvePin(runCtx, "staff");

      // Part 1: POS combobox ARIA + ArrowDown + Enter + Tab-out dismissal + #vip-slip-modal focus trap
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await ensureOrdersFixtureIfEmpty(page);
        await ensureMembersFixtureIfEmpty(page);
        await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });

        const combo = page.locator("#pos-member-code");
        assert(await waitVisible(combo, 10000), "[T5-06] #pos-member-code not found on /staff?view=pos.");

        await combo.focus();
        const aria = await combo.evaluate((el) => ({
          role: el.getAttribute("role"),
          expanded: el.getAttribute("aria-expanded"),
          controls: el.getAttribute("aria-controls"),
          autocomplete: el.getAttribute("aria-autocomplete"),
        }));
        assertEqual(aria.role, "combobox", "[T5-06] #pos-member-code must have role='combobox'");
        assertEqual(aria.expanded, "true", "[T5-06] #pos-member-code must have aria-expanded='true' on focus");
        assertEqual(aria.controls, "pos-member-picker", "[T5-06] #pos-member-code must have aria-controls='pos-member-picker'");

        const picker = page.locator("#pos-member-picker");
        assert(await waitVisible(picker, 6000), "[T5-06] #pos-member-picker did not open on focus.");
        assert(
          await waitVisible(picker.locator('[role="option"]').first(), 6000),
          "[T5-06] Expected at least 1 [role='option'] in #pos-member-picker.",
        );

        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(200);

        const selectedVal = (await combo.inputValue()).trim();
        assert(
          selectedVal.length > 0,
          "[T5-06] Pressing ArrowDown + Enter in #pos-member-code must select the highlighted member.",
        );
        assert(
          !(await picker.isVisible().catch(() => false)),
          "[T5-06] #pos-member-picker must close after Enter selection.",
        );

        // Reopen picker (blur + focus / click) and Tab past the widget -> picker must close cleanly
        await combo.blur();
        await page.waitForTimeout(80);
        await combo.click();
        assert(await waitVisible(picker, 5000), "[T5-06] #pos-member-picker did not reopen on click/focus.");
        for (let i = 0; i < 4; i += 1) {
          await page.keyboard.press("Tab");
        }
        await page.waitForTimeout(150);
        assert(
          !(await picker.isVisible().catch(() => false)),
          "[T5-06] #pos-member-picker remained stuck open after Tabbing out of widget.",
        );

        // Open #vip-slip-modal -> verify body scroll-lock + 15x Tab stays strictly inside [role="dialog"]
        const recentBtn = page.locator("[data-recent-pos-slip]").first();
        assert(await waitVisible(recentBtn, 8000), "[T5-06] [data-recent-pos-slip] not visible.");
        await recentBtn.click();
        assert(await waitVisible(page.locator("#vip-slip-modal"), 8000), "[T5-06] #vip-slip-modal did not open.");
        assert(await waitVisible(page.locator("#vip-slip-preview-img"), 12000), "[T5-06] VIP slip preview did not load.");

        const slipOverflowOpen = await page.evaluate(() => document.body.style.overflow);
        assertEqual(slipOverflowOpen, "hidden", "[T5-06] #vip-slip-modal must lock document.body.style.overflow='hidden'");

        for (let step = 1; step <= 15; step += 1) {
          await page.keyboard.press("Tab");
          const inside = await page.evaluate(() => {
            const dlg = document.activeElement?.closest('[role="dialog"]');
            return dlg?.id === "vip-slip-modal";
          });
          assert(inside, `[T5-06] Tab #${step} escaped #vip-slip-modal focus trap!`);
        }

        // REV-D3: Focusing the [role="dialog"] container directly and pressing Shift+Tab must wrap inside the dialog
        const slipRootFocused = await page.evaluate(() => {
          const dlg = document.querySelector("#vip-slip-modal");
          if (!(dlg instanceof HTMLElement)) return false;
          dlg.focus();
          return document.activeElement === dlg;
        });
        assert(slipRootFocused, "[T5-06] Failed to focus #vip-slip-modal [role='dialog'] container directly.");
        await page.keyboard.press("Shift+Tab");
        const slipShiftTab = await page.evaluate(() => {
          const active = document.activeElement;
          const dlg = active?.closest('[role="dialog"]');
          return {
            inside: dlg?.id === "vip-slip-modal",
            movedOffRoot: active?.id !== "vip-slip-modal",
            activeDesc: active ? `${active.tagName.toLowerCase()}#${active.id}` : "null",
          };
        });
        assert(
          slipShiftTab.inside && slipShiftTab.movedOffRoot,
          `[T5-06] Shift+Tab from #vip-slip-modal container escaped focus trap (active=${slipShiftTab.activeDesc})`,
        );

        await page.keyboard.press("Escape");
        await page.waitForTimeout(200);
        assert(
          !(await page.locator("#vip-slip-modal").isVisible().catch(() => false)),
          "[T5-06] Escape must close #vip-slip-modal.",
        );
        const slipOverflowClosed = await page.evaluate(() => document.body.style.overflow);
        assert(
          slipOverflowClosed !== "hidden",
          `[T5-06] body.style.overflow stayed "${slipOverflowClosed}" after closing #vip-slip-modal`,
        );

        assertCleanRuntime(telemetry, { label: "T5-06-pos-a11y" });
      });

      // Part 2: #staff-edit-member-modal body scroll-lock + 15x Tab focus trap + Escape restore
      await withPage(runCtx, { viewport: VIEWPORTS.MOBILE_390 }, async (page, telemetry) => {
        await ensureMembersFixtureIfEmpty(page);
        await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

        const editBtn = page.locator('#staff-member-list button').filter({ hasText: "แก้ไข" }).first();
        assert(await waitVisible(editBtn, 10000), "[T5-06] No member edit button found on /staff?view=stamp.");
        await editBtn.click();

        const editModal = page.locator("#staff-edit-member-modal");
        assert(await waitVisible(editModal, 5000), "[T5-06] #staff-edit-member-modal did not open.");
        await page.waitForTimeout(100);

        const overflowOpen = await page.evaluate(() => document.body.style.overflow);
        assertEqual(
          overflowOpen,
          "hidden",
          "[T5-06] #staff-edit-member-modal must lock document.body.style.overflow='hidden'",
        );

        for (let step = 1; step <= 15; step += 1) {
          await page.keyboard.press("Tab");
          const inside = await page.evaluate(() => {
            const dlg = document.activeElement?.closest('[role="dialog"]');
            return dlg?.id === "staff-edit-member-modal";
          });
          assert(inside, `[T5-06] Tab #${step} escaped #staff-edit-member-modal focus trap!`);
        }

        // REV-D3: Focusing the [role="dialog"] container directly and pressing Shift+Tab must wrap inside the dialog
        const editRootFocused = await page.evaluate(() => {
          const dlg = document.querySelector("#staff-edit-member-modal");
          if (!(dlg instanceof HTMLElement)) return false;
          dlg.focus();
          return document.activeElement === dlg;
        });
        assert(editRootFocused, "[T5-06] Failed to focus #staff-edit-member-modal [role='dialog'] container directly.");
        await page.keyboard.press("Shift+Tab");
        const editShiftTab = await page.evaluate(() => {
          const active = document.activeElement;
          const dlg = active?.closest('[role="dialog"]');
          return {
            inside: dlg?.id === "staff-edit-member-modal",
            movedOffRoot: active?.id !== "staff-edit-member-modal",
            activeDesc: active ? `${active.tagName.toLowerCase()}#${active.id}` : "null",
          };
        });
        assert(
          editShiftTab.inside && editShiftTab.movedOffRoot,
          `[T5-06] Shift+Tab from #staff-edit-member-modal container escaped focus trap (active=${editShiftTab.activeDesc})`,
        );

        await page.keyboard.press("Escape");
        await page.waitForTimeout(200);
        assert(
          !(await editModal.isVisible().catch(() => false)),
          "[T5-06] Escape must close #staff-edit-member-modal.",
        );
        const overflowClosed = await page.evaluate(() => document.body.style.overflow);
        assert(
          overflowClosed !== "hidden",
          `[T5-06] body.style.overflow remained "${overflowClosed}" after closing #staff-edit-member-modal`,
        );

        assertCleanRuntime(telemetry, { label: "T5-06-edit-modal-a11y" });
      });
    },
  },

  // =========================================================================
  // T5-07 (A-05a & A-05b): Restricted sessionStorage StaffGate unlock + fast non-HTML gotoPage
  // =========================================================================
  {
    id: "T5-07",
    tier: 5,
    name: "A-05a/b: StaffGate unlocks cleanly when sessionStorage.setItem throws SecurityError & gotoPage(/robots.txt) resolves < 2000ms",
    features: ["A-05a", "A-05b"],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      resolvePin(runCtx, "staff");

      // Part 1 (A-05a): Simulate Safari Private / cross-origin iframe where sessionStorage.setItem throws SecurityError
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        await page.addInitScript(() => {
          const origSetItem = Storage.prototype.setItem;
          Storage.prototype.setItem = function patchedSetItem(key, value) {
            if (this === window.sessionStorage) {
              throw new DOMException("The operation is insecure.", "SecurityError");
            }
            return origSetItem.call(this, key, value);
          };
        });

        // 1a. Unlock via UI PIN pad (exercises StaffGate onUnlock -> writeStaffSession -> STAFF_EVENT)
        await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });
        assert(
          !(await page.locator("#staff-gate").isVisible().catch(() => false)),
          "[T5-07] #staff-gate must stay unlocked even when sessionStorage.setItem throws SecurityError.",
        );

        // 1b. Reload page so HttpOnly cookie sync path (StaffGate syncCookieAndStorage) runs under blocked sessionStorage
        await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
        assert(
          !(await page.locator("#staff-gate").isVisible().catch(() => false)),
          "[T5-07] Reloading with HttpOnly session cookie under blocked sessionStorage must stay unlocked (no re-lock).",
        );
        assert(
          await waitVisible(page.locator("#pos-member-code, #pos-checkout, #staff-pos-panel").first(), 10000),
          "[T5-07] Backoffice POS UI must render after reload under blocked sessionStorage.",
        );

        assertCleanRuntime(telemetry, { label: "T5-07-restricted-storage" });
      });

      // Part 2 (A-05b): Non-HTML /robots.txt must resolve cleanly in < 2000ms (no 10s React hydration stall)
      await withPage(runCtx, { viewport: VIEWPORTS.DESKTOP_1440 }, async (page, telemetry) => {
        const t0 = Date.now();
        const res = await gotoPage(page, `${runCtx.config.storefrontUrl}/robots.txt`);
        const elapsed = Date.now() - t0;

        assertEqual(res?.status(), 200, "[T5-07] /robots.txt must return HTTP 200");
        assert(
          elapsed < 2000,
          `[T5-07] gotoPage(/robots.txt) took ${elapsed}ms (expected < 2000ms; non-HTML early exit failed).`,
        );

        const bodyText = await page.evaluate(() => document.body?.innerText || "");
        assert(
          /User-agent/i.test(bodyText),
          `[T5-07] Expected /robots.txt content, got: ${bodyText.slice(0, 120)}`,
        );

        assertCleanRuntime(telemetry, { label: "T5-07-robots-timing" });
      });
    },
  },
];
