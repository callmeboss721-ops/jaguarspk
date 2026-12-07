import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildPosOrderNote,
  isSixDigitPin,
  MAX_ORDER_LINE_PRICE,
  MAX_ORDER_LINE_QTY,
  MAX_ORDER_MONEY,
  MAX_PAGE_PARAM,
  MAX_PG_INT4,
  parseOptionalPosAmount,
  parseOptionalStockBound,
  parsePageParam,
  parsePositiveIntId,
  parseRequiredOrderTotal,
  parseStrictFiniteInt,
  safeSessionStorageSet,
  validateOrderInput,
} from "./ops-validators.ts";

describe("ops-validators (Tier 5 A-01, A-02, A-05a)", () => {
  it("A-01: isSixDigitPin detects raw 6-digit login PINs and ignores phones/nicknames", () => {
    assert.equal(isSixDigitPin("654321"), true);
    assert.equal(isSixDigitPin("  000123  "), true);
    assert.equal(isSixDigitPin("12345"), false);
    assert.equal(isSixDigitPin("1234567"), false);
    assert.equal(isSixDigitPin("0812345678"), false);
    assert.equal(isSixDigitPin("คุณบอส"), false);
    assert.equal(isSixDigitPin("SPK-7K9P"), false);
    assert.equal(isSixDigitPin(654321), false);
    assert.equal(isSixDigitPin(null), false);
    assert.equal(isSixDigitPin(undefined), false);
  });

  it("A-01: buildPosOrderNote NEVER leaks a 6-digit login PIN into orders.note", () => {
    // 1. 6-digit PIN with resolved memberSnapshot -> emits phone, never the PIN
    const resolvedWithPhone = buildPosOrderNote({
      baseNote: "ไม่ใส่น้ำแข็ง",
      diffNote: "ราคาป้าย ฿200 → รับจริง ฿180",
      rawMemberCode: "654321",
      memberSnapshot: { displayName: "คุณบอส", nickname: "คุณบอส", phone: "0812345678" },
    });
    assert.equal(resolvedWithPhone, "ไม่ใส่น้ำแข็ง · ราคาป้าย ฿200 → รับจริง ฿180 · สมาชิก 0812345678");
    assert.equal(resolvedWithPhone?.includes("654321"), false);

    // 2. 6-digit PIN with resolved memberSnapshot without phone -> emits nickname, never the PIN
    const resolvedNickOnly = buildPosOrderNote({
      rawMemberCode: "654321",
      memberSnapshot: { displayName: "คุณบอส", nickname: "พี่บอส", phone: null },
    });
    assert.equal(resolvedNickOnly, "สมาชิก พี่บอส");
    assert.equal(resolvedNickOnly?.includes("654321"), false);

    // 3. Unresolved or ambiguous 6-digit PIN -> omits member tag completely
    const unresolvedPin = buildPosOrderNote({
      baseNote: null,
      diffNote: null,
      rawMemberCode: "654321",
      memberSnapshot: null,
    });
    assert.equal(unresolvedPin, null);

    // 4. Unresolved 6-digit PIN preserves baseNote & diffNote while omitting PIN
    const unresolvedWithNotes = buildPosOrderNote({
      baseNote: "รับหน้าร้าน",
      diffNote: "ราคาป้าย ฿150 → รับจริง ฿120",
      rawMemberCode: "009876",
      memberSnapshot: null,
    });
    assert.equal(unresolvedWithNotes, "รับหน้าร้าน · ราคาป้าย ฿150 → รับจริง ฿120");
    assert.equal(unresolvedWithNotes?.includes("009876"), false);

    // 5. Non-PIN phone or nickname without snapshot is preserved
    assert.equal(
      buildPosOrderNote({ rawMemberCode: "0812345678", memberSnapshot: null }),
      "สมาชิก 0812345678",
    );
    assert.equal(
      buildPosOrderNote({ rawMemberCode: "คุณต้น", memberSnapshot: null }),
      "สมาชิก คุณต้น",
    );
  });

  it("A-02: validateOrderInput blocks NaN, non-numeric strings, booleans, nulls, objects, and out-of-range qty/price", () => {
    const badQtys: unknown[] = [
      Number.NaN,
      "abc",
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -1,
      0,
      MAX_ORDER_LINE_QTY + 1,
      false,
      true,
      null,
      undefined,
      "",
      "   ",
      {},
      [],
    ];
    for (const qty of badQtys) {
      assert.throws(
        () => validateOrderInput({ items: [{ id: "red", name: "สูตรแดง 1L", qty, price: 50 }] }),
        /รายการสินค้าไม่ถูกต้อง/,
        `expected bad qty ${String(qty)} to throw`,
      );
    }

    const badPrices: unknown[] = [
      Number.NaN,
      "abc",
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -1,
      MAX_ORDER_LINE_PRICE + 1,
      false,
      true,
      null,
      undefined,
      "",
      "   ",
      {},
      [],
    ];
    for (const price of badPrices) {
      assert.throws(
        () => validateOrderInput({ items: [{ id: "red", name: "สูตรแดง 1L", qty: 1, price }] }),
        /รายการสินค้าไม่ถูกต้อง/,
        `expected bad price ${String(price)} to throw`,
      );
    }

    assert.throws(() => validateOrderInput({ items: [] }), /ไม่มีสินค้าในออเดอร์/);
    assert.throws(
      () =>
        validateOrderInput({
          items: Array.from({ length: 31 }, (_, idx) => ({
            id: `i-${idx}`,
            name: `สินค้า ${idx}`,
            qty: 1,
            price: 50,
          })),
        }),
      /ไม่มีสินค้าในออเดอร์/,
    );

    const valid = validateOrderInput({
      items: [
        { id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 },
        { id: "promo-free", name: "แถมฟรี 1 ขวด", qty: "1", price: 0 },
        { id: "bulk", name: "เหมาลัง", qty: MAX_ORDER_LINE_QTY, price: MAX_ORDER_LINE_PRICE },
      ],
      area: "  ซอยบุญศิริ 6  ",
      note: "  ส่งไว  ",
    });
    assert.equal(valid.total, 2 * 50 + MAX_ORDER_LINE_QTY * MAX_ORDER_LINE_PRICE);
    assert.equal(valid.area, "ซอยบุญศิริ 6");
    assert.equal(valid.note, "ส่งไว");
  });

  it("A-02: parseOptionalPosAmount falls back when omitted and rejects negative, NaN, bool, and int4 overflow", () => {
    // Omitted values fall back to listTotal/finalTotal instead of silently zeroing out revenue
    for (const omitted of [undefined, null, "", "   "]) {
      assert.equal(parseOptionalPosAmount(omitted, 150, "ยอดเงินไม่ถูกต้อง"), 150);
    }

    // Valid bounds succeed
    assert.equal(parseOptionalPosAmount(0, 150, "ยอดเงินไม่ถูกต้อง"), 0);
    assert.equal(parseOptionalPosAmount("0", 150, "ยอดเงินไม่ถูกต้อง"), 0);
    assert.equal(parseOptionalPosAmount(MAX_ORDER_MONEY, 150, "ยอดเงินไม่ถูกต้อง"), MAX_ORDER_MONEY);
    assert.equal(parseOptionalPosAmount("500", 150, "ยอดรับเงินสดไม่ถูกต้อง"), 500);

    // Invalid values throw Thai error
    const invalid: unknown[] = [
      -1,
      -500,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      false,
      true,
      "abc",
      {},
      MAX_ORDER_MONEY + 1,
      3_000_000_000,
    ];
    for (const val of invalid) {
      assert.throws(
        () => parseOptionalPosAmount(val, 150, "ยอดเงินไม่ถูกต้อง"),
        /ยอดเงินไม่ถูกต้อง/,
        `expected invalid actualTotal ${String(val)} to throw`,
      );
      assert.throws(
        () => parseOptionalPosAmount(val, 150, "ยอดรับเงินสดไม่ถูกต้อง"),
        /ยอดรับเงินสดไม่ถูกต้อง/,
        `expected invalid cashReceived ${String(val)} to throw`,
      );
    }
  });

  it("A-02: parseRequiredOrderTotal rejects blank, null, booleans, NaN, negatives, and overflow", () => {
    assert.equal(parseRequiredOrderTotal(0), 0);
    assert.equal(parseRequiredOrderTotal("0"), 0);
    assert.equal(parseRequiredOrderTotal(250), 250);
    assert.equal(parseRequiredOrderTotal(MAX_ORDER_MONEY), MAX_ORDER_MONEY);

    for (const bad of ["", "   ", null, undefined, false, true, Number.NaN, Number.POSITIVE_INFINITY, -1, MAX_ORDER_MONEY + 1, 3_000_000_000, "abc", {}]) {
      assert.throws(
        () => parseRequiredOrderTotal(bad),
        /ยอดเงินไม่ถูกต้อง/,
        `expected bad order total ${String(bad)} to throw`,
      );
    }
  });

  it("A-02: parseOptionalStockBound and parsePositiveIntId reject malformed numeric inputs", () => {
    for (const omitted of [undefined, null, "", "   "]) {
      assert.equal(parseOptionalStockBound(omitted), undefined);
    }
    assert.equal(parseOptionalStockBound(0), 0);
    assert.equal(parseOptionalStockBound("35"), 35);
    assert.equal(parseOptionalStockBound(MAX_ORDER_MONEY), MAX_ORDER_MONEY);

    for (const bad of ["abc", Number.NaN, Number.POSITIVE_INFINITY, -1, false, true, {}, MAX_ORDER_MONEY + 1, 3_000_000_000]) {
      assert.throws(
        () => parseOptionalStockBound(bad),
        /ข้อมูลต้นทุนหรือเกณฑ์ขั้นต่ำไม่ถูกต้อง/,
        `expected bad stock bound ${String(bad)} to throw`,
      );
    }

    assert.equal(parsePositiveIntId(1), 1);
    assert.equal(parsePositiveIntId("42"), 42);
    assert.equal(parsePositiveIntId(MAX_PG_INT4), MAX_PG_INT4);

    for (const badId of [0, -1, -99, Number.NaN, Number.POSITIVE_INFINITY, "", "   ", "abc", null, undefined, false, true, {}, MAX_PG_INT4 + 1]) {
      assert.throws(
        () => parsePositiveIntId(badId),
        /รหัสรายการไม่ถูกต้อง/,
        `expected bad record id ${String(badId)} to throw`,
      );
    }
  });

  it("A-05a: safeSessionStorageSet succeeds on normal storage and never throws on SecurityError", () => {
    const store = new Map<string, string>();
    const normalStorage = {
      setItem(k: string, v: string) {
        store.set(k, v);
      },
    };
    assert.equal(safeSessionStorageSet(normalStorage, "jg-staff-token", '{"token":"ok"}'), true);
    assert.equal(store.get("jg-staff-token"), '{"token":"ok"}');

    const blockedStorage = {
      setItem() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    };
    assert.equal(safeSessionStorageSet(blockedStorage, "jg-staff-token", '{"token":"ok"}'), false);
    assert.equal(safeSessionStorageSet(null, "jg-staff-token", '{"token":"ok"}'), false);
    assert.equal(safeSessionStorageSet(undefined, "jg-staff-token", '{"token":"ok"}'), false);
  });

  it("REV-D4: isSixDigitPin detects formatted/QR-wrapped 6-digit PINs and rejects phones/non-PIN tokens", () => {
    for (const pin of [
      "654321",
      "654-321",
      "654 321",
      "65-43-21",
      "JAGUARSPK|M|654321",
      "jaguarspk|m|654-321",
      "  JAGUARSPK|M| 654 321  ",
    ]) {
      assert.equal(isSixDigitPin(pin), true, `expected ${pin} to be classified as 6-digit PIN`);
    }

    for (const safe of [
      "081-234-5678",
      "081 234 5678",
      "+66 81 234 5678",
      "JAGUARSPK|M|0812345678",
      "JAGUARSPK|M|u-123456",
      "SPK-123456",
      "------",
      "   ",
      "12345",
      "1234567",
      "คุณเอ",
    ]) {
      assert.equal(isSixDigitPin(safe), false, `expected ${safe} NOT to be classified as 6-digit PIN`);
    }
  });

  it("REV-D4: buildPosOrderNote scrubs formatted/QR PINs and safely handles displayName-only memberSnapshot", () => {
    for (const formattedPin of ["654-321", "654 321", "JAGUARSPK|M|654321", "jaguarspk|m|654 321"]) {
      assert.equal(
        buildPosOrderNote({ rawMemberCode: formattedPin, memberSnapshot: null }),
        null,
        `expected unresolved ${formattedPin} to be scrubbed`,
      );
      const withBase = buildPosOrderNote({
        baseNote: "หน้าร้าน",
        rawMemberCode: formattedPin,
        memberSnapshot: null,
      });
      assert.equal(withBase, "หน้าร้าน");
      assert.equal(withBase?.includes("654"), false);
    }

    // memberSnapshot without phone or nickname: valid displayName is emitted
    assert.equal(
      buildPosOrderNote({
        rawMemberCode: "654-321",
        memberSnapshot: { displayName: "คุณเอ", nickname: null, phone: null },
      }),
      "สมาชิก คุณเอ",
    );

    // memberSnapshot without phone or nickname whose displayName itself looks like a 6-digit PIN: scrubbed
    for (const pinDisplay of ["654321", "654-321", "654 321", "JAGUARSPK|M|654321"]) {
      assert.equal(
        buildPosOrderNote({
          rawMemberCode: pinDisplay,
          memberSnapshot: { displayName: pinDisplay, nickname: null, phone: null },
        }),
        null,
        `expected PIN-like displayName ${pinDisplay} not to leak into orders.note`,
      );
    }
  });

  it("Parity: parseStrictFiniteInt preserves valid zero/integers and rejects blank, bool, hex, scientific, and non-finite inputs", () => {
    assert.equal(parseStrictFiniteInt(0), 0);
    assert.equal(parseStrictFiniteInt("0"), 0);
    const negZero = parseStrictFiniteInt(-0);
    assert.equal(negZero, 0);
    assert.equal(Object.is(negZero, -0), false);
    assert.equal(parseStrictFiniteInt(1_000_000), 1_000_000);
    assert.equal(parseStrictFiniteInt("42"), 42);
    assert.equal(parseStrictFiniteInt("12.9"), 12);

    for (const bad of [
      "",
      "   ",
      null,
      undefined,
      false,
      true,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      "1e3",
      "1e+309",
      "0x10",
      {},
      [5],
      "abc",
    ]) {
      assert.equal(parseStrictFiniteInt(bad), null, `expected ${String(bad)} to return null`);
    }
  });

  it("REV-F1: parsePageParam parses valid positive integers/strings, caps at 100_000, and rejects invalid inputs", () => {
    assert.equal(parsePageParam(1), 1);
    assert.equal(parsePageParam(2), 2);
    assert.equal(parsePageParam(999), 999);
    assert.equal(parsePageParam("1"), 1);
    assert.equal(parsePageParam(" 999 "), 999);
    assert.equal(parsePageParam("007"), 7);
    assert.equal(parsePageParam(MAX_PAGE_PARAM), MAX_PAGE_PARAM);
    assert.equal(parsePageParam(1_000_000), MAX_PAGE_PARAM);
    assert.equal(parsePageParam("1000000"), MAX_PAGE_PARAM);
    assert.equal(parsePageParam("999999999999999999999999"), MAX_PAGE_PARAM);

    for (const invalid of [
      undefined,
      null,
      "",
      "   ",
      0,
      -0,
      -3,
      "0",
      "000",
      "-5",
      "+5",
      1.5,
      "1.5",
      "abc",
      "1e3",
      "0x10",
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      true,
      false,
      {},
      [2],
    ]) {
      assert.equal(parsePageParam(invalid), undefined, `expected ${String(invalid)} to return undefined`);
    }
  });
});
