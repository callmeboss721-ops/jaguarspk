import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getMemberPortalUrl,
  getStorefrontHref,
  isBackofficeHost,
  isMemberCardHost,
  isMemberPortalMode,
} from "./domain-mode.ts";

describe("domain-mode (Storefront vs Member Stamp Card Domain vs Backoffice Domain)", () => {
  it("separates Storefront, Member Stamp Card Domain, and Backoffice Domain cleanly", () => {
    assert.equal(isMemberCardHost("jaguarspk.vercel.app"), false);
    assert.equal(isBackofficeHost("jaguarspk.vercel.app"), false);

    assert.equal(isMemberCardHost("jaguarspk-card.vercel.app"), true);
    assert.equal(isMemberCardHost("card.jaguarspk.com"), true);
    assert.equal(isMemberCardHost("member.jaguarspk.com"), true);
    assert.equal(isMemberCardHost("vip.jaguarspk.com"), true);
    assert.equal(isBackofficeHost("jaguarspk-card.vercel.app"), false);

    assert.equal(isBackofficeHost("jaguarspk-ops.vercel.app"), true);
    assert.equal(isBackofficeHost("staff.jaguarspk.com"), true);
    assert.equal(isMemberCardHost("staff.jaguarspk.com"), false);
  });

  it("derives dedicated Member Stamp Card Portal URLs and Storefront return URLs", () => {
    assert.equal(
      getMemberPortalUrl("/card", "jaguarspk420.netlify.app"),
      "https://jaguarspk420.netlify.app/card",
    );
    assert.equal(
      getMemberPortalUrl("/card", "jaguarspk.vercel.app"),
      "https://jaguarspk-card.vercel.app/card",
    );
    assert.equal(
      getMemberPortalUrl("/cannabis-card", "www.jaguarspk.com"),
      "https://card.jaguarspk.com/cannabis-card",
    );
    assert.equal(
      getStorefrontHref("/#menu", "jaguarspk-card.vercel.app"),
      "https://jaguarspk.vercel.app/#menu",
    );
    assert.equal(
      getStorefrontHref("/#menu", "card.jaguarspk.com"),
      "https://jaguarspk.com/#menu",
    );
  });

  it("returns the Customer Storefront (not the backoffice itself) from backoffice hosts", () => {
    // Regression: the /staff "back to home" link must never loop back into /staff.
    assert.equal(getStorefrontHref("/", "jaguarspk-ops.vercel.app"), "https://jaguarspk.vercel.app/");
    assert.equal(getStorefrontHref("/", "staff.jaguarspk.com"), "https://jaguarspk.com/");
    // The storefront host itself keeps relative URLs.
    assert.equal(getStorefrontHref("/", "jaguarspk.vercel.app"), "/");
  });

  it("supports ?portal=1 query mode for dedicated stamp card shell preview", () => {
    assert.equal(isMemberPortalMode("jaguarspk.vercel.app", "?portal=1"), true);
    assert.equal(isMemberPortalMode("jaguarspk.vercel.app", ""), false);
  });
});
