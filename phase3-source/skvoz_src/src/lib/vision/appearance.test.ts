import assert from "node:assert/strict";
import test from "node:test";
import { hasUsableAppearanceMask } from "./appearance.ts";

test("appearance cache accepts a sufficiently populated visible mask", () => {
  const mask = new Uint8Array([0, 1, 1, 0, 1, 1, 0]);
  assert.equal(hasUsableAppearanceMask("visible", mask, 0), true);
});

test("partial views cannot replace a complete cached appearance", () => {
  const mask = new Uint8Array([1, 1, 1, 1, 1, 1]);
  assert.equal(hasUsableAppearanceMask("partial", mask, 0), false);
  assert.equal(hasUsableAppearanceMask("xray", mask, 0), false);
});

test("weak or unrelated masks are rejected", () => {
  assert.equal(hasUsableAppearanceMask("visible", new Uint8Array([1, 1, 1]), 0), false);
  assert.equal(hasUsableAppearanceMask("visible", new Uint8Array([2, 2, 2, 2]), 0), false);
  assert.equal(hasUsableAppearanceMask("visible", new Uint8Array([1, 1, 1, 1]), -1), false);
});
