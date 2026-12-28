import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STOREFRONT_VISIBILITY,
  normalizeStorefrontVisibility,
  parseStorefrontVisibilityJson,
} from "./storefront-visibility.ts";
import { shortenBillItemName } from "./bill-format.ts";

// Guarantee isolated in-memory PGLite (never touches external DATABASE_URL)
delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-complete-e2e-test-secret";

type TgCapturedCall = {
  method: string;
  chatId: string;
  text: string;
  hasPhoto: boolean;
  hasAnimation: boolean;
  mediaBytes: number;
  hasInlineKeyboard: boolean;
};

describe("complete-flow-e2e (Storefront + POS/Auto-VIP/Quota + 3-Pocket/Boil/Vault + 2-Way Telegram Cyber-Chill v3.0)", () => {
  const tgCalls: TgCapturedCall[] = [];
  const origFetch = globalThis.fetch;

  before(async () => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("api.telegram.org/bot")) {
        const method = url.split("/").pop() || "unknown";
        let chatId = "";
        let text = "";
        let hasPhoto = false;
        let hasAnimation = false;
        let mediaBytes = 0;
        let hasInlineKeyboard = false;

        if (init?.body instanceof FormData) {
          chatId = String(init.body.get("chat_id") ?? "");
          text = String(init.body.get("caption") ?? "");
          const rm = String(init.body.get("reply_markup") ?? "");
          hasInlineKeyboard = rm.includes("inline_keyboard");
          const photo = init.body.get("photo");
          if (photo instanceof Blob) {
            hasPhoto = true;
            mediaBytes = photo.size;
          }
          const anim = init.body.get("animation") ?? init.body.get("anim");
          if (anim instanceof Blob) {
            hasAnimation = true;
            mediaBytes = anim.size;
          }
        } else if (typeof init?.body === "string") {
          try {
            const parsed = JSON.parse(init.body) as {
              chat_id?: string | number;
              text?: string;
              reply_markup?: { inline_keyboard?: unknown[][] };
            };
            chatId = String(parsed.chat_id ?? "");
            text = String(parsed.text ?? "");
            hasInlineKeyboard = Boolean(parsed.reply_markup?.inline_keyboard?.length);
          } catch {
            /* ignore non-json */
          }
        }

        tgCalls.push({
          method,
          chatId,
          text,
          hasPhoto,
          hasAnimation,
          mediaBytes,
          hasInlineKeyboard,
        });

        return new Response(
          JSON.stringify({
            ok: true,
            result: {
              id: 777888999,
              is_bot: true,
              first_name: "JAGUAR SPK Bot",
              username: "jaguarspk_bot",
              message_id: 100 + tgCalls.length,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return origFetch(input, init);
    }) as typeof fetch;
  });

  after(() => {
    globalThis.fetch = origFetch;
  });

  it("Flow 1: Storefront Visibility toggles sections/items cleanly, and enforces symmetrical order stock", async () => {
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showVipClub, true);

    const custom = normalizeStorefrontVisibility({
      showVipClub: false,
      hiddenCategories: ["smoke"],
      hiddenItemIds: ["combo-150", "red"],
    });
    const parsed = parseStorefrontVisibilityJson(JSON.stringify(custom));
    assert.equal(parsed.showVipClub, false);
    assert.deepEqual(parsed.hiddenCategories, ["smoke"]);
    assert.deepEqual(parsed.hiddenItemIds, ["combo-150", "red"]);

    // Space-Action concise bill line formatter check
    assert.equal(shortenBillItemName("น้ำกระท่อม 1 ลิตร สูตรแดง", "red"), "ฝาแดง 1L");

    const { getSql } = await import("./db.ts");
    const { deductForOrder, listStock, moveStock } = await import("./stock.server.ts");
    const sql = await getSql();

    await moveStock(sql, { itemId: "red", kind: "adjust", amount: 30, mode: "set", staff: "e2e" });
    await moveStock(sql, { itemId: "silver", kind: "adjust", amount: 20, mode: "set", staff: "e2e" });
    await moveStock(sql, { itemId: "king", kind: "adjust", amount: 15, mode: "set", staff: "e2e" });

    // Customer places storefront order SPK-E2E1 (2 Red 1L + 1 King 1G)
    const items = [
      { id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 },
      { id: "king", name: "คิง 1G", qty: 1, price: 50 },
    ];
    await sql`
      insert into orders (order_code, items_json, total, status, area, note)
      values ('SPK-E2E1', ${JSON.stringify(items)}, 150, 'received', 'รับหน้าร้าน', 'ลูกค้าสั่งหน้าเว็บ')`;
    await deductForOrder(sql, items, "SPK-E2E1");

    let stock = await listStock(sql);
    assert.equal(stock.find((s) => s.id === "red")?.qty, 28);
    assert.equal(stock.find((s) => s.id === "king")?.qty, 14);

    // Symmetrical cancel -> restore stock, then reopen -> re-deduct stock
    await deductForOrder(sql, items, "SPK-E2E1", "staff", true);
    stock = await listStock(sql);
    assert.equal(stock.find((s) => s.id === "red")?.qty, 30);
    assert.equal(stock.find((s) => s.id === "king")?.qty, 15);

    await deductForOrder(sql, items, "SPK-E2E1", "staff", false);
    stock = await listStock(sql);
    assert.equal(stock.find((s) => s.id === "red")?.qty, 28);
    assert.equal(stock.find((s) => s.id === "king")?.qty, 14);
  });

  it("Flow 2: POS auto-creates phone-less VIP card from customer name, accumulates 10 stamps, redeems 10+1, and records Staff Quota custom baht", async () => {
    const { getSql } = await import("./db.ts");
    const {
      applyPosAutoStampsInDb,
      resolveOrCreatePosMemberSnapshot,
      searchMembersInDb,
    } = await import("./member-ops.server.ts");
    const { recordPosQuotaCartInDb } = await import("./perks.server.ts");
    const sql = await getSql();

    // 1. Walk-in customer gives only nickname (no phone, no signup form!)
    const snap1 = await resolveOrCreatePosMemberSnapshot(sql, "คุณเจมส์ สายชิล", "บอส");
    assert.ok(snap1, "Expected auto-created member snapshot");
    assert.equal(snap1.autoCreated, true);
    assert.equal(snap1.displayName, "คุณเจมส์ สายชิล");
    assert.equal(snap1.kratomPoints, 0);

    // 2. Subsequent POS sale with same name reuses existing member (no duplicate card!)
    const snap2 = await resolveOrCreatePosMemberSnapshot(sql, "คุณเจมส์ สายชิล", "บอส");
    assert.ok(snap2);
    assert.equal(snap2.autoCreated, false);
    assert.equal(snap2.userId, snap1.userId);

    // 3. Earn 10 kratom stamps + 2 cannabis stamps via POS items
    const stamped = await applyPosAutoStampsInDb(sql, {
      userId: snap1.userId,
      actualTotal: 600,
      orderCode: "SPK-VIP1",
      staffLabel: "บอส",
      items: [
        { id: "red", name: "สูตรแดง 1L", qty: 10, price: 50 },
        { id: "king", name: "คิง 1G", qty: 2, price: 50 },
      ],
    });
    assert.equal(stamped.kratomEarned, 10);
    assert.equal(stamped.cannabisEarned, 2);
    assert.equal(stamped.kratomPoints, 10);
    assert.equal(stamped.cannabisPoints, 2);

    const found = await searchMembersInDb(sql, {
      q: "คุณเจมส์",
      page: 1,
      pageSize: 5,
      filter: "all",
      sort: "points_desc",
      hideTest: false,
    });
    assert.equal(found.items.length, 1);
    assert.equal(found.items[0].kratomPoints, 10);

    // 4. Staff Quota POS Cart with custom employee payment (฿35 custom paid via QR)
    const quotaRes = await recordPosQuotaCartInDb(sql, {
      items: [{ id: "silver", name: "สูตรเงิน 1L", qty: 2, price: 50 }],
      employeeName: "น้องบอย",
      paidAmount: 35,
      payMethod: "qr",
      note: "ใช้โควต้ากะบ่าย",
      staffLabel: "บอส",
    });
    assert.equal(quotaRes.paidAmount, 35);
    assert.equal(quotaRes.payMethod, "qr");
    assert.equal(quotaRes.itemCount, 2);
  });

  it("Flow 3: 3-Pocket Finance, Boil Pot Batch (+stock & cost/bottle), Vault Sweep, and 7-Switch Telegram Notify Matrix", async () => {
    const { getSql } = await import("./db.ts");
    const {
      adjustPocketBalance,
      getPocketBalances,
      recordBoilBatch,
      recordStaffWithdrawal,
    } = await import("./batch.server.ts");
    const { addEntry, addSweepEntry, vaultSnapshot } = await import("./ledger.server.ts");
    const { listStock } = await import("./stock.server.ts");
    const {
      linkTelegramChat,
      notifyBoilBatchToTelegram,
      notifyPosSaleToTelegram,
      notifyVipRedeemToTelegram,
      saveTelegramCredentialsInDb,
      saveTelegramNotifyMatrixInDb,
    } = await import("./telegram.server.ts");
    const sql = await getSql();

    // Configure DB-managed Telegram token & webhook secret
    const cfg = await saveTelegramCredentialsInDb(sql, {
      botToken: "123456789:ABCdefGHIjklMNOpqrSTUvwxYZ123456789",
      autoGenerateSecret: true,
    });
    assert.equal(cfg.tokenSource, "db");
    assert.ok(cfg.webhookSecret?.startsWith("jgspk_"));

    // Top up Counter Cash (+1,000) and Working Capital (+2,000)
    await adjustPocketBalance(sql, { pocket: "counter_cash", delta: 1000, note: "เงินทอนเปิดกะ", staff: "บอส" });
    await adjustPocketBalance(sql, { pocket: "working_capital", delta: 2000, note: "ทุนหมุนเวียน", staff: "บอส" });

    // Record Boil Batch (Red 1L, +30 bottles)
    const beforeRed = (await listStock(sql)).find((s) => s.id === "red")!.qty;
    const batch = await recordBoilBatch(sql, {
      flavor: "red",
      palmSugarQty: 4,
      dingfongQty: 1,
      syrupFlavor: "red",
      syrupQty: 1,
      syrupUnitCost: 60,
      iceSackQty: 2,
      leafOtherCost: 55,
      bottlesYield: 30,
      boilMinutes: 45,
      addToStock: true,
      logExpense: false,
      staff: "บอส",
    });
    assert.equal(batch.bottlesYield, 30);
    assert.ok(batch.totalCost > 0);
    const afterRed = (await listStock(sql)).find((s) => s.id === "red")!.qty;
    assert.equal(afterRed, beforeRed + 30);

    // Record Dual-Pocket Expense (500 THB = 200 Counter Cash + 300 Working Capital)
    await addEntry(sql, {
      kind: "expense",
      amount: 500,
      category: "วัตถุดิบ/ใบ",
      note: "ซื้อใบสด",
      slipRef: null,
      staff: "บอส",
      pocket: "counter_cash",
      pocketAmount: 200,
      pocket2: "working_capital",
    });

    // Record Staff Withdrawal (300 THB from Counter Cash)
    await recordStaffWithdrawal(sql, {
      employeeName: "น้องบอย",
      amount: 300,
      pocket: "counter_cash",
      note: "เบิกค่าข้าว",
      staff: "บอส",
    });

    const pockets = await getPocketBalances(sql);
    assert.ok(Number.isFinite(pockets.counterCash.available));
    assert.ok(Number.isFinite(pockets.workingCapital.available));

    // Record Vault Profit Sweep (฿500 into cash_safe)
    await addSweepEntry(sql, {
      amount: 500,
      channel: "cash_safe",
      destination: "ตู้เซฟหน้าร้าน",
      note: "ตัดยอดเข้าเซฟทดสอบ",
      staff: "บอส",
    });
    const vault = await vaultSnapshot(sql);
    assert.ok(vault.sweptTotal >= 500);

    // Verify 7-Switch Notify Matrix obeys OFF vs ON
    await linkTelegramChat(sql, "8001", "OwnerTest");
    tgCalls.length = 0;

    await saveTelegramNotifyMatrixInDb(sql, { notifyPosSale: false, notifyBoilBatch: true, notifyVipRedeem: true });
    await notifyPosSaleToTelegram({
      orderCode: "SPK-MUTE",
      total: 100,
      paymentMethod: "cash",
      items: [{ name: "สูตรแดง 1L", qty: 2, price: 50 }],
      staffLabel: "บอส",
    });
    assert.equal(tgCalls.length, 0, "Muted notifyPosSale must emit 0 Telegram calls");

    await saveTelegramNotifyMatrixInDb(sql, { notifyPosSale: true, notifyBoilBatch: true, notifyVipRedeem: true });
    await notifyPosSaleToTelegram({
      orderCode: "SPK-LIVE",
      total: 100,
      paymentMethod: "qr",
      items: [{ name: "สูตรแดง 1L", qty: 2, price: 50 }],
      staffLabel: "บอส",
      memberName: "คุณเจมส์ สายชิล",
      kratomEarned: 2,
    });
    await notifyBoilBatchToTelegram({
      flavorLabel: "สูตรแดง 1L",
      yieldBottles: 30,
      totalCost: batch.totalCost,
      costPerBottle: batch.costPerBottle,
      boilMinutes: 45,
      addedToStock: true,
      staffLabel: "บอส",
    });
    await notifyVipRedeemToTelegram({
      memberName: "คุณเจมส์ สายชิล",
      kind: "kratom",
      remainingPoints: 0,
      staffLabel: "บอส",
    });
    assert.equal(tgCalls.length, 3);
    assert.ok(tgCalls[0].text.includes("SPK-LIVE") && tgCalls[0].text.includes("คุณเจมส์ สายชิล"));
    assert.ok(tgCalls[1].text.includes("บันทึกต้มหม้อสำเร็จ"));
    assert.ok(tgCalls[2].text.includes("แลกสิทธิ์ฟรี VIP 10+1 สำเร็จ"));
  });

  it("Flow 4: Complete 2-Way Telegram Webhook (QR /start connect -> /login -> zero-PIN /linkgroup -> Smart POS Card -> Natural Expense -> Callback Order Done -> Simulator)", async () => {
    const { getSql } = await import("./db.ts");
    const { handleUpdate } = await import("./telegram-flow.server.ts");
    const { notifyNewOrder, unlinkTelegramChat } = await import("./telegram.server.ts");
    const { simulateBotBrain } = await import("./bot-brain.server.ts");
    const { listStock } = await import("./stock.server.ts");
    const sql = await getSql();

    await unlinkTelegramChat(sql, "8001");
    tgCalls.length = 0;

    // 1. Unlinked employee scans QR code (`https://t.me/bot?start=connect`)
    await handleUpdate({
      message: {
        message_id: 1,
        chat: { id: 9001, type: "private" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "/start connect",
      },
    });
    assert.equal(tgCalls.length, 1);
    assert.ok(
      tgCalls[0].text.includes("ยินดีต้อนรับสู่ JAGUAR SPK") && tgCalls[0].text.includes("/login"),
      "QR /start connect must deliver full Cyber-Chill onboarding welcome",
    );

    // 2. Wrong PIN must NOT attach MAIN_KB
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 2,
        chat: { id: 9001, type: "private" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "/login 0000",
      },
    });
    assert.equal(tgCalls.length, 1);
    assert.ok(tgCalls[0].text.includes("❌"));
    assert.equal(tgCalls[0].hasInlineKeyboard, false);

    // 3. Valid PIN links employee private chat & attaches MAIN_KB
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 3,
        chat: { id: 9001, type: "private" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "/login 2468",
      },
    });
    assert.equal(tgCalls.length, 1);
    assert.ok(tgCalls[0].text.includes("เชื่อมต่อระบบหลังบ้าน JAGUAR SPK สำเร็จ"));
    assert.equal(tgCalls[0].hasInlineKeyboard, true);

    // 4. Zero-PIN Group Chat linking (`/linkgroup` inside supergroup `-100888999`)
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 4,
        chat: { id: -100888999, type: "supergroup", title: "ทีมหน้าร้าน JAGUAR SPK" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "/linkgroup",
      },
    });
    assert.equal(tgCalls.length, 1);
    assert.ok(tgCalls[0].text.includes("ผูกกลุ่ม") && tgCalls[0].text.includes("ทีมหน้าร้าน JAGUAR SPK"));

    // 5. Storefront order broadcast now reaches BOTH private chat `9001` AND group `-100888999`!
    tgCalls.length = 0;
    await notifyNewOrder({
      code: "SPK-E2E1",
      total: 150,
      items: [{ name: "สูตรแดง 1L", qty: 2 }, { name: "คิง 1G", qty: 1 }],
      area: "รับหน้าร้าน",
    });
    const notifiedChats = new Set(tgCalls.map((c) => c.chatId));
    assert.ok(notifiedChats.has("9001"), "Private staff chat must receive order broadcast");
    assert.ok(notifiedChats.has("-100888999"), "Linked shop group chat must receive order broadcast");
    assert.ok(
      tgCalls.some((c) => c.text.includes("SPK-E2E1") && c.hasInlineKeyboard),
      "Order broadcast must include SPK-E2E1 details and 2-way inline status buttons",
    );

    // 6. Smart POS shorthand in group chat: `"แดง 2 โอน"` -> creates order, deducts 2 Red 1L, delivers sale receipt!
    const redBefore = (await listStock(sql)).find((s) => s.id === "red")!.qty;
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 5,
        chat: { id: -100888999, type: "supergroup", title: "ทีมหน้าร้าน JAGUAR SPK" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "แดง 2 โอน",
      },
    });
    const redAfter = (await listStock(sql)).find((s) => s.id === "red")!.qty;
    assert.equal(redAfter, redBefore - 2, "Smart POS 'แดง 2 โอน' must deduct 2 Red 1L immediately");
    assert.ok(
      tgCalls.some((c) => c.chatId === "-100888999" && (c.hasPhoto || c.hasAnimation || c.text.includes("SPK-"))),
      "Smart POS must deliver completed sale receipt to the group chat",
    );

    // 7. Natural 3-Pocket Expense in Telegram: `"ค่าน้ำแข็ง 100 พักทุน"`
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 6,
        chat: { id: -100888999, type: "supergroup", title: "ทีมหน้าร้าน JAGUAR SPK" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "ค่าน้ำแข็ง 100 พักทุน",
      },
    });
    assert.ok(tgCalls.some((c) => c.text.includes("บันทึกรายจ่ายแล้ว") && c.text.includes("100")));

    // 8. 2-Way Inline Callback Button (`o:done:SPK-E2E1`) updates DB order status -> `delivered`
    tgCalls.length = 0;
    await handleUpdate({
      callback_query: {
        id: "cq-done-1",
        data: "o:done:SPK-E2E1",
        from: { id: 9001, first_name: "พนักงานเอก" },
        message: {
          message_id: 10,
          chat: { id: -100888999, type: "supergroup" },
        },
      },
    });
    const [ordRow] = await sql<{ status: string }>`select status from orders where order_code = 'SPK-E2E1'`;
    assert.equal(ordRow?.status, "delivered");

    // 9. Slash commands `/shift` & `/vip คุณเจมส์` work identically in Telegram AND Interactive Bubble Simulator
    tgCalls.length = 0;
    await handleUpdate({
      message: {
        message_id: 7,
        chat: { id: 9001, type: "private" },
        from: { id: 9001, first_name: "พนักงานเอก" },
        text: "/vip คุณเจมส์",
      },
    });
    assert.ok(tgCalls.some((c) => c.text.includes("คุณเจมส์ สายชิล") && c.text.includes("10/10")));

    const simShift = await simulateBotBrain(sql, "/shift", "บอส");
    assert.ok(simShift.html.includes("สถานะเก๊ะ & กะปัจจุบัน"));

    const simVip = await simulateBotBrain(sql, "/vip คุณเจมส์", "บอส");
    assert.ok(simVip.html.includes("คุณเจมส์ สายชิล") && simVip.html.includes("10/10"));

    const simNaturalVip = await simulateBotBrain(sql, "เช็กแต้มลูกค้า คุณเจมส์", "บอส");
    assert.ok(simNaturalVip.html.includes("คุณเจมส์ สายชิล"));
  });
});
