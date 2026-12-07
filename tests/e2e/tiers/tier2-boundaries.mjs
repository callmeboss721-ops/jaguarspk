import {
  SkipTestError,
  assert,
  assertEqual,
  assertMatch,
  assertNoHorizontalOverflow,
  assertPngImageSpec,
} from "../lib/assertions.mjs";
import { captureScreenshot, gotoPage, withPage } from "../lib/browser.mjs";
import { VIEWPORTS } from "../lib/config.mjs";
import {
  acceptAgeGate,
  attemptSingleInvalidPin,
  createMemberViaConsole,
  findControl,
  findMemberStampScope,
  findSectionContainer,
  hasPinAvailable,
  inspectMemberPagination,
  logoutBackoffice,
  makeUniqueThaiPhone,
  readPosListTotal,
  requireMutationsAllowed,
  unlockBackoffice,
  waitForMemberPagination,
  waitVisible,
} from "../lib/helpers.mjs";

export const tier2Tests = [
  {
    id: "T2-01",
    tier: 2,
    name: "Member search boundaries (empty query, Thai partial substring, exact 6-digit PIN, non-matching empty state)",
    features: [3, 13],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T2-01-search-boundaries" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

          const searchInput = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          assert(
            await waitVisible(searchInput, 8000),
            "[T2-01] Search input missing on /staff?view=stamp.",
          );

          // 1. Read-only check: Empty query renders paginated list <= 10
          await searchInput.fill("");
          const emptyInfo = await waitForMemberPagination(page);
          assert(
            emptyInfo.hasPageIndicator,
            "[T2-01] Empty search must display paginated member console (/หน้า X / Y/).",
          );
          assert(
            emptyInfo.rowCount <= 10,
            `[T2-01] Empty search rendered ${emptyInfo.rowCount} rows (must be <= 10).`,
          );

          // 2. Read-only check: Non-matching query renders 0 rows & clean Thai empty state
          await searchInput.fill("___NO_SUCH_MEMBER_ZZZ_99999___");
          await page.waitForTimeout(650);
          const noneInfo = await inspectMemberPagination(page);
          assertEqual(
            noneInfo.rowCount,
            0,
            "[T2-01] Non-matching search query must render strictly 0 member rows",
          );
          const bodyAfterNone = await page.locator("main, body").first().innerText();
          assertMatch(
            bodyAfterNone,
            /ไม่พบสมาชิก|ไม่พบรายการ|ไม่พบข้อมูล/,
            "[T2-01] Non-matching search must show clean Thai empty-state copy",
          );

          // 3. Read-only check: Partial Thai/name substring search against existing directory rows (if populated)
          await searchInput.fill("");
          const baseInfo = await waitForMemberPagination(page);
          if (baseInfo.rowCount > 0) {
            const cleanName = baseInfo.primaryNames.find((n) => n.length >= 2);
            assert(
              Boolean(cleanName),
              `[T2-01] Expected extractable member name from populated directory (${JSON.stringify(baseInfo.rowSummaries.slice(0, 3))}).`,
            );
            const sub = cleanName.slice(0, Math.min(3, cleanName.length));
            await searchInput.fill(sub);
            await page.waitForTimeout(600);
            const subInfo = await inspectMemberPagination(page);
            assert(
              subInfo.rowCount >= 1 && subInfo.rowCount <= 10,
              `[T2-01] Read-only partial substring "${sub}" should match 1..10 member(s), got ${subInfo.rowCount}.`,
            );
            await searchInput.fill("");
            await waitForMemberPagination(page);
          }

          // 4. Deterministic Thai partial substring & exact 6-digit PIN lookup (requires mutating mode)
          requireMutationsAllowed(
            runCtx.config,
            "T2-01 deterministic 6-digit PIN seeding requires mutating mode",
          );

          const uniq = String(Date.now()).slice(-4);
          const seedNick = `ค้นหาขอบเขต${uniq}`;
          const seedPin = `65${uniq}`;
          await createMemberViaConsole(page, {
            nickname: seedNick,
            phone: makeUniqueThaiPhone(21),
            pin: seedPin,
            note: "ทดสอบค้นหาขอบเขต",
          });

          // Empty query confirms seeded member exists within <= 10/page
          await searchInput.fill("");
          const seededList = await waitForMemberPagination(page);
          assert(
            seededList.hasPageIndicator &&
              seededList.rowCount >= 1 &&
              seededList.rowCount <= 10,
            `[T2-01] Expected 1..10 paginated rows after seeding, got ${seededList.rowCount}.`,
          );

          // Strict partial Thai substring match (zero silent skip)
          const partialThai = seedNick.slice(0, 7);
          await searchInput.fill(partialThai);
          await page.waitForTimeout(600);
          const partialInfo = await inspectMemberPagination(page);
          const partialBody = await page.locator("main, body").first().innerText();
          assert(
            partialInfo.rowCount >= 1 &&
              partialInfo.rowCount <= 10 &&
              partialBody.includes(seedNick),
            `[T2-01] Partial Thai substring "${partialThai}" failed to surface "${seedNick}" (rowCount=${partialInfo.rowCount}).`,
          );

          // Strict exact 6-digit PIN match (zero silent skip)
          await searchInput.fill(seedPin);
          await page.waitForTimeout(600);
          const pinInfo = await inspectMemberPagination(page);
          const pinBody = await page.locator("main, body").first().innerText();
          assert(
            pinInfo.rowCount >= 1 && pinBody.includes(seedNick),
            `[T2-01] Exact 6-digit PIN "${seedPin}" search failed to surface "${seedNick}" (rowCount=${pinInfo.rowCount}).`,
          );
        },
      );
    },
  },

  {
    id: "T2-02",
    tier: 2,
    name: "Pagination boundaries (page 1 Prev disabled, last page Next disabled, out-of-range ?page=999 clamped)",
    features: [3, 13],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T2-02-pagination-bounds" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

          const info = await waitForMemberPagination(page);
          assert(
            info.hasPageIndicator,
            "[T2-02] Pagination indicator (/หน้า X / Y/) missing on /staff?view=stamp.",
          );

          const prevBtn = page
            .getByRole("button", { name: /ก่อนหน้า|ย้อนกลับ|Prev/i })
            .first();
          const nextBtn = page
            .getByRole("button", { name: /ถัดไป|Next/i })
            .first();
          assert(
            (await waitVisible(prevBtn, 4000)) &&
              (await waitVisible(nextBtn, 4000)),
            "[T2-02] Pagination Prev/Next controls missing.",
          );

          // Page 1: Prev MUST be disabled
          assertEqual(info.currentPage, 1, "[T2-02] Initial page must be 1");
          assert(
            await prevBtn.isDisabled(),
            "[T2-02] Previous page button MUST be disabled on Page 1.",
          );

          // Out-of-range query ?page=999 must clamp gracefully without crash or NaN
          await gotoPage(
            page,
            `${runCtx.config.backofficeUrl}/staff?view=stamp&page=999`,
          );
          const clamped = await waitForMemberPagination(page);
          assert(
            clamped.hasPageIndicator,
            "[T2-02] Out-of-range ?page=999 broke pagination indicator.",
          );
          assert(
            clamped.currentPage >= 1 &&
              clamped.currentPage <= Math.max(1, clamped.totalPages || 1),
            `[T2-02] Out-of-range ?page=999 was not clamped cleanly (got page ${clamped.currentPage}/${clamped.totalPages}).`,
          );
          assert(
            clamped.rowCount <= 10,
            `[T2-02] Clamped ?page=999 rendered ${clamped.rowCount} rows (must be <= 10).`,
          );

          // Return to Page 1 & verify last-page Next button disabled (safe even for >160 members)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          let curInfo = await waitForMemberPagination(page, { expectedPage: 1 });
          assert(
            curInfo.hasPageIndicator && typeof curInfo.currentPage === "number",
            `[T2-02] Pagination indicator failed to reload on /staff?view=stamp (got ${JSON.stringify(curInfo)}).`,
          );
          const totalPages = Math.max(1, curInfo.totalPages || 1);

          if (totalPages <= 15) {
            while (curInfo.currentPage < totalPages && !(await nextBtn.isDisabled())) {
              const targetPage = curInfo.currentPage + 1;
              await nextBtn.click();
              curInfo = await waitForMemberPagination(page, {
                expectedPage: targetPage,
              });
            }
            assertEqual(
              curInfo.currentPage,
              totalPages,
              "[T2-02] Stepping Next must reach the final page",
            );
            assert(
              await nextBtn.isDisabled(),
              `[T2-02] Next page button MUST be disabled on the last page (page ${curInfo.currentPage}/${curInfo.totalPages}).`,
            );
            assert(
              curInfo.rowCount <= 10,
              `[T2-02] Last page must render <= 10 rows, got ${curInfo.rowCount}.`,
            );
          } else {
            // Large dataset (>15 pages): verify Page 1 -> Page 2 transition, then verify last page via ?page=999 or narrowed filter
            await nextBtn.click();
            const page2 = await waitForMemberPagination(page, { expectedPage: 2 });
            assertEqual(page2.currentPage, 2, "[T2-02] Clicking Next must advance to page 2");

            await gotoPage(
              page,
              `${runCtx.config.backofficeUrl}/staff?view=stamp&page=999`,
            );
            const jumpLast = await waitForMemberPagination(page);
            if (jumpLast.currentPage === jumpLast.totalPages) {
              assert(
                await nextBtn.isDisabled(),
                `[T2-02] Next page button MUST be disabled on clamped last page (${jumpLast.currentPage}/${jumpLast.totalPages}).`,
              );
              assert(
                jumpLast.rowCount <= 10,
                `[T2-02] Clamped last page must render <= 10 rows, got ${jumpLast.rowCount}.`,
              );
            } else {
              // Narrow with a clean member name so totalPages <= 5, walk to its last page, and verify Next disabled
              const searchInput = page
                .locator(
                  'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
                )
                .first();
              const cleanName = curInfo.primaryNames.find((n) => n.length >= 2) || "";
              assert(
                cleanName.length >= 2,
                "[T2-02] Large dataset (>15 pages) requires a clean member name to narrow & verify last-page Next disabled.",
              );
              await searchInput.fill(cleanName);
              await page.waitForTimeout(600);
              let narrowInfo = await waitForMemberPagination(page);
              let steps = 0;
              while (
                narrowInfo.currentPage < Math.max(1, narrowInfo.totalPages || 1) &&
                !(await nextBtn.isDisabled()) &&
                steps < 10
              ) {
                const targetPage = narrowInfo.currentPage + 1;
                await nextBtn.click();
                narrowInfo = await waitForMemberPagination(page, {
                  expectedPage: targetPage,
                });
                steps += 1;
              }
              assert(
                await nextBtn.isDisabled(),
                `[T2-02] Next page button MUST be disabled on narrowed last page (${narrowInfo.currentPage}/${narrowInfo.totalPages}).`,
              );
              assert(
                narrowInfo.rowCount <= 10,
                `[T2-02] Narrowed last page must render <= 10 rows, got ${narrowInfo.rowCount}.`,
              );
            }
          }
        },
      );
    },
  },

  {
    id: "T2-03",
    tier: 2,
    name: "Stamp 10/10 overflow protection & redeem reset strictly to 0 (never <0 or >10)",
    features: [4, 13],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "stamp 10/10 overflow & redeem reset boundary test",
      );

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T2-03-stamp-bounds" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

          const uniq = String(Date.now()).slice(-5);
          const nick = `เต็มสิบ${uniq}`;
          await createMemberViaConsole(page, {
            nickname: nick,
            phone: makeUniqueThaiPhone(71),
          });

          const searchInput = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          await searchInput.fill(nick);
          await page.waitForTimeout(550);

          const row = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: nick })
            .first();
          assert(
            await waitVisible(row, 5000),
            `[T2-03] Could not find freshly created member "${nick}".`,
          );
          await row.click();
          await page.waitForTimeout(350);

          const kratomScope = await findMemberStampScope(page, nick, {
            preferKind: "kratom",
          });

          // At 0/10, verify -1 / −1 adjust cannot make points negative
          const minusBtn = kratomScope
            .getByRole("button", { name: /[-−]1|ลดแต้ม|แก้ไข\s*[-−]1/ })
            .first();
          if (
            (await waitVisible(minusBtn, 1500)) &&
            !(await minusBtn.isDisabled())
          ) {
            await minusBtn.click();
            await page.waitForTimeout(400);
          }
          const zeroBody = await kratomScope.innerText();
          assert(
            !zeroBody.includes("-1/10") &&
              !zeroBody.includes("-1 / 10") &&
              !zeroBody.includes("−1/10"),
            "[T2-03] Stamp balance went negative (-1/10)!",
          );

          // Punch up to 10/10 strictly inside kratomScope (use +5 twice if present, else +1 ten times)
          const plus5 = kratomScope.getByRole("button", { name: /\+5/ }).first();
          const plus1 = kratomScope.getByRole("button", { name: /\+1|ปั๊ม\s*1/ }).first();
          if (await waitVisible(plus5, 2000)) {
            await plus5.click();
            await page.waitForTimeout(500);
            await plus5.click();
            await page.waitForTimeout(500);
          } else {
            assert(
              await waitVisible(plus1, 3000),
              "[T2-03] Neither +5 nor +1 stamp button visible inside member's Kratom stamp scope.",
            );
            for (let i = 0; i < 10; i += 1) {
              await plus1.click();
              await page.waitForTimeout(250);
            }
          }

          const atTenText = await kratomScope.innerText();
          assertMatch(
            atTenText,
            /(?<!\d)10\s*\/\s*10/,
            `[T2-03] Expected member "${nick}" to reach 10/10 stamps`,
          );

          // Overflow guard: attempting another +1 at 10/10 MUST be disabled or rejected without exceeding 10
          if (
            (await waitVisible(plus1, 1500)) &&
            !(await plus1.isDisabled())
          ) {
            await plus1.click();
            await page.waitForTimeout(450);
          }
          const overflowText = await kratomScope.innerText();
          assert(
            !overflowText.includes("11/10") && !overflowText.includes("11 / 10"),
            "[T2-03] Stamp balance overflowed past 10/10 (found 11/10)!",
          );

          // Redeem free reward -> resets strictly to 0/10
          const redeemBtn = kratomScope
            .getByRole("button", { name: /แลก.*ฟรี/ })
            .first();
          assert(
            (await waitVisible(redeemBtn, 4000)) &&
              (await redeemBtn.isEnabled()),
            "[T2-03] Redeem Free button (/แลก.*ฟรี/) must be visible and enabled at 10/10.",
          );
          await redeemBtn.click();
          await page.waitForTimeout(700);

          // Reload to confirm 0/10 persisted AND 10/10 is gone
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          await searchInput.fill(nick);
          await page.waitForTimeout(600);
          const postRedeemRow = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: nick })
            .first();
          const postRedeemText = await postRedeemRow.innerText();
          assertMatch(
            postRedeemText,
            /(?<!\d)0\s*\/\s*10/,
            "[T2-03] Redeeming at 10/10 must reset card strictly to 0/10",
          );
          assert(
            !/(?<!\d)10\s*\/\s*10/.test(postRedeemText),
            `[T2-03] Redeemed member "${nick}" still shows 10/10 after redeem!`,
          );
        },
      );
    },
  },

  {
    id: "T2-04",
    tier: 2,
    name: "Zero-data / sparse-data authentic empty states on VIP Retention Radar & Peak Hour Heatmap",
    features: [5, 6, 15, 16],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T2-04-authentic-empty" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

          const radarHeading = page
            .getByText(/เรดาร์ลูกค้า\s*VIP|แต้มใกล้ครบ\s*10/)
            .first();
          assert(
            await waitVisible(radarHeading, 10000),
            "[T2-04] VIP Retention Radar section missing on Executive Dashboard.",
          );
          const radarSection = findSectionContainer(radarHeading);

          const forbiddenMockData = [
            /สมชาย\s*ตัวอย่าง/,
            /Mock\s*VIP/i,
            /Lorem\s+ipsum/i,
            /081-000-0000/,
            /080-000-0000/,
          ];

          for (const segRe of [/พร้อมแลกฟรี|10\/10/, /ใกล้ครบ\s*10|7[–-]9/, /VIP\s*เงียบหาย|เงียบหาย/]) {
            const tab = findControl(radarSection, segRe);
            assert(
              await waitVisible(tab, 5000),
              `[T2-04] Missing Retention Radar segment tab matching ${segRe}.`,
            );
            await tab.click();
            await page.waitForTimeout(250);

            const tabLabel = await tab.innerText();
            const cleanedLabel = tabLabel
              .replace(/\b10\s*\/\s*10\b/g, "")
              .replace(/ใกล้ครบ\s*10/g, "")
              .replace(/\b7\s*[–-]\s*9\b/g, "")
              .replace(/(?<!\d)\d+\s*วัน/g, "")
              .trim();
            const countMatch =
              cleanedLabel.match(/(\d+)\s*(?:คน|ราย(?:การ)?)/) ||
              cleanedLabel.match(/\((\d+)\)/) ||
              cleanedLabel.match(/(\d+)\s*$/) ||
              cleanedLabel.match(/\b(\d+)\b/);
            assert(
              Boolean(countMatch),
              `[T2-04] Segment tab "${tabLabel.trim()}" missing numeric KPI badge count (cleaned="${cleanedLabel}").`,
            );
            const kpiCount = Number(countMatch[1]);

            const renderedCards = await radarSection
              .getByRole("button", { name: /ปั๊มแต้ม/ })
              .count();

            const text = await radarSection.innerText();
            for (const fake of forbiddenMockData) {
              assert(
                !fake.test(text),
                `[T2-04] Detected fabricated mock/placeholder content (${fake}) in Retention Radar.`,
              );
            }

            if (kpiCount === 0) {
              assertEqual(
                renderedCards,
                0,
                `[T2-04] Segment "${tabLabel.trim()}" reports 0 KPI count but rendered ${renderedCards} card(s)`,
              );
            }
          }

          // Heatmap numeric sanity & sparse-data check across ranges
          const heatHeading = page
            .getByText(/ช่วงเวลาทอง|Peak Hour Heatmap/i)
            .first();
          assert(
            await waitVisible(heatHeading, 10000),
            "[T2-04] Peak Hour Heatmap section missing on Executive Dashboard.",
          );
          const heatSection = findSectionContainer(heatHeading);

          for (const rangeRe of [/7\s*วัน/, /30\s*วัน/, /90\s*วัน/, /ทั้งหมด/]) {
            await findControl(heatSection, rangeRe).click();
            await page.waitForTimeout(250);
            const hText = await heatSection.innerText();
            assert(
              !/\bNaN\b|\bInfinity\b|\bundefined\b/.test(hText),
              `[T2-04] Heatmap contains invalid numeric text (NaN/Infinity/undefined) on range ${rangeRe}.`,
            );
          }
        },
      );
    },
  },

  {
    id: "T2-05",
    tier: 2,
    name: "POS VIP Slip PNG edge cases (walk-in 0 discount vs linked member + custom discount + multi-item)",
    features: [7, 17],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "POS VIP Slip PNG edge cases (walk-in & discounted linked member)",
      );

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T2-05-slip-edges" },
        async (page) => {
          // Prepare a linked member with a longer Thai name
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });
          const uniq = String(Date.now()).slice(-4);
          const memberNick = `ลูกค้าประจำสมุทรปราการ${uniq}`;
          await createMemberViaConsole(page, {
            nickname: memberNick,
            phone: makeUniqueThaiPhone(75),
          });

          // Case A: Walk-in customer, 0 discount, single item
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const items = page.locator('button[id^="pos-item-"]:not(:disabled)');
          assert(
            await waitVisible(items.first(), 8000),
            "[T2-05] Enabled POS product button (button[id^='pos-item-']:not(:disabled)) did not mount on /staff?view=pos.",
          );
          assert(
            (await items.count()) >= 2,
            "[T2-05] Expected at least 2 enabled POS product buttons (button[id^='pos-item-']:not(:disabled)).",
          );
          await items.nth(0).click();
          await page.locator("#pos-checkout").click();
          await page.locator("#pos-receipt").waitFor({ state: "visible", timeout: 10000 });
          await page
            .locator("#pos-receipt")
            .getByRole("button", { name: /การ์ดสลิป\s*VIP|สลิป\s*VIP|PNG/i })
            .first()
            .click();

          const modalA = page.locator('[role="dialog"]').last();
          await modalA.waitFor({ state: "visible", timeout: 10000 });
          const walkInSpec = await assertPngImageSpec(
            page,
            modalA.locator('img[src^="data:image/png"], img[src^="blob:"]').first(),
            {
              expectedWidth: 1080,
              minHeight: 900,
              minBytes: 15000,
              label: "T2-05-walkin-0-discount",
            },
          );
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);

          // Case B: Linked member + 2 distinct items + custom discount override
          await items.nth(0).click();
          await items.nth(1).click();

          const memberInput = page.locator("#pos-member-code").first();
          await memberInput.fill(memberNick);
          await page.waitForTimeout(500);
          const suggestion = page
            .locator('[role="listbox"] [role="option"], [data-member-option], button')
            .filter({ hasText: memberNick })
            .first();
          assert(
            await waitVisible(suggestion, 4000),
            `[T2-05] POS Member Quick-Picker did not suggest created member "${memberNick}".`,
          );
          await suggestion.click();

          const actualTotalInput = page.locator("#pos-actual-total").first();
          assert(
            await waitVisible(actualTotalInput, 3000),
            "[T2-05] POS custom total/discount input (#pos-actual-total) must be visible.",
          );
          const listTotal = await readPosListTotal(page);
          assert(
            listTotal > 10,
            `[T2-05] Expected 2-item POS listTotal > 10 before discounting, got ${listTotal}.`,
          );
          const discounted = Math.max(
            1,
            listTotal - Math.min(20, Math.floor(listTotal / 2)),
          );
          assert(
            discounted < listTotal,
            `[T2-05] Discounted total (${discounted}) must be strictly less than listTotal (${listTotal}).`,
          );
          await actualTotalInput.fill(String(discounted));

          await page.locator("#pos-checkout").click();
          await page.locator("#pos-receipt").waitFor({ state: "visible", timeout: 10000 });
          await page
            .locator("#pos-receipt")
            .getByRole("button", { name: /การ์ดสลิป\s*VIP|สลิป\s*VIP|PNG/i })
            .first()
            .click();

          const modalB = page.locator('[role="dialog"]').last();
          await modalB.waitFor({ state: "visible", timeout: 10000 });
          const memberSpec = await assertPngImageSpec(
            page,
            modalB.locator('img[src^="data:image/png"], img[src^="blob:"]').first(),
            {
              expectedWidth: 1080,
              minHeight: 900,
              minBytes: 15000,
              label: "T2-05-linked-member-discounted",
            },
          );

          assert(
            memberSpec.naturalHeight !== walkInSpec.naturalHeight ||
              memberSpec.byteSampleHash !== walkInSpec.byteSampleHash,
            "[T2-05] Linked-member discounted slip PNG bytes were identical to walk-in 0-discount slip (expected dynamic content).",
          );
        },
      );
    },
  },

  {
    id: "T2-06",
    tier: 2,
    name: "Narrow mobile viewport edge cases (360x780 & 390x844 zero overflow/clipping on /, /track, POS, Dash)",
    features: [12, 18, 19],
    mutates: false,
    auth: "optional-staff",
    async run(runCtx) {
      for (const vp of [VIEWPORTS.MOBILE_360, VIEWPORTS.MOBILE_390]) {
        await withPage(
          runCtx,
          { viewport: vp, acceptAge: false, label: `T2-06-storefront-${vp.name}` },
          async (page) => {
            await gotoPage(page, `${runCtx.config.storefrontUrl}/`);
            await acceptAgeGate(page);
            await assertNoHorizontalOverflow(page, `T2-06-home-${vp.name}`);

            const banner = page.locator("#storefront-highlight-banner").first();
            if (await waitVisible(banner, 2500)) {
              const box = await banner.boundingBox();
              assert(
                box && box.x >= -1 && box.x + box.width <= vp.viewport.width + 2,
                `[T2-06] #storefront-highlight-banner clipped horizontally at ${vp.name}: ${JSON.stringify(box)}`,
              );
            }
            if (vp === VIEWPORTS.MOBILE_360) {
              await captureScreenshot(page, runCtx.config, "t2-06-narrow-360-storefront");
            }

            await gotoPage(page, `${runCtx.config.storefrontUrl}/track`);
            await assertNoHorizontalOverflow(page, `T2-06-track-${vp.name}`);
            const trackInput = page
              .locator('#track-input, input[aria-label="รหัสออเดอร์"]')
              .first();
            const inputBox = await trackInput.boundingBox();
            assert(
              inputBox && inputBox.x + inputBox.width <= vp.viewport.width + 2,
              `[T2-06] #track-input overflows ${vp.name} viewport: ${JSON.stringify(inputBox)}`,
            );
            if (vp === VIEWPORTS.MOBILE_360) {
              await captureScreenshot(page, runCtx.config, "t2-06-narrow-360-track");
            }
          },
        );
      }

      if (!hasPinAvailable(runCtx, "staff")) {
        throw new SkipTestError(
          "Storefront 360x780 & 390x844 narrow checks passed; set STAFF_PIN to also audit Backoffice POS & Dash narrow viewports.",
        );
      }

      for (const vp of [VIEWPORTS.MOBILE_360, VIEWPORTS.MOBILE_390]) {
        await withPage(
          runCtx,
          { viewport: vp, label: `T2-06-backoffice-${vp.name}` },
          async (page) => {
            await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });
            await assertNoHorizontalOverflow(page, `T2-06-pos-${vp.name}`);

            const bottomNav = page
              .locator('#mobile-bottom-nav, nav[aria-label="แถบนำทางหลักมือถือ"]')
              .first();
            const navBox = await bottomNav.boundingBox();
            assert(
              navBox && navBox.x + navBox.width <= vp.viewport.width + 2,
              `[T2-06] #mobile-bottom-nav clips horizontally at ${vp.name}: ${JSON.stringify(navBox)}`,
            );

            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=dash`);
            await page.waitForTimeout(450);
            await assertNoHorizontalOverflow(page, `T2-06-dash-${vp.name}`);
          },
        );
      }
    },
  },

  {
    id: "T2-07",
    tier: 2,
    name: "Auth & permission boundaries (single safe invalid PIN 401 + Staff vs Owner role separation)",
    features: [4, 9, 13],
    mutates: false,
    auth: "staff+owner",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          allowConsolePatterns: [/401|Unauthorized/i],
          label: "T2-07-auth-boundaries",
        },
        async (page) => {
          // 1. Safe single invalid PIN attempt (strictly capped at 1 across entire run!)
          await attemptSingleInvalidPin(page, runCtx);

          // 2. Valid Staff login (also clears failure counter on server immediately!)
          const staffAuth = await unlockBackoffice(page, runCtx, {
            role: "staff",
            view: "dash",
          });

          if (staffAuth.role === "staff") {
            // 2a. Header role badge MUST positively identify Staff ("พนักงาน") and NOT Owner ("เจ้าของ")
            const headerText = await page.locator("header").first().innerText();
            assertMatch(
              headerText,
              /พนักงาน/,
              "[T2-07] Staff PIN header badge must display 'พนักงาน'",
            );
            assert(
              !/เจ้าของ/.test(headerText),
              `[T2-07] Staff PIN header must NOT display Owner badge ('เจ้าของ'), got: ${headerText}`,
            );

            // 2b. Vault under Staff MUST display #vault-readonly-banner and OMIT #vault-sweep-form / #vault-submit-btn
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=vault`);
            await page.waitForTimeout(450);
            const readonlyBanner = page.locator("#vault-readonly-banner").first();
            const vaultText = await page.locator("main, body").first().innerText();
            const hasExplicitGuard =
              (await waitVisible(readonlyBanner, 4000)) ||
              /เฉพาะเจ้าของร้าน|สงวนสิทธิ์เฉพาะเจ้าของ|Owner\s*PIN/i.test(vaultText);
            assert(
              hasExplicitGuard,
              "[T2-07] Vault view under Staff PIN must display #vault-readonly-banner / explicit owner-only restriction banner.",
            );
            assert(
              !(await page.locator("#vault-sweep-form").isVisible().catch(() => false)),
              "[T2-07] Owner-only #vault-sweep-form MUST NOT be rendered under Staff PIN.",
            );
            assert(
              !(await page.locator("#vault-submit-btn").isVisible().catch(() => false)),
              "[T2-07] Owner-only #vault-submit-btn MUST NOT be rendered under Staff PIN.",
            );

            // 2c. Staff member-edit phone & direct stamp override gating (read-only inspection, Escape without saving)
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
            const dir = await waitForMemberPagination(page);
            if (dir.rowCount > 0) {
              const firstRow = page
                .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
                .first();
              const editBtn = firstRow
                .getByRole("button", { name: /แก้ไข/ })
                .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
                .first();
              let opened = false;
              if (await waitVisible(editBtn, 2000)) {
                await editBtn.click();
                opened = true;
              } else if (await waitVisible(firstRow, 2000)) {
                await firstRow.click();
                await page.waitForTimeout(250);
                const detailEdit = page
                  .getByRole("button", { name: /แก้ไข/ })
                  .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
                  .first();
                if (await waitVisible(detailEdit, 2500)) {
                  await detailEdit.click();
                  opened = true;
                }
              }
              assert(
                opened,
                "[T2-07] Expected inline member Edit button on populated /staff?view=stamp under Staff PIN.",
              );
              const editModal = page.locator('[role="dialog"]').last();
              await editModal.waitFor({ state: "visible", timeout: 4000 });
              const phoneField = editModal
                .locator('input[name="phone"], input[type="tel"], input[aria-label*="เบอร์"]')
                .first();
              if (await waitVisible(phoneField, 800)) {
                assert(
                  !(await phoneField.isEditable()),
                  "[T2-07] Staff session must NOT unlock phone input inside member edit modal.",
                );
              }
              const stampField = editModal
                .locator('input[name="kratomPoints"], input[aria-label*="แต้มกระท่อม"]')
                .first();
              if (await waitVisible(stampField, 800)) {
                assert(
                  !(await stampField.isEditable()),
                  "[T2-07] Staff session must NOT unlock direct stamp override inside member edit modal.",
                );
              }
              await page.keyboard.press("Escape");
              await editModal.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
            }
          }

          // 3. Verify logout cleanly returns to PIN gate
          await logoutBackoffice(page);

          // 4. Owner PIN verification (if distinct OWNER_PIN configured)
          if (!hasPinAvailable(runCtx, "owner")) {
            throw new SkipTestError(
              "Invalid PIN 401, Staff login, Vault/Member gating, and logout verified; set OWNER_PIN to verify full Owner unlock.",
            );
          }

          const ownerAuth = await unlockBackoffice(page, runCtx, {
            role: "owner",
            view: "dash",
          });
          assertEqual(
            ownerAuth.role,
            "owner",
            "[T2-07] OWNER_PIN must authenticate with role='owner'",
          );

          const ownerHeader = await page.locator("header").first().innerText();
          assertMatch(
            ownerHeader,
            /เจ้าของ/,
            "[T2-07] Owner PIN header badge must display 'เจ้าของ'",
          );

          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=vault`);
          await page.waitForTimeout(450);
          assert(
            !(await page.locator("#vault-readonly-banner").isVisible().catch(() => false)),
            "[T2-07] Owner PIN must NOT display #vault-readonly-banner on Vault view.",
          );
          assert(
            await waitVisible(page.locator("#vault-sweep-form").first(), 5000),
            "[T2-07] Owner PIN must unlock #vault-sweep-form on Vault view.",
          );
        },
      );
    },
  },
];
