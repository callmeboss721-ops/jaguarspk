import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "1357";
process.env.OWNER_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "menu-subcats-authorization-test-secret";

describe("menu subcategory owner authorization", () => {
  after(async () => {
    const { getPglite } = await import("./db.ts");
    const pg = await getPglite();
    await pg.close();
  });

  it("rejects a staff token and accepts an owner token", async () => {
    const { loginStaff } = await import("./staff.server.ts");
    const { requireOwner } = await import("./menu-subcats-api.ts");
    const staff = await loginStaff(process.env.STAFF_PIN!);
    const owner = await loginStaff(process.env.OWNER_PIN!);

    await assert.rejects(requireOwner(staff.token), /เจ้าของร้าน/);
    assert.equal(await requireOwner(owner.token), undefined);
  });
});
