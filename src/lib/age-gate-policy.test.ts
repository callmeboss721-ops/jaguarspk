import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BACKOFFICE_PATHS } from "./domain-mode.ts";
import { isAgeGateRequired } from "./age-gate-policy.ts";

describe("20+ age gate route policy", () => {
  it("requires confirmation on every customer route", () => {
    for (const path of ["/", "/promo", "/card", "/cannabis-card", "/login", "/qr", "/links", "/track"]) {
      assert.equal(isAgeGateRequired(path, "jaguarspk.vercel.app"), true, path);
    }
  });

  it("requires confirmation on member card hosts", () => {
    for (const host of ["card.jaguarspk.com", "member.jaguarspk.com", "vip.jaguarspk.com", "stamp.jaguarspk.com", "shop-card.jaguarspk.com"]) {
      assert.equal(isAgeGateRequired("/card", host), true, host);
    }
  });

  it("exempts only backoffice routes and hosts", () => {
    for (const path of BACKOFFICE_PATHS) {
      assert.equal(isAgeGateRequired(path, "jaguarspk.vercel.app"), false, path);
    }
    assert.equal(isAgeGateRequired("/", "jaguarspk-ops.vercel.app"), false);
  });
});
