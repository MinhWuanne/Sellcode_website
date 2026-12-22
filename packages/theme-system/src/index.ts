export interface ThemeManifest {
  schemaVersion: 1;
  tokens: {
    colors: { primary: string; secondary: string; background: string; surface: string; text: string; muted: string; accent: string };
    typography: { fontFamily: string; headingFontFamily: string; baseFontSize: string };
    spacing: { unit: string; section: string };
    radius: { small: string; medium: string; large: string };
    shadows: { card: string };
  };
  layouts: { header: "standard" | "centered" | "minimal"; navigation: "horizontal" | "sidebar" | "compact"; footer: "standard" | "minimal" | "columns" };
  components: { button: "solid" | "outline" | "soft"; productCard: "standard" | "editorial" | "compact"; form: "outlined" | "filled"; badge: "pill" | "square" };
  pageTemplates: string[];
  assets: { logoUrl: string; bannerUrl: string; fontUrl: string };
  compatibility: { minThemeSystemVersion: string; projectTypes: string[] };
}

export const THEME_SCHEMA_VERSION = 1 as const;
export const THEME_PAGE_TEMPLATES = ["home", "catalog", "product", "cart", "checkout", "account"] as const;

export function createDefaultThemeManifest(projectTypes: string[] = ["ecommerce"]): ThemeManifest {
  return {
    schemaVersion: THEME_SCHEMA_VERSION,
    tokens: {
      colors: { primary: "#2563EB", secondary: "#0F172A", background: "#F8FAFC", surface: "#FFFFFF", text: "#0F172A", muted: "#64748B", accent: "#F59E0B" },
      typography: { fontFamily: "Inter, sans-serif", headingFontFamily: "Inter, sans-serif", baseFontSize: "16px" },
      spacing: { unit: "8px", section: "64px" },
      radius: { small: "6px", medium: "12px", large: "20px" },
      shadows: { card: "0 8px 24px rgba(15, 23, 42, 0.08)" }
    },
    layouts: { header: "standard", navigation: "horizontal", footer: "columns" },
    components: { button: "solid", productCard: "standard", form: "outlined", badge: "pill" },
    pageTemplates: [...THEME_PAGE_TEMPLATES],
    assets: { logoUrl: "", bannerUrl: "", fontUrl: "" },
    compatibility: { minThemeSystemVersion: "1.0.0", projectTypes: [...projectTypes] }
  };
}

export interface ThemeManifestValidation {
  valid: boolean;
  errors: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max = 160): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max;
const isHttpsOrEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 2048 && (value === "" || /^https:\/\//i.test(value));

export function validateThemeManifest(value: unknown, projectTypes?: string[]): ThemeManifestValidation {
  const errors: string[] = [];
  if (!isRecord(value)) return { valid: false, errors: ["Manifest phải là một JSON object."] };
  if (value.schemaVersion !== THEME_SCHEMA_VERSION) errors.push("schemaVersion phải bằng 1.");
  const tokens = value.tokens;
  if (!isRecord(tokens)) errors.push("Thiếu nhóm tokens.");
  else {
    const colors = tokens.colors;
    if (!isRecord(colors)) errors.push("Thiếu tokens.colors.");
    else for (const key of ["primary", "secondary", "background", "surface", "text", "muted", "accent"]) {
      const color = colors[key];
      if (typeof color !== "string" || !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) errors.push(`tokens.colors.${key} phải là mã HEX.`);
    }
    const typography = tokens.typography;
    if (!isRecord(typography) || !isText(typography.fontFamily) || !isText(typography.headingFontFamily) || !isText(typography.baseFontSize, 24)) errors.push("tokens.typography cần fontFamily, headingFontFamily và baseFontSize.");
    const spacing = tokens.spacing;
    if (!isRecord(spacing) || !isText(spacing.unit, 24) || !isText(spacing.section, 24)) errors.push("tokens.spacing cần unit và section.");
    const radius = tokens.radius;
    if (!isRecord(radius) || !isText(radius.small, 24) || !isText(radius.medium, 24) || !isText(radius.large, 24)) errors.push("tokens.radius cần small, medium và large.");
    const shadows = tokens.shadows;
    if (!isRecord(shadows) || typeof shadows.card !== "string" || shadows.card.length > 240) errors.push("tokens.shadows.card không hợp lệ.");
  }
  const layouts = value.layouts;
  if (!isRecord(layouts) || !["standard", "centered", "minimal"].includes(String(layouts.header))
    || !["horizontal", "sidebar", "compact"].includes(String(layouts.navigation))
    || !["standard", "minimal", "columns"].includes(String(layouts.footer))) errors.push("layouts cần header, navigation và footer hợp lệ.");
  const components = value.components;
  if (!isRecord(components) || !["solid", "outline", "soft"].includes(String(components.button))
    || !["standard", "editorial", "compact"].includes(String(components.productCard))
    || !["outlined", "filled"].includes(String(components.form))
    || !["pill", "square"].includes(String(components.badge))) errors.push("components chứa cấu hình chưa hợp lệ.");
  const pages = value.pageTemplates;
  if (!Array.isArray(pages) || pages.length < 3 || pages.length > 30
    || pages.some((page) => typeof page !== "string" || !/^[a-z][a-z0-9-]{1,39}$/.test(page))
    || new Set(pages).size !== pages.length || !["home", "catalog", "product"].every((page) => pages.includes(page))) {
    errors.push("pageTemplates phải có ít nhất home, catalog, product; không trùng và tối đa 30 mẫu.");
  }
  const assets = value.assets;
  if (!isRecord(assets) || !isHttpsOrEmpty(assets.logoUrl) || !isHttpsOrEmpty(assets.bannerUrl) || !isHttpsOrEmpty(assets.fontUrl)) {
    errors.push("assets cần logoUrl, bannerUrl, fontUrl là URL HTTPS hoặc để trống.");
  }
  const compatibility = value.compatibility;
  if (!isRecord(compatibility) || !isText(compatibility.minThemeSystemVersion, 32)
    || !Array.isArray(compatibility.projectTypes) || compatibility.projectTypes.length === 0
    || compatibility.projectTypes.some((item) => !isText(item, 64))) {
    errors.push("compatibility cần minThemeSystemVersion và projectTypes hợp lệ.");
  } else if (projectTypes && (projectTypes.length !== compatibility.projectTypes.length
    || projectTypes.some((item) => !(compatibility.projectTypes as string[]).includes(item)))) {
    errors.push("compatibility.projectTypes phải khớp với projectTypes của Theme.");
  }
  return { valid: errors.length === 0, errors };
}

export type ThemeCssVariables = Record<`--theme-${string}`, string>;

export function resolveThemeManifest(value: unknown, projectTypes: string[] = ["ecommerce"]): ThemeManifest {
  const validation = validateThemeManifest(value, projectTypes);
  return validation.valid ? value as ThemeManifest : createDefaultThemeManifest(projectTypes);
}

export function createThemeCssVariables(manifest: ThemeManifest): ThemeCssVariables {
  const { colors, typography, spacing, radius, shadows } = manifest.tokens;
  return {
    "--theme-primary": colors.primary,
    "--theme-secondary": colors.secondary,
    "--theme-background": colors.background,
    "--theme-surface": colors.surface,
    "--theme-text": colors.text,
    "--theme-muted": colors.muted,
    "--theme-accent": colors.accent,
    "--theme-font": typography.fontFamily,
    "--theme-heading-font": typography.headingFontFamily,
    "--theme-font-size": typography.baseFontSize,
    "--theme-spacing-unit": spacing.unit,
    "--theme-section-spacing": spacing.section,
    "--theme-radius-sm": radius.small,
    "--theme-radius-md": radius.medium,
    "--theme-radius-lg": radius.large,
    "--theme-card-shadow": shadows.card
  };
}
