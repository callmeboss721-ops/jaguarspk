import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isLegacyOrOwnerView,
  LEGACY_OWNER_VIEWS,
  OWNER_VIEWS,
  resolveStaffView,
} from "./staff-views.ts";

describe("staff-views contract", () => {
  it("exposes exactly 7 canonical OwnerView workspaces and 3 legacy aliases", () => {
    assert.deepEqual(OWNER_VIEWS, ["pos", "orders", "stamp", "dash", "stock", "ledger", "settings"]);
    assert.deepEqual(LEGACY_OWNER_VIEWS, [
      "pos",
      "orders",
      "stamp",
      "dash",
      "stock",
      "ledger",
      "settings",
      "menu",
      "vault",
      "shift",
    ]);
  });

  it("validates OwnerView and LegacyOwnerView with isLegacyOrOwnerView", () => {
    for (const v of LEGACY_OWNER_VIEWS) {
      assert.equal(isLegacyOrOwnerView(v), true, `expected ${v} to be valid`);
    }
    assert.equal(isLegacyOrOwnerView("MENU"), false);
    assert.equal(isLegacyOrOwnerView(" pos "), false);
    assert.equal(isLegacyOrOwnerView("unknown"), false);
    assert.equal(isLegacyOrOwnerView(""), false);
    assert.equal(isLegacyOrOwnerView(null), false);
    assert.equal(isLegacyOrOwnerView(undefined), false);
    assert.equal(isLegacyOrOwnerView(123), false);
  });

  it("resolves legacy views to their consolidated parent workspace and sub-tab", () => {
    assert.deepEqual(resolveStaffView("menu"), { view: "stock", subTab: "menu" });
    assert.deepEqual(resolveStaffView("vault"), { view: "ledger", subTab: "vault" });
    assert.deepEqual(resolveStaffView("shift"), { view: "ledger", subTab: "shift" });
    // Trimming & case normalization
    assert.deepEqual(resolveStaffView("  MENU  "), { view: "stock", subTab: "menu" });
    assert.deepEqual(resolveStaffView("Vault"), { view: "ledger", subTab: "vault" });
    assert.deepEqual(resolveStaffView("SHIFT"), { view: "ledger", subTab: "shift" });
  });

  it("resolves all 7 canonical OwnerViews directly without subTab", () => {
    for (const v of OWNER_VIEWS) {
      assert.deepEqual(resolveStaffView(v), { view: v });
      assert.deepEqual(resolveStaffView(` ${v.toUpperCase()} `), { view: v });
    }
  });

  it("falls back safely to dash for empty, nullish, or unknown inputs", () => {
    assert.deepEqual(resolveStaffView(), { view: "dash" });
    assert.deepEqual(resolveStaffView(null), { view: "dash" });
    assert.deepEqual(resolveStaffView(""), { view: "dash" });
    assert.deepEqual(resolveStaffView("   "), { view: "dash" });
    assert.deepEqual(resolveStaffView("nonexistent"), { view: "dash" });
  });
});
