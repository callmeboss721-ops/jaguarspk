import {
  assert,
  assertEqual,
  assertMatch,
  assertNoHorizontalOverflow,
  assertPngImageSpec,
  assertTapTargets,
} from "../lib/assertions.mjs";
import { captureScreenshot, gotoPage, withPage } from "../lib/browser.mjs";
import { VIEWPORTS } from "../lib/config.mjs";
import {
  acceptAgeGate,
  createMemberViaConsole,
  findActiveSubTab,
  findControl,
  findMemberStampScope,
  findSectionContainer,
  makeUniqueThaiPhone,
  readAudioLog,
  readSfxMuted,
  requireMutationsAllowed,
  toggleBackofficeMute,
  unlockBackoffice,
  waitForMemberPagination,
  waitVisible,
} from "../lib/helpers.mjs";

export const tier3Tests = [
  {
    id: "T3-01",
    tier: 3,
    name: "Retention Radar 1-tap 'ปั๊มแต้ม' -> Stamp console pre-loaded -> punch stamp -> SFX fires & radar updates",
    features: [5, 8, 13, 15],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "Retention Radar -> Stamp Console end-to-end stamp update",
      );

      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          trackAudio: true,
          label: "T3-01-radar-to-stamp",
        },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });
          await page.evaluate(() => {
            window.localStorage.setItem("jg-sfx-muted", "0");
            window.dispatchEvent(new Event("jg-sfx-change"));
          });

          // 1. Seed a member with 7/10 stamps so they deterministically land in Retention Radar 'ใกล้ครบ 10 (7-9)'
          const uniq = String(Date.now()).slice(-5);
          const nick = `เรดาร์เจ็ด${uniq}`;
          await createMemberViaConsole(page, {
            nickname: nick,
            phone: makeUniqueThaiPhone(81),
            vipTag: "VIP-RADAR",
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
          await row.click();
          await page.waitForTimeout(300);

          const seedScope = await findMemberStampScope(page, nick, {
            preferKind: "kratom",
          });
          const plus5 = seedScope.getByRole("button", { name: /\+5/ }).first();
          const plus1 = seedScope.getByRole("button", { name: /\+1|ปั๊ม\s*1/ }).first();
          if (await waitVisible(plus5, 2000)) {
            await plus5.click();
            await page.waitForTimeout(450);
            await plus1.click();
            await page.waitForTimeout(350);
            await plus1.click();
            await page.waitForTimeout(450);
          } else {
            assert(
              await waitVisible(plus1, 3000),
              "[T3-01] Neither +5 nor +1 stamp button visible inside member's Kratom stamp scope.",
            );
            for (let i = 0; i < 7; i += 1) {
              await plus1.click();
              await page.waitForTimeout(250);
            }
          }

          // 2. Open Executive Dashboard -> VIP Retention Radar -> Almost (7-9/10)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=dash`);
          const radarHeading = page
            .getByText(/เรดาร์ลูกค้า\s*VIP|แต้มใกล้ครบ\s*10/)
            .first();
          assert(
            await waitVisible(radarHeading, 10000),
            "[T3-01] VIP Retention Radar not visible on Executive Dashboard.",
          );
          const radarSection = findSectionContainer(radarHeading);

          await findControl(radarSection, /ใกล้ครบ\s*10|7[–-]9/).click();
          await page.waitForTimeout(350);

          const memberCard = radarSection
            .locator("article, li, [data-radar-card], div")
            .filter({ hasText: nick })
            .filter({ has: page.getByRole("button", { name: /ปั๊มแต้ม/ }) })
            .last();
          assert(
            await waitVisible(memberCard, 6000),
            `[T3-01] Member "${nick}" (7/10) did not appear inside Retention Radar 'ใกล้ครบ 10' bucket.`,
          );

          // Verify seeded member card displays dual 10-pip meters + Copy VIP + Call (tel:) + LINE CTA
          const cardText = await memberCard.innerText();
          const meterMatches = cardText.match(/\d+\s*\/\s*10/g) || [];
          assert(
            meterMatches.length >= 2,
            `[T3-01] Seeded Radar card for "${nick}" must display dual 10-pip progress meters (Kratom & Cannabis X/10), found ${meterMatches.length}.`,
          );
          assert(
            await waitVisible(
              memberCard
                .getByRole("button", { name: /คัดลอกข้อความ|ทัก\s*VIP/ })
                .first(),
              2000,
            ),
            `[T3-01] Seeded Radar card for "${nick}" missing Copy Thai VIP message button.`,
          );
          assert(
            await waitVisible(memberCard.locator('a[href^="tel:"]').first(), 2000),
            `[T3-01] Seeded Radar card for "${nick}" (with phone) missing 1-tap Call link (a[href^="tel:"]).`,
          );
          assert(
            await waitVisible(
              memberCard
                .locator('a[href*="line.me"], a[href*="lin.ee"]')
                .or(memberCard.getByRole("button", { name: /LINE/i }))
                .first(),
              2000,
            ),
            `[T3-01] Seeded Radar card for "${nick}" missing LINE CTA.`,
          );

          // 3. Click 1-tap 'ปั๊มแต้ม' -> lands on Stamp Console with target member pre-loaded
          await memberCard.getByRole("button", { name: /ปั๊มแต้ม/ }).first().click();
          await page.waitForTimeout(700);

          const stampViewText = await page.locator("main, body").first().innerText();
          assert(
            stampViewText.includes(nick) && /(?<!\d)7\s*\/\s*10/.test(stampViewText),
            `[T3-01] Clicking 1-tap 'ปั๊มแต้ม' from Radar did not pre-load "${nick}" (7/10) in Stamp Console.`,
          );

          // 4. Punch +1 stamp strictly inside target member's scope -> verify SFX oscillator fired & count becomes 8/10
          const jumpedScope = await findMemberStampScope(page, nick, {
            preferKind: "kratom",
          });
          const beforeSfx = (await readAudioLog(page)).oscStarts.length;
          await jumpedScope.getByRole("button", { name: /\+1|ปั๊ม\s*1/ }).first().click();
          await page.waitForTimeout(700);
          const afterSfx = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterSfx > beforeSfx,
            `[T3-01] Expected stamp SFX when punching stamp after Radar jump (before=${beforeSfx}, after=${afterSfx}).`,
          );

          // 5. Return to Retention Radar -> verify updated 8/10 reflected
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=dash`);
          await page.waitForTimeout(500);
          const dashAfterHeading = page
            .getByText(/เรดาร์ลูกค้า\s*VIP|แต้มใกล้ครบ\s*10/)
            .first();
          await dashAfterHeading.waitFor({ state: "visible", timeout: 10000 });
          const dashAfter = findSectionContainer(dashAfterHeading);
          await findControl(dashAfter, /ใกล้ครบ\s*10|7[–-]9/).click();
          await page.waitForTimeout(350);

          const updatedCard = dashAfter
            .locator("article, li, [data-radar-card], div")
            .filter({ hasText: nick })
            .filter({ has: page.getByRole("button", { name: /ปั๊มแต้ม/ }) })
            .last();
          assertMatch(
            await updatedCard.innerText(),
            /(?<!\d)8\s*\/\s*10/,
            `[T3-01] Retention Radar did not reflect updated 8/10 progress for "${nick}"`,
          );
        },
      );
    },
  },

  {
    id: "T3-02",
    tier: 3,
    name: "POS checkout with linked member -> VIP Slip PNG shows member + appears in Recent POS Bills & Retention Radar",
    features: [5, 7, 15, 17],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "POS checkout with linked member -> VIP Slip + Recent Bills + Radar",
      );

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T3-02-pos-member-radar" },
        async (page) => {
          // 1. Create member with 8/10 stamps
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });
          const uniq = String(Date.now()).slice(-5);
          const nick = `บิลเชื่อม${uniq}`;
          await createMemberViaConsole(page, {
            nickname: nick,
            phone: makeUniqueThaiPhone(82),
          });

          const searchInput = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          await searchInput.fill(nick);
          await page.waitForTimeout(550);
          await page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: nick })
            .first()
            .click();
          await page.waitForTimeout(300);

          const seedScope = await findMemberStampScope(page, nick, {
            preferKind: "kratom",
          });
          const plus5 = seedScope.getByRole("button", { name: /\+5/ }).first();
          const plus1 = seedScope.getByRole("button", { name: /\+1|ปั๊ม\s*1/ }).first();
          if (await waitVisible(plus5, 2000)) {
            await plus5.click();
            await page.waitForTimeout(450);
            for (let i = 0; i < 3; i += 1) {
              await plus1.click();
              await page.waitForTimeout(300);
            }
          } else {
            assert(
              await waitVisible(plus1, 3000),
              "[T3-02] Neither +5 nor +1 stamp button visible inside member's Kratom stamp scope.",
            );
            for (let i = 0; i < 8; i += 1) {
              await plus1.click();
              await page.waitForTimeout(250);
            }
          }

          // 2. POS checkout linking that member via quick-picker
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          await page.locator('button[id^="pos-item-"]:not(:disabled)').first().click();

          const memberPicker = page.locator("#pos-member-code").first();
          await memberPicker.fill(nick);
          await page.waitForTimeout(500);
          const opt = page
            .locator('[role="listbox"] [role="option"], [data-member-option], button')
            .filter({ hasText: nick })
            .first();
          assert(
            await waitVisible(opt, 4000),
            `[T3-02] POS Member Quick-Picker did not suggest member "${nick}".`,
          );
          await opt.click();

          await page.locator("#pos-checkout").click();
          const receipt = page.locator("#pos-receipt");
          await receipt.waitFor({ state: "visible", timeout: 10000 });
          const receiptText = await receipt.innerText();
          const orderCodeMatch = receiptText.match(/SPK-[A-Z0-9]+/i);
          assert(
            Boolean(orderCodeMatch),
            `[T3-02] POS receipt missing SPK-* order code: ${receiptText}`,
          );
          const orderCode = orderCodeMatch[0];

          // 3. Open VIP Slip PNG Modal -> verify 1080xH PNG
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
              label: "T3-02-linked-pos-slip",
            },
          );
          await page.keyboard.press("Escape");
          await page.waitForTimeout(250);

          // 4. Confirm order appears in Recent POS Bills strip
          const posPageText = await page.locator("main, body").first().innerText();
          assert(
            posPageText.includes(orderCode),
            `[T3-02] Completed order ${orderCode} not visible in POS Recent Bills strip.`,
          );

          // 5. Confirm linked member appears in Retention Radar
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=dash`);
          const radarHeading = page
            .getByText(/เรดาร์ลูกค้า\s*VIP|แต้มใกล้ครบ\s*10/)
            .first();
          await radarHeading.waitFor({ state: "visible", timeout: 10000 });
          const radarSection = findSectionContainer(radarHeading);
          await findControl(radarSection, /ใกล้ครบ\s*10|7[–-]9/).click();
          await page.waitForTimeout(350);
          assert(
            (await radarSection.innerText()).includes(nick),
            `[T3-02] Linked member "${nick}" missing from Retention Radar after POS purchase.`,
          );
        },
      );
    },
  },

  {
    id: "T3-03",
    tier: 3,
    name: "Member create/edit in 10/page console -> immediately searchable in POS Quick-Picker & /customers",
    features: [3, 4, 13, 17],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "member create/edit sync across Stamp Console, POS Quick-Picker & /customers",
      );

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T3-03-member-sync" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

          const uniq = String(Date.now()).slice(-5);
          const initialNick = `ซิงค์เดิม${uniq}`;
          const renamedNick = `ซิงค์ใหม่${uniq}`;
          await createMemberViaConsole(page, {
            nickname: initialNick,
            phone: makeUniqueThaiPhone(83),
            note: "ก่อนแก้",
          });

          const searchInput = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          await searchInput.fill(initialNick);
          await page.waitForTimeout(550);

          const row = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: initialNick })
            .first();
          const editBtn = row
            .getByRole("button", { name: /แก้ไข/ })
            .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
            .first();
          if (await waitVisible(editBtn, 2500)) {
            await editBtn.click();
          } else {
            await row.click();
            await page.waitForTimeout(300);
            await page
              .getByRole("button", { name: /แก้ไข/ })
              .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
              .first()
              .click();
          }

          const modal = page.locator('[role="dialog"]').last();
          await modal.waitFor({ state: "visible", timeout: 6000 });
          await modal
            .locator(
              'input[name="nickname"], input[placeholder*="ชื่อเล่น"], input[aria-label*="ชื่อเล่น"]',
            )
            .first()
            .fill(renamedNick);
          await modal.getByRole("button", { name: /บันทึก|ยืนยัน/ }).last().click();
          await modal.waitFor({ state: "hidden", timeout: 6000 });
          await page.waitForTimeout(300);

          // 1. Immediately searchable in POS Member Quick-Picker
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const picker = page.locator("#pos-member-code").first();
          await picker.fill(renamedNick);
          await page.waitForTimeout(550);
          const suggestion = page
            .locator('[role="listbox"] [role="option"], [data-member-option], button')
            .filter({ hasText: renamedNick })
            .first();
          assert(
            await waitVisible(suggestion, 5000),
            `[T3-03] Renamed member "${renamedNick}" not suggested by POS Member Quick-Picker.`,
          );

          // 2. Immediately searchable on standalone /customers with <= 10/page pagination
          await gotoPage(page, `${runCtx.config.backofficeUrl}/customers`);
          const custSearch = page
            .locator(
              'input[type="search"], input[placeholder*="ค้นหา"], input[aria-label*="ค้นหา"]',
            )
            .first();
          assert(
            await waitVisible(custSearch, 5000),
            "[T3-03] Search input missing on standalone /customers route.",
          );
          const baseCustomers = await waitForMemberPagination(page);
          assert(
            baseCustomers.rowCount <= 10,
            `[T3-03] Standalone /customers rendered ${baseCustomers.rowCount} rows (must respect 10/page parity).`,
          );

          await custSearch.fill(renamedNick);
          await page.waitForTimeout(600);
          const custText = await page.locator("main, body").first().innerText();
          assert(
            custText.includes(renamedNick),
            `[T3-03] Renamed member "${renamedNick}" not found via search on /customers.`,
          );
        },
      );
    },
  },

  {
    id: "T3-04",
    tier: 3,
    name: "Backoffice header mute toggle persists across reload, workspace switches & syncs with Settings/Storefront",
    features: [8, 10, 12],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          trackAudio: true,
          acceptAge: true,
          label: "T3-04-mute-sync",
        },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

          // Reset to unmuted first
          await page.evaluate(() => {
            window.localStorage.setItem("jg-sfx-muted", "0");
            window.dispatchEvent(new Event("jg-sfx-change"));
          });
          await page.waitForTimeout(200);

          // Toggle mute ON from header
          await toggleBackofficeMute(page);
          assertEqual(
            await readSfxMuted(page),
            "1",
            "[T3-04] Header mute toggle must write jg-sfx-muted='1'",
          );

          // Switch workspaces & inspect Settings audio toggle UI reflects muted state
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=settings`);
          assertEqual(
            await readSfxMuted(page),
            "1",
            "[T3-04] Mute state must persist across navigation to Settings workspace",
          );
          const settingsAudioToggle = page
            .locator('#staff-settings-panel, main')
            .first()
            .locator('button:not([role="tab"]), [role="switch"]')
            .filter({ hasText: /เสียง/ })
            .first();
          assert(
            await waitVisible(settingsAudioToggle, 5000),
            "[T3-04] Settings workspace must render a visible audio/SFX toggle matching /เสียง/.",
          );
          const toggleState = await settingsAudioToggle.evaluate((el) => ({
            ariaChecked: el.getAttribute("aria-checked"),
            ariaPressed: el.getAttribute("aria-pressed"),
            text: (el.innerText || el.getAttribute("aria-label") || "").trim(),
          }));
          const showsMutedUi =
            toggleState.ariaChecked === "false" ||
            toggleState.ariaPressed === "false" ||
            /เปิดเสียง|ปิดเสียงอยู่|ปิดอยู่/.test(toggleState.text);
          assert(
            showsMutedUi,
            `[T3-04] Settings audio toggle UI must reflect muted state (got ${JSON.stringify(toggleState)}).`,
          );

          // Ensure taps produce zero Web Audio oscillators while muted (read beforeMuted AFTER gotoPage!)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const enabledPosItem = page
            .locator('button[id^="pos-item-"]:not(:disabled)')
            .first();
          await enabledPosItem.waitFor({ state: "visible", timeout: 6000 });
          const beforeMuted = (await readAudioLog(page)).oscStarts.length;
          await enabledPosItem.click();
          await page.waitForTimeout(250);
          assertEqual(
            (await readAudioLog(page)).oscStarts.length,
            beforeMuted,
            "[T3-04] Zero oscillators may fire after reload while muted",
          );

          // Same-origin sync check with Storefront header toggle (local) OR independent Storefront check (cross-origin live)
          const sameOrigin =
            new URL(runCtx.config.storefrontUrl).origin ===
            new URL(runCtx.config.backofficeUrl).origin;

          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);
          const sfSfxBtn = page
            .locator('#header-sfx-toggle, button[aria-label*="เสียงเอฟเฟกต์"]')
            .first();
          assert(
            await waitVisible(sfSfxBtn, 5000),
            "[T3-04] Storefront header SFX toggle (#header-sfx-toggle) missing.",
          );

          if (sameOrigin) {
            assertEqual(
              await readSfxMuted(page),
              "1",
              "[T3-04] Same-origin Storefront must share jg-sfx-muted='1' from Backoffice",
            );
            // Unmute via Storefront header and confirm Backoffice reflects unmuted state
            await sfSfxBtn.click();
            await page.waitForTimeout(200);
            assertEqual(
              await readSfxMuted(page),
              "0",
              "[T3-04] Clicking Storefront SFX toggle must set jg-sfx-muted='0'",
            );
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=dash`);
            assertEqual(
              await readSfxMuted(page),
              "0",
              "[T3-04] Returning to Backoffice must preserve unmuted state toggled on Storefront",
            );
          } else {
            // Cross-origin live: verify Storefront toggle persists on its own origin cleanly
            await sfSfxBtn.click();
            await page.waitForTimeout(200);
            const toggled = await readSfxMuted(page);
            assert(
              toggled === "1" || toggled === "0",
              `[T3-04] Storefront SFX toggle did not write jg-sfx-muted (got ${toggled}).`,
            );
            await gotoPage(page, `${runCtx.config.storefrontUrl}/promo`);
            assertEqual(
              await readSfxMuted(page),
              toggled,
              "[T3-04] Storefront jg-sfx-muted must persist across storefront route navigation",
            );
          }
        },
      );
    },
  },

  {
    id: "T3-05",
    tier: 3,
    name: "Legacy ?view=menu|vault|shift deep-links resolve to parent workspace + exact sub-tab on mobile & desktop",
    features: [2, 9, 14],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      const legacyCases = [
        { view: "menu", parentRe: /สินค้า|คลัง|สต๊อก/, subRe: /เมนู|ราคา/ },
        { view: "vault", parentRe: /การเงิน|บัญชี/, subRe: /ตู้เซฟ|โอนเก็บ|กำไร/ },
        { view: "shift", parentRe: /การเงิน|บัญชี/, subRe: /ปิดกะ/ },
      ];

      for (const vp of [VIEWPORTS.DESKTOP_1440, VIEWPORTS.MOBILE_390]) {
        await withPage(
          runCtx,
          { viewport: vp, label: `T3-05-legacy-${vp.name}` },
          async (page) => {
            await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

            for (const item of legacyCases) {
              await gotoPage(
                page,
                `${runCtx.config.backofficeUrl}/staff?view=${item.view}`,
              );
              await page.waitForTimeout(400);

              const activeSub = findActiveSubTab(page, item.subRe);
              assert(
                await waitVisible(activeSub, 5000),
                `[T3-05] Legacy ?view=${item.view} on ${vp.name} did not activate sub-tab matching ${item.subRe}.`,
              );

              if (vp === VIEWPORTS.DESKTOP_1440) {
                const activeNav = page
                  .locator('nav[aria-label="เมนูหลักหลังบ้าน"] [aria-current="page"]')
                  .first();
                assertMatch(
                  await activeNav.innerText().catch(() => ""),
                  item.parentRe,
                  `[T3-05] Legacy ?view=${item.view} on desktop did not highlight parent workspace (${item.parentRe})`,
                );
              } else {
                await assertNoHorizontalOverflow(
                  page,
                  `T3-05-mobile-view-${item.view}`,
                );
              }
            }
          },
        );
      }
    },
  },

  {
    id: "T3-06",
    tier: 3,
    name: "Storefront mobile order flow (390x844: AgeGate -> categories -> add to cart -> cart drawer -> /track)",
    features: [18, 19],
    mutates: false,
    auth: "none",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.MOBILE_390,
          acceptAge: false,
          label: "T3-06-storefront-order-flow",
        },
        async (page) => {
          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);

          // Confirm AgeGate without InstallAppPrompt collision
          await page.waitForTimeout(1400);
          assert(
            !(await page.locator("#pwa-install-banner").isVisible().catch(() => false)),
            "[T3-06] InstallAppPrompt overlapped AgeGate on fresh mobile visit.",
          );
          await acceptAgeGate(page);

          // Browse category tabs
          const categoryTabs = page.locator(
            '[role="tablist"][aria-label="กรองเมนู"] [role="tab"]',
          );
          const tabCount = await categoryTabs.count();
          assert(
            tabCount >= 3,
            `[T3-06] Expected >= 3 category tabs on '/', found ${tabCount}.`,
          );
          await categoryTabs.nth(1).click();
          await page.waitForTimeout(250);
          await categoryTabs.nth(0).click();
          await page.waitForTimeout(250);

          // Add product to cart
          const addBtn = page
            .locator('button[id^="add-"]:not(:disabled), button[aria-label^="เพิ่ม "]:not(:disabled)')
            .first();
          assert(
            await waitVisible(addBtn, 5000),
            "[T3-06] Add-to-cart button missing on storefront menu.",
          );
          await addBtn.click();
          await page.waitForTimeout(300);

          // Floating cart bar appears -> open Cart Drawer
          const cartTrigger = page
            .locator('#dock-cartbar, #header-cart, button[aria-label^="ตะกร้า"]')
            .first();
          await cartTrigger.click();

          const cartDialog = page
            .locator('[role="dialog"]')
            .filter({ hasText: /ตะกร้า/ })
            .first();
          await cartDialog.waitFor({ state: "visible", timeout: 6000 });
          await assertNoHorizontalOverflow(page, "T3-06-cart-drawer-390");

          // Verify checkout controls & tap targets inside Cart Drawer
          const saveTrackBtn = cartDialog
            .locator("#cart-create-order")
            .or(cartDialog.getByRole("button", { name: /บันทึก|ติดตามสถานะ/ }))
            .first();
          assert(
            await waitVisible(saveTrackBtn, 4000),
            "[T3-06] Cart drawer missing order save/track CTA.",
          );
          await assertTapTargets(page, "#cart-close", {
            minWidth: 44,
            minHeight: 44,
            label: "T3-06-cart-close-target",
          });

          await captureScreenshot(page, runCtx.config, "t3-06-mobile-cart-drawer");

          // Close cart and navigate cleanly to /track
          await page.locator("#cart-close").first().click();
          await page.waitForTimeout(250);
          await gotoPage(page, `${runCtx.config.storefrontUrl}/track`);
          await assertNoHorizontalOverflow(page, "T3-06-track-390");
          assert(
            await waitVisible(
              page
                .locator('#track-input, input[aria-label="รหัสออเดอร์"]')
                .first(),
              5000,
            ),
            "[T3-06] Order tracking input missing on /track.",
          );
        },
      );
    },
  },
];
