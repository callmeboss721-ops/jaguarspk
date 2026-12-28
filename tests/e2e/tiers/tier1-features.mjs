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
  createMemberViaConsole,
  ensureEnoughMembersForPagination,
  findActiveSubTab,
  findControl,
  findMemberStampScope,
  findSectionContainer,
  findSubTab,
  hasPinAvailable,
  logoutBackoffice,
  makeUniqueThaiPhone,
  readAudioLog,
  readSfxMuted,
  requireMutationsAllowed,
  safeFetch,
  toggleBackofficeMute,
  unlockBackoffice,
  waitForMemberPagination,
  waitVisible,
} from "../lib/helpers.mjs";

export const tier1Tests = [
  {
    id: "T1-01",
    tier: 1,
    name: "Consolidated 5-tab navigation & direct ?view= deep-links",
    features: [2, 9, 14],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      const PRIMARY_TABS = [/ภาพรวม/, /ออเดอร์/, /POS/, /ปิดกะ/, /เมนู/];
      const DIRECT_VIEWS = [
        ["stock", "#staff-stock-panel"],
        ["ledger", "#staff-ledger-panel"],
        ["vault", "#staff-vault-panel"],
        ["shift", "#staff-shift-panel"],
        ["menu", "#staff-menu-panel"],
        ["settings", "#staff-settings-panel"],
      ];

      // Desktop 1440x900: 5 primary tabs + direct workspace deep-links
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T1-01-desktop" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

          const nav = page.locator('nav[aria-label="แถบเมนูหลัก 5 หมวด"]').first();
          assert(
            await waitVisible(nav, 8000),
            "[T1-01] Desktop primary navigation (nav[aria-label='แถบเมนูหลัก 5 หมวด']) is not visible.",
          );

          const navButtons = nav.locator("button, a");
          const navCount = await navButtons.count();
          assertEqual(
            navCount,
            5,
            "[T1-01] Primary backoffice nav must expose strictly 5 tabs",
          );

          const navTexts = [];
          for (let i = 0; i < navCount; i += 1) {
            navTexts.push((await navButtons.nth(i).innerText()).replace(/\s+/g, " ").trim());
          }
          for (const spec of PRIMARY_TABS) {
            assert(
              navTexts.some((t) => spec.test(t)),
              `[T1-01] Missing primary tab ${spec} in nav: ${JSON.stringify(navTexts)}`,
            );
          }

          await captureScreenshot(page, runCtx.config, "t1-01-nav-desktop");

          // Direct 1-tap workspace deep-links render their own panel (no nested sub-tabs)
          for (const [view, panelSel] of DIRECT_VIEWS) {
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=${view}`);
            assert(
              await waitVisible(page.locator(panelSel).first(), 8000),
              `[T1-01] Direct deep-link ?view=${view} must render ${panelSel}.`,
            );
          }
        },
      );

      // Mobile 390x844: 5-slot bottom tabbar + เมนู drawer with Escape dismissal
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.MOBILE_390, label: "T1-01-mobile" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "shift" });

          const mobileNav = page.locator("#staff-bottom-tabbar").first();
          assert(
            await waitVisible(mobileNav, 8000),
            "[T1-01] Mobile bottom tabbar (#staff-bottom-tabbar) is not visible at 390x844.",
          );
          const mobileSlots = mobileNav.locator("button, a");
          assertEqual(
            await mobileSlots.count(),
            5,
            "[T1-01] Mobile bottom tabbar must expose strictly 5 slots",
          );

          // ?view=shift renders the shift workspace directly
          assert(
            await waitVisible(page.locator("#staff-shift-panel").first(), 6000),
            "[T1-01] Mobile ?view=shift must render #staff-shift-panel.",
          );

          // เมนู tab opens the action drawer; Escape dismisses it
          await mobileNav.getByRole("button", { name: /เมนู/ }).first().click();
          const drawer = page.locator("#staff-menu-drawer").first();
          await drawer.waitFor({ state: "visible", timeout: 5000 });
          assert(
            (await page.locator('[id^="menu-tile-"]').count()) >= 9,
            "[T1-01] เมนู drawer must expose the action tiles (menu-tile-*).",
          );

          await page.keyboard.press("Escape");
          await drawer.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {
            throw new AssertionFailure("[T1-01] Pressing Escape must dismiss #staff-menu-drawer.");
          });

          await captureScreenshot(page, runCtx.config, "t1-01-nav-mobile");
        },
      );
    },
  },

  {
    id: "T1-02",
    tier: 1,
    name: "Member search & stamp punching ('ตอกบัตร') strictly 10 items/page with pagination",
    features: [1, 3, 13],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T1-02-member-stamp" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "stamp" });

          const searchInput = page
            .locator(
              '#staff-code, #staff-member-console input[type="search"]',
            )
            .first();
          assert(
            await waitVisible(searchInput, 8000),
            "[T1-02] Member search input is missing on /staff?view=stamp.",
          );

          // Verify VIP filter pills exist AND exercise clicking each filter while enforcing <= 10/page
          for (const pillRe of [
            /ใกล้ครบ\s*10|VIP/i,
            /(?<!ใกล้\s*)ครบ\s*10|พร้อมแลก|10\s*\/\s*10/,
            /ทั้งหมด/,
          ]) {
            const pill = findControl(page, pillRe);
            assert(
              await waitVisible(pill, 5000),
              `[T1-02] Expected VIP filter pill matching ${pillRe} on 10/page member console.`,
            );
            await pill.click();
            await page.waitForTimeout(350);
            const filteredInfo = await waitForMemberPagination(page, { timeout: 6000 });
            assert(
              filteredInfo.rowCount <= 10,
              `[T1-02] VIP filter (${pillRe}) rendered ${filteredInfo.rowCount} rows (strict max is 10).`,
            );
          }

          // Guard DB mutation before seeding >= 11 members & punching a real stamp
          requireMutationsAllowed(
            runCtx.config,
            "10/page member seeding & 1-tap stamp punch",
          );

          await ensureEnoughMembersForPagination(page, runCtx, 11);

          // Verify pagination status & controls (members seeded above)
          const initialInfo = await waitForMemberPagination(page);
          assert(
            initialInfo.hasPageIndicator,
            "[T1-02] Missing pagination status indicator (/หน้า X / Y/) on /staff?view=stamp.",
          );
          assert(
            initialInfo.rowCount <= 10,
            `[T1-02] Member console rendered ${initialInfo.rowCount} rows on a single page (strict max is 10).`,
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
            "[T1-02] Pagination Previous/Next buttons are missing on /staff?view=stamp.",
          );

          // Reload page 1 and verify strictly 10 rows per page
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          const page1 = await waitForMemberPagination(page, { expectedPage: 1 });
          assertEqual(
            page1.rowCount,
            10,
            "[T1-02] Page 1 must render strictly 10 member items when total >= 11",
          );
          assert(
            (page1.totalPages || 0) >= 2,
            `[T1-02] Expected totalPages >= 2 with >= 11 members, got ${page1.totalPages}`,
          );

          await captureScreenshot(page, runCtx.config, "t1-02-member-stamp-10page");

          // Go to Page 2 and confirm distinct slice <= 10
          await nextBtn.click();
          const page2 = await waitForMemberPagination(page, {
            expectedPage: 2,
            expectChangedFrom: page1.rowSummaries[0] || null,
          });
          assertEqual(page2.currentPage, 2, "[T1-02] Clicking Next must advance to page 2");
          assert(
            page2.rowCount >= 1 && page2.rowCount <= 10,
            `[T1-02] Page 2 must render 1..10 items, got ${page2.rowCount}`,
          );
          assert(
            page2.rowSummaries[0] !== page1.rowSummaries[0],
            "[T1-02] Page 2 first member must differ from Page 1 first member.",
          );

          // Return to Page 1
          await prevBtn.click();
          const backTo1 = await waitForMemberPagination(page, { expectedPage: 1 });
          assertEqual(backTo1.currentPage, 1, "[T1-02] Clicking Prev must return to page 1");

          // Create a unique member, search by partial Thai nickname, and 1-tap punch stamp
          const uniq = String(Date.now()).slice(-5);
          const targetNick = `ตอกบัตรอีทูอี${uniq}`;
          await createMemberViaConsole(page, {
            nickname: targetNick,
            phone: makeUniqueThaiPhone(41),
            note: "ทดสอบตอกบัตร",
          });

          await searchInput.fill(`ตอกบัตรอีทูอี${uniq.slice(0, 3)}`);
          await page.waitForTimeout(600);
          const targetRow = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: targetNick })
            .first();
          assert(
            await waitVisible(targetRow, 6000),
            `[T1-02] Partial Thai search did not surface newly created member "${targetNick}".`,
          );

          // 1-tap stamp punch (+1) strictly scoped to target member
          const punchBtn = targetRow
            .getByRole("button", { name: /\+1|ปั๊ม|ตอกบัตร/ })
            .first();
          if (await waitVisible(punchBtn, 2500)) {
            await punchBtn.click();
          } else {
            await targetRow.click();
            await page.waitForTimeout(350);
            const scope = await findMemberStampScope(page, targetNick, {
              preferKind: "kratom",
            });
            const detailPunch = scope
              .getByRole("button", { name: /\+1|ปั๊ม\s*1|ตอกบัตร/ })
              .first();
            assert(
              await waitVisible(detailPunch, 4000),
              "[T1-02] Could not find 1-tap stamp punch button (+1 / ปั๊ม / ตอกบัตร).",
            );
            await detailPunch.click();
          }
          await page.waitForTimeout(700);

          // Reload and verify stamp count 1/10 persisted in DB
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          await searchInput.fill(targetNick);
          await page.waitForTimeout(600);
          const reloadedRow = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: targetNick })
            .first();
          const rowTextAfter = await reloadedRow.innerText();
          assertMatch(
            rowTextAfter,
            /(?<!\d)1\s*\/\s*10/,
            `[T1-02] Expected punched stamp (1/10) to persist for "${targetNick}" after reload`,
          );
        },
      );
    },
  },

  {
    id: "T1-03",
    tier: 1,
    name: "Member counter registration & inline editing (Staff profile fields + Owner-gated phone/stamp override)",
    features: [1, 4, 13],
    mutates: true,
    auth: "staff+owner",
    async run(runCtx) {
      requireMutationsAllowed(
        runCtx.config,
        "member counter registration & inline editing",
      );

      const uniq = String(Date.now()).slice(-5);
      const origNick = `แก้ข้อมูล${uniq}`;
      const updatedNick = `ชื่อใหม่${uniq}`;
      const updatedNote = `โน้ตพนักงาน-${uniq}`;
      const updatedTag = `VIP-${uniq}`;
      const origPhone = makeUniqueThaiPhone(52);
      const newOwnerPhone = makeUniqueThaiPhone(53);

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T1-03-staff-edit" },
        async (page) => {
          const { role } = await unlockBackoffice(page, runCtx, {
            role: "staff",
            view: "stamp",
          });

          await createMemberViaConsole(page, {
            nickname: origNick,
            phone: origPhone,
            note: "บันทึกเริ่มต้น",
            vipTag: "ขาประจำ",
          });

          const searchInput = page
            .locator(
              '#staff-code, #staff-member-console input[type="search"]',
            )
            .first();
          await searchInput.fill(origNick);
          await page.waitForTimeout(600);

          const row = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: origNick })
            .first();
          assert(
            await waitVisible(row, 6000),
            `[T1-03] Newly registered member "${origNick}" not found in directory.`,
          );

          // Open inline edit modal/drawer (explicitly excluding "แก้ไข −1 (ปั๊มผิด)")
          const editBtn = row
            .getByRole("button", { name: /แก้ไข/ })
            .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
            .first();
          if (await waitVisible(editBtn, 2500)) {
            await editBtn.click();
          } else {
            await row.click();
            await page.waitForTimeout(300);
            const detailEdit = page
              .getByRole("button", { name: /แก้ไข/ })
              .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
              .first();
            assert(
              await waitVisible(detailEdit, 4000),
              "[T1-03] Missing inline member Edit button (/แก้ไข/, excluding -1 adjust).",
            );
            await detailEdit.click();
          }

          const modal = page.locator('[role="dialog"]').last();
          await modal.waitFor({ state: "visible", timeout: 6000 });

          // If logged in as staff (non-owner), verify phone & direct stamp override are locked/disabled
          if (role === "staff") {
            const phoneField = modal
              .locator(
                'input[name="phone"], input[type="tel"], input[aria-label*="เบอร์"]',
              )
              .first();
            if (await waitVisible(phoneField, 1000)) {
              assert(
                !(await phoneField.isEditable()),
                "[T1-03] Staff session MUST NOT be allowed to edit member phone number (must be disabled/owner-only).",
              );
            }
            const stampOverride = modal
              .locator(
                'input[name="kratomPoints"], input[aria-label*="แต้มกระท่อม"]',
              )
              .first();
            if (await waitVisible(stampOverride, 1000)) {
              assert(
                !(await stampOverride.isEditable()),
                "[T1-03] Staff session MUST NOT be allowed to override stamp balance directly (owner-only).",
              );
            }
          }

          // Staff updates nickname, note, vipTag
          const nickField = modal
            .locator(
              'input[name="nickname"], input[placeholder*="ชื่อเล่น"], input[aria-label*="ชื่อเล่น"]',
            )
            .first();
          await nickField.fill(updatedNick);

          const noteField = modal
            .locator(
              'textarea[name="note"], input[name="note"], textarea[placeholder*="หมายเหตุ"], input[placeholder*="หมายเหตุ"]',
            )
            .first();
          assert(
            await waitVisible(noteField, 3000),
            "[T1-03] Inline member edit modal must expose 'note' (หมายเหตุ) input.",
          );
          await noteField.fill(updatedNote);

          const tagField = modal
            .locator(
              'input[name="vipTag"], input[placeholder*="VIP"], input[placeholder*="แท็ก"]',
            )
            .first();
          assert(
            await waitVisible(tagField, 3000),
            "[T1-03] Inline member edit modal must expose 'vipTag' (แท็ก VIP) input.",
          );
          await tagField.fill(updatedTag);

          await captureScreenshot(page, runCtx.config, "t1-03-member-edit");

          await modal.getByRole("button", { name: /บันทึก|ยืนยัน/ }).last().click();
          await modal.waitFor({ state: "hidden", timeout: 6000 });
          await page.waitForTimeout(300);

          // Reload and verify BOTH updatedNote AND updatedTag persisted (never ||)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          await searchInput.fill(updatedNick);
          await page.waitForTimeout(600);
          const editedText = await page.locator("main, body").first().innerText();
          assert(
            editedText.includes(updatedNick),
            `[T1-03] Updated nickname "${updatedNick}" did not persist after reload.`,
          );

          if (!editedText.includes(updatedNote) || !editedText.includes(updatedTag)) {
            const verifyRow = page
              .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
              .filter({ hasText: updatedNick })
              .first();
            const verifyEditBtn = verifyRow
              .getByRole("button", { name: /แก้ไข/ })
              .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
              .first();
            if (await waitVisible(verifyEditBtn, 2500)) {
              await verifyEditBtn.click();
            } else {
              await verifyRow.click();
              await page.waitForTimeout(300);
              await page
                .getByRole("button", { name: /แก้ไข/ })
                .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
                .first()
                .click();
            }
            const verifyModal = page.locator('[role="dialog"]').last();
            await verifyModal.waitFor({ state: "visible", timeout: 6000 });
            const noteVal = (
              await verifyModal
                .locator(
                  'textarea[name="note"], input[name="note"], textarea[placeholder*="หมายเหตุ"], input[placeholder*="หมายเหตุ"]',
                )
                .first()
                .inputValue()
            ).trim();
            const tagVal = (
              await verifyModal
                .locator(
                  'input[name="vipTag"], input[placeholder*="VIP"], input[placeholder*="แท็ก"]',
                )
                .first()
                .inputValue()
            ).trim();
            assertEqual(
              noteVal,
              updatedNote,
              "[T1-03] Updated member 'note' did not persist after reload",
            );
            assertEqual(
              tagVal,
              updatedTag,
              "[T1-03] Updated member 'vipTag' did not persist after reload",
            );
            await page.keyboard.press("Escape");
            await verifyModal.waitFor({ state: "hidden", timeout: 4000 }).catch(() => {});
          }

          // Owner-gated phone & direct 0..10 stamp balance override check
          if (!hasPinAvailable(runCtx, "owner")) {
            throw new SkipTestError(
              "Staff registration & profile edit verified; set OWNER_PIN to also verify owner-gated phone & 0-10 stamp override.",
            );
          }

          if (role !== "owner") {
            await logoutBackoffice(page);
            await unlockBackoffice(page, runCtx, { role: "owner", view: "stamp" });
          }

          await searchInput.fill(updatedNick);
          await page.waitForTimeout(600);
          const ownerRow = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: updatedNick })
            .first();
          const ownerEditBtn = ownerRow
            .getByRole("button", { name: /แก้ไข/ })
            .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
            .first();
          if (await waitVisible(ownerEditBtn, 2500)) {
            await ownerEditBtn.click();
          } else {
            await ownerRow.click();
            await page.waitForTimeout(300);
            await page
              .getByRole("button", { name: /แก้ไข/ })
              .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
              .first()
              .click();
          }

          const ownerModal = page.locator('[role="dialog"]').last();
          await ownerModal.waitFor({ state: "visible", timeout: 6000 });

          const ownerPhone = ownerModal
            .locator(
              'input[name="phone"], input[type="tel"], input[aria-label*="เบอร์"]',
            )
            .first();
          assert(
            (await waitVisible(ownerPhone, 3000)) &&
              (await ownerPhone.isEnabled()),
            "[T1-03] Owner session must unlock phone editing inside member edit modal.",
          );
          await ownerPhone.fill(newOwnerPhone);

          const ownerKratom = ownerModal
            .locator(
              'input[name="kratomPoints"], input[aria-label*="แต้มกระท่อม"], input[type="number"]',
            )
            .first();
          assert(
            (await waitVisible(ownerKratom, 3000)) &&
              (await ownerKratom.isEnabled()),
            "[T1-03] Owner session must unlock direct 0-10 stamp balance override.",
          );
          await ownerKratom.fill("7");

          await ownerModal.getByRole("button", { name: /บันทึก|ยืนยัน/ }).last().click();
          await ownerModal.waitFor({ state: "hidden", timeout: 6000 });
          await page.waitForTimeout(300);

          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          await searchInput.fill(newOwnerPhone);
          await page.waitForTimeout(600);
          const afterOwnerText = await page.locator("main, body").first().innerText();
          assert(
            afterOwnerText.includes(updatedNick) && /(?<!\d)7\s*\/\s*10/.test(afterOwnerText),
            `[T1-03] Owner phone (${newOwnerPhone}) & direct 7/10 stamp override did not persist after reload.`,
          );
        },
      );
    },
  },

  {
    id: "T1-04",
    tier: 1,
    name: "Unified transaction SFX & persistent mute toggle (AudioContext verification)",
    features: [8, 10, 14],
    mutates: true,
    auth: "staff",
    async run(runCtx) {
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          trackAudio: true,
          label: "T1-04-sfx",
        },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });

          // Ensure unmuted at start
          await page.evaluate(() => {
            window.localStorage.setItem("jg-sfx-muted", "0");
            window.dispatchEvent(new Event("jg-sfx-change"));
          });
          await page.waitForTimeout(200);

          // 1. POS item add triggers Web Audio oscillator synthesis
          const beforePosAdd = (await readAudioLog(page)).oscStarts.length;
          const firstPosItem = page.locator('button[id^="pos-item-"]:not(:disabled)').first();
          assert(
            await waitVisible(firstPosItem, 6000),
            "[T1-04] Enabled POS product button (button[id^='pos-item-']:not(:disabled)) not visible on /staff?view=pos.",
          );
          await firstPosItem.click();
          await page.waitForTimeout(300);
          const afterPosAdd = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterPosAdd > beforePosAdd,
            `[T1-04] Expected Web Audio SFX oscillator start on POS item add when unmuted (before=${beforePosAdd}, after=${afterPosAdd}).`,
          );

          // 2. Navigation tap triggers SFX
          const beforeNav = (await readAudioLog(page)).oscStarts.length;
          const stampNavBtn = page
            .locator('nav[aria-label="แถบเมนูหลัก 5 หมวด"] button')
            .filter({ hasText: /ออเดอร์/ })
            .first();
          await stampNavBtn.click();
          await page.waitForTimeout(300);
          const afterNav = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterNav > beforeNav,
            `[T1-04] Expected Web Audio SFX on workspace navigation when unmuted (before=${beforeNav}, after=${afterNav}).`,
          );

          // 3. Toggle Mute ON in Backoffice header -> writes localStorage["jg-sfx-muted"] = "1"
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=orders`);
          await toggleBackofficeMute(page);
          assertEqual(
            await readSfxMuted(page),
            "1",
            '[T1-04] Toggling Backoffice header mute MUST set localStorage["jg-sfx-muted"] = "1"',
          );

          // 4. Reload and confirm mute state persists AND stays strictly silent
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          assertEqual(
            await readSfxMuted(page),
            "1",
            '[T1-04] localStorage["jg-sfx-muted"] = "1" must persist across reload',
          );

          const beforeMutedTap = (await readAudioLog(page)).oscStarts.length;
          await page.locator('button[id^="pos-item-"]:not(:disabled)').first().click();
          await page.waitForTimeout(300);
          const afterMutedTap = (await readAudioLog(page)).oscStarts.length;
          assertEqual(
            afterMutedTap,
            beforeMutedTap,
            "[T1-04] Zero Web Audio oscillators may start while jg-sfx-muted === '1'",
          );

          // 5. Unmute again and verify real transaction SFX across POS checkout, member create, stamp punch, member edit/save, order action & shift close
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=orders`);
          await toggleBackofficeMute(page);
          assertEqual(
            await readSfxMuted(page),
            "0",
            '[T1-04] Unmuting Backoffice header toggle MUST set localStorage["jg-sfx-muted"] = "0"',
          );

          requireMutationsAllowed(
            runCtx.config,
            "POS checkout, member create/edit, stamp punch, order action & shift close SFX verification",
          );

          // 5a. POS checkout SFX
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const readdPosBtn = page.locator('button[id^="pos-item-"]:not(:disabled)').first();
          await readdPosBtn.waitFor({ state: "visible", timeout: 8000 });
          await readdPosBtn.click();
          const beforeCheckout = (await readAudioLog(page)).oscStarts.length;
          const checkoutBtn = page.locator("#pos-checkout").first();
          await checkoutBtn.click();
          await page.locator("#pos-receipt").waitFor({ state: "visible", timeout: 10000 });
          const afterCheckout = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterCheckout > beforeCheckout,
            `[T1-04] Expected cashier SFX on POS checkout (before=${beforeCheckout}, after=${afterCheckout}).`,
          );

          // 5b. Member registration SFX (captured inside modal right before clicking submit)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stamp`);
          const uniq = String(Date.now()).slice(-4);
          const sfxNick = `เสียง${uniq}`;
          let beforeCreateSubmit = 0;
          await createMemberViaConsole(page, {
            nickname: sfxNick,
            phone: makeUniqueThaiPhone(61),
            onBeforeSubmit: async () => {
              beforeCreateSubmit = (await readAudioLog(page)).oscStarts.length;
            },
          });
          const afterCreateSubmit = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterCreateSubmit > beforeCreateSubmit,
            `[T1-04] Expected save SFX on member registration submit (before=${beforeCreateSubmit}, after=${afterCreateSubmit}).`,
          );

          // 5c. Stamp punch SFX
          const searchInput = page
            .locator(
              '#staff-code, #staff-member-console input[type="search"]',
            )
            .first();
          await searchInput.fill(sfxNick);
          await page.waitForTimeout(550);
          const sfxRow = page
            .locator("[data-member-row], [data-member-id], tbody tr, [role='listitem']")
            .filter({ hasText: sfxNick })
            .first();
          assert(
            await waitVisible(sfxRow, 6000),
            `[T1-04] Newly created SFX test member "${sfxNick}" not found.`,
          );
          const rowPunch = sfxRow.getByRole("button", { name: /\+1|ปั๊ม|ตอกบัตร/ }).first();
          let beforeStamp = 0;
          if (await waitVisible(rowPunch, 2000)) {
            beforeStamp = (await readAudioLog(page)).oscStarts.length;
            await rowPunch.click();
          } else {
            await sfxRow.click();
            await page.waitForTimeout(300);
            const scope = await findMemberStampScope(page, sfxNick, { preferKind: "kratom" });
            const scopePunch = scope.getByRole("button", { name: /\+1|ปั๊ม\s*1|ตอกบัตร/ }).first();
            assert(
              await waitVisible(scopePunch, 4000),
              "[T1-04] Missing +1 stamp punch button on SFX test member.",
            );
            beforeStamp = (await readAudioLog(page)).oscStarts.length;
            await scopePunch.click();
          }
          await page.waitForTimeout(500);
          const afterStamp = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterStamp > beforeStamp,
            `[T1-04] Expected stamp SFX on stamp punch (before=${beforeStamp}, after=${afterStamp}).`,
          );

          // 5d. Member edit & save SFX (captured inside modal right before clicking Save)
          const editBtn = sfxRow
            .getByRole("button", { name: /แก้ไข/ })
            .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
            .first();
          if (await waitVisible(editBtn, 2000)) {
            await editBtn.click();
          } else {
            await sfxRow.click();
            await page.waitForTimeout(250);
            await page
              .getByRole("button", { name: /แก้ไข/ })
              .filter({ hasNotText: /[-−]1|ปั๊มผิด/ })
              .first()
              .click();
          }
          const editModal = page.locator('[role="dialog"]').last();
          await editModal.waitFor({ state: "visible", timeout: 6000 });
          const noteInput = editModal
            .locator(
              'textarea[name="note"], input[name="note"], textarea[placeholder*="หมายเหตุ"], input[placeholder*="หมายเหตุ"]',
            )
            .first();
          assert(
            await waitVisible(noteInput, 3000),
            "[T1-04] Missing note input inside member edit modal for save SFX check.",
          );
          await noteInput.fill(`เสียงแก้ไข-${uniq}`);
          const beforeEditSave = (await readAudioLog(page)).oscStarts.length;
          await editModal.getByRole("button", { name: /บันทึก|ยืนยัน/ }).last().click();
          await editModal.waitFor({ state: "hidden", timeout: 6000 });
          await page.waitForTimeout(350);
          const afterEditSave = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterEditSave > beforeEditSave,
            `[T1-04] Expected save SFX on member edit save (before=${beforeEditSave}, after=${afterEditSave}).`,
          );

          // 5e. Order action SFX (/staff?view=orders)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=orders`);
          await page.waitForTimeout(500);
          let orderActionBtn = page
            .locator('button[id^="order-ship-"], button[id^="order-done-"]')
            .first();
          if (!(await waitVisible(orderActionBtn, 2500))) {
            // Seed 1 pending storefront order so an actionable ship/done button exists
            await gotoPage(page, `${runCtx.config.storefrontUrl}/`);
            await acceptAgeGate(page);
            await page
              .locator('button[id^="add-"]:not(:disabled), button[aria-label^="เพิ่ม "]:not(:disabled)')
              .first()
              .click();
            await page.waitForTimeout(250);
            await page.locator("#dock-cartbar, #header-cart").first().click();
            const createOrderBtn = page.locator("#cart-create-order").first();
            await createOrderBtn.waitFor({ state: "visible", timeout: 6000 });
            await createOrderBtn.click();
            await page.locator("#cart-order-created").waitFor({ state: "visible", timeout: 10000 });
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=orders`);
            await page.waitForTimeout(500);
            orderActionBtn = page
              .locator('button[id^="order-ship-"], button[id^="order-done-"]')
              .first();
          }
          assert(
            await waitVisible(orderActionBtn, 6000),
            "[T1-04] Expected an actionable order status button (order-ship-* / order-done-*) on /staff?view=orders.",
          );
          const beforeOrderAction = (await readAudioLog(page)).oscStarts.length;
          await orderActionBtn.click();
          await page.waitForTimeout(500);
          const afterOrderAction = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterOrderAction > beforeOrderAction,
            `[T1-04] Expected SFX on order status action (before=${beforeOrderAction}, after=${afterOrderAction}).`,
          );

          // 5f. Shift close SFX (/staff?view=shift)
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=shift`);
          const shiftSubmit = page.locator("#shift-close-submit").first();
          assert(
            await waitVisible(shiftSubmit, 8000),
            "[T1-04] Expected #shift-close-submit button on /staff?view=shift.",
          );
          // Closing now requires a typed cash count; the note covers any difference.
          await page.locator("#shift-cash-input").first().fill("0");
          const shiftNote = page.locator("#shift-note-input").first();
          if (await waitVisible(shiftNote, 2000)) {
            await shiftNote.fill("E2E ทดสอบเสียงปิดกะ");
          }
          const beforeShiftClose = (await readAudioLog(page)).oscStarts.length;
          await shiftSubmit.click();
          await waitVisible(
            page.locator('#shift-closed-badge, #staff-toast, [role="status"]').first(),
            8000,
          );
          await page.waitForTimeout(350);
          const afterShiftClose = (await readAudioLog(page)).oscStarts.length;
          assert(
            afterShiftClose > beforeShiftClose,
            `[T1-04] Expected SFX on shift close submit (before=${beforeShiftClose}, after=${afterShiftClose}).`,
          );
        },
      );
    },
  },

  {
    id: "T1-05",
    tier: 1,
    name: "VIP Retention Radar board (segments, dual 10-pip meters, 1-tap actions: Punch/Copy/Call/LINE, authentic empty states)",
    features: [5, 15],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      throw new SkipTestError(
        "VIP Retention Radar board no longer exists in the backoffice UI (removed in the direct-view redesign); member segments are covered by T1-02/T1-03.",
      );
    },
  },

  {
    id: "T1-06",
    tier: 1,
    name: "Peak Hour Heatmap (7x24 Asia/Bangkok, metrics x ranges, Golden Windows, Dayparts, mobile inspector)",
    features: [6, 16],
    mutates: false,
    auth: "staff",
    async run(runCtx) {
      throw new SkipTestError(
        "Peak Hour Heatmap board no longer exists in the backoffice UI (removed in the direct-view redesign); analytics helpers remain covered by unit tests.",
      );
    },
  },

  {
    id: "T1-07",
    tier: 1,
    name: "POS VIP Customer Slip Card (PNG 1080xH), inline order status edit & cancel-stock restoration",
    features: [7, 12, 17],
    mutates: true,
    auth: "staff+owner",
    async run(runCtx) {
      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T1-07-vip-slip" },
        async (page) => {
          const staffAuth = await unlockBackoffice(page, runCtx, {
            role: "staff",
            view: "pos",
          });

          const firstItem = page.locator('button[id^="pos-item-"]:not(:disabled)').first();
          assert(
            await waitVisible(firstItem, 8000),
            "[T1-07] Enabled POS quick product button (button[id^='pos-item-']:not(:disabled)) not visible on /staff?view=pos.",
          );

          requireMutationsAllowed(
            runCtx.config,
            "live POS checkout, VIP Customer Slip PNG & Owner cancel-order stock restoration",
          );

          await firstItem.click();
          await page.locator("#pos-checkout").click();
          const receipt = page.locator("#pos-receipt");
          await receipt.waitFor({ state: "visible", timeout: 10000 });
          const receiptText = await receipt.innerText();
          const codeMatch = receiptText.match(/SPK-[A-Z0-9]+/i);

          // Trigger VIP Slip PNG modal from live POS receipt
          const slipTrigger = receipt
            .getByRole("button", { name: /การ์ดสลิป\s*VIP|สลิป\s*VIP|PNG/i })
            .first();
          assert(
            await waitVisible(slipTrigger, 5000),
            "[T1-07] Missing VIP Slip Card PNG trigger button inside #pos-receipt.",
          );
          await slipTrigger.click();

          const modal = page.locator('[role="dialog"]').last();
          await modal.waitFor({ state: "visible", timeout: 10000 });

          const slipImg = modal
            .locator('img[src^="data:image/png"], img[src^="blob:"]')
            .first();
          await assertPngImageSpec(page, slipImg, {
            expectedWidth: 1080,
            minHeight: 900,
            minBytes: 15000,
            label: "T1-07-live-checkout-slip",
          });

          // Verify Download / Share / Copy controls
          const downloadBtn = modal
            .getByRole("button", { name: /บันทึกรูป|ดาวน์โหลด/ })
            .or(modal.getByRole("link", { name: /บันทึกรูป|ดาวน์โหลด/ }))
            .first();
          assert(
            await waitVisible(downloadBtn, 4000),
            "[T1-07] VIP Slip Modal missing Download PNG button.",
          );
          const shareOrCopyBtn = modal
            .getByRole("button", { name: /แชร์|คัดลอกรูป/ })
            .first();
          assert(
            await waitVisible(shareOrCopyBtn, 4000),
            "[T1-07] VIP Slip Modal missing Share/Copy Image button.",
          );

          await captureScreenshot(page, runCtx.config, "t1-07-vip-slip-modal");

          // Dismiss modal cleanly via Escape
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);
          assert(
            !(await modal.isVisible().catch(() => false)),
            "[T1-07] Pressing Escape must close the VIP Slip modal.",
          );

          // Verify recent POS orders strip (strictly excluding #pos-receipt) also opens VIP Slip Modal
          const recentStrip = page
            .getByText(/บิล.*ล่าสุด|สลิป.*ล่าสุด|ประวัติบิล/)
            .first();
          assert(
            await waitVisible(recentStrip, 6000),
            "[T1-07] Recent POS bills strip is missing on /staff?view=pos.",
          );

          const specificRecentContainer = recentStrip
            .locator(
              "xpath=ancestor::*[self::section or self::article or self::div][not(@id='pos-receipt') and not(.//*[@id='pos-receipt']) and (.//*[@data-recent-pos-slip] or count(.//button[contains(., 'SPK-') or contains(., 'สลิป') or contains(., 'PNG') or contains(., 'การ์ด')]) >= 1)][1]",
            )
            .first();
          const recentContainer = (await waitVisible(specificRecentContainer, 2000))
            ? specificRecentContainer
            : recentStrip
                .locator(
                  "xpath=ancestor::*[self::section or self::article or self::div][not(@id='pos-receipt') and count(.//button) >= 1][1]",
                )
                .first();

          const slipInContainer = recentContainer
            .locator("[data-recent-pos-slip]")
            .or(
              codeMatch
                ? recentContainer
                    .locator("button")
                    .filter({ hasText: codeMatch[0] })
                    .or(
                      recentContainer
                        .locator("div, article, li, tr")
                        .filter({ hasText: codeMatch[0] })
                        .getByRole("button", { name: /สลิป|PNG|การ์ด/i }),
                    )
                : recentContainer.getByRole("button", {
                    name: /ออกการ์ดสลิป|สลิป\s*VIP|PNG|การ์ด/i,
                  }),
            )
            .first();

          assert(
            await waitVisible(slipInContainer, 5000),
            "[T1-07] Could not find VIP Slip button inside Recent POS bills strip (outside #pos-receipt).",
          );
          await slipInContainer.click();

          const histModal = page.locator('[role="dialog"]').last();
          await histModal.waitFor({ state: "visible", timeout: 10000 });
          const histImg = histModal
            .locator('img[src^="data:image/png"], img[src^="blob:"]')
            .first();
          await assertPngImageSpec(page, histImg, {
            expectedWidth: 1080,
            minHeight: 900,
            minBytes: 15000,
            label: "T1-07-recent-order-slip",
          });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(250);

          // Features #7 & #12: Owner inline order edit (status) & cancel-order stock restoration
          if (!hasPinAvailable(runCtx, "owner")) {
            throw new SkipTestError(
              "POS VIP Slip PNG (live + recent bills) passed; set OWNER_PIN to also verify Owner inline order edit (status) & cancel-order stock restoration.",
            );
          }

          if (staffAuth.role !== "owner") {
            await logoutBackoffice(page);
            await unlockBackoffice(page, runCtx, { role: "owner", view: "pos" });
          } else {
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          }

          const trackedPosBtn = page
            .locator('button[id^="pos-item-"]:not(:disabled)')
            .first();
          await trackedPosBtn.waitFor({ state: "visible", timeout: 8000 });
          const rawBtnId = (await trackedPosBtn.getAttribute("id")) || "";
          const itemId = rawBtnId.replace(/^pos-item-/, "");
          assert(
            itemId.length > 0,
            `[T1-07] Could not extract product itemId from POS button id "${rawBtnId}".`,
          );

          const openStockAndLocateQty = async () => {
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=stock`);
            await page.waitForTimeout(450);
            const cardsViewBtn = page.locator("#stock-view-cards").first();
            if (await waitVisible(cardsViewBtn, 1500)) {
              await cardsViewBtn.click();
              await page.waitForTimeout(250);
            }
            const qtyLoc = page.locator(`#stock-qty-${itemId}`).first();
            if (!(await waitVisible(qtyLoc, 2500))) {
              const stockSearch = page.locator("#stock-search-input").first();
              if (await waitVisible(stockSearch, 1500)) {
                await stockSearch.fill(itemId);
                await page.waitForTimeout(350);
              }
            }
            await qtyLoc.scrollIntoViewIfNeeded().catch(() => {});
            assert(
              await waitVisible(qtyLoc, 5000),
              `[T1-07] Could not locate #stock-qty-${itemId} on /staff?view=stock.`,
            );
            return qtyLoc;
          };

          // Ensure item is stock-tracked with qty >= 3 before POS sale
          let qtyLoc = await openStockAndLocateQty();
          let rawQty = (await qtyLoc.innerText()).trim();
          let qtyBefore = Number(rawQty);
          if (!Number.isFinite(qtyBefore) || qtyBefore < 3) {
            const adjustBtn = page.locator(`#stock-act-${itemId}-adjust`).first();
            assert(
              await waitVisible(adjustBtn, 4000),
              `[T1-07] Owner stock adjust button (#stock-act-${itemId}-adjust) missing for untracked/low item.`,
            );
            await adjustBtn.click();
            const amtInput = page.locator(`#stock-input-amt-${itemId}`).first();
            await amtInput.waitFor({ state: "visible", timeout: 4000 });
            await amtInput.fill("20");
            await page.locator(`#stock-submit-${itemId}`).first().click();
            await page.waitForFunction(
              (id) =>
                (document.querySelector(`#stock-qty-${id}`)?.textContent || "").trim() ===
                "20",
              itemId,
              { timeout: 8000 },
            );
            rawQty = (await qtyLoc.innerText()).trim();
            qtyBefore = Number(rawQty);
          }
          assert(
            Number.isFinite(qtyBefore) && qtyBefore >= 3,
            `[T1-07] Expected tracked stock qtyBefore >= 3 for "${itemId}", got "${rawQty}".`,
          );

          // Complete 1 POS sale of itemId -> verify stock decrements by 1
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=pos`);
          const targetPosBtn = page.locator(`#pos-item-${itemId}`).first();
          await targetPosBtn.waitFor({ state: "visible", timeout: 8000 });
          await targetPosBtn.click();
          await page.locator("#pos-checkout").click();
          await receipt.waitFor({ state: "visible", timeout: 10000 });
          const cancelCodeMatch = (await receipt.innerText()).match(/SPK-[A-Z0-9]+/i);
          assert(
            Boolean(cancelCodeMatch),
            "[T1-07] Failed to read SPK-* order code from POS receipt for cancel-stock test.",
          );
          const cancelOrderCode = cancelCodeMatch[0];

          qtyLoc = await openStockAndLocateQty();
          const qtyAfterSale = Number((await qtyLoc.innerText()).trim());
          assertEqual(
            qtyAfterSale,
            qtyBefore - 1,
            `[T1-07] POS sale of "${itemId}" must deduct stock by 1`,
          );

          // Owner inline order edit -> change status to "cancelled" -> verify stock restores to qtyBefore
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=orders`);
          await page.waitForTimeout(500);
          const orderCard = page.locator(`#staff-order-${cancelOrderCode}`).first();
          assert(
            await waitVisible(orderCard, 8000),
            `[T1-07] Newly created POS order #staff-order-${cancelOrderCode} not found on /staff?view=orders.`,
          );
          const orderEditBtn = page.locator(`#order-edit-btn-${cancelOrderCode}`).first();
          assert(
            await waitVisible(orderEditBtn, 5000),
            `[T1-07] Owner inline edit button (#order-edit-btn-${cancelOrderCode}) missing on /staff?view=orders.`,
          );
          await orderEditBtn.click();

          const editForm = orderCard.locator("form").first();
          await editForm.waitFor({ state: "visible", timeout: 5000 });
          const statusSelect = editForm
            .locator('select[name="status"], select[aria-label*="สถานะ"], select')
            .first();
          assert(
            await waitVisible(statusSelect, 4000),
            "[T1-07] Inline order edit form must expose a 'status' <select> control.",
          );
          const hasCancelledOpt = await statusSelect
            .locator('option[value="cancelled"]')
            .count();
          assert(
            hasCancelledOpt > 0,
            "[T1-07] Inline order status <select> must include option value='cancelled'.",
          );
          await statusSelect.selectOption("cancelled");

          const orderNoteInput = editForm
            .locator('input[name="note"], textarea[name="note"], input[placeholder*="หมายเหตุ"]')
            .first();
          if (await waitVisible(orderNoteInput, 1000)) {
            await orderNoteInput.fill("E2E ยกเลิกคืนสต๊อก");
          }

          await editForm
            .getByRole("button", { name: /บันทึกบิล|บันทึก|ยืนยัน/ })
            .first()
            .click();
          await editForm.waitFor({ state: "hidden", timeout: 8000 });
          await page.waitForTimeout(400);

          qtyLoc = await openStockAndLocateQty();
          const qtyAfterCancel = Number((await qtyLoc.innerText()).trim());
          assertEqual(
            qtyAfterCancel,
            qtyBefore,
            `[T1-07] Cancelling POS order ${cancelOrderCode} via inline edit must restore stock for "${itemId}" back to ${qtyBefore}`,
          );
        },
      );
    },
  },

  {
    id: "T1-08",
    tier: 1,
    name: "Storefront & Backoffice UX/Brand compliance (Thai copy, zero emojis in text+CSS, zero flat nav/category SVGs)",
    features: [11, 18, 19],
    mutates: false,
    auth: "optional-staff",
    async run(runCtx) {
      // Part 1: Public Storefront routes (always executes in both local & live)
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.MOBILE_390,
          acceptAge: true,
          label: "T1-08-storefront-brand",
        },
        async (page) => {
          const routes = [
            "/",
            "/promo",
            "/links",
            "/track",
            "/card",
            "/cannabis-card",
            "/login",
            "/qr",
          ];
          for (const route of routes) {
            await gotoPage(page, `${runCtx.config.storefrontUrl}${route}`);
            await assertZeroEmojis(page, `T1-08-storefront${route}`);
            await assertAllVisibleImagesLoaded(page, `T1-08-storefront${route}`);
            await assertNoUntranslatedEnglish(
              page,
              undefined,
              `T1-08-storefront${route}`,
            );

            if (route === "/") {
              await assertNoFlatNavOrCategorySvgs(
                page,
                '[role="tablist"][aria-label="กรองเมนู"]',
                "T1-08-home-category-tabs",
              );
              await assertNoFlatNavOrCategorySvgs(
                page,
                'nav[aria-label="เมนูหลัก"]',
                "T1-08-home-bottom-dock",
              );
            }
            if (route === "/links") {
              await assertNoFlatNavOrCategorySvgs(
                page,
                'nav[aria-label="ลิงก์สำหรับลูกค้า JAGUAR SPK"]',
                "T1-08-links-hub",
              );
            }
          }

          // Also check unauthenticated PIN gate itself has zero emojis
          await gotoPage(page, `${runCtx.config.backofficeUrl}/staff`);
          await assertZeroEmojis(page, "T1-08-staff-pin-gate");
        },
      );

      // Part 2: Authenticated Backoffice brand & zero-emoji sweep
      if (!hasPinAvailable(runCtx, "staff")) {
        throw new SkipTestError(
          "Storefront brand/zero-emoji checks passed; set STAFF_PIN to also audit authenticated Backoffice workspaces.",
        );
      }

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.DESKTOP_1440, label: "T1-08-backoffice-brand" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "dash" });

          await assertNoFlatNavOrCategorySvgs(
            page,
            'nav[aria-label="แถบเมนูหลัก 5 หมวด"]',
            "T1-08-staff-desktop-nav",
          );

          for (const view of ["dash", "pos", "orders", "stamp", "stock", "ledger", "settings"]) {
            await gotoPage(page, `${runCtx.config.backofficeUrl}/staff?view=${view}`);
            await page.waitForTimeout(350);
            await assertZeroEmojis(page, `T1-08-staff-${view}`);
            await assertAllVisibleImagesLoaded(page, `T1-08-staff-${view}`);
            await assertNoUntranslatedEnglish(
              page,
              undefined,
              `T1-08-staff-${view}`,
            );
          }
        },
      );
    },
  },

  {
    id: "T1-09",
    tier: 1,
    name: "Mobile UX & Performance (390x844 overflow, >=16px inputs, >=44px Storefront+Backoffice/POS tap targets, <5 image preloads, zero overlay collision)",
    features: [12, 17, 18, 19],
    mutates: false,
    auth: "optional-staff",
    async run(runCtx) {
      // Check raw SSR HTML image preload count first (attribute-order agnostic)
      const ssrRes = await safeFetch(`${runCtx.config.storefrontUrl}/`, {
        timeoutMs: 15000,
      });
      assertEqual(ssrRes.status, 200, "[T1-09] Storefront '/' must return HTTP 200");
      const linkTags = ssrRes.text.match(/<link\b[^>]*>/gi) || [];
      const ssrPreloads = linkTags.filter(
        (tag) => /\brel=["']preload["']/i.test(tag) && /\bas=["']image["']/i.test(tag),
      );
      assert(
        ssrPreloads.length < 5,
        `[T1-09] SSR HTML on '/' contains ${ssrPreloads.length} <link rel="preload" as="image"> tags (must be < 5 to avoid mobile preload storm).`,
        { ssrPreloadsCount: ssrPreloads.length },
      );

      // Part 1: Fresh mobile 390x844 Storefront visit (AgeGate active, empty localStorage)
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.MOBILE_390,
          acceptAge: false,
          label: "T1-09-mobile-ux",
        },
        async (page) => {
          await gotoPage(page, `${runCtx.config.storefrontUrl}/`);

          // Confirm live DOM image preloads < 5
          const domPreloads = await page.evaluate(
            () =>
              document.querySelectorAll('link[rel="preload"][as="image"]').length,
          );
          assert(
            domPreloads < 5,
            `[T1-09] Live DOM on '/' has ${domPreloads} image preloads (must be < 5).`,
          );

          // Confirm AgeGate renders and InstallAppPrompt does NOT collide after 1600ms
          const ageDialog = page
            .locator('[role="dialog"]')
            .filter({ hasText: /20 ปี/ })
            .first();
          assert(
            await waitVisible(ageDialog, 5000),
            "[T1-09] AgeGate dialog must appear on fresh visit.",
          );
          await page.waitForTimeout(1600);
          const installBanner = page.locator("#pwa-install-banner");
          assert(
            !(await installBanner.isVisible().catch(() => false)),
            "[T1-09] InstallAppPrompt (#pwa-install-banner) collided with AgeGate on fresh mobile visit!",
          );

          // Accept AgeGate and confirm overflow unlocked
          await acceptAgeGate(page);
          const rootOverflow = await page.evaluate(
            () => document.documentElement.style.overflow,
          );
          assert(
            rootOverflow !== "hidden",
            `[T1-09] documentElement.style.overflow remained "${rootOverflow}" after dismissing AgeGate.`,
          );

          await assertNoHorizontalOverflow(page, "T1-09-home-390");
          await assertTapTargets(page, 'nav[aria-label="เมนูหลัก"] a, nav[aria-label="เมนูหลัก"] button', {
            minWidth: 44,
            minHeight: 44,
            label: "T1-09-bottom-dock-targets",
          });

          // FloatingMascot Escape + outside-click dismissal
          const mascotBtn = page
            .locator('#floating-mascot-btn, button[aria-label*="ทางลัดมาสคอต"]')
            .first();
          assert(
            await waitVisible(mascotBtn, 4000),
            "[T1-09] FloatingMascot trigger button (#floating-mascot-btn) must be visible on '/'.",
          );
          await mascotBtn.click();
          const mascotDialog = page
            .locator('[role="dialog"][aria-label*="ทางลัด"]')
            .first();
          await mascotDialog.waitFor({ state: "visible", timeout: 4000 });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(250);
          assert(
            !(await mascotDialog.isVisible().catch(() => false)),
            "[T1-09] Pressing Escape must close FloatingMascot popup menu.",
          );

          await mascotBtn.click();
          await mascotDialog.waitFor({ state: "visible", timeout: 4000 });
          await page.mouse.click(12, 12);
          await page.waitForTimeout(250);
          assert(
            !(await mascotDialog.isVisible().catch(() => false)),
            "[T1-09] Clicking outside must close FloatingMascot popup menu.",
          );

          await captureScreenshot(page, runCtx.config, "t1-09-mobile-storefront-390");

          // Audit inputs (>=16px) & overflow across /track, /login, /links, /promo
          for (const route of ["/track", "/login", "/links", "/promo"]) {
            await gotoPage(page, `${runCtx.config.storefrontUrl}${route}`);
            await assertNoHorizontalOverflow(page, `T1-09-${route}-390`);
            await assertMobileInputFontSizes(page, `T1-09-${route}-inputs`, 16);
          }

          // Verify /links copy button >= 44px
          await gotoPage(page, `${runCtx.config.storefrontUrl}/links`);
          await assertTapTargets(page, "#copy-hub-url", {
            minWidth: 44,
            minHeight: 44,
            label: "T1-09-links-copy-btn",
          });

          // Verify /login quick-channel chips >= 44px
          await gotoPage(page, `${runCtx.config.storefrontUrl}/login`);
          await assertTapTargets(
            page,
            '#signin-chip-pin, #signin-chip-nick, #signin-chip-phone, [role="group"][aria-label*="เลือกวิธีกรอก"] button',
            {
              minWidth: 44,
              minHeight: 44,
              label: "T1-09-login-quick-chips",
            },
          );
        },
      );

      // Part 2: Backoffice Mobile 390x844 Ergonomics (Features #12 & #17, strictly read-only)
      if (!hasPinAvailable(runCtx, "staff")) {
        throw new SkipTestError(
          "Storefront mobile UX/perf checks passed; set STAFF_PIN to also audit Backoffice mobile nav, POS tap targets & popover dismissal.",
        );
      }

      await withPage(
        runCtx,
        { viewport: VIEWPORTS.MOBILE_390, label: "T1-09-backoffice-mobile-ux" },
        async (page) => {
          await unlockBackoffice(page, runCtx, { role: "staff", view: "pos" });

          await page
            .locator("#staff-bottom-tabbar button")
            .first()
            .waitFor({ state: "visible", timeout: 8000 });

          await assertTapTargets(
            page,
            "#staff-bottom-tabbar button, #staff-bottom-tabbar a",
            {
              minWidth: 44,
              minHeight: 44,
              label: "T1-09-backoffice-bottom-nav",
            },
          );

          // Add 1 enabled POS item to local ticket state ONLY (ZERO checkout / ZERO DB write)
          const enabledPosBtn = page
            .locator('button[id^="pos-item-"]:not(:disabled)')
            .first();
          assert(
            await waitVisible(enabledPosBtn, 6000),
            "[T1-09] Expected enabled POS item button on mobile /staff?view=pos.",
          );
          await enabledPosBtn.click();
          const stepperBtn = page.locator("#pos-ticket-lines button").first();
          assert(
            await waitVisible(stepperBtn, 4000),
            "[T1-09] Expected POS ticket line stepper buttons inside #pos-ticket-lines.",
          );
          await assertTapTargets(page, "#pos-ticket-lines button", {
            minWidth: 44,
            minHeight: 44,
            label: "T1-09-pos-ticket-steppers",
          });

          // Mobile menu drawer Escape & outside-click dismissal
          const menuTab = page
            .locator("#staff-bottom-tabbar button")
            .filter({ hasText: /เมนู/ })
            .first();
          await menuTab.click();
          const menuDrawer = page.locator("#staff-menu-drawer").first();
          await menuDrawer.waitFor({ state: "visible", timeout: 4000 });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(250);
          assert(
            !(await menuDrawer.isVisible().catch(() => false)),
            "[T1-09] Pressing Escape must dismiss the mobile menu drawer.",
          );

          await menuTab.click();
          await menuDrawer.waitFor({ state: "visible", timeout: 4000 });
          await page.mouse.click(12, 12);
          await page.waitForTimeout(250);
          assert(
            !(await menuDrawer.isVisible().catch(() => false)),
            "[T1-09] Clicking outside must dismiss the mobile menu drawer.",
          );
        },
      );
    },
  },

  {
    id: "T1-10",
    tier: 1,
    name: "SEO, PWA & Edge compliance (robots.txt, sitemap.xml, canonical, og:description, JSON-LD, manifest, brand-check, edge headers)",
    features: [20],
    mutates: false,
    auth: "none",
    async run(runCtx) {
      const { storefrontUrl, backofficeUrl, mode, repoRoot } = runCtx.config;

      // 1. /robots.txt
      const robots = await safeFetch(`${storefrontUrl}/robots.txt`);
      assertEqual(robots.status, 200, "[T1-10] /robots.txt must return HTTP 200");
      assertMatch(
        robots.headers.get("content-type") || "",
        /text\/plain/i,
        "[T1-10] /robots.txt must serve text/plain content-type",
      );
      assertMatch(robots.text, /User-agent:\s*\*/i, "[T1-10] /robots.txt missing User-agent: *");
      assertMatch(robots.text, /Disallow:\s*\/staff/i, "[T1-10] /robots.txt must disallow /staff");
      assertMatch(robots.text, /Disallow:\s*\/api/i, "[T1-10] /robots.txt must disallow /api");
      if (mode === "live") {
        assertMatch(
          robots.text,
          /Sitemap:\s*https:\/\/jaguarspk\.vercel\.app\/sitemap\.xml/i,
          "[T1-10] Live /robots.txt must declare Sitemap URL",
        );
      }

      // 2. /sitemap.xml
      const sitemap = await safeFetch(`${storefrontUrl}/sitemap.xml`);
      assertEqual(sitemap.status, 200, "[T1-10] /sitemap.xml must return HTTP 200");
      assertMatch(sitemap.text, /<urlset/i, "[T1-10] /sitemap.xml must be valid XML <urlset>");
      for (const route of ["/promo", "/links", "/card", "/cannabis-card", "/track"]) {
        assert(
          sitemap.text.includes(route),
          `[T1-10] /sitemap.xml missing expected public route "${route}".`,
        );
      }

      // 3. /manifest.webmanifest
      const manifestRes = await safeFetch(`${storefrontUrl}/manifest.webmanifest`);
      assertEqual(manifestRes.status, 200, "[T1-10] /manifest.webmanifest must return HTTP 200");
      let manifest;
      try {
        manifest = JSON.parse(manifestRes.text);
      } catch (err) {
        throw new AssertionFailure(
          `[T1-10] /manifest.webmanifest is not valid JSON: ${err.message}`,
        );
      }
      assert(Boolean(manifest.id), "[T1-10] manifest.webmanifest missing 'id' field.");
      assertEqual(manifest.lang, "th", "[T1-10] manifest.webmanifest 'lang' must be 'th'");
      assert(
        Array.isArray(manifest.categories) && manifest.categories.length > 0,
        "[T1-10] manifest.webmanifest missing non-empty 'categories' array.",
      );
      assert(
        Array.isArray(manifest.icons) && manifest.icons.length > 0,
        "[T1-10] manifest.webmanifest missing 'icons' array.",
      );
      assert(
        Array.isArray(manifest.shortcuts) && manifest.shortcuts.length > 0,
        "[T1-10] manifest.webmanifest missing 'shortcuts' array.",
      );

      // 4. Browser head audit on /, /login, /qr (NOTE: NEVER assert og:image on *.vercel.app!)
      await withPage(
        runCtx,
        {
          viewport: VIEWPORTS.DESKTOP_1440,
          acceptAge: true,
          label: "T1-10-seo-head",
        },
        async (page) => {
          await gotoPage(page, `${storefrontUrl}/`);
          const headMeta = await page.evaluate(() => {
            const ogDesc =
              document
                .querySelector('meta[property="og:description"]')
                ?.getAttribute("content") || "";
            const metaDesc =
              document
                .querySelector('meta[name="description"]')
                ?.getAttribute("content") || "";
            const canonical =
              document
                .querySelector('link[rel="canonical"]')
                ?.getAttribute("href") || "";
            const jsonLdScripts = [
              ...document.querySelectorAll('script[type="application/ld+json"]'),
            ].map((s) => s.textContent || "");
            return { ogDesc, metaDesc, canonical, jsonLdScripts };
          });

          assert(
            headMeta.ogDesc.trim().length > 10,
            `[T1-10] Missing or empty <meta property="og:description"> on '/' (got ${JSON.stringify(headMeta.ogDesc)}).`,
          );
          assert(
            /^https?:\/\//.test(headMeta.canonical),
            `[T1-10] Missing or invalid <link rel="canonical"> on '/' (got ${JSON.stringify(headMeta.canonical)}).`,
          );
          assert(
            headMeta.jsonLdScripts.length > 0,
            "[T1-10] Missing <script type='application/ld+json'> structured data on '/'.",
          );

          let hasLocalBusiness = false;
          for (const raw of headMeta.jsonLdScripts) {
            const parsed = JSON.parse(raw);
            const nodes = Array.isArray(parsed["@graph"])
              ? parsed["@graph"]
              : Array.isArray(parsed)
                ? parsed
                : [parsed];
            if (
              nodes.some((n) =>
                /LocalBusiness|Store|ConvenienceStore|BarOrPub/i.test(
                  String(n?.["@type"] || ""),
                ),
              )
            ) {
              hasLocalBusiness = true;
            }
          }
          assert(
            hasLocalBusiness,
            "[T1-10] JSON-LD on '/' must include a LocalBusiness/Store schema object.",
          );

          // /login and /qr must carry robots noindex
          for (const noindexRoute of ["/login", "/qr"]) {
            await gotoPage(page, `${storefrontUrl}${noindexRoute}`);
            const robotsMeta = await page.evaluate(
              () =>
                document
                  .querySelector('meta[name="robots"]')
                  ?.getAttribute("content") || "",
            );
            assertMatch(
              robotsMeta,
              /noindex/i,
              `[T1-10] Route ${noindexRoute} must declare <meta name="robots" content="noindex">`,
            );
          }
        },
      );

      // 5. Brand gate CLI (node scripts/brand-check.mjs)
      const brandOut = execFileSync("node", ["scripts/brand-check.mjs"], {
        cwd: repoRoot,
        encoding: "utf8",
      });
      const brandJson = JSON.parse(brandOut);
      assert(
        brandJson.ok === true && brandJson.warnings === 0,
        `[T1-10] scripts/brand-check.mjs failed: ${brandOut}`,
      );

      // 6. Edge redirect, X-Robots-Tag & static Cache-Control
      const brandAssetUrl = `${storefrontUrl}/brand/logo-hd-2026/logo-hero.webp`;
      const assetHead = await safeFetch(brandAssetUrl, { method: "HEAD" });
      assertEqual(
        assetHead.status,
        200,
        `[T1-10] Static brand asset ${brandAssetUrl} must return HTTP 200`,
      );

      if (mode === "live") {
        const cc = assetHead.headers.get("cache-control") || "";
        const maxAgeMatch = cc.match(/max-age=(\d+)/i);
        const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
        assert(
          maxAge > 0,
          `[T1-10] Live static asset /brand/** must return Cache-Control max-age > 0 (got "${cc}").`,
        );

        const opsRoot = await safeFetch(`${backofficeUrl}/`, {
          redirect: "manual",
        });
        assert(
          [301, 302, 307, 308].includes(opsRoot.status),
          `[T1-10] Live ${backofficeUrl}/ must perform edge redirect to /staff (got HTTP ${opsRoot.status}).`,
        );
        assertMatch(
          opsRoot.headers.get("location") || "",
          /\/staff\b/,
          `[T1-10] Live ${backofficeUrl}/ redirect location must target /staff`,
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
          `[T1-10] Live ${backofficeUrl} must emit X-Robots-Tag: noindex header`,
        );
      } else {
        const localStaff = await safeFetch(`${backofficeUrl}/staff`);
        assertEqual(localStaff.status, 200, "[T1-10] Local /staff must return HTTP 200");
        const metaTags = localStaff.text.match(/<meta\b[^>]*>/gi) || [];
        const hasNoindexMeta = metaTags.some(
          (tag) =>
            /\bname=["']robots["']/i.test(tag) &&
            /\bcontent=["'][^"']*noindex/i.test(tag),
        );
        assert(
          hasNoindexMeta,
          "[T1-10] Local /staff must emit <meta name='robots' content='noindex'>",
        );
      }
    },
  },
];
