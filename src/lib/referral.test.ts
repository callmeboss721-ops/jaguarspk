import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { captureReferralCode, REFERRAL_STORAGE_KEY } from "./referral.ts";

describe("captureReferralCode", () => {
  const run = (search: string) => {
    const saved = new Map<string, string>();
    captureReferralCode(search, { setItem: (k, v) => void saved.set(k, v) });
    return saved.get(REFERRAL_STORAGE_KEY);
  };

  it("stores a cleaned code from the shared link", () => {
    assert.equal(run("?ref=VIPSPK"), "VIPSPK");
    assert.equal(run("?utm=x&ref=%20VIP%3Cb%3E"), "VIPb");
  });

  it("never overwrites a saved code when the link has none", () => {
    assert.equal(run(""), undefined);
    assert.equal(run("?ref=%3C%3E"), undefined);
  });
});
