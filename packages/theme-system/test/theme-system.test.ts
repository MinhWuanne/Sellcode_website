import assert from "node:assert/strict";
import testCase from "node:test";
import { createDefaultThemeManifest, validateThemeManifest } from "../src/index.ts";

testCase("default Theme Package manifest passes validation", () => {
  const manifest = createDefaultThemeManifest(["ecommerce"]);
  assert.deepEqual(validateThemeManifest(manifest, ["ecommerce"]), { valid: true, errors: [] });
});

testCase("manifest rejects invalid color tokens", () => {
  const manifest = createDefaultThemeManifest();
  manifest.tokens.colors.primary = "blue";
  const result = validateThemeManifest(manifest);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes("tokens.colors.primary")));
});

testCase("manifest requires core storefront templates", () => {
  const manifest = createDefaultThemeManifest();
  manifest.pageTemplates = ["home", "about", "contact"];
  assert.equal(validateThemeManifest(manifest).valid, false);
});

testCase("manifest assets must use HTTPS", () => {
  const manifest = createDefaultThemeManifest();
  manifest.assets.logoUrl = "http://example.com/logo.svg";
  assert.equal(validateThemeManifest(manifest).valid, false);
});

testCase("manifest project types must match Theme metadata", () => {
  const manifest = createDefaultThemeManifest(["portfolio"]);
  assert.equal(validateThemeManifest(manifest, ["ecommerce"]).valid, false);
});
