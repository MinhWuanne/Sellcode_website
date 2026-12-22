import test from "node:test";
import assert from "node:assert/strict";
import { calculatePrice } from "../src/index.ts";

const items = [
  { id: "B1", price: 120 },
  { id: "B2", price: 120 },
  { id: "C", price: 300 }
];

test("chooses a cheaper bundle over individual purchases", () => {
  const result = calculatePrice(["B1", "B2"], [], items, [
    { id: "BUNDLE-C", price: 200, includes: ["B1", "B2"] }
  ]);
  assert.equal(result.total, 200);
  assert.equal(result.savings, 40);
  assert.deepEqual(result.selectedBundles, ["BUNDLE-C"]);
});

test("does not charge for already-owned bundle components", () => {
  const result = calculatePrice(["B1", "B2"], ["B1"], items, [
    { id: "BUNDLE-C", price: 200, includes: ["B1", "B2"] }
  ]);
  assert.equal(result.total, 120);
  assert.deepEqual(result.selectedItems, ["B2"]);
  assert.deepEqual(result.selectedBundles, []);
});

test("optimizes overlapping bundles instead of requiring one bundle to cover all", () => {
  const result = calculatePrice(["B1", "B2", "C"], [], items, [
    { id: "BUNDLE-1", price: 100, includes: ["B1", "B2"] },
    { id: "BUNDLE-2", price: 250, includes: ["B2", "C"] }
  ]);
  // BUNDLE-2 (250) plus retail B1 (120) is cheaper than
  // BUNDLE-1 (100) plus retail C (300); B2 is never charged twice.
  assert.equal(result.total, 370);
  assert.deepEqual(result.selectedBundles, ["BUNDLE-2"]);
});

test("uses retail prices when no bundle is cheaper", () => {
  const result = calculatePrice(["B1", "B2"], [], items);
  assert.equal(result.total, 240);
  assert.equal(result.savings, 0);
  assert.deepEqual(result.selectedBundles, []);
});

test("returns zero when all requested features are already owned", () => {
  const result = calculatePrice(["B1"], ["B1"], items);
  assert.equal(result.total, 0);
  assert.deepEqual(result.selectedItems, []);
});

test("rejects unknown requested features", () => {
  assert.throws(() => calculatePrice(["UNKNOWN"], [], items), /Unknown priced items/);
});
