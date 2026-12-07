import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "./db.ts";
import { deductForOrder, moveStock } from "./stock.server.ts";
import {
  countUnifiedMembersInDb,
  createMemberInDb,
  queryCustomerDetailInDb,
  searchMembersInDb,
  updateMemberInDb,
} from "./member-ops.server.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../../migrations");

const OID_INT8 = 20;
const OID_DATE = 1082;
const OID_INTERVAL = 1186;
const identity = (v: string) => v;

function wrapPgliteSql(pg: PGlite): Sql {
  const run = async <T>(text: string, params: unknown[]): Promise<T[]> => {
    const res = await pg.query<T>(text, params);
    return res.rows;
  };
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) {
      text += `$${i + 1}${strings[i + 1]}`;
    }
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  return sql;
}

describe("tier5-db-ops (Real PGLite A-03 Concurrency/Atomic CTEs & A-04 Unified Member/Order Consistency)", () => {
  let pg: PGlite;
  let sql: Sql;

  before(async () => {
    pg = new PGlite({
      parsers: {
        [OID_INT8]: Number,
        [OID_DATE]: identity,
        [OID_INTERVAL]: identity,
      },
    });
    await pg.waitReady;

    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      const body = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
      await pg.exec(body);
    }
    sql = wrapPgliteSql(pg);
  });

  after(async () => {
    await pg.close();
  });

  it("A-03: moveStock executes atomic CTE transitions (delta -2, -3, +5, set 20) with exact stock_moves audit", async () => {
    const init = await moveStock(sql, {
      itemId: "red",
      kind: "adjust",
      amount: 10,
      mode: "set",
      cost: 28,
      low: 5,
      staff: "บอส",
      note: "ตั้งยอดเริ่มต้น",
    });
    assert.deepEqual(init, { qty: 10, delta: 10 });

    const r1 = await moveStock(sql, { itemId: "red", kind: "sale", amount: -2, ref: "SPK-A1" });
    assert.deepEqual(r1, { qty: 8, delta: -2 });

    const r2 = await moveStock(sql, { itemId: "red", kind: "sale", amount: -3, ref: "SPK-A2" });
    assert.deepEqual(r2, { qty: 5, delta: -3 });

    const r3 = await moveStock(sql, {
      itemId: "red",
      kind: "receive",
      amount: 5,
      cost: 30,
      low: 4,
      staff: "บอส",
    });
    assert.deepEqual(r3, { qty: 10, delta: 5 });

    const r4 = await moveStock(sql, {
      itemId: "red",
      kind: "adjust",
      amount: 20,
      mode: "set",
      staff: "บอส",
    });
    assert.deepEqual(r4, { qty: 20, delta: 10 });

    // Concurrent -2 and -3 from 20 must both apply cleanly (final qty = 15, zero lost updates)
    await Promise.all([
      moveStock(sql, { itemId: "red", kind: "sale", amount: -2, ref: "SPK-C1" }),
      moveStock(sql, { itemId: "red", kind: "sale", amount: -3, ref: "SPK-C2" }),
    ]);

    const [level] = await sql<{ qty: number; cost: number; low_threshold: number }>`
      select qty, cost, low_threshold from stock_levels where item_id = 'red'`;
    assert.equal(level.qty, 15);
    assert.equal(level.cost, 30);
    assert.equal(level.low_threshold, 4);

    const moves = await sql<{ kind: string; delta: number; qty_after: number }>`
      select kind, delta, qty_after from stock_moves where item_id = 'red' order by id asc`;
    assert.equal(moves.length, 7);
    assert.deepEqual(moves.slice(0, 5), [
      { kind: "adjust", delta: 10, qty_after: 10 },
      { kind: "sale", delta: -2, qty_after: 8 },
      { kind: "sale", delta: -3, qty_after: 5 },
      { kind: "receive", delta: 5, qty_after: 10 },
      { kind: "adjust", delta: 10, qty_after: 20 },
    ]);
    assert.equal(moves[6].qty_after, 15);
    assert.equal(
      moves.reduce((acc, m) => acc + m.delta, 0),
      15,
    );
  });

  it("A-03: deductForOrder safely skips malformed qty lines (NaN, 0, negative) while deducting valid tracked lines", async () => {
    await moveStock(sql, { itemId: "silver", kind: "adjust", amount: 6, mode: "set", low: 4 });
    const low = await deductForOrder(
      sql,
      [
        { id: "silver", qty: Number.NaN },
        { id: "silver", qty: 0 },
        { id: "silver", qty: -2 },
        { id: "", qty: 2 },
        { id: "silver", qty: 3 },
      ],
      "SPK-GUARD",
      "แคชเชียร์",
    );
    assert.deepEqual(low, [{ id: "silver", qty: 3 }]);

    const [level] = await sql<{ qty: number }>`select qty from stock_levels where item_id = 'silver'`;
    assert.equal(level.qty, 3);
  });

  it("A-03: updateMemberInDb FOR UPDATE stamp override records exact delta and skips no-op overrides", async () => {
    const created = await createMemberInDb(sql, {
      nickname: "คุณบอส",
      phone: "0812345678",
      pin: "654321",
      note: null,
      vipTag: null,
      staffLabel: "เจ้าของ",
    });
    const userId = created.member.userId;
    assert.ok(userId);

    const allowOwner = () => undefined;
    const up1 = await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 7,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );
    assert.equal(up1.balances.kratom, 7);

    const up2 = await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 4,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );
    assert.equal(up2.balances.kratom, 4);

    // No-op override to the same value must NOT emit a duplicate stamp_events audit row
    await updateMemberInDb(
      sql,
      {
        userId,
        hasNote: false,
        note: null,
        hasVipTag: false,
        vipTag: null,
        kratomPoints: 4,
        staffLabel: "เจ้าของ",
      },
      allowOwner,
    );

    const events = await sql<{ kind: string; action: string; delta: number; points_after: number }>`
      select kind, action, delta, points_after
      from stamp_events
      where user_id = ${userId} and action = 'adjust'
      order by id asc`;
    assert.deepEqual(events, [
      { kind: "kratom", action: "adjust", delta: 7, points_after: 7 },
      { kind: "kratom", action: "adjust", delta: -3, points_after: 4 },
    ]);
  });

  it("A-04: self-registered member without members row returns real order history in queryCustomerDetailInDb and matches unified count", async () => {
    const selfUserId = "u-self-reg-tier5";
    await sql`
      insert into "user" (id, name, email, "emailVerified")
      values (${selfUserId}, 'น้องมิ้นท์', '0891112222@member.jaguarspk.app', false)`;
    await sql`
      insert into member_quick_keys (user_id, nickname_lower, phone, pin_hash, pin_cipher)
      values (${selfUserId}, 'น้องมิ้นท์', '0891112222', 'test-hash-only', 'test-cipher-only')`;
    await sql`
      insert into orders (order_code, user_id, items_json, total, status, area)
      values (
        'SPK-T5A4',
        ${selfUserId},
        ${JSON.stringify([{ id: "red", name: "สูตรแดง 1L", qty: 3, price: 50 }])},
        150,
        'delivered',
        'ซอยบุญศิริ 6'
      )`;

    // Verify self-registered member truly has NO row in `members`
    const membersRows = await sql<{ user_id: string }>`
      select user_id from members where user_id = ${selfUserId}`;
    assert.equal(membersRows.length, 0);

    // Search sees both members (คุณบอส from previous test + น้องมิ้นท์)
    const search = await searchMembersInDb(sql, {
      q: "",
      page: 1,
      pageSize: 10,
      filter: "all",
      sort: "recent",
    });
    const foundSelf = search.items.find((m) => m.userId === selfUserId);
    assert.ok(foundSelf, "expected self-registered member in searchMembersInDb");
    assert.equal(foundSelf.orderCount, 1);
    assert.equal(foundSelf.spend, 150);

    // A-04 fix: queryCustomerDetailInDb returns full profile & real order history (does NOT throw "ไม่พบลูกค้า")
    const detail = await queryCustomerDetailInDb(sql, selfUserId);
    assert.equal(detail.customer.userId, selfUserId);
    assert.equal(detail.customer.name, "น้องมิ้นท์");
    assert.equal(detail.customer.memberCode, "0891112222");
    assert.equal(detail.customer.orderCount, 1);
    assert.equal(detail.customer.spend, 150);
    assert.equal(detail.orders.length, 1);
    assert.equal(detail.orders[0].orderCode, "SPK-T5A4");
    assert.equal(detail.orders[0].total, 150);
    assert.equal(detail.orders[0].items.length, 1);

    // A-04 fix: countUnifiedMembersInDb matches staffSearchMembers.counts.all (no member count drift!)
    const unifiedCount = await countUnifiedMembersInDb(sql);
    assert.equal(unifiedCount, search.counts.all);
    assert.equal(unifiedCount, 2);

    // Non-existent user still cleanly throws Thai not-found error
    await assert.rejects(() => queryCustomerDetailInDb(sql, "u-does-not-exist"), /ไม่พบลูกค้า/);
  });
});
