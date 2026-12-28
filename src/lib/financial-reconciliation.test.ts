import assert from "node:assert/strict";
import { describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-recon-test-secret";

describe("financial reconciliation invariants (PGLite)", () => {
  it("1. cash + transfer + other === totalSales for every order", async () => {
    const { summarizeOrderTotals, classifyPaymentChannel } = await import("./sales-totals.ts");
    const orders = [
      { total: 100, area: "เคาน์เตอร์ · เงินสด" },
      { total: 200, area: "เคาน์เตอร์ · โอน/QR" },
      { total: 50, area: "แชท POS · สลิปโอน" },
      { total: 70, area: "qr code" },
      { total: 60, area: "promptpay" },
      { total: 80, area: "cash" },
      { total: 90, area: null },
      { total: 40, area: "เดลิเวอรี่" },
      { total: 999, area: "เงินสด", status: "cancelled" },
    ];
    const t = summarizeOrderTotals(orders);
    assert.equal(t.cash, 180);
    assert.equal(t.transfer, 380);
    assert.equal(t.other, 130);
    assert.equal(t.cash + t.transfer + t.other, t.net);
    assert.equal(t.net, 690);
    assert.equal(t.count, 8);
    assert.equal(t.cancelledCount, 1);
    assert.equal(t.cancelledTotal, 999);
    assert.equal(classifyPaymentChannel(""), "other");
    assert.equal(classifyPaymentChannel("สลิปพร้อมเพย์"), "transfer");
  });

  it("2. expectedShiftCash = opening + cashSales + manualCashIn - cashExpenses - withdrawals (raw)", async () => {
    const { expectedShiftCash } = await import("./sales-totals.ts");
    assert.equal(
      expectedShiftCash({ openingFloat: 1000, cashSales: 500, manualCashIn: 200, cashExpenses: 300, withdrawals: 100 }),
      1300,
    );
    assert.equal(expectedShiftCash({ openingFloat: 100, cashSales: 50, cashExpenses: 500 }), -350);
  });

  it("2b. shift close preserves a raw negative expected cash balance", async () => {
    const { expectedShiftCloseCash } = await import("./sales-totals.ts");
    assert.equal(
      expectedShiftCloseCash({ openingFloat: 100, cashSales: 50, cashExpenses: 500 }),
      -350,
    );
  });

  it("3. cashDiscrepancy flags cash > income; cash itself is never clamped", async () => {
    const { cashDiscrepancy } = await import("./sales-totals.ts");
    assert.equal(cashDiscrepancy(100, 150), 50);
    assert.equal(cashDiscrepancy(100, 100), 0);
    assert.equal(cashDiscrepancy(100, 80), 0);
  });

  it("4. category normalization unifies 'stock' and 'ค่าของ/สต๊อก' (and draw spellings)", async () => {
    const { normalizeCategory, categoryGroupOf, isCategoryGroup, resolveCashMovementKind } = await import("./category-normalization.ts");
    assert.equal(normalizeCategory("stock"), "ค่าของ/สต๊อก");
    assert.equal(normalizeCategory("ค่าของ/สต๊อก"), "ค่าของ/สต๊อก");
    assert.equal(normalizeCategory("draw"), "พนักงานเบิก");
    assert.equal(normalizeCategory("พนักงานเบิก"), "พนักงานเบิก");
    assert.equal(categoryGroupOf("stock"), "stock");
    assert.equal(categoryGroupOf("ค่าของ/สต๊อก"), "stock");
    assert.equal(isCategoryGroup("draw", "draw"), true);
    assert.equal(resolveCashMovementKind("expense", "draw"), "withdrawal");
    assert.equal(resolveCashMovementKind("expense", "พนักงานเบิก"), "withdrawal");
    assert.equal(resolveCashMovementKind("expense", "เบิกพนักงาน"), "withdrawal");
    assert.equal(resolveCashMovementKind("expense", "ค่าเช่า"), "expense");
    assert.equal(resolveCashMovementKind("income", "draw"), "income");
    assert.equal(normalizeCategory("ค่าเช่า"), "ค่าเช่า");
  });

  it("4b. shift window uses shared withdrawal aliases in totals and cash movements", async () => {
    const { getSql } = await import("./db.ts");
    const { computeShiftWindow } = await import("./ops-api.ts");
    const sql = await getSql();
    await sql`delete from ledger_entries`;
    await sql`delete from pocket_adjustments`;
    await sql`
      insert into ledger_entries (kind, amount, category, note, method, counts, pocket, pocket_amount) values
        ('expense', 40, 'draw', 'test draw alias', 'cash', true, 'counter_cash', 40),
        ('expense', 60, 'เบิกพนักงาน', 'test thai alias', 'cash', true, 'counter_cash', 60),
        ('expense', 25, 'ค่าเช่า', 'test ordinary expense', 'cash', true, 'counter_cash', 25)
    `;
    const summary = await computeShiftWindow(sql, null);
    assert.equal(summary.counterWithdrawalsOut, 100);
    assert.equal(summary.cashExpensesOut, 25);
    assert.equal(summary.cashMovements.find((m) => m.label.includes("test draw alias"))?.kind, "withdrawal");
    assert.equal(summary.cashMovements.find((m) => m.label.includes("test thai alias"))?.kind, "withdrawal");
    assert.equal(summary.cashMovements.find((m) => m.label.includes("test ordinary expense"))?.kind, "expense");
  });

  it("5. ledgerSnapshot: orders vs ledger never double-count; cash returned raw with discrepancy field", async () => {
    const { getSql } = await import("./db.ts");
    const { ledgerSnapshot } = await import("./ledger.server.ts");
    const sql = await getSql();
    await sql`delete from ledger_entries`;
    await sql`delete from orders`;
    await sql`
      insert into orders (order_code, items_json, total, status, area) values
        ('REC-1', '[]', 100, 'delivered', 'เงินสด'),
        ('REC-2', '[]', 200, 'delivered', 'โอน/QR'),
        ('REC-3', '[]', 50, 'cancelled', 'เงินสด')`;
    await sql`
      insert into ledger_entries (kind, amount, category, method, counts, order_code) values
        ('income', 30, 'รายรับอื่น', 'cash', true, null),
        ('income', 200, 'ลูกค้าโอน', 'transfer', false, 'REC-2')`;
    const s = await ledgerSnapshot(sql);
    assert.equal(s.income, 330); // 100 + 200 orders + 30 manual; cancelled and counts=false excluded
    assert.equal(s.orders, 2);
    assert.equal(s.cash, 130); // 100 cash order + 30 cash ledger income, unclamped
    assert.equal(s.discrepancy, 0);
  });

  it("6. vaultSnapshot: netProfit = revenue - COGS - opex; stock spellings grouped; cancelled excluded", async () => {
    const { getSql } = await import("./db.ts");
    const { vaultSnapshot, ensureProfitSweepsTable } = await import("./ledger.server.ts");
    const sql = await getSql();
    await ensureProfitSweepsTable(sql);
    await sql`delete from profit_sweeps`;
    await sql`delete from ledger_entries`;
    await sql`delete from orders`;
    await sql`delete from stock_levels`;
    await sql`insert into stock_levels (item_id, cost) values ('red', 10)`;
    await sql`
      insert into orders (order_code, items_json, total, status, area) values
        ('REC-V1', ${JSON.stringify([{ id: "red", qty: 2 }])}, 100, 'delivered', 'เงินสด'),
        ('REC-V2', ${JSON.stringify([{ id: "red", qty: 5 }])}, 999, 'cancelled', 'เงินสด')`;
    await sql`
      insert into ledger_entries (kind, amount, category, counts) values
        ('income', 20, 'รายรับอื่น', true),
        ('expense', 5, 'ค่าเช่า', true),
        ('expense', 7, 'ค่าของ/สต๊อก', true),
        ('expense', 8, 'stock', true)`;
    const v = await vaultSnapshot(sql);
    // netProfit = 100 (order) + 20 (other income) - 20 (COGS) - 5 (opex) = 95
    assert.equal(v.netProfit, 100 + 20 - 20 - 5);
    // stock cash purchases (both spellings) are reported, never double-deducted:
    assert.equal(v.stockPurchases, 15);
  });

  it("8. withTransaction commits order+stock atomically and rolls back both on failure", async () => {
    const { getSql, withTransaction } = await import("./db.ts");
    const sql = await getSql();
    await sql`delete from orders`;
    await sql`delete from stock_levels`;
    await sql`insert into stock_levels (item_id, cost, qty) values ('red', 10, 5)`;
    await sql`
      insert into orders (order_code, items_json, total, status, area)
      values ('TX-1', ${JSON.stringify([{ id: "red", qty: 2 }])}, 100, 'delivered', 'เงินสด')`;

    // Cancel + restore stock commit together.
    await withTransaction(sql, async (tx) => {
      await tx`update orders set status = 'cancelled' where order_code = 'TX-1'`;
      await tx`update stock_levels set qty = qty + 2 where item_id = 'red'`;
    });
    let [o] = await sql<{ status: string }>`select status from orders where order_code = 'TX-1'`;
    let [s] = await sql<{ qty: number }>`select qty from stock_levels where item_id = 'red'`;
    assert.equal(o.status, "cancelled");
    assert.equal(Number(s.qty), 7);

    // Reopen + deduct, then fail: BOTH changes must roll back (no cancelled order with unrestored stock).
    await assert.rejects(
      withTransaction(sql, async (tx) => {
        await tx`update orders set status = 'delivered' where order_code = 'TX-1'`;
        await tx`update stock_levels set qty = qty - 2 where item_id = 'red'`;
        throw new Error("simulated stock failure");
      }),
      /simulated stock failure/,
    );
    [o] = await sql<{ status: string }>`select status from orders where order_code = 'TX-1'`;
    [s] = await sql<{ qty: number }>`select qty from stock_levels where item_id = 'red'`;
    assert.equal(o.status, "cancelled");
    assert.equal(Number(s.qty), 7);
  });

  it("7. aggregateOrderRevenueCogs resolves bundle/flower unit costs in SQL", async () => {
    const { getSql } = await import("./db.ts");
    const { aggregateOrderRevenueCogs } = await import("./ledger.server.ts");
    const { BUNDLE_COMPONENTS_MAP, FLOWER_POOL_MAP } = await import("./stock.server.ts");
    const sql = await getSql();

    const bundleEntry = Object.entries(BUNDLE_COMPONENTS_MAP)[0];
    if (bundleEntry) {
      const [bundleId, components] = bundleEntry;
      await sql`delete from orders`;
      await sql`delete from stock_levels`;
      for (const c of components) {
        await sql`insert into stock_levels (item_id, cost) values (${c.itemId}, 10)`;
      }
      const expectedCogs = components.reduce((sum, c) => sum + 10 * c.qty, 0);
      await sql`
        insert into orders (order_code, items_json, total, status, area)
        values ('REC-B1', ${JSON.stringify([{ id: bundleId, qty: 2 }])}, 500, 'delivered', 'เงินสด')`;
      const agg = await aggregateOrderRevenueCogs(sql);
      assert.equal(agg.revenue, 500);
      assert.equal(agg.cogs, expectedCogs * 2);
      assert.equal(agg.count, 1);
    }

    const flowerEntry = Object.entries(FLOWER_POOL_MAP)[0];
    if (flowerEntry) {
      const [flowerId, spec] = flowerEntry;
      await sql`delete from orders`;
      await sql`delete from stock_levels`;
      await sql`insert into stock_levels (item_id, cost) values (${spec.poolId}, 10)`;
      await sql`
        insert into orders (order_code, items_json, total, status, area)
        values ('REC-F1', ${JSON.stringify([{ id: flowerId, qty: 1 }])}, 300, 'delivered', 'เงินสด')`;
      const agg = await aggregateOrderRevenueCogs(sql);
      assert.equal(agg.cogs, 10 * spec.gramsPerPack);
    }
  });
});
