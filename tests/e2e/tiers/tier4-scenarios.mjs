import { execFileSync } from "node:child_process";
import {
  AssertionFailure,
  SkipTestError,
  assert,
  assertEqual,
  assertMatch,
  assertAllVisibleImagesLoaded,
  assertMobileInputFontSizes,
  assertNoFlatNavOrCategorySvgs,
  assertNoHorizontalOverflow,
  assertNoUntranslatedEnglish,
  assertPngImageSpec,
  assertTapTargets,
  assertZeroEmojis,
} from "../lib/assertions.mjs";
import { captureScreenshot, gotoPage, withPage } from "../lib/browser.mjs";
import { VIEWPORTS } from "../lib/config.mjs";
import {
  acceptAgeGate,
  attemptSingleInvalidPin,
  createMemberViaConsole,
  ensureEnoughMembersForPagination,
  findControl,
  findMemberStampScope,
  findSectionContainer,
  findSubTab,
  hasPinAvailable,
  makeUniqueThaiPhone,
  readAudioLog,
  readPosListTotal,
  requireMutationsAllowed,
  safeFetch,
  unlockBackoffice,
  waitForMemberPagination,
  waitVisible,
} from "../lib/helpers.mjs";

export const tier4Tests = [
  {
    id: "T4-01",
    tier: 4,
    name: "Night-Shift Cashier Rush (PIN -> 10/page search -> punch stamp -> POS drinks + discount + member -> VIP Slip PNG 1080xH)",
    features: [1, 3, 4, 7, 8, 13, 17],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "Night-Shift Cashier Rush full checkout & stamp workflow",
      );

      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          trackAudio: true,
          label: "T4-01-night-shift-rush",
        },
        async (page) => {
          // 1. Unlock PIN & ensure unmuted SFX
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });
          await page.evaluate(() => {
            window.localStorage.setItem("jg-sfx-muted", "0");
            window.dispatchEvent(new Event("jg-sfx-change"));
          });

          // 2. Ensure >= 11 members and confirm 10/page directory
          await ensureEnoughMembersForPagination(page, runCtx, 11);
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          const dir = await waitForMemberPagination(page, { expectedPage: 1 });
          assertEqual(
            dir.rowCount,
            10,
            "[T4-01] Stamp console must display strictly 10 members on page 1",
          );

          // 3. Register VIP customer, search, and punch +1 stamp with SFX
          const uniq = String(Date.now()).slice(-5);
          const vipNick = `กะดึกวีไอพี${uniq}`;
          await createMemberViaConsole(page, {
            nickname: vipNick,
            phone: makeUniqueThaiPhone(91),
            note: "ลูกค้ากะดึกประจำ",
            vipTag: "NIGHT-VIP",
          });

          const searchInput = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          await searchInput.fill(vipNick);
          await page.waitForTimeout(550);
          const row = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: vipNick })
            .first();
          await row.click();
          await page.waitForTimeout(300);

          const vipScope = await findMemberStampScope(page, vipNick, {
            preferKind: "kratom",
          });
          const beforeStampSfx = (await readAudioLog(page)).oscStarts.length;
          await vipScope.getByRole("button", { name: /\+1|ปั๊ม\s*1/ }).first().click();
          await page.waitForTimeout(600);
          assert(
            (await readAudioLog(page)).oscStarts.length > beforeStampSfx,
            "[T4-01] Stamp punch during Night-Shift Rush must fire SFX.",
          );

          // 4. Open POS -> add 2 drinks -> custom discount -> link member -> complete cash sale
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const posItems = page.locator('button[id^="pos-item-"]:not(:disabled)');
          assert(
            (await posItems.count()) >= 2,
            "[T4-01] Expected >= 2 enabled POS quick items (button[id^='pos-item-']:not(:disabled)).",
          );
          await posItems.nth(0).click();
          await posItems.nth(1).click();

          const memberPicker = page.locator("#pos-member-code").first();
          await memberPicker.fill(vipNick);
          await page.waitForTimeout(500);
          const opt = page
            .locator('[role="listbox"] [role="option"], [data-member-option], button')
            .filter({ hasText: vipNick })
            .first();
          assert(
            await waitVisible(opt, 4000),
            `[T4-01] POS Member Quick-Picker did not suggest member "${vipNick}".`,
          );
          await opt.click();

          const actualTotal = page.locator("#pos-actual-total").first();
          assert(
            await waitVisible(actualTotal, 3000),
            "[T4-01] POS custom total/discount input (#pos-actual-total) must be visible.",
          );
          const listTotal = await readPosListTotal(page);
          const discounted = Math.max(
            1,
            listTotal - Math.min(10, Math.floor(listTotal / 2)),
          );
          assert(
            discounted < listTotal,
            `[T4-01] Discounted total (${discounted}) must be strictly less than listTotal (${listTotal}).`,
          );
          await actualTotal.fill(String(discounted));

          const beforeSaleSfx = (await readAudioLog(page)).oscStarts.length;
          await page.locator("#pos-checkout").click();
          const receipt = page.locator("#pos-receipt");
          await receipt.waitFor({ state: "visible", timeout: 10000 });
          assert(
            (await readAudioLog(page)).oscStarts.length > beforeSaleSfx,
            "[T4-01] POS checkout during Night-Shift Rush must fire cashier SFX.",
          );

          // 5. Generate & verify VIP Slip Card PNG (1080xH)
          await receipt
            .getByRole("button", { name: /การ์ดสลิป\s*VIP|สลิป\s*VIP|PNG/i })
            .first()
            .click();
          const modal = page.locator('[role="dialog"]').last();
          await modal.waitFor({ state: "visible", timeout: 10000 });
          await assertPngImageSpec(
            page,
            modal.locator('img[src^="data:image/png"], img[src^="blob:"]').first(),
            {
              expectedWidth: 1080,
              minHeight: 900,
              minBytes: 15000,
              label: "T4-01-night-shift-vip-slip",
            },
          );
          await captureScreenshot(page, runCtx.config, "t4-01-night-shift-vip-slip");
        },
      );
    },
  },

  {
    id: "T4-02",
    tier: 4,
    name: "VIP Retention Campaign Workflow (Radar 7-9 & 10/10 -> copy Thai VIP message -> Heatmap all metrics/ranges -> stamp jump)",
    features: [5, 6, 15, 16],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          grantClipboard: true,
          label: "T4-02-vip-campaign",
        },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

          const radarHeading = page
            .getByText(/เรดาร์ลูกค้า\s*VIP|แต้มใกล้ครบ\s*10/)
            .first();
          assert(
            await waitVisible(radarHeading, 10000),
            "[T4-02] VIP Retention Radar missing on Executive Dashboard.",
          );
          const radarSection = findSectionContainer(radarHeading);

          // Inspect 10/10 & 7-9/10 segments; if any member present, copy VIP Thai message & verify non-vacuously
          let testedCopy = false;
          let jumpSegmentRe = null;
          for (const segRe of [/ใกล้ครบ\s*10|7[–-]9/, /พร้อมแลกฟรี|10\/10/]) {
            await findControl(radarSection, segRe).click();
            await page.waitForTimeout(300);

            const copyBtn = radarSection
              .getByRole("button", { name: /คัดลอกข้อความ|ทัก\s*VIP/ })
              .first();
            if (!testedCopy && (await waitVisible(copyBtn, 1500))) {
              // Clear clipboard beforehand so stale content can never produce a false pass
              await page
                .evaluate(() => navigator.clipboard.writeText(""))
                .catch(() => {});
              await copyBtn.click();
              await page.waitForTimeout(350);
              testedCopy = true;

              const clipText = (
                await page
                  .evaluate(() => navigator.clipboard.readText())
                  .catch(() => "")
              ).trim();

              if (clipText.length > 0) {
                assertMatch(
                  clipText,
                  /JAGUAR\s*SPK|@880beqva|แต้ม/i,
                  "[T4-02] Copied VIP follow-up message must contain JAGUAR SPK Thai copy",
                );
              } else {
                // NEVER silently pass on empty clipboard: require visible copy-confirmed toast or button state
                const toastConfirmed = await waitVisible(
                  page
                    .locator('[role="status"], [role="alert"], #staff-toast')
                    .filter({ hasText: /คัดลอก.*แล้ว|คัดลอกข้อความ/ })
                    .first(),
                  1500,
                );
                const btnConfirmed = await waitVisible(
                  radarSection
                    .getByRole("button", { name: /คัดลอก.*แล้ว/ })
                    .first(),
                  500,
                );
                assert(
                  toastConfirmed || btnConfirmed,
                  "[T4-02] Copy VIP message button produced empty clipboard AND no visible Thai copy-confirmed toast/state (/คัดลอก.*แล้ว/).",
                );
              }
            }

            if (
              !jumpSegmentRe &&
              (await radarSection.getByRole("button", { name: /ปั๊มแต้ม/ }).count()) > 0
            ) {
              jumpSegmentRe = segRe;
            }
          }

          await captureScreenshot(page, runCtx.config, "t4-02-vip-campaign-dash");

          // Inspect Peak Hour Heatmap across all 3 metrics x 4 ranges
          const heatHeading = page
            .getByText(/ช่วงเวลาทอง|Peak Hour Heatmap/i)
            .first();
          assert(
            await waitVisible(heatHeading, 8000),
            "[T4-02] Peak Hour Heatmap missing on Executive Dashboard.",
          );
          const heatSection = findSectionContainer(heatHeading);

          for (const metricRe of [/ยอดขาย/, /จำนวนบิล/, /ปั๊มแต้ม/]) {
            await findControl(heatSection, metricRe).click();
            await page.waitForTimeout(150);
          }
          for (const rangeRe of [/7\s*วัน/, /30\s*วัน/, /90\s*วัน/, /ทั้งหมด/]) {
            await findControl(heatSection, rangeRe).click();
            await page.waitForTimeout(200);
          }

          // Re-activate the remembered populated Radar segment before clicking 1-tap 'ปั๊มแต้ม'
          if (jumpSegmentRe) {
            await findControl(radarSection, jumpSegmentRe).click();
            await page.waitForTimeout(300);

            const jumpBtn = radarSection
              .getByRole("button", { name: /ปั๊มแต้ม/ })
              .first();
            assert(
              await waitVisible(jumpBtn, 3000),
              "[T4-02] Expected visible 'ปั๊มแต้ม' button on populated Retention Radar segment.",
            );
            await jumpBtn.click();
            await page.waitForTimeout(600);
            const inStamp = await waitVisible(
              page
                .locator(
                  'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
                )
                .first(),
              5000,
            );
            assert(
              inStamp,
              "[T4-02] 1-tap 'ปั๊มแต้ม' from Retention Radar must jump to Stamp Console.",
            );
          }
        },
      );
    },
  },

  {
    id: "T4-03",
    tier: 4,
    name: "Full Backoffice Navigation & Catalog/Finance Sweep on Mobile 390x844 (all 7 workspaces + sub-tabs + tap targets)",
    features: [2, 9, 10, 11, 12, 17],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.MOBILE_390, label: "T4-03-mobile-backoffice-sweep" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });

          await assertNoFlatNavOrCategorySvgs(
            page,
            '#mobile-bottom-nav, nav[aria-label="แถบนำทางหลักมือถือ"]',
            "T4-03-mobile-bottom-nav",
          );
          await assertTapTargets(
            page,
            "#mobile-bottom-nav button, #mobile-bottom-nav a",
            {
              minWidth: 44,
              minHeight: 44,
              label: "T4-03-mobile-bottom-nav-targets",
            },
          );

          // Verify #mobile-header-popover Escape dismissal on mobile Backoffice
          const headerMore = page.locator("#mobile-header-more").first();
          assert(
            await waitVisible(headerMore, 4000),
            "[T4-03] Missing #mobile-header-more button on mobile Backoffice header.",
          );
          await headerMore.click();
          const headerPopover = page.locator("#mobile-header-popover").first();
          await headerPopover.waitFor({ state: "visible", timeout: 4000 });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(250);
          assert(
            !(await headerPopover.isVisible().catch(() => false)),
            "[T4-03] Pressing Escape must dismiss #mobile-header-popover.",
          );

          const targets = [
            { view: "pos", shot: "t4-03-mobile-pos" },
            { view: "orders" },
            { view: "stamp", shot: "t4-03-mobile-stamp" },
            { view: "dash", shot: "t4-03-mobile-dash" },
            { view: "stock" },
            { view: "menu" },
            { view: "ledger", shot: "t4-03-mobile-ledger" },
            { view: "vault" },
            { view: "shift" },
            { view: "settings" },
          ];

          for (const step of targets) {
            await gotoPage(
              page,
              `${runCtx.config.backofficeUrl}/staff?view=${step.view}`,
            );
            await page.waitForTimeout(400);
            await assertNoHorizontalOverflow(page, `T4-03-mobile-${step.view}`);
            await assertZeroEmojis(page, `T4-03-mobile-${step.view}`);
            await assertAllVisibleImagesLoaded(page, `T4-03-mobile-${step.view}`);
            await assertMobileInputFontSizes(page, `T4-03-mobile-${step.view}`, 16);

            // On POS view: verify client-side ticket stepper tap targets >= 44px (ZERO checkout / ZERO DB write)
            if (step.view === "pos") {
              const enabledPosBtn = page
                .locator('button[id^="pos-item-"]:not(:disabled)')
                .first();
              assert(
                await waitVisible(enabledPosBtn, 6000),
                "[T4-03] Expected enabled POS item button on mobile /staff?view=pos.",
              );
              await enabledPosBtn.click();
              const stepperBtn = page.locator("#pos-ticket-lines button").first();
              assert(
                await waitVisible(stepperBtn, 4000),
                "[T4-03] Expected POS ticket line stepper buttons inside #pos-ticket-lines on mobile.",
              );
              await assertTapTargets(page, "#pos-ticket-lines button", {
                minWidth: 44,
                minHeight: 44,
                label: "T4-03-mobile-pos-steppers",
              });
              const clearBtn = page.locator("#pos-clear").first();
              if (await waitVisible(clearBtn, 1500)) {
                await clearBtn.click();
              }
            }

            // Also sweep settings sub-tabs (bot & logs)
            if (step.view === "settings") {
              for (const subRe of [/บอท|Telegram/i, /บันทึก|ระบบ/]) {
                const tab = findSubTab(page, subRe);
                assert(
                  await waitVisible(tab, 4000),
                  `[T4-03] Settings workspace missing sub-tab matching ${subRe} on mobile.`,
                );
                await tab.click();
                await page.waitForTimeout(300);
                await assertNoHorizontalOverflow(page, `T4-03-settings-${subRe}`);
                await assertZeroEmojis(page, `T4-03-settings-${subRe}`);
              }
            }

            if (step.shot) {
              await captureScreenshot(page, runCtx.config, step.shot);
            }
          }
        },
      );
    },
  },

  {
    id: "T4-04",
    tier: 4,
    name: "Customer Mobile Storefront Journey (390x844: AgeGate -> / -> cart -> /promo, /card, /cannabis-card, /links, /track)",
    features: [18, 19, 20],
    mutates: false,
    auth: "none",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.MOBILE_390,
          acceptAge: false,
          label: "T4-04-customer-mobile-journey",
        },
        async (page) => {
          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);

          // Image preload budget check on '/'
          const preloads = await page.evaluate(
            () =>
              document.querySelectorAll('link[rel="preload"][as="image"]').length,
          );
          assert(
            preloads < 5,
            `[T4-04] Storefront '/' exceeded image preload budget: ${preloads} (must be < 5).`,
          );

          // No AgeGate / InstallAppPrompt collision on fresh context
          await page.waitForTimeout(1500);
          assert(
            !(await page.locator("#pwa-install-banner").isVisible().catch(() => false)),
            "[T4-04] InstallAppPrompt collided with AgeGate on fresh mobile visit.",
          );

          await acceptAgeGate(page);
          await assertNoHorizontalOverflow(page, "T4-04-home-390");
          await assertZeroEmojis(page, "T4-04-home-390");
          await assertAllVisibleImagesLoaded(page, "T4-04-home-390");
          await assertNoUntranslatedEnglish(page, undefined, "T4-04-home-390");
          await captureScreenshot(page, runCtx.config, "t4-04-mobile-home");

          // Add an item & open cart drawer
          await page
            .locator('button[id^="add-"]:not(:disabled), button[aria-label^="เพิ่ม "]:not(:disabled)')
            .first()
            .click();
          await page.waitForTimeout(250);
          await page.locator("#dock-cartbar, #header-cart").first().click();
          const cart = page
            .locator('[role="dialog"]')
            .filter({ hasText: /ตะกร้า/ })
            .first();
          await cart.waitFor({ state: "visible", timeout: 5000 });
          await assertZeroEmojis(page, "T4-04-cart-drawer");
          await assertNoUntranslatedEnglish(page, undefined, "T4-04-cart-drawer");
          await page.locator("#cart-close").first().click();
          await page.waitForTimeout(200);

          // Traverse customer routes
          const customerRoutes = [
            { path: "/promo" },
            { path: "/card" },
            { path: "/cannabis-card" },
            { path: "/links", shot: "t4-04-mobile-links" },
            { path: "/track", shot: "t4-04-mobile-track" },
          ];
          for (const r of customerRoutes) {
            await gotoPage(page, `${runCtx.config.storefrontUrl}${r.path}`);
            await assertNoHorizontalOverflow(page, `T4-04-${r.path}-390`);
            await assertZeroEmojis(page, `T4-04-${r.path}-390`);
            await assertAllVisibleImagesLoaded(page, `T4-04-${r.path}-390`);
            await assertNoUntranslatedEnglish(page, undefined, `T4-04-${r.path}-390`);
            await assertMobileInputFontSizes(page, `T4-04-${r.path}-inputs`, 16);
            if (r.shot) {
              await captureScreenshot(page, runCtx.config, r.shot);
            }
          }
        },
      );
    },
  },

  {
    id: "T4-05",
    tier: 4,
    name: "Live Production SEO / PWA / Edge Full Audit (robots, sitemap, manifest icons, per-route canonicals, brand-check, edge headers)",
    features: [20],
    mutates: false,
    auth: "none",
    async run(runCtx) {
      const { storefrontUrl, backofficeUrl, mode, repoRoot } = runCtx.config;

      // 1. /robots.txt & /sitemap.xml
      const robots = await safeFetch(`${storefrontUrl}/robots.txt`);
      assertEqual(robots.status, 200, "[T4-05] /robots.txt must return 200");
      assertMatch(robots.text, /Disallow:\s*\/staff/i, "[T4-05] /robots.txt must disallow /staff");

      const sitemap = await safeFetch(`${storefrontUrl}/sitemap.xml`);
      assertEqual(sitemap.status, 200, "[T4-05] /sitemap.xml must return 200");
      assertMatch(sitemap.text, /<urlset/i, "[T4-05] /sitemap.xml must be valid XML");

      // 2. /manifest.webmanifest + verify listed icons actually resolve with HTTP 200
      const manifestRes = await safeFetch(`${storefrontUrl}/manifest.webmanifest`);
      assertEqual(manifestRes.status, 200, "[T4-05] /manifest.webmanifest must return 200");
      let manifest;
      try {
        manifest = JSON.parse(manifestRes.text);
      } catch (err) {
        throw new AssertionFailure(
          `[T4-05] /manifest.webmanifest is not valid JSON: ${err.message}`,
        );
      }
      assert(Boolean(manifest.id), "[T4-05] manifest.webmanifest missing 'id'.");
      assertEqual(manifest.lang, "th", "[T4-05] manifest.webmanifest lang must be 'th'");
      assert(
        Array.isArray(manifest.categories) && manifest.categories.length > 0,
        "[T4-05] manifest.webmanifest missing categories.",
      );
      assert(
        Array.isArray(manifest.icons) && manifest.icons.length > 0,
        "[T4-05] manifest.webmanifest missing icons.",
      );
      for (const icon of manifest.icons.slice(0, 4)) {
        const iconUrl = new URL(icon.src, storefrontUrl).href;
        const iconRes = await safeFetch(iconUrl, { method: "HEAD" });
        assertEqual(
          iconRes.status,
          200,
          `[T4-05] Manifest icon ${iconUrl} returned HTTP ${iconRes.status}`,
        );
      }

      // 3. Per-route SEO head verification
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          acceptAge: true,
          label: "T4-05-seo-routes",
        },
        async (page) => {
          const publicRoutes = ["/", "/promo", "/links", "/track", "/card", "/cannabis-card"];
          for (const route of publicRoutes) {
            await gotoPage(page, `${storefrontUrl}${route}`);
            const meta = await page.evaluate(() => ({
              title: document.title || "",
              desc:
                document
                  .querySelector('meta[name="description"]')
                  ?.getAttribute("content") ||
                document
                  .querySelector('meta[property="og:description"]')
                  ?.getAttribute("content") ||
                "",
              canonical:
                document
                  .querySelector('link[rel="canonical"]')
                  ?.getAttribute("href") || "",
              preloads:
                document.querySelectorAll('link[rel="preload"][as="image"]').length,
              jsonLd: document.querySelectorAll('script[type="application/ld+json"]')
                .length,
            }));

            assert(
              meta.title.trim().length > 0,
              `[T4-05] Route ${route} has empty <title>.`,
            );
            assert(
              meta.desc.trim().length > 10,
              `[T4-05] Route ${route} missing meta description.`,
            );
            assert(
              /^https?:\/\//.test(meta.canonical),
              `[T4-05] Route ${route} missing <link rel="canonical"> (got ${JSON.stringify(meta.canonical)}).`,
            );
            if (route === "/") {
              assert(
                meta.preloads < 5,
                `[T4-05] Route '/' has ${meta.preloads} image preloads (must be < 5).`,
              );
              assert(
                meta.jsonLd > 0,
                "[T4-05] Route '/' missing LocalBusiness JSON-LD script.",
              );
            }
          }
        },
      );

      // 4. Brand gate CLI
      const brandOut = execFileSync("node", ["scripts/brand-check.mjs"], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      const brand = JSON.parse(brandOut);
      assert(
        brand.ok === true && brand.warnings === 0,
        `[T4-05] brand-check.mjs failed: ${brandOut}`,
      );

      // 5. Edge headers & caching
      const brandHead = await safeFetch(
        `${storefrontUrl}/brand/logo-hd-2026/logo-hero.webp`,
        { method: "HEAD" },
      );
      assertEqual(brandHead.status, 200, "[T4-05] Static /brand asset must return 200");

      if (mode === "live") {
        const cc = brandHead.headers.get("cache-control") || "";
        const m = cc.match(/max-age=(\d+)/i);
        assert(
          m && Number(m[1]) > 0,
          `[T4-05] Live /brand/** Cache-Control must set max-age > 0 (got "${cc}").`,
        );

        const opsRoot = await safeFetch(`${backofficeUrl}/`, {
          redirect: "manual",
        });
        assert(
          [301, 302, 307, 308].includes(opsRoot.status),
          `[T4-05] Live ${backofficeUrl}/ must redirect to /staff (got HTTP ${opsRoot.status}).`,
        );
        assertMatch(
          opsRoot.headers.get("location") || "",
          /\/staff\b/,
          `[T4-05] Live ${backofficeUrl}/ redirect location must include /staff`,
        );

        const opsStaff = await safeFetch(`${backofficeUrl}/staff`, {
          redirect: "manual",
        });
        const xRobots =
          opsRoot.headers.get("x-robots-tag") ||
          opsStaff.headers.get("x-robots-tag") ||
          "";
        assertMatch(
          xRobots,
          /noindex/i,
          `[T4-05] Live ${backofficeUrl} must emit X-Robots-Tag: noindex`,
        );
      }
    },
  },

  {
    id: "T4-06",
    tier: 4,
    name: "Error boundary, offline resilience, safe invalid PIN & standalone Admin Console parity (/customers, /dashboard, /orders)",
    features: [10, 11, 12, 13, 19],
    mutates: false,
    auth: "optional-staff",
    async run(runCtx) {
      // Part A: Public resilience (404/error localization + offline banner + optional single invalid PIN if budget unused)
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.MOBILE_390,
          acceptAge: true,
          allowConsolePatterns: [/404|401|Failed to load resource|ERR_INTERNET_DISCONNECTED/i],
          label: "T4-06-public-resilience",
        },
        async (page, _telemetry, context) => {
          // 1. Unknown route resilience: non-blank Thai recovery UI (no raw English 'Something went wrong')
          await gotoPage(
            page,
            `${runCtx.config.storefrontUrl}/non-existent-e2e-route-404`,
          );
          const notFoundText = (await page.evaluate(() => document.body?.innerText || "")).trim();
          assert(
            notFoundText.length > 10,
            "[T4-06] Unknown route rendered a blank screen instead of recovery UI.",
          );
          assertMatch(
            notFoundText,
            /[\u0E00-\u0E7F]/,
            "[T4-06] 404 recovery page must render localized Thai copy",
          );
          await assertNoUntranslatedEnglish(page, undefined, "T4-06-404-route");

          // 2. Offline banner behavior via context.setOffline(true) with guaranteed online restore
          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);
          const offlineBanner = page
            .locator('[role="status"]')
            .filter({ hasText: /ขาดการเชื่อมต่อเน็ต|ออฟไลน์/ })
            .first();
          try {
            await context.setOffline(true);
            await page.evaluate(() => window.dispatchEvent(new Event("offline")));
            await page.waitForTimeout(400);

            assert(
              await waitVisible(offlineBanner, 4000),
              "[T4-06] Offline status banner (role='status' containing 'ขาดการเชื่อมต่อเน็ต') did not appear when offline.",
            );
          } finally {
            await context.setOffline(false).catch(() => {});
            await page
              .evaluate(() => window.dispatchEvent(new Event("online")))
              .catch(() => {});
          }
          await page.waitForTimeout(400);
          assert(
            !(await offlineBanner.isVisible().catch(() => false)),
            "[T4-06] Offline status banner did not clear after restoring online connection.",
          );

          // 3. Safe single invalid PIN check (skipped automatically if T2-07 already consumed the 1-attempt budget)
          await attemptSingleInvalidPin(page, runCtx);
        },
      );

      // Part B: Standalone Admin Console parity (/customers, /dashboard, /orders)
      if (!hasPinAvailable(runCtx, "staff")) {
        throw new SkipTestError(
          "Public 404/offline/PIN-gate resilience passed; set STAFF_PIN to audit standalone AdminShell parity (/customers, /dashboard, /orders).",
        );
      }

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.MOBILE_390, label: "T4-06-admin-parity-mobile" },
        async (page) => {
          await unlockBackoffice(page, runCtx, {
            role: "staff",
            routePath: "/customers",
          });

          const adminRoutes = ["/customers", "/dashboard", "/orders"];
          for (const route of adminRoutes) {
            await gotoPage(page, `${runCtx.config.backofficeUrl}${route}`);
            await page.waitForTimeout(450);

            await assertNoHorizontalOverflow(page, `T4-06-admin${route}-390`);
            await assertZeroEmojis(page, `T4-06-admin${route}`);
            await assertAllVisibleImagesLoaded(page, `T4-06-admin${route}`);
            await assertMobileInputFontSizes(page, `T4-06-admin${route}-inputs`, 16);

            // Verify visible standalone AdminShell nav (nav / [role="navigation"] / .admin-nav-scroll / parent of visible a[id^="admin-tab-"])
            const visibleNavAttr = await page.evaluate(() => {
              for (const stale of document.querySelectorAll("[data-e2e-visible-admin-nav]")) {
                stale.removeAttribute("data-e2e-visible-admin-nav");
              }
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

              const candidates = [
                ...document.querySelectorAll('nav, [role="navigation"], .admin-nav-scroll'),
              ];
              for (const el of candidates) {
                if (!isVis(el)) continue;
                const links = [...el.querySelectorAll("a, button")].filter(isVis);
                if (links.length >= 3) {
                  el.setAttribute("data-e2e-visible-admin-nav", "1");
                  return '[data-e2e-visible-admin-nav="1"]';
                }
              }

              const firstTab = [...document.querySelectorAll('a[id^="admin-tab-"]')].find(
                isVis,
              );
              if (firstTab?.parentElement && isVis(firstTab.parentElement)) {
                firstTab.parentElement.setAttribute("data-e2e-visible-admin-nav", "1");
                return '[data-e2e-visible-admin-nav="1"]';
              }
              return "";
            });
            assert(
              Boolean(visibleNavAttr),
              `[T4-06] Expected visible AdminShell navigation container (nav / .admin-nav-scroll / admin-tab-*) on ${route} at 390x844.`,
            );
            await assertNoFlatNavOrCategorySvgs(
              page,
              visibleNavAttr,
              `T4-06-admin-nav${route}`,
            );

            // Unified SFX mute toggle parity in AdminShell
            const adminSfx = page
              .locator('button[aria-label*="เสียง"], #admin-sfx-toggle')
              .first();
            assert(
              await waitVisible(adminSfx, 3000),
              `[T4-06] Standalone AdminShell on ${route} missing unified SFX mute toggle.`,
            );

            // /customers must enforce <= 10 rows/page parity
            if (route === "/customers") {
              const custInfo = await waitForMemberPagination(page);
              assert(
                custInfo.rowCount <= 10,
                `[T4-06] Standalone /customers rendered ${custInfo.rowCount} rows (must match 10/page parity).`,
              );
            }
          }
        },
      );
    },
  },
];
