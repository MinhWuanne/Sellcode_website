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

testCase("Theme renderer maps design tokens to CSS variables", async () => {
  const { createThemeCssVariables } = await import("../src/index.ts");
  const manifest = createDefaultThemeManifest();
  manifest.tokens.colors.primary = "#112233";
  const variables = createThemeCssVariables(manifest);
  assert.equal(variables["--theme-primary"], "#112233");
  assert.equal(variables["--theme-font"], "Inter, sans-serif");
  assert.equal(variables["--theme-radius-md"], "12px");
});

testCase("renderer falls back safely when a published manifest is invalid", async () => {
  const { resolveThemeManifest } = await import("../src/index.ts");
  const manifest = resolveThemeManifest({ schemaVersion: 999 }, ["fashion"]);
  assert.equal(manifest.schemaVersion, 1);
  assert.deepEqual(manifest.compatibility.projectTypes, ["fashion"]);
});
