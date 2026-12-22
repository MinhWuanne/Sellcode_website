const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max = 160): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max;
const isHttpsOrEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 2048 && (value === "" || /^https:\/\//i.test(value));

export function validateThemeManifest(value: unknown, projectTypes?: string[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!isRecord(value)) return { valid: false, errors: ["Manifest phải là một JSON object."] };
  if (value.schemaVersion !== 1) errors.push("schemaVersion phải bằng 1.");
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
    if (!isRecord(typography) || !isText(typography.fontFamily) || !isText(typography.headingFontFamily) || !isText(typography.baseFontSize, 24)) errors.push("tokens.typography không hợp lệ.");
    const spacing = tokens.spacing;
    if (!isRecord(spacing) || !isText(spacing.unit, 24) || !isText(spacing.section, 24)) errors.push("tokens.spacing không hợp lệ.");
    const radius = tokens.radius;
    if (!isRecord(radius) || !isText(radius.small, 24) || !isText(radius.medium, 24) || !isText(radius.large, 24)) errors.push("tokens.radius không hợp lệ.");
    const shadows = tokens.shadows;
    if (!isRecord(shadows) || typeof shadows.card !== "string" || shadows.card.length > 240) errors.push("tokens.shadows.card không hợp lệ.");
  }
  const layouts = value.layouts;
  if (!isRecord(layouts) || !["standard", "centered", "minimal"].includes(String(layouts.header))
    || !["horizontal", "sidebar", "compact"].includes(String(layouts.navigation))
    || !["standard", "minimal", "columns"].includes(String(layouts.footer))) errors.push("layouts không hợp lệ.");
  const components = value.components;
  if (!isRecord(components) || !["solid", "outline", "soft"].includes(String(components.button))
    || !["standard", "editorial", "compact"].includes(String(components.productCard))
    || !["outlined", "filled"].includes(String(components.form))
    || !["pill", "square"].includes(String(components.badge))) errors.push("components không hợp lệ.");
  const pages = value.pageTemplates;
  if (!Array.isArray(pages) || pages.length < 3 || pages.length > 30
    || pages.some((page) => typeof page !== "string" || !/^[a-z][a-z0-9-]{1,39}$/.test(page))
    || new Set(pages).size !== pages.length || !["home", "catalog", "product"].every((page) => pages.includes(page))) errors.push("pageTemplates cần home, catalog, product; không trùng và tối đa 30 mẫu.");
  const assets = value.assets;
  if (!isRecord(assets) || !isHttpsOrEmpty(assets.logoUrl) || !isHttpsOrEmpty(assets.bannerUrl) || !isHttpsOrEmpty(assets.fontUrl)) errors.push("assets chỉ nhận URL HTTPS hoặc chuỗi rỗng.");
  const compatibility = value.compatibility;
  if (!isRecord(compatibility) || !isText(compatibility.minThemeSystemVersion, 32)
    || !Array.isArray(compatibility.projectTypes) || compatibility.projectTypes.length === 0
    || compatibility.projectTypes.some((item) => !isText(item, 64))) errors.push("compatibility không hợp lệ.");
  else if (projectTypes && (projectTypes.length !== compatibility.projectTypes.length
    || projectTypes.some((item) => !(compatibility.projectTypes as string[]).includes(item)))) errors.push("compatibility.projectTypes phải khớp với projectTypes của Theme.");
  return { valid: errors.length === 0, errors };
}
