import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";
import type { Sql } from "./db.ts";
import { computePosEarnedStamps, isTestMemberAccount } from "./member-helpers.ts";
import { BADGE_ICON_NAMES, PRODUCT_BADGE_ICON, badgeIconSrc } from "./badge-icons.ts";
import { MENU } from "./catalog.ts";
import {
  computeTotalStockCostValue,
  deductForOrder,
  listStock,
  moveStock,
  toPublicPackStock,
} from "./stock.server.ts";
import { recordBoilBatch } from "./batch.server.ts";

function wrapPgliteSql(pg: PGlite): Sql {
  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const res = await pg.query<T>(text, params);
    return res.rows;
  };
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0] ?? "";
    for (let i = 0; i < values.length; i += 1) {
      text += `$${i + 1}${strings[i + 1] ?? ""}`;
    }
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  return sql;
}

async function makeFreshSql(): Promise<{ db: PGlite; sql: Sql }> {
  const db = new PGlite();
  const migDir = path.resolve(process.cwd(), "migrations");
  const files = fs
    .readdirSync(migDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files) {
    await db.exec(fs.readFileSync(path.join(migDir, f), "utf8"));
  }
  return { db, sql: wrapPgliteSql(db) };
}

describe("Backoffice Automation & 2026 3D Asset Integrity", () => {
  it("maps every 3D BadgeIcon name to an existing public/icons/3d/*.webp file and covers all 16 catalog SKUs", () => {
    assert.equal(BADGE_ICON_NAMES.length, 64);
    for (const name of BADGE_ICON_NAMES) {
      const diskPath = path.resolve(process.cwd(), "public", badgeIconSrc(name).replace(/^\//, ""));
      assert.equal(fs.existsSync(diskPath), true, `Missing 3D icon file: ${diskPath}`);
    }
    for (const item of MENU) {
      assert.ok(PRODUCT_BADGE_ICON[item.id], `Missing 3D icon mapping for SKU ${item.id}`);
    }
  });

  it("computes POS auto-earned stamps by unit (1 bottle = 1 point, 1 cannabis bag = 1 point) and never for free lines", () => {
    // 2x Red 1L + 1x Superboof 3G + 1x King 1G + 1x Vess Red (non-loyalty)
    const full = computePosEarnedStamps(
      [
        { id: "red", qty: 2, price: 50 },
        { id: "superboof", qty: 1, price: 100 },
        { id: "king", qty: 1, price: 60 },
        { id: "vess-red", qty: 1, price: 40 },
      ],
      250,
    );
    assert.equal(full.kratomStamps, 2);
    assert.equal(full.cannabisStamps, 2);

    // Combo 150 / Duo 120 = 1 bottle + 1 bag; Trio set = 3 bottles
    const combo = computePosEarnedStamps([{ id: "combo-150", qty: 1, price: 150 }], 150);
    assert.equal(combo.kratomStamps, 1);
    assert.equal(combo.cannabisStamps, 1);
    const trio = computePosEarnedStamps([{ id: "pos-trio-mix", qty: 2, price: 150 }], 300);
    assert.equal(trio.kratomStamps, 6);
    assert.equal(trio.cannabisStamps, 0);

    // Discounted bill still counts units; capped at 10; free (price 0) lines & 0-baht bills earn nothing
    const discounted = computePosEarnedStamps([{ id: "red", qty: 4, price: 50 }], 150);
    assert.equal(discounted.kratomStamps, 4);
    const capped = computePosEarnedStamps([{ id: "silver", qty: 14, price: 50 }]);
    assert.equal(capped.kratomStamps, 10);
    const freebie = computePosEarnedStamps([{ id: "red", qty: 1, price: 0 }]);
    assert.equal(freebie.kratomStamps, 0);
    const zeroBill = computePosEarnedStamps([{ id: "kai", qty: 1, price: 50 }], 0);
    assert.equal(zeroBill.kratomStamps, 0);
  });

  it("identifies test member accounts accurately without flagging real customers", () => {
    assert.equal(
      isTestMemberAccount({ nickname: "ทดสอบระบบ 1", phone: "0812345678", note: null, vipTag: null }),
      true,
    );
    assert.equal(
      isTestMemberAccount({ nickname: "E2E Smoke", phone: "0999999999", note: null, vipTag: null }),
      true,
    );
    assert.equal(
      isTestMemberAccount({ nickname: "คุณบอย ซอย 6", phone: "0891234567", note: "ลูกค้าประจำ", vipTag: "สายน้ำ 1L" }),
      false,
    );
  });

  it("links all 14 active SKUs (without retired ice-cup & roll-kit), deducts 3G flower pack from shared gram pool, avoids double-counting cost value, and imports boil batch cost + stock + ledger", async () => {
    const { db, sql } = await makeFreshSql();
    try {
      const initialRows = await listStock(sql);
      assert.equal(initialRows.length, 14);
      assert.equal(initialRows.some((r) => r.id === "ice-cup" || r.id === "roll-kit"), false);
      assert.equal(initialRows.every((r) => r.tracked), true);

      // Set shared Superboof gram pool (`superboof1`) to 10G at 12 THB/G cost
      await moveStock(sql, {
        itemId: "superboof1",
        kind: "adjust",
        amount: 10,
        mode: "set",
        cost: 12,
        staff: "บอส",
      });

      const afterAdjust = await listStock(sql);
      const sb1 = afterAdjust.find((r) => r.id === "superboof1")!;
      const sb3 = afterAdjust.find((r) => r.id === "superboof")!;
      assert.equal(sb1.qty, 10);
      assert.equal(sb1.unit, "กรัม");
      assert.equal(sb3.qty, 10); // shared gram pool
      assert.equal(sb3.packGrams, 3);
      assert.equal(sb3.packCost, 36); // 3G * 12 THB/G

      const packMap = toPublicPackStock([
        { item_id: "superboof1", qty: sb1.qty, low_threshold: sb1.low },
        { item_id: "superboof", qty: sb3.qty, low_threshold: sb3.low },
      ]);
      assert.equal(packMap.superboof?.qty, 3); // floor(10 / 3) = 3 packs

      // Verify total cost value does NOT double-count shared `superboof` + `superboof1` pool
      const costBeforeDeduct = computeTotalStockCostValue(afterAdjust);

      // Sell 1x `superboof` (โปร 3G ร้อย) -> must deduct 3 grams from `superboof1`
      await deductForOrder(sql, [{ id: "superboof", qty: 1 }], "SPK-TEST3G", "บอส", false);
      const afterSale = await listStock(sql);
      assert.equal(afterSale.find((r) => r.id === "superboof1")!.qty, 7);
      assert.equal(computeTotalStockCostValue(afterSale), costBeforeDeduct - 36);

      // Cancel order -> restores 3 grams
      await deductForOrder(sql, [{ id: "superboof", qty: 1 }], "SPK-TEST3G", "บอส", true);
      const afterRestore = await listStock(sql);
      assert.equal(afterRestore.find((r) => r.id === "superboof1")!.qty, 10);

      // Record boil batch for Red 1L -> updates unit cost, adds +bottlesYield to stock, and logs mixer expense
      const redBefore = afterRestore.find((r) => r.id === "red")!.qty;
      const boil = await recordBoilBatch(sql, {
        flavor: "red",
        palmSugarQty: 4, // 100
        dingfongQty: 1, // 85
        syrupQty: 2, // 120
        iceSackQty: 2, // 100
        leafOtherCost: 195, // total = 600 THB / 30 bottles = 20 THB/bottle
        bottlesYield: 30,
        boilMinutes: 120,
        staff: "บอส",
      });
      assert.equal(boil.totalCost, 600);
      assert.equal(boil.costPerBottle, 20);
      assert.equal(boil.loggedExpense, true, "Expected automatic ledger expense entry");

      const afterBoil = await listStock(sql);
      const redRow = afterBoil.find((r) => r.id === "red")!;
      assert.equal(redRow.qty, redBefore + 30);
      assert.equal(redRow.cost, 20);
    } finally {
      await db.close();
    }
  });
});
