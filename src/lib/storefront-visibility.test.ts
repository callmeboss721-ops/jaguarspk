import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_STOREFRONT_VISIBILITY,
  STOREFRONT_SECTION_TOGGLES,
  assertPublicOrderItemsAllowed,
  isItemVisibleOnStorefront,
  isPublicProductAllowed,
  normalizeStorefrontVisibility,
  parseStorefrontVisibilityJson,
} from "./storefront-visibility.ts";

describe("storefront-visibility", () => {
  it("hides Combo ฿150 promo by default while keeping standard storefront sections visible", () => {
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showComboPromo, false);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showPromoBanner, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showAiConciergeBar, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showHowItWorks, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showVipClub, true);
    assert.equal(DEFAULT_STOREFRONT_VISIBILITY.showStoreMap, true);
    assert.deepEqual(DEFAULT_STOREFRONT_VISIBILITY.hiddenCategories, []);
    assert.deepEqual(DEFAULT_STOREFRONT_VISIBILITY.hiddenItemIds, []);
    assert.equal(STOREFRONT_SECTION_TOGGLES.length, 6);
  });

  it("normalizes malformed inputs safely and deduplicates hidden categories and SKU IDs", () => {
    const fallback = normalizeStorefrontVisibility(null);
    assert.equal(fallback.showComboPromo, false);
    assert.equal(fallback.showPromoBanner, true);

    const normalized = normalizeStorefrontVisibility({
      showComboPromo: true,
      showStoreMap: false,
      hiddenCategories: ["smoke", "invalid_cat", "smoke", "flower"],
      hiddenItemIds: ["  KRATOM-RED-1L ", "kratom-red-1l", "cigs_sms!", ""],
    });
    assert.equal(normalized.showComboPromo, true);
    assert.equal(normalized.showStoreMap, false);
    assert.equal(normalized.showVipClub, true);
    assert.deepEqual(normalized.hiddenCategories, ["smoke", "flower"]);
    assert.deepEqual(normalized.hiddenItemIds, ["kratom-red-1l", "cigssms"]);
  });

  it("parses JSON safely with default fallback on corrupted JSON", () => {
    const broken = parseStorefrontVisibilityJson("{bad-json");
    assert.equal(broken.showComboPromo, false);
    assert.equal(broken.showPromoBanner, true);

    const valid = parseStorefrontVisibilityJson(
      JSON.stringify({
        showComboPromo: true,
        showVipClub: false,
        hiddenCategories: ["addon"],
      }),
    );
    assert.equal(valid.showComboPromo, true);
    assert.equal(valid.showVipClub, false);
    assert.deepEqual(valid.hiddenCategories, ["addon"]);
  });

  it("checks item visibility against both hiddenCategories and hiddenItemIds", () => {
    const cfg = normalizeStorefrontVisibility({
      hiddenCategories: ["smoke"],
      hiddenItemIds: ["red-1l"],
    });

    assert.equal(
      isItemVisibleOnStorefront({ id: "silver-1l", cat: "bottle" }, cfg),
      true,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "red-1l", cat: "bottle" }, cfg),
      false,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "sms-green", cat: "smoke" }, cfg),
      false,
    );
  });

  it("rejects prohibited customer order items against both submitted and canonical catalog data", () => {
    const catalog = [
      { id: "red", cat: "bottle", name: "สูตรแดง 1L", image: "/icons/red.png" },
      { id: "custom-flower", cat: "flower", name: "รายการภายใน", image: "/icons/internal.png" },
    ];
    assert.doesNotThrow(() =>
      assertPublicOrderItemsAllowed([{ id: "red", name: "สูตรแดง 1L" }], catalog),
    );
    assert.throws(() =>
      assertPublicOrderItemsAllowed([{ id: "custom-flower", name: "ชื่อที่ส่งจากลูกค้า" }], catalog),
    );
    assert.throws(() =>
      assertPublicOrderItemsAllowed([{ id: "red", name: "บุหรี่" }], catalog),
    );
    assert.throws(() =>
      assertPublicOrderItemsAllowed([{ id: "combo-150", name: "ชุดคอมโบ" }], catalog),
    );
  });

  it("enforces public compliance even when visibility settings allow an item", () => {
    const cfg = normalizeStorefrontVisibility({ hiddenCategories: [], hiddenItemIds: [] });
    assert.equal(isPublicProductAllowed({ id: "red", cat: "bottle", name: "สูตรแดง 1L" }), true);
    assert.equal(isPublicProductAllowed({ id: "king", cat: "flower", name: "คิง 1G" }), false);
    assert.equal(isPublicProductAllowed({ id: "vess-red", cat: "smoke", name: "บุหรี่ VESS แดง" }), false);
    assert.equal(isPublicProductAllowed({ id: "combo-150", cat: "combo", name: "ชุดคอมโบ 150฿" }), false);
    assert.equal(
      isPublicProductAllowed({ id: "custom-1", cat: "bottle", name: "สูตรพิเศษ", image: "/brand/menu/cannabis-king.webp" }),
      false,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "custom-2", cat: "addon", name: "ใบสมุนไพร" }, cfg),
      false,
    );
    assert.equal(
      isItemVisibleOnStorefront({ id: "king", cat: "flower", name: "คิง 1G" }, cfg),
      false,
    );
  });
});
