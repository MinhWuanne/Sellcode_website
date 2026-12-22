import test from "node:test";
import assert from "node:assert/strict";
import { getDependencyClosure, resolveDependencies } from "../src/index.ts";

const catalog = [
  { id: "A" },
  { id: "B1" },
  { id: "B2" },
  { id: "C", requires: ["B1", "B2"] },
  { id: "C1", requires: ["C"] },
  { id: "D", requires: ["C1"] }
];

test("resolves a multi-level dependency chain and marks direct selection", () => {
  const result = resolveDependencies(catalog, ["D"]);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.features.map(({ id, status }) => [id, status]), [
    ["B1", "required"], ["B2", "required"], ["C", "required"],
    ["C1", "required"], ["D", "selected"]
  ]);
});

test("keeps shared dependencies required while any selected feature needs them", () => {
  const result = resolveDependencies([
    { id: "CORE" },
    { id: "CART", requires: ["CORE"] },
    { id: "CHECKOUT", requires: ["CORE"] }
  ], ["CART", "CHECKOUT"]);
  assert.deepEqual(result.features.find((feature) => feature.id === "CORE")?.requiredBy, ["CART", "CHECKOUT"]);
});

test("removing a selected root recalculates the closure", () => {
  assert.deepEqual(getDependencyClosure(catalog, ["C"]), ["B1", "B2", "C"]);
  assert.deepEqual(getDependencyClosure(catalog, ["D"]), ["B1", "B2", "C", "C1", "D"]);
});

test("reports unknown dependencies and cycles", () => {
  const result = resolveDependencies([
    { id: "A", requires: ["MISSING"] },
    { id: "B", requires: ["C"] },
    { id: "C", requires: ["B"] }
  ], ["A", "B"]);
  assert.ok(result.errors.some((error) => error.includes("requires unknown feature")));
  assert.ok(result.errors.some((error) => error.includes("Dependency cycle detected")));
});

test("reports duplicate catalog IDs", () => {
  const result = resolveDependencies([{ id: "A" }, { id: "A" }], ["A"]);
  assert.ok(result.errors.some((error) => error.includes("Duplicate feature id")));
});
