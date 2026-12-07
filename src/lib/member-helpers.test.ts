import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clampMemberPagination,
  cleanDigitsPhone,
  cleanMemberNickname,
  cleanMemberPin,
  cleanOptionalText,
  escapeLike,
  extractSearchDigits,
  finalizePagination,
  normalizeMemberFilter,
  normalizeMemberSort,
  parseMemberCode,
  parseOptionalStampPoints,
  qrPayload,
  requiresOwnerForMemberUpdate,
  resolveMemberIdentity,
} from "./member-helpers.ts";

describe("member-helpers validation & formatting", () => {
  it("normalizes Thai phone numbers including dashes, spaces, and +66", () => {
    assert.equal(cleanDigitsPhone("0812345678"), "0812345678");
    assert.equal(cleanDigitsPhone("081-234-5678"), "0812345678");
    assert.equal(cleanDigitsPhone("081 234 5678"), "0812345678");
    assert.equal(cleanDigitsPhone("+66812345678"), "0812345678");
    assert.equal(cleanDigitsPhone("66912345678"), "0912345678");

    assert.equal(cleanDigitsPhone("081234567"), null); // 9 digits
    assert.equal(cleanDigitsPhone("08123456789"), null); // 11 digits starting with 0
    assert.equal(cleanDigitsPhone("1812345678"), null); // doesn't start with 0
    assert.equal(cleanDigitsPhone("f0a1b2c3-4567-89ef-abcd-efabcdefabcd"), null); // UUID containing 10 digits
    assert.equal(cleanDigitsPhone("JG-0123456789"), null); // alphanumeric code
    assert.equal(cleanDigitsPhone(""), null);
    assert.equal(cleanDigitsPhone(null), null);
  });

  it("validates member nicknames and rejects digits-only, >30 chars, or non-string values", () => {
    assert.equal(cleanMemberNickname("บอส"), "บอส");
    assert.equal(cleanMemberNickname("  ต้น   บางพลี  "), "ต้น บางพลี");
    assert.equal(cleanMemberNickname("Boss2"), "Boss2");
    assert.equal(cleanMemberNickname("123456"), null);
    assert.equal(cleanMemberNickname("0812345678"), null);
    assert.equal(cleanMemberNickname("   "), null);
    assert.equal(cleanMemberNickname("ก".repeat(31)), null);
    assert.equal(cleanMemberNickname("ก".repeat(30)), "ก".repeat(30));

    for (const nonStr of [null, undefined, false, true, {}, ["a"], 123]) {
      assert.equal(cleanMemberNickname(nonStr), null);
    }
  });

  it("validates 6-digit PINs and optional text bounds while rejecting non-strings", () => {
    assert.equal(cleanMemberPin("123456"), "123456");
    assert.equal(cleanMemberPin(" 000001 "), "000001");
    assert.equal(cleanMemberPin("12345"), null);
    assert.equal(cleanMemberPin("1234567"), null);
    assert.equal(cleanMemberPin("12a456"), null);

    assert.equal(cleanOptionalText("  VIP ประจำ  ", 32), "VIP ประจำ");
    assert.equal(cleanOptionalText("   ", 32), null);
    assert.equal(cleanOptionalText(null, 32), null);
    assert.equal(cleanOptionalText("abcdef", 4), "abcd");

    for (const nonStr of [null, undefined, false, true, {}, ["a"], 123, 123456, 66812345678]) {
      assert.equal(cleanOptionalText(nonStr, 32), null);
      assert.equal(cleanDigitsPhone(nonStr), null);
      assert.equal(cleanMemberPin(nonStr), null);
    }
  });

  it("strictly parses optional stamp points and rejects null, empty strings, booleans, floats, and out-of-range values", () => {
    assert.equal(parseOptionalStampPoints(undefined, "แต้มน้ำกระท่อม"), undefined);
    assert.equal(parseOptionalStampPoints(0, "แต้มน้ำกระท่อม"), 0);
    assert.equal(parseOptionalStampPoints(10, "แต้มน้ำกระท่อม"), 10);
    assert.equal(parseOptionalStampPoints("0", "แต้มน้ำกระท่อม"), 0);
    assert.equal(parseOptionalStampPoints(" 7 ", "แต้มกัญชา"), 7);
    assert.equal(parseOptionalStampPoints("10", "แต้มกัญชา"), 10);
    assert.equal(Object.is(parseOptionalStampPoints("-0", "แต้มกัญชา"), 0), true);

    const invalidInputs: unknown[] = [
      null,
      "",
      "   ",
      false,
      true,
      {},
      [],
      -1,
      11,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      "abc",
    ];
    for (const bad of invalidInputs) {
      assert.throws(
        () => parseOptionalStampPoints(bad, "แต้มน้ำกระท่อม"),
        /แต้มน้ำกระท่อมต้องเป็นจำนวนเต็ม 0–10/,
        `expected ${String(bad)} to throw`,
      );
    }
  });

  it("handles QR payloads (including empty payloads), ILIKE escaping, and phone-only search digits", () => {
    assert.equal(qrPayload("0812345678"), "JAGUARSPK|M|0812345678");
    assert.equal(parseMemberCode("JAGUARSPK|M|0812345678"), "0812345678");
    assert.equal(parseMemberCode("jaguarspk|m|user-42"), "user-42");
    assert.equal(parseMemberCode("JAGUARSPK|M|"), null);
    assert.equal(parseMemberCode("JAGUARSPK|M|   "), null);
    assert.equal(parseMemberCode("jaguarspk|m|"), null);
    assert.equal(parseMemberCode("  ต้น บางพลี  "), "ต้น บางพลี");
    assert.equal(parseMemberCode("   "), null);

    assert.equal(escapeLike("50%_off\\test"), "50\\%\\_off\\\\test");
    assert.equal(extractSearchDigits("081-234"), "081234");
    assert.equal(extractSearchDigits("(081) 234-5678"), "0812345678");
    assert.equal(extractSearchDigits("+66812345678"), "0812345678");
    assert.equal(extractSearchDigits("0812345678"), null); // identical to input
    assert.equal(extractSearchDigits("ต้น"), null);
    assert.equal(extractSearchDigits("Code_082%"), null); // alphanumeric must NOT match phones
    assert.equal(extractSearchDigits("VIP_081234"), null);
    assert.equal(extractSearchDigits("บอส082"), null);
  });
});

describe("member-helpers pagination, filter & sort normalization", () => {
  it("defaults pageSize to 10 and clamps page >= 1, pageSize 1..50", () => {
    assert.deepEqual(clampMemberPagination(), { page: 1, pageSize: 10, offset: 0 });
    assert.deepEqual(clampMemberPagination(2, 10), { page: 2, pageSize: 10, offset: 10 });
    assert.deepEqual(clampMemberPagination(0, 0), { page: 1, pageSize: 1, offset: 0 });
    assert.deepEqual(clampMemberPagination(-5, 999), { page: 1, pageSize: 50, offset: 0 });
    assert.deepEqual(clampMemberPagination(3.9, 15.8), { page: 3, pageSize: 15, offset: 30 });
    assert.deepEqual(clampMemberPagination(Number.NaN, Number.NaN), { page: 1, pageSize: 10, offset: 0 });
    // Extreme page numbers cap cleanly to 1_000_000 so offset is always finite
    assert.deepEqual(clampMemberPagination(1e308, 50), {
      page: 1_000_000,
      pageSize: 50,
      offset: 49_999_950,
    });
  });

  it("clamps out-of-range page to totalPages and computes exact offset", () => {
    assert.deepEqual(finalizePagination(1, 10, 0), { page: 1, pageSize: 10, totalPages: 1, offset: 0 });
    assert.deepEqual(finalizePagination(1, 10, 15), { page: 1, pageSize: 10, totalPages: 2, offset: 0 });
    assert.deepEqual(finalizePagination(2, 10, 15), { page: 2, pageSize: 10, totalPages: 2, offset: 10 });
    assert.deepEqual(finalizePagination(99, 10, 15), { page: 2, pageSize: 10, totalPages: 2, offset: 10 });
    assert.deepEqual(finalizePagination(2, 10, 20), { page: 2, pageSize: 10, totalPages: 2, offset: 10 });
    assert.deepEqual(finalizePagination(3, 10, 21), { page: 3, pageSize: 10, totalPages: 3, offset: 20 });
  });

  it("normalizes filter and sort allowlists safely", () => {
    assert.equal(normalizeMemberFilter("near_vip"), "near_vip");
    assert.equal(normalizeMemberFilter("ready_free"), "ready_free");
    assert.equal(normalizeMemberFilter("recent"), "recent");
    assert.equal(normalizeMemberFilter("invalid"), "all");
    assert.equal(normalizeMemberFilter(undefined), "all");

    assert.equal(normalizeMemberSort("points_desc"), "points_desc");
    assert.equal(normalizeMemberSort("stamps_desc"), "stamps_desc");
    assert.equal(normalizeMemberSort("name_asc"), "name_asc");
    assert.equal(normalizeMemberSort("drop table"), "recent");
  });
});

describe("member-helpers identity & staff-vs-owner policy", () => {
  it("resolves canonical member identity across quick-keys, member emails, and legacy JG codes", () => {
    const standard = resolveMemberIdentity({
      userId: "u-1",
      rawName: "บอส",
      rawEmail: "0812345678@member.jaguarspk.app",
      quickPhone: "0812345678",
      memberCode: "0812345678",
    });
    assert.deepEqual(standard, {
      nickname: "บอส",
      phone: "0812345678",
      displayName: "บอส",
      qrKey: "0812345678",
      lookupKey: "0812345678",
    });

    // Legacy user with JG-XXXXXX name and OAuth email
    const legacy = resolveMemberIdentity({
      userId: "u-legacy",
      rawName: "JG-AB12CD",
      rawEmail: "oauth.user@gmail.com",
      quickPhone: null,
      memberCode: "JG-AB12CD",
    });
    assert.equal(legacy.nickname, null);
    assert.equal(legacy.phone, null);
    assert.equal(legacy.displayName, "oauth.user");
    assert.equal(legacy.lookupKey, "u-legacy");

    // OAuth member with phone assigned to members.member_code (no member_quick_keys row)
    const oauthWithPhone = resolveMemberIdentity({
      userId: "u-oauth-phone",
      rawName: "Alice",
      rawEmail: "alice@gmail.com",
      quickPhone: null,
      memberCode: "0891112222",
    });
    assert.equal(oauthWithPhone.phone, "0891112222");
    assert.equal(oauthWithPhone.qrKey, "0891112222");
    assert.equal(oauthWithPhone.lookupKey, "0891112222");
    assert.equal(oauthWithPhone.displayName, "Alice");

    // OAuth member with UUID memberCode containing 10 digits must NOT false-extract as phone
    const oauthUuid = resolveMemberIdentity({
      userId: "f0a1b2c3-4567-89ef-abcd-efabcdefabcd",
      rawName: "Bob",
      rawEmail: "bob@gmail.com",
      quickPhone: null,
      memberCode: "f0a1b2c3-4567-89ef-abcd-efabcdefabcd",
    });
    assert.equal(oauthUuid.phone, null);
    assert.equal(oauthUuid.lookupKey, "f0a1b2c3-4567-89ef-abcd-efabcdefabcd");

    // Case-insensitive synthetic member email domain handling
    const upperDomain = resolveMemberIdentity({
      userId: "u-upper",
      rawName: "ต้น",
      rawEmail: "0823334444@MEMBER.JAGUARSPK.APP",
      quickPhone: null,
      memberCode: null,
    });
    assert.equal(upperDomain.phone, "0823334444");
    assert.equal(upperDomain.lookupKey, "0823334444");
  });

  it("enforces Owner role on phone changes or direct stamp overrides while allowing Staff profile edits", () => {
    // Staff allowed: nickname / note / vipTag only
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: "0812345678" }),
      false,
    );
    // Staff allowed: submitting unchanged phone in full edit form
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: "0812345678", nextPhone: "0812345678" }),
      false,
    );
    // Owner required: modifying phone
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: "0812345678", nextPhone: "0899999999" }),
      true,
    );
    // Owner required: adding phone to legacy user with null phone
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: null, nextPhone: "0899999999" }),
      true,
    );
    // Owner required: direct kratomPoints or cannabisPoints override (even 0)
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: "0812345678", kratomPoints: 0 }),
      true,
    );
    assert.equal(
      requiresOwnerForMemberUpdate({ currentPhone: "0812345678", cannabisPoints: 8 }),
      true,
    );
  });
});
