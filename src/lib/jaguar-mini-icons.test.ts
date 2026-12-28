import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { normalizeJaguarProductName } from "./asset-map.ts";
import { JAGUAR_MINI_ICONS, resolveJaguarMiniIcon, resolveJaguarMiniIconKey } from "./jaguar-mini-icons.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const publicPath = (src: string) => path.join(root, "public", src);

describe("JAGUAR mini icon single source", () => {
  it("normalizes legacy ฝาเทา to ฝาเงิน", () => {
    assert.equal(normalizeJaguarProductName("ฝาเทา"), "ฝาเงิน");
    assert.equal(normalizeJaguarProductName("ฝาเทา 1 ลิตร"), "ฝาเงิน 1L");
    assert.equal(resolveJaguarMiniIcon("ฝาเทา"), resolveJaguarMiniIcon("ฝาเงิน"));
  });

  it("resolves น้ำแข็ง and ค่าน้ำแข็ง to the existing ice-cube PNG", () => {
    for (const name of ["น้ำแข็ง", "ค่าน้ำแข็ง"]) {
      const src = resolveJaguarMiniIcon(name);
      assert.equal(src, JAGUAR_MINI_ICONS["ice-cube"]);
      assert.ok(existsSync(publicPath(src)), `missing ${src}`);
    }
  });

  it("passes protected real product photos through unchanged", () => {
    const src = "/brand/menu/pro-cap-gy.webp";
    assert.equal(normalizeJaguarProductName(src), src);
    assert.equal(resolveJaguarMiniIcon(src), src);
    assert.ok(existsSync(publicPath(src)), `missing ${src}`);
  });

  it("uses the existing generic fallback PNG for unknown items", () => {
    const src = resolveJaguarMiniIcon("unknown item");
    assert.equal(src, JAGUAR_MINI_ICONS["product-generic"]);
    assert.ok(existsSync(publicPath(src)), `missing ${src}`);
  });

  it("uses the neutral fallback for unmatched bottle names in the shared motion resolver", () => {
    for (const name of ["ขวด", "1L", "ฝาเงิน 1L", "unknown bottle"]) {
      assert.equal(resolveJaguarMiniIconKey(name, name === "unknown bottle" ? "ขวด" : undefined), "product-generic");
    }
    assert.equal(resolveJaguarMiniIconKey("ฝาแดง"), "bottle-red");
    assert.equal(resolveJaguarMiniIconKey("ฝาไก่"), "bottle-gold");
  });

  it("keeps every mapped PNG present in public", () => {
    for (const src of Object.values(JAGUAR_MINI_ICONS)) {
      if (src.endsWith(".png")) assert.ok(existsSync(publicPath(src)), `missing ${src}`);
    }
  });
});
