import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countShippingBottles,
  FREE_SHIP_BOTTLE_QTY,
  isFreeShippingUnlocked,
  shipCopy,
} from "./shipping-policy.ts";
import { FREE_SHIPPING_ZONE_LABEL, STORE_ADDRESS } from "./store-info.ts";

describe("shipping policy", () => {
  it("counts actual bottles and bottle-containing combos, not total cart pieces", () => {
    assert.equal(
      countShippingBottles([
        { id: "red", name: "สูตรแดง 1L", qty: 2 },
        { id: "silver", name: "สูตรเงิน 1L", qty: 1 },
        { id: "palm-fresh", name: "น้ำตาลสดแท้แช่เย็น", qty: 5 },
        { id: "cap-gy", name: "แคปซูลเขียว-เหลือง", qty: 2 },
        { id: "fatech-syrup", name: "ยาน้ำฟาเทค", qty: 1 },
      ]),
      3,
    );
    assert.equal(countShippingBottles([{ id: "pos-trio-mix", name: "เซต 3 ขวด", qty: 1 }]), 3);
    assert.equal(countShippingBottles([{ id: "combo-150", name: "ชุดคอมโบ", qty: 2 }]), 2);
    assert.equal(countShippingBottles([{ id: "red", name: "สูตรแดง 1L", qty: Number.NaN }]), 0);
    assert.equal(countShippingBottles([{ id: "red", name: "สูตรแดง 1L", qty: -2 }]), 0);
  });

  it("unlocks free shipping at ฿150 or three bottles", () => {
    assert.equal(FREE_SHIP_BOTTLE_QTY, 3);
    assert.equal(isFreeShippingUnlocked(149, 2), false);
    assert.equal(isFreeShippingUnlocked(150, 0), true);
    assert.equal(isFreeShippingUnlocked(100, 3), true);
    assert.equal(isFreeShippingUnlocked(0, 0), false);
    assert.equal(isFreeShippingUnlocked(Number.NaN, Number.NaN), false);
  });

  it("explains both unlock paths and the remaining amount or bottles", () => {
    assert.match(shipCopy(0, 0), /150฿ หรือ 3 ขวด/);
    assert.match(shipCopy(100, 3), /ครบ 3 ขวดแล้ว/);
    assert.match(shipCopy(150, 0), /ครบ 150฿แล้ว/);
    assert.match(shipCopy(100, 1), /50฿ หรือ 2 ขวด/);
    assert.match(shipCopy(100, 1), /บางเมือง–ปากน้ำ/);
  });
});

describe("store info", () => {
  it("keeps one complete address and the approved free-shipping zone", () => {
    assert.equal(
      STORE_ADDRESS.full,
      "97/56 ซอยบุญศิริ 6 ต.บางเมือง อ.เมืองสมุทรปราการ จ.สมุทรปราการ",
    );
    assert.equal(STORE_ADDRESS.full.includes("10270"), false);
    assert.match(STORE_ADDRESS.mapLabel, /บางเมือง/);
    assert.equal(FREE_SHIPPING_ZONE_LABEL, "บางเมือง–ปากน้ำ");
  });
});
