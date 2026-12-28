import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rankHotSellers } from "./hot-sellers.ts";
import { normalizeStorefrontVisibility } from "./storefront-visibility.ts";

const visible = normalizeStorefrontVisibility(null);
const row = (...lines: [string, number][]) => ({
  items_json: JSON.stringify(lines.map(([id, qty]) => ({ id, qty }))),
});

describe("rankHotSellers", () => {
  it("gives the slots to public products when hidden ones outsell them", () => {
    const rows = [
      row(["superboof", 90], ["king", 80], ["vess-red", 70], ["combo-150", 60]),
      row(["silver", 5], ["cap-gy", 3], ["red", 8]),
      { items_json: "{broken" },
    ];
    assert.deepEqual(rankHotSellers(rows, [], visible), [
      { id: "red", sold: 8, rank: 1 },
      { id: "silver", sold: 5, rank: 2 },
      { id: "cap-gy", sold: 3, rank: 3 },
    ]);
  });

  it("skips deleted, owner-hidden and restricted back-office products", () => {
    const base = { name: "สินค้า", price: 50, image: "/icons/x.png", isDeleted: false };
    const ids = rankHotSellers(
      [row(["red", 9], ["silver", 8], ["custom-og", 7], ["custom-tea", 1])],
      [
        { ...base, id: "red", cat: "bottle", isDeleted: true },
        { ...base, id: "custom-og", cat: "flower" },
        { ...base, id: "custom-tea", cat: "addon" },
      ],
      normalizeStorefrontVisibility({ hiddenItemIds: ["silver"] }),
    ).map((h) => h.id);
    assert.deepEqual(ids, ["custom-tea", "kai"]);
  });

  it("falls back to default bottles without sales", () => {
    assert.deepEqual(rankHotSellers([], [], visible).map((h) => h.id), ["red", "silver", "kai"]);
  });
});
