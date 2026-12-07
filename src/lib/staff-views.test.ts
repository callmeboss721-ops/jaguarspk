import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isLegacyOrOwnerView,
  LEGACY_OWNER_VIEWS,
  OWNER_VIEWS,
  resolveStaffView,
} from "./staff-views.ts";

describe("staff-views contract", () => {
  it("exposes all 11 direct 1-tap OwnerView workspaces and logs alias", () => {
    assert.deepEqual(OWNER_VIEWS, [
      "pos",
      "orders",
      "stamp",
      "shift",
      "dash",
      "menu",
      "stock",
      "ledger",
      "vault",
      "bot",
      "settings",
    ]);
    assert.deepEqual(LEGACY_OWNER_VIEWS, [...OWNER_VIEWS, "logs"]);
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

  it("resolves all 11 direct OwnerViews directly without subTab and maps logs to settings", () => {
    for (const v of OWNER_VIEWS) {
      assert.deepEqual(resolveStaffView(v), { view: v });
      assert.deepEqual(resolveStaffView(` ${v.toUpperCase()} `), { view: v });
    }
    assert.deepEqual(resolveStaffView("logs"), { view: "settings", subTab: "logs" });
    assert.deepEqual(resolveStaffView(" LOGS "), { view: "settings", subTab: "logs" });
  });

  it("falls back safely to dash for empty, nullish, or unknown inputs", () => {
    assert.deepEqual(resolveStaffView(), { view: "dash" });
    assert.deepEqual(resolveStaffView(null), { view: "dash" });
    assert.deepEqual(resolveStaffView(""), { view: "dash" });
    assert.deepEqual(resolveStaffView("   "), { view: "dash" });
    assert.deepEqual(resolveStaffView("nonexistent"), { view: "dash" });
  });
});
