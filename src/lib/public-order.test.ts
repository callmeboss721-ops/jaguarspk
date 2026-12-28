import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COMBO_TRIO, MENU } from "./catalog.ts";
import { resolvePublicOrderItems, type PublicMenuOverride } from "./public-order.ts";

const red = MENU.find((m) => m.id === "red")!;
const line = (over: object = {}) => ({ id: red.id, name: red.name, qty: 2, price: red.price, ...over });
const override = (over: Partial<PublicMenuOverride> = {}): PublicMenuOverride => ({
  id: "custom-tea",
  name: "ชาเย็น",
  price: 35,
  cat: "addon",
  image: "/icons/tea.png",
  isDeleted: false,
  ...over,
});

describe("resolvePublicOrderItems", () => {
  it("accepts catalog, combo and custom items and totals them from live prices", () => {
    const res = resolvePublicOrderItems(
      [
        line({ name: "ชื่อที่ลูกค้าแก้เอง" }),
        { ...COMBO_TRIO, qty: 1 },
        { id: "custom-tea", name: "ชาเย็น", qty: 3, price: 35 },
      ],
      [override()],
    );
    assert.equal(res.total, red.price * 2 + COMBO_TRIO.price + 105);
    assert.equal(res.items[0].name, red.name);
  });

  it("rejects a price the customer made up", () => {
    assert.throws(() => resolvePublicOrderItems([line({ price: 0 })], []), /ราคาสินค้า/);
  });

  it("uses the back-office price over the default price", () => {
    const repriced = [override({ id: red.id, name: red.name, cat: "bottle", price: red.price + 10 })];
    assert.throws(() => resolvePublicOrderItems([line()], repriced), /ราคาสินค้า/);
    assert.equal(resolvePublicOrderItems([line({ price: red.price + 10 })], repriced).total, (red.price + 10) * 2);
  });

  it("rejects back-office products in prohibited categories even with a neutral name", () => {
    for (const cat of ["flower", "smoke"] as const) {
      assert.throws(
        () =>
          resolvePublicOrderItems(
            [{ id: "custom-og", name: "OG Kush 1G", qty: 1, price: 50 }],
            [override({ id: "custom-og", name: "OG Kush 1G", price: 50, cat })],
          ),
        /ช่องทางออนไลน์/,
      );
    }
  });

  it("rejects unknown, deleted and retired products", () => {
    const tea = { id: "custom-tea", name: "ชาเย็น", qty: 1, price: 35 };
    assert.throws(() => resolvePublicOrderItems([tea], []), /ไม่มีในเมนู/);
    assert.throws(() => resolvePublicOrderItems([tea], [override({ isDeleted: true })]), /ไม่มีในเมนู/);
    assert.throws(
      () => resolvePublicOrderItems([{ ...tea, id: "ice-cup" }], [override({ id: "ice-cup" })]),
      /ไม่มีในเมนู/,
    );
  });
});
