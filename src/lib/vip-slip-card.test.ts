import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildSlipFilename,
  computeSlipCanvasHeight,
  detectSlipPaymentMethod,
  extractMemberFromNote,
  formatSlipPhone,
  orderViewToVipSlipData,
  SLIP_MAX_HEIGHT,
  SLIP_MIN_HEIGHT,
} from "./vip-slip-card.ts";
import type { OrderView } from "./ops-api.ts";

function makeOrder(overrides: Partial<OrderView> = {}): OrderView {
  return {
    id: 1,
    orderCode: "SPK-7K9P",
    items: [
      { id: "red", name: "สูตรแดง 1L", qty: 2, price: 50 },
      { id: "superboof", name: "ซุปเปอร์บูฟ 3G", qty: 1, price: 200 },
    ],
    total: 300,
    status: "delivered",
    area: "เคาน์เตอร์ · เงินสด",
    note: null,
    staffLabel: "บอส",
    createdAt: "2026-12-06T15:30:00.000Z",
    updatedAt: "2026-12-06T15:30:00.000Z",
    ...overrides,
  };
}

describe("vip-slip-card pure helpers", () => {
  it("formatSlipPhone formats valid 10-digit Thai numbers, +66 prefix, and passes non-phones safely", () => {
    assert.equal(formatSlipPhone("0812345678"), "081-234-5678");
    assert.equal(formatSlipPhone("081-234-5678"), "081-234-5678");
    assert.equal(formatSlipPhone("+66 81 234 5678"), "081-234-5678");
    assert.equal(formatSlipPhone("  คุณบอส  "), "คุณบอส");
    assert.equal(formatSlipPhone(""), "");
    assert.equal(formatSlipPhone(null), "");
    assert.equal(formatSlipPhone(undefined), "");
  });

  it("detectSlipPaymentMethod detects cash, qr, delivery, and honors explicit override", () => {
    assert.equal(detectSlipPaymentMethod("เคาน์เตอร์ · เงินสด"), "cash");
    assert.equal(detectSlipPaymentMethod("POS Cash"), "cash");
    assert.equal(detectSlipPaymentMethod("เคาน์เตอร์ · โอน/QR"), "qr");
    assert.equal(detectSlipPaymentMethod("พร้อมเพย์หน้าร้าน"), "qr");
    assert.equal(detectSlipPaymentMethod("ซอยบุญศิริ 6"), "delivery");
    assert.equal(detectSlipPaymentMethod(null), "delivery");
    assert.equal(detectSlipPaymentMethod("ซอยบุญศิริ 6", "qr"), "qr");
    assert.equal(detectSlipPaymentMethod("เคาน์เตอร์ · โอน/QR", "cash"), "cash");
  });

  it("extractMemberFromNote extracts phone or nickname cleanly from POS notes", () => {
    const phoneRes = extractMemberFromNote("ราคาป้าย ฿200 → รับจริง ฿180 · สมาชิก 0812345678");
    assert.deepEqual(phoneRes, { raw: "0812345678", name: null, phone: "0812345678" });

    const nickRes = extractMemberFromNote("สมาชิก คุณบอส · ลูกค้าประจำ");
    assert.deepEqual(nickRes, { raw: "คุณบอส", name: "คุณบอส", phone: null });

    const dashPhone = extractMemberFromNote("สมาชิก 089-111-2222");
    assert.deepEqual(dashPhone, { raw: "089-111-2222", name: null, phone: "0891112222" });

    assert.equal(extractMemberFromNote("ราคาป้าย ฿150 → รับจริง ฿120"), null);
    assert.equal(extractMemberFromNote(null), null);
    assert.equal(extractMemberFromNote("   "), null);
  });

  it("buildSlipFilename strips unsafe characters and provides safe fallback", () => {
    assert.equal(buildSlipFilename("SPK-7K9P"), "JAGUAR-VIP-SLIP-SPK-7K9P.png");
    assert.equal(buildSlipFilename("  spk/99?bad*  "), "JAGUAR-VIP-SLIP-SPK-99-BAD.png");
    assert.equal(buildSlipFilename("!!!"), "JAGUAR-VIP-SLIP-ORDER.png");
  });

  it("computeSlipCanvasHeight always stays strictly within [1200, 2150]", () => {
    const cases: [number, boolean][] = [
      [0, false],
      [0, true],
      [1, false],
      [3, true],
      [12, false],
      [12, true],
      [25, true],
      [50, true],
      [-5, false],
      [Number.NaN, true],
    ];
    for (const [count, hasStamps] of cases) {
      const h = computeSlipCanvasHeight(count, hasStamps);
      assert.ok(h >= SLIP_MIN_HEIGHT, `height ${h} should be >= ${SLIP_MIN_HEIGHT} for (${count}, ${hasStamps})`);
      assert.ok(h <= SLIP_MAX_HEIGHT, `height ${h} should be <= ${SLIP_MAX_HEIGHT} for (${count}, ${hasStamps})`);
    }
    // More items or stamps should increase height once above min floor
    assert.ok(computeSlipCanvasHeight(10, true) > computeSlipCanvasHeight(10, false));
    assert.ok(computeSlipCanvasHeight(13, true) > computeSlipCanvasHeight(12, true));
    // Capped after 12 visible + overflow row
    assert.equal(computeSlipCanvasHeight(15, true), computeSlipCanvasHeight(50, true));
  });

  it("orderViewToVipSlipData computes exact total, VIP discount, surcharge, and earned stamps", () => {
    const exact = orderViewToVipSlipData(makeOrder({ total: 300 }));
    assert.equal(exact.listTotal, 300);
    assert.equal(exact.total, 300);
    assert.equal(exact.discount, 0);
    assert.equal(exact.surcharge, 0);
    assert.equal(exact.earnedStamps, 3);

    const discounted = orderViewToVipSlipData(makeOrder({ total: 250 }));
    assert.equal(discounted.listTotal, 300);
    assert.equal(discounted.total, 250);
    assert.equal(discounted.discount, 50);
    assert.equal(discounted.surcharge, 0);
    assert.equal(discounted.earnedStamps, 3);

    const surcharged = orderViewToVipSlipData(makeOrder({ total: 350 }));
    assert.equal(surcharged.listTotal, 300);
    assert.equal(surcharged.total, 350);
    assert.equal(surcharged.discount, 0);
    assert.equal(surcharged.surcharge, 50);
    assert.equal(surcharged.earnedStamps, 3);

    // Unit-based stamps: 2 bottles + 1 cannabis bag = 3 regardless of discount; a 0-baht bill earns nothing
    assert.equal(orderViewToVipSlipData(makeOrder({ total: 0 })).earnedStamps, 0);
    assert.equal(orderViewToVipSlipData(makeOrder({ total: 99 })).earnedStamps, 3);
    assert.equal(orderViewToVipSlipData(makeOrder({ total: 100 })).earnedStamps, 3);
  });

  it("orderViewToVipSlipData includes cashReceived & changeDue ONLY on cash payments", () => {
    const cashSlip = orderViewToVipSlipData(makeOrder({ area: "เคาน์เตอร์ · เงินสด", total: 280 }), {
      paymentMethod: "cash",
      cashReceived: 500,
      changeDue: 220,
    });
    assert.equal(cashSlip.paymentMethod, "cash");
    assert.equal(cashSlip.cashReceived, 500);
    assert.equal(cashSlip.changeDue, 220);

    // Derives changeDue when omitted on cash
    const derivedChange = orderViewToVipSlipData(makeOrder({ total: 280 }), {
      paymentMethod: "cash",
      cashReceived: 300,
    });
    assert.equal(derivedChange.cashReceived, 300);
    assert.equal(derivedChange.changeDue, 20);

    // Strips cashReceived/changeDue when paymentMethod is QR
    const qrSlip = orderViewToVipSlipData(makeOrder({ area: "เคาน์เตอร์ · โอน/QR", total: 280 }), {
      paymentMethod: "qr",
      cashReceived: 500,
      changeDue: 220,
    });
    assert.equal(qrSlip.paymentMethod, "qr");
    assert.equal(qrSlip.cashReceived, undefined);
    assert.equal(qrSlip.changeDue, undefined);
  });

  it("orderViewToVipSlipData merges memberSnapshot over note fallback and clamps stamp points 0..10", () => {
    const noteOnly = orderViewToVipSlipData(
      makeOrder({ note: "ราคาป้าย ฿300 → รับจริง ฿270 · สมาชิก 0812345678", total: 270 }),
    );
    assert.equal(noteOnly.customerPhone, "0812345678");
    assert.equal(noteOnly.customerName, null);
    assert.equal(noteOnly.memberQuery, "0812345678");
    assert.equal(noteOnly.memberQrKey, null);
    assert.equal(noteOnly.kratomPoints, null);
    assert.equal(noteOnly.cannabisPoints, null);

    const withSnap = orderViewToVipSlipData(
      makeOrder({ note: "สมาชิก 0899999999", total: 300 }),
      {
        memberSnapshot: {
          userId: "u-vip-1",
          displayName: "พี่บอส",
          nickname: "พี่บอส",
          phone: "0812345678",
          qrKey: "0812345678",
          kratomPoints: 14, // out of bounds high -> clamp 10
          cannabisPoints: -2, // out of bounds low -> clamp 0
        },
      },
    );
    assert.equal(withSnap.customerName, "พี่บอส");
    assert.equal(withSnap.customerPhone, "0812345678");
    assert.equal(withSnap.memberQrKey, "0812345678");
    assert.equal(withSnap.kratomPoints, 10);
    assert.equal(withSnap.cannabisPoints, 0);
  });

  it("orderViewToVipSlipData handles empty items and malformed negative/NaN numbers safely", () => {
    const malformed = makeOrder({
      items: [],
      total: Number.NaN,
      orderCode: "  ",
    });
    const slip = orderViewToVipSlipData(malformed, {
      listTotal: -100,
      discount: Number.NaN,
      cashReceived: -50,
    });
    assert.equal(slip.orderCode, "SPK-VIP");
    assert.deepEqual(slip.items, []);
    assert.equal(slip.listTotal, 0);
    assert.equal(slip.total, 0);
    assert.equal(slip.discount, 0);
    assert.equal(slip.surcharge, 0);
    assert.equal(slip.earnedStamps, 0);
    assert.equal(slip.cashReceived, undefined);
    assert.equal(slip.changeDue, undefined);
  });

  it("C1: 0-item order with non-zero total avoids bogus surcharge and discount/surcharge are mutually exclusive", () => {
    const zeroItemsNonZeroTotal = orderViewToVipSlipData(makeOrder({ items: [], total: 150 }));
    assert.equal(zeroItemsNonZeroTotal.listTotal, 150);
    assert.equal(zeroItemsNonZeroTotal.total, 150);
    assert.equal(zeroItemsNonZeroTotal.discount, 0);
    assert.equal(zeroItemsNonZeroTotal.surcharge, 0);

    const conflicting = orderViewToVipSlipData(makeOrder({ total: 350 }), {
      listTotal: 250,
      discount: 50,
    });
    assert.equal(conflicting.discount, 50);
    assert.equal(conflicting.surcharge, 0);
    assert.ok(!(conflicting.discount > 0 && conflicting.surcharge > 0));
  });

  it("C2: sanitizes control characters and newlines out of orderCode", () => {
    const dirty = orderViewToVipSlipData(
      makeOrder({ orderCode: "SPK-99\n\r\x00<script>\tLINE2" }),
    );
    assert.equal(dirty.orderCode, "SPK-99 <script> LINE2");
    assert.equal(/[\x00-\x1f\x7f]/.test(dirty.orderCode), false);

    const onlyControl = orderViewToVipSlipData(makeOrder({ orderCode: "\r\n\t\x00\x1f" }));
    assert.equal(onlyControl.orderCode, "SPK-VIP");
  });

  it("C3: extractMemberFromNote does not cross newlines into unrelated note lines", () => {
    assert.equal(extractMemberFromNote("ไม่มีรหัสสมาชิก\nหมายเหตุ: น้ำแข็งแยก"), null);
    assert.equal(extractMemberFromNote("ไม่มีรหัสสมาชิก\r\nหมายเหตุ: น้ำแข็งแยก"), null);

    const slip = orderViewToVipSlipData(makeOrder({ note: "ไม่มีรหัสสมาชิก\nหมายเหตุ: น้ำแข็งแยก" }));
    assert.equal(slip.customerName, null);
    assert.equal(slip.customerPhone, null);
    assert.equal(slip.memberQuery, null);

    // Horizontal spaces/tabs on the same line still match cleanly.
    const tabMatch = extractMemberFromNote("สมาชิก\t0812345678");
    assert.deepEqual(tabMatch, { raw: "0812345678", name: null, phone: "0812345678" });
  });

  it("C4: buildSlipFilename caps excessive orderCode length safely under OS limits", () => {
    const longFilename = buildSlipFilename("A".repeat(400));
    assert.ok(longFilename.startsWith("JAGUAR-VIP-SLIP-"));
    assert.ok(longFilename.endsWith(".png"));
    assert.ok(longFilename.length <= 90, `expected filename length <= 90, got ${longFilename.length}`);

    const trailingDashCase = buildSlipFilename(`${"B".repeat(63)}///EXTRA`);
    assert.ok(trailingDashCase.endsWith(".png"));
    assert.equal(trailingDashCase.endsWith("-.png"), false);
    assert.ok(trailingDashCase.length <= 90);
  });

  it("A-01: extractMemberFromNote and orderViewToVipSlipData scrub 6-digit login PINs while preserving phones & nicknames", () => {
    assert.equal(extractMemberFromNote("สมาชิก 654321"), null);
    assert.equal(extractMemberFromNote("ราคาป้าย ฿200 → รับจริง ฿180 · สมาชิก 009876"), null);
    assert.equal(extractMemberFromNote("สมาชิก   123456   · ลูกค้าหน้าร้าน"), null);

    const slipFromPinNote = orderViewToVipSlipData(
      makeOrder({ note: "ราคาป้าย ฿300 → รับจริง ฿250 · สมาชิก 654321", total: 250 }),
    );
    assert.equal(slipFromPinNote.customerName, null);
    assert.equal(slipFromPinNote.customerPhone, null);
    assert.equal(slipFromPinNote.memberQuery, null);

    const slipFromPinExtra = orderViewToVipSlipData(makeOrder({ note: null }), {
      memberCode: "654321",
    });
    assert.equal(slipFromPinExtra.customerName, null);
    assert.equal(slipFromPinExtra.customerPhone, null);
    assert.equal(slipFromPinExtra.memberQuery, null);

    // Phones (10-digit) and Thai nicknames continue extracting cleanly.
    const phoneNote = extractMemberFromNote("สมาชิก 0812345678");
    assert.deepEqual(phoneNote, { raw: "0812345678", name: null, phone: "0812345678" });
    const nickNote = extractMemberFromNote("สมาชิก คุณบอส");
    assert.deepEqual(nickNote, { raw: "คุณบอส", name: "คุณบอส", phone: null });
  });

  it("REV-D4: scrubs formatted/QR-wrapped 6-digit PINs and handles displayName-only memberSnapshot safely", () => {
    for (const note of [
      "สมาชิก 654-321",
      "สมาชิก 654 321",
      "ราคาป้าย ฿200 → รับจริง ฿180 · สมาชิก 654-321",
      "สมาชิก JAGUARSPK|M|654321",
      "สมาชิก jaguarspk|m|654-321 · ลูกค้าหน้าร้าน",
      "สมาชิก JAGUARSPK|M|654 321 | หมายเหตุ",
    ]) {
      assert.equal(extractMemberFromNote(note), null, `expected extractMemberFromNote(${note}) to return null`);
      const slipFromNote = orderViewToVipSlipData(makeOrder({ note }));
      assert.equal(slipFromNote.customerName, null);
      assert.equal(slipFromNote.customerPhone, null);
      assert.equal(slipFromNote.memberQuery, null);
    }

    for (const extraPin of ["654-321", "654 321", "JAGUARSPK|M|654321"]) {
      const slipFromExtra = orderViewToVipSlipData(makeOrder({ note: null }), {
        memberCode: extraPin,
      });
      assert.equal(slipFromExtra.customerName, null);
      assert.equal(slipFromExtra.customerPhone, null);
      assert.equal(slipFromExtra.memberQuery, null);
    }

    // memberSnapshot without phone or nickname: legitimate displayName renders cleanly
    const slipWithDisplayName = orderViewToVipSlipData(makeOrder({ note: null }), {
      memberSnapshot: {
        userId: "u-disp-1",
        displayName: "คุณเอ",
        nickname: null,
        phone: null,
        qrKey: "u-disp-1",
        kratomPoints: 4,
        cannabisPoints: 1,
      },
    });
    assert.equal(slipWithDisplayName.customerName, "คุณเอ");
    assert.equal(slipWithDisplayName.customerPhone, null);
    assert.equal(slipWithDisplayName.memberQrKey, "u-disp-1");

    // memberSnapshot without phone or nickname whose displayName is a 6-digit PIN: scrubbed
    const slipWithPinDisplayName = orderViewToVipSlipData(makeOrder({ note: null }), {
      memberSnapshot: {
        userId: "u-pin-1",
        displayName: "654321",
        nickname: null,
        phone: null,
        qrKey: "u-pin-1",
        kratomPoints: 2,
        cannabisPoints: 0,
      },
    });
    assert.equal(slipWithPinDisplayName.customerName, null);
    assert.equal(slipWithPinDisplayName.customerPhone, null);
    assert.equal(slipWithPinDisplayName.memberQrKey, "u-pin-1");
  });
});


