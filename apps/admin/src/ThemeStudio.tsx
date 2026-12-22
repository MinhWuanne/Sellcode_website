import { useMemo, useState } from "react";
import {
  createDefaultThemeManifest,
  THEME_PAGE_TEMPLATES,
  validateThemeManifest,
  type ThemeManifest
} from "../../../packages/theme-system/src/index";

type ThemeRecord = {
  id: string;
  name: string;
  code: string;
  projectTypes: string[];
  manifest: Record<string, unknown>;
};

type Props = { theme: ThemeRecord; onClose: () => void; onSaved: () => Promise<void> | void };

function initialManifest(theme: ThemeRecord): ThemeManifest {
  const defaults = createDefaultThemeManifest(theme.projectTypes);
  const source = theme.manifest;
  if (source.schemaVersion !== 1) return defaults;
  const tokens = source.tokens as Partial<ThemeManifest["tokens"]> | undefined;
  const layouts = source.layouts as Partial<ThemeManifest["layouts"]> | undefined;
  const components = source.components as Partial<ThemeManifest["components"]> | undefined;
  const assets = source.assets as Partial<ThemeManifest["assets"]> | undefined;
  const compatibility = source.compatibility as Partial<ThemeManifest["compatibility"]> | undefined;
  return {
    ...defaults,
    ...source,
    tokens: {
      ...defaults.tokens, ...tokens,
      colors: { ...defaults.tokens.colors, ...tokens?.colors },
      typography: { ...defaults.tokens.typography, ...tokens?.typography },
      spacing: { ...defaults.tokens.spacing, ...tokens?.spacing },
      radius: { ...defaults.tokens.radius, ...tokens?.radius },
      shadows: { ...defaults.tokens.shadows, ...tokens?.shadows }
    },
    layouts: { ...defaults.layouts, ...layouts },
    components: { ...defaults.components, ...components },
    pageTemplates: Array.isArray(source.pageTemplates) ? source.pageTemplates as string[] : defaults.pageTemplates,
    assets: { ...defaults.assets, ...assets },
    compatibility: { ...defaults.compatibility, ...compatibility, projectTypes: theme.projectTypes }
  } as ThemeManifest;
}

export default function ThemeStudio({ theme, onClose, onSaved }: Props) {
  const [manifest, setManifest] = useState<ThemeManifest>(() => initialManifest(theme));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<"design" | "layout" | "pages" | "assets">("design");
  const validation = useMemo(() => validateThemeManifest(manifest, theme.projectTypes), [manifest, theme.projectTypes]);

  function updateToken<K extends keyof ThemeManifest["tokens"]>(
    group: K,
    key: keyof ThemeManifest["tokens"][K],
    value: string
  ) {
    setManifest((current) => ({
      ...current,
      tokens: { ...current.tokens, [group]: { ...current.tokens[group], [key]: value } }
    }));
  }

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/catalog/themes/${theme.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({ manifest })
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể lưu Theme Package.");
      setMessage("Đã lưu cấu hình Theme Package.");
      await onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Lưu Theme thất bại.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="theme-studio data-panel">
    <div className="studio-heading">
      <div><p className="eyebrow">THEME PACKAGE STUDIO</p><h2>{theme.name}</h2><span>{theme.code} · {theme.projectTypes.join(", ")}</span></div>
      <button className="refresh" type="button" onClick={onClose}>Đóng Studio</button>
    </div>
    <div className="studio-tabs" role="tablist" aria-label="Nhóm cấu hình Theme">
      <button type="button" className={tab === "design" ? "studio-tab active" : "studio-tab"} onClick={() => setTab("design")}>01 · Design Tokens</button>
      <button type="button" className={tab === "layout" ? "studio-tab active" : "studio-tab"} onClick={() => setTab("layout")}>02 · Layout & Components</button>
      <button type="button" className={tab === "pages" ? "studio-tab active" : "studio-tab"} onClick={() => setTab("pages")}>03 · Page Templates</button>
      <button type="button" className={tab === "assets" ? "studio-tab active" : "studio-tab"} onClick={() => setTab("assets")}>04 · Assets</button>
    </div>
    <div className="studio-grid">
      <div className="studio-editor">
        {tab === "design" && <>
          <h3>Bảng màu</h3>
          <div className="studio-fields color-fields">
            {Object.entries(manifest.tokens.colors).map(([key, value]) => <label key={key}>{key}<span className="color-input"><input type="color" value={value} onChange={(event) => updateToken("colors", key as keyof ThemeManifest["tokens"]["colors"], event.target.value)} /><input value={value} onChange={(event) => updateToken("colors", key as keyof ThemeManifest["tokens"]["colors"], event.target.value)} /></span></label>)}
          </div>
          <h3>Typography & spacing</h3>
          <div className="studio-fields">
            <label>Font chữ<input value={manifest.tokens.typography.fontFamily} onChange={(e) => updateToken("typography", "fontFamily", e.target.value)} /></label>
            <label>Font tiêu đề<input value={manifest.tokens.typography.headingFontFamily} onChange={(e) => updateToken("typography", "headingFontFamily", e.target.value)} /></label>
            <label>Cỡ chữ cơ bản<input value={manifest.tokens.typography.baseFontSize} onChange={(e) => updateToken("typography", "baseFontSize", e.target.value)} /></label>
            <label>Đơn vị spacing<input value={manifest.tokens.spacing.unit} onChange={(e) => updateToken("spacing", "unit", e.target.value)} /></label>
            <label>Khoảng cách section<input value={manifest.tokens.spacing.section} onChange={(e) => updateToken("spacing", "section", e.target.value)} /></label>
          </div>
          <h3>Shape & elevation</h3>
          <div className="studio-fields">
            <label>Radius nhỏ<input value={manifest.tokens.radius.small} onChange={(e) => updateToken("radius", "small", e.target.value)} /></label>
            <label>Radius vừa<input value={manifest.tokens.radius.medium} onChange={(e) => updateToken("radius", "medium", e.target.value)} /></label>
            <label>Radius lớn<input value={manifest.tokens.radius.large} onChange={(e) => updateToken("radius", "large", e.target.value)} /></label>
            <label className="studio-wide">Shadow Card<input value={manifest.tokens.shadows.card} onChange={(e) => updateToken("shadows", "card", e.target.value)} /></label>
          </div>
        </>}
        {tab === "layout" && <>
          <h3>Cấu trúc trang</h3>
          <div className="studio-fields">
            <label>Header<select value={manifest.layouts.header} onChange={(e) => setManifest((m) => ({ ...m, layouts: { ...m.layouts, header: e.target.value as ThemeManifest["layouts"]["header"] } }))}><option value="standard">Standard</option><option value="centered">Centered</option><option value="minimal">Minimal</option></select></label>
            <label>Navigation<select value={manifest.layouts.navigation} onChange={(e) => setManifest((m) => ({ ...m, layouts: { ...m.layouts, navigation: e.target.value as ThemeManifest["layouts"]["navigation"] } }))}><option value="horizontal">Horizontal</option><option value="sidebar">Sidebar</option><option value="compact">Compact</option></select></label>
            <label>Footer<select value={manifest.layouts.footer} onChange={(e) => setManifest((m) => ({ ...m, layouts: { ...m.layouts, footer: e.target.value as ThemeManifest["layouts"]["footer"] } }))}><option value="columns">Columns</option><option value="standard">Standard</option><option value="minimal">Minimal</option></select></label>
          </div>
          <h3>Component styles</h3>
          <div className="studio-fields">
            <label>Button<select value={manifest.components.button} onChange={(e) => setManifest((m) => ({ ...m, components: { ...m.components, button: e.target.value as ThemeManifest["components"]["button"] } }))}><option value="solid">Solid</option><option value="outline">Outline</option><option value="soft">Soft</option></select></label>
            <label>Product Card<select value={manifest.components.productCard} onChange={(e) => setManifest((m) => ({ ...m, components: { ...m.components, productCard: e.target.value as ThemeManifest["components"]["productCard"] } }))}><option value="standard">Standard</option><option value="editorial">Editorial</option><option value="compact">Compact</option></select></label>
            <label>Form<select value={manifest.components.form} onChange={(e) => setManifest((m) => ({ ...m, components: { ...m.components, form: e.target.value as ThemeManifest["components"]["form"] } }))}><option value="outlined">Outlined</option><option value="filled">Filled</option></select></label>
            <label>Badge<select value={manifest.components.badge} onChange={(e) => setManifest((m) => ({ ...m, components: { ...m.components, badge: e.target.value as ThemeManifest["components"]["badge"] } }))}><option value="pill">Pill</option><option value="square">Square</option></select></label>
          </div>
        </>}
        {tab === "pages" && <>
          <h3>Template trang</h3>
          <p className="studio-hint">Chọn các mẫu trang mà Theme cung cấp. Tối thiểu phải có Home, Catalog và Product.</p>
          <div className="template-checks">{THEME_PAGE_TEMPLATES.map((page) => <label key={page}><input type="checkbox" checked={manifest.pageTemplates.includes(page)} onChange={(e) => setManifest((m) => ({ ...m, pageTemplates: e.target.checked ? [...m.pageTemplates, page] : m.pageTemplates.filter((item) => item !== page) }))} /><span>{page}</span></label>)}</div>
          <label className="studio-extra">Tên template mở rộng, phân cách dấu phẩy<input value={manifest.pageTemplates.filter((page) => !(THEME_PAGE_TEMPLATES as readonly string[]).includes(page)).join(", ")} onChange={(e) => setManifest((m) => ({ ...m, pageTemplates: [...THEME_PAGE_TEMPLATES.filter((page) => m.pageTemplates.includes(page)), ...e.target.value.split(",").map((item) => item.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-")).filter(Boolean)] }))} /></label>
        </>}
        {tab === "assets" && <>
          <h3>Thư viện tài nguyên</h3>
          <p className="studio-hint">Tài nguyên được tham chiếu bằng URL HTTPS. Để trống nếu Theme chưa có tài nguyên riêng.</p>
          <div className="studio-fields">
            <label className="studio-wide">Logo URL<input type="url" placeholder="https://" value={manifest.assets.logoUrl} onChange={(e) => setManifest((m) => ({ ...m, assets: { ...m.assets, logoUrl: e.target.value } }))} /></label>
            <label className="studio-wide">Banner URL<input type="url" placeholder="https://" value={manifest.assets.bannerUrl} onChange={(e) => setManifest((m) => ({ ...m, assets: { ...m.assets, bannerUrl: e.target.value } }))} /></label>
            <label className="studio-wide">Font URL<input type="url" placeholder="https://" value={manifest.assets.fontUrl} onChange={(e) => setManifest((m) => ({ ...m, assets: { ...m.assets, fontUrl: e.target.value } }))} /></label>
          </div>
          <h3>Khả năng tương thích</h3>
          <p className="studio-hint">Theme system v{manifest.compatibility.minThemeSystemVersion} · {theme.projectTypes.join(", ")}</p>
        </>}
      </div>
      <aside className="studio-preview">
        <span className="studio-preview-label">LIVE STYLE PREVIEW</span>
        <div className="preview-store" style={{ background: manifest.tokens.colors.background, color: manifest.tokens.colors.text, fontFamily: manifest.tokens.typography.fontFamily, borderRadius: manifest.tokens.radius.medium }}>
          <div className="preview-nav" style={{ borderColor: manifest.tokens.colors.muted + "33" }}><strong style={{ color: manifest.tokens.colors.primary }}>YOUR STORE</strong><span>Shop&nbsp;&nbsp; About&nbsp;&nbsp; Contact</span></div>
          <div className="preview-hero"><small style={{ color: manifest.tokens.colors.muted }}>NEW COLLECTION</small><h4 style={{ color: manifest.tokens.colors.text }}>Designed around your brand.</h4><p style={{ color: manifest.tokens.colors.muted }}>A storefront experience shaped by your visual identity.</p><button type="button" style={{ background: manifest.tokens.colors.primary, borderRadius: manifest.tokens.radius.small }}>Explore collection</button></div>
          <div className="preview-product" style={{ background: manifest.tokens.colors.surface, borderRadius: manifest.tokens.radius.medium, boxShadow: manifest.tokens.shadows.card }}><div className="preview-product-image" style={{ background: manifest.tokens.colors.secondary + "18" }} /><small style={{ color: manifest.tokens.colors.muted }}>FEATURED PRODUCT</small><strong>Everyday essential</strong><b style={{ color: manifest.tokens.colors.primary }}>$49.00</b></div>
        </div>
        <div className={validation.valid ? "validation-summary valid" : "validation-summary invalid"}><strong>{validation.valid ? "Package hợp lệ" : `${validation.errors.length} vấn đề cần sửa`}</strong>{!validation.valid && <ul>{validation.errors.map((error) => <li key={error}>{error}</li>)}</ul>}</div>
      </aside>
    </div>
    {message && <p className="studio-message" role="status">{message}</p>}
    <div className="studio-actions"><span>Schema v{manifest.schemaVersion} · {manifest.pageTemplates.length} page templates</span><button className="auth-submit" type="button" disabled={saving || !validation.valid} onClick={() => void save()}>{saving ? "Đang lưu..." : "Lưu Theme Package"}</button></div>
  </section>;
}
