import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EYE_TEMPLATES,
  isNightShiftHour,
  readEyePreference,
  resolveEyeTemplate,
} from "./backoffice-eye.ts";

test("eye templates: 6 unique presets with dark + light modes", () => {
  const ids = EYE_TEMPLATES.map((t) => t.id);
  assert.equal(new Set(ids).size, 6);
  assert.ok(EYE_TEMPLATES.some((t) => t.mode === "light"));
  assert.ok(EYE_TEMPLATES.some((t) => t.mode === "dark"));
});

test("auto follows the 24h shift (night amber 22:00–06:00)", () => {
  assert.equal(isNightShiftHour(23), true);
  assert.equal(isNightShiftHour(3), true);
  assert.equal(isNightShiftHour(6), false);
  assert.equal(resolveEyeTemplate("auto", 1).id, "night");
  assert.equal(resolveEyeTemplate("auto", 14).id, "jaguar");
  assert.equal(resolveEyeTemplate("graphite", 1).id, "graphite");
});

test("reads saved preference and migrates legacy light toggle", () => {
  const mk = (m: Record<string, string>) => ({ getItem: (k: string) => m[k] ?? null });
  assert.equal(readEyePreference(mk({ "jg-bo-eye-template-v1": "paper" })), "paper");
  assert.equal(readEyePreference(mk({ "jg-bo-eye-template-v1": "bogus", "jg-pos-theme-v2": "light" })), "light");
  assert.equal(readEyePreference(mk({})), "jaguar");
  assert.equal(readEyePreference(null), "jaguar");
});
