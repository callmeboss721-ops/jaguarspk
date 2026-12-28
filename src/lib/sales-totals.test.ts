import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyOrderPayment, paymentChannelLabel, shiftSalesBreakdown, summarizeOrderTotals } from "./sales-totals.ts";

test("classifyOrderPayment detects cash, transfer and other", () => {
  assert.equal(classifyOrderPayment("หน้าร้าน · เงินสด"), "cash");
  assert.equal(classifyOrderPayment("แชท POS · โอน/QR"), "transfer");
  assert.equal(classifyOrderPayment("POS · QR"), "transfer");
  assert.equal(classifyOrderPayment("Cash counter"), "cash");
  assert.equal(classifyOrderPayment("เดลิเวอรี่ บ้านสวน"), "other");
  assert.equal(classifyOrderPayment(""), "other");
  assert.equal(classifyOrderPayment(null), "other");
});

test("paymentChannelLabel keeps unclassified channels distinct from cash", () => {
  assert.equal(paymentChannelLabel("cash"), "เงินสด");
  assert.equal(paymentChannelLabel("transfer"), "เงินโอน");
  assert.equal(paymentChannelLabel("other"), "อื่นๆ");
});

test("summarizeOrderTotals: net always equals cash + transfer + other", () => {
  const t = summarizeOrderTotals([
    { area: "หน้าร้าน · เงินสด", total: 1190 },
    { area: "POS · โอน/QR", total: 1580 },
    { area: "โควต้าพนักงาน", total: 35 },
    { area: "หน้าร้าน · เงินสด", total: 999, status: "cancelled" },
  ]);
  assert.equal(t.cash, 1190);
  assert.equal(t.transfer, 1580);
  assert.equal(t.other, 35);
  assert.equal(t.net, 2805);
  assert.equal(t.net, t.cash + t.transfer + t.other);
  assert.equal(t.count, 3);
  assert.equal(t.cancelledCount, 1);
  assert.equal(t.cancelledTotal, 999);
});

test("shiftSalesBreakdown separates non-sale cash income", () => {
  // cash card used to show ฿65 (incl. ฿15 non-sale income) while net was ฿200
  const b = shiftSalesBreakdown({ cashSalesIn: 65, qrTotal: 150, deliveryTotal: 0, grandTotal: 200 });
  assert.equal(b.posCash, 50);
  assert.equal(b.otherCashIn, 15);
  assert.equal(b.transfer, 150);
  assert.equal(b.net, 200);
  assert.equal(b.posCash + b.transfer + b.other, b.net);
  assert.equal(b.cashIn, 65);
});

test("shiftSalesBreakdown without grandTotal falls back to sum", () => {
  const b = shiftSalesBreakdown({ cashSalesIn: 100, qrTotal: 50 });
  assert.equal(b.net, 150);
  assert.equal(b.otherCashIn, 0);
});
