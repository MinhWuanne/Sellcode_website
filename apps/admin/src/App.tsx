import { FormEvent, useEffect, useMemo, useState } from "react";
import ThemeStudio from "./ThemeStudio";
import { createDefaultThemeManifest } from "../../../packages/theme-system/src/index";

type AdminUser = { id: string; email: string; role: string };
type Feature = { id: string; code: string; name: string; description: string; category: string; price: number; version: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; dependencies: { id: string; dependencyId: string; code: string; name: string }[] };
type Bundle = { id: string; code: string; name: string; slug: string; description: string; price: number; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; features: { id: string; code: string; name: string; price: number; status: string; bundleItemId: string }[] };
type Theme = { id: string; code: string; slug: string; name: string; description: string; category: string; projectTypes: string[]; price: number; version: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; previewImage: string | null; manifest: Record<string, unknown> };
type Catalog = { features: Feature[]; bundles: Bundle[]; themes: Theme[] };
type Section = "overview" | "features" | "bundles" | "themes";
const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
const roleNames: Record<string, string> = { SUPER_ADMIN: "Super Admin", PRODUCT_MANAGER: "Product Manager", PRICING_MANAGER: "Pricing Manager", ORDER_MANAGER: "Order Manager", SUPPORT: "Support", DEVELOPER: "Developer" };
const nav: { id: Section; label: string; hint: string }[] = [
  { id: "overview", label: "Tổng quan", hint: "Tình hình catalog" },
  { id: "features", label: "Feature Manager", hint: "Kho chức năng" },
  { id: "bundles", label: "Bundle Manager", hint: "Các gói tính năng" },
  { id: "themes", label: "Theme Manager", hint: "Kho giao diện" }
];

export default function App() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [catalog, setCatalog] = useState<Catalog>({ features: [], bundles: [], themes: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [section, setSection] = useState<Section>("overview");
  const [query, setQuery] = useState("");
  const [featureForm, setFeatureForm] = useState({ code: "", slug: "", name: "", category: "", description: "", version: "1.0.0" });
  const [featureSaving, setFeatureSaving] = useState(false);
  const [featureMessage, setFeatureMessage] = useState("");
  const [dependencyTargets, setDependencyTargets] = useState<Record<string, string>>({});
  const [dependencyBusy, setDependencyBusy] = useState<string | null>(null);
  const [bundleForm, setBundleForm] = useState({ code: "", slug: "", name: "", description: "" });
  const [bundleFeatureSelections, setBundleFeatureSelections] = useState<Record<string, string[]>>({});
  const [bundleSaving, setBundleSaving] = useState(false);
  const [bundleMessage, setBundleMessage] = useState("");
  const [themeForm, setThemeForm] = useState({ code: "", slug: "", name: "", category: "", projectTypes: "ecommerce", description: "", previewImage: "" });
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeMessage, setThemeMessage] = useState("");
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);

  async function loadMe() {
    setAuthLoading(true);
    try {
      const response = await fetch("/api/admin/auth/me", { credentials: "same-origin" });
      if (!response.ok) { setUser(null); return; }
      const result = await response.json() as { data: AdminUser };
      setUser(result.data);
    } catch { setUser(null); }
    finally { setAuthLoading(false); }
  }

  async function loadCatalog(signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const [response, adminFeaturesResponse, adminBundlesResponse, adminThemesResponse] = await Promise.all([
        fetch("/api/catalog", { signal, credentials: "same-origin" }),
        fetch("/api/admin/catalog/features", { signal, credentials: "same-origin" }),
        fetch("/api/admin/catalog/bundles", { signal, credentials: "same-origin" }),
        fetch("/api/admin/catalog/themes", { signal, credentials: "same-origin" })
      ]);
      if ([response, adminFeaturesResponse, adminBundlesResponse, adminThemesResponse].some((item) => item.status === 401)) { setUser(null); return; }
      if (!response.ok) throw new Error(`Catalog API trả về HTTP ${response.status}`);
      if (!adminFeaturesResponse.ok) throw new Error(`Admin Feature API trả về HTTP ${adminFeaturesResponse.status}`);
      if (!adminBundlesResponse.ok) throw new Error(`Admin Bundle API trả về HTTP ${adminBundlesResponse.status}`);
      if (!adminThemesResponse.ok) throw new Error(`Admin Theme API trả về HTTP ${adminThemesResponse.status}`);
      const result = await response.json() as { data: Catalog };
      const adminFeatures = await adminFeaturesResponse.json() as { data: Feature[] };
      const adminBundles = await adminBundlesResponse.json() as { data: Bundle[] };
      const adminThemes = await adminThemesResponse.json() as { data: Theme[] };
      setCatalog({ ...result.data, features: adminFeatures.data, bundles: adminBundles.data, themes: adminThemes.data });
      setBundleFeatureSelections(Object.fromEntries(adminBundles.data.map((bundle) => [bundle.id, bundle.features.map((feature) => feature.id)])));
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setError(reason instanceof Error ? reason.message : "Không thể tải dữ liệu catalog.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadMe(); }, []);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    void loadCatalog(controller.signal);
    return () => controller.abort();
  }, [user?.id]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setAuthError("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json() as { data?: AdminUser; error?: { message?: string } };
      if (!response.ok || !result.data) throw new Error(result.error?.message ?? "Không thể đăng nhập.");
      setUser(result.data);
      setPassword("");
    } catch (reason) {
      setAuthError(reason instanceof Error ? reason.message : "Đăng nhập thất bại.");
    } finally { setBusy(false); }
  }

  async function createFeature(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeatureSaving(true);
    setFeatureMessage("");
    try {
      const response = await fetch("/api/admin/catalog/features", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify(featureForm)
      });
      const result = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể tạo Feature.");
      setFeatureForm({ code: "", slug: "", name: "", category: "", description: "", version: "1.0.0" });
      setFeatureMessage("Đã tạo Feature ở trạng thái DRAFT.");
      await loadCatalog();
    } catch (reason) {
      setFeatureMessage(reason instanceof Error ? reason.message : "Tạo Feature thất bại.");
    } finally { setFeatureSaving(false); }
  }

  async function changeFeatureStatus(id: string, status: "PUBLISHED" | "ARCHIVED" | "DRAFT") {
    const response = await fetch(`/api/admin/catalog/features/${id}/status`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ status })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setFeatureMessage(result.error?.message ?? "Không thể cập nhật trạng thái.");
      return;
    }
    await loadCatalog();
  }

  async function changeFeaturePrice(id: string, currentPrice: number) {
    const raw = window.prompt("Nhập giá mới (VND):", String(currentPrice));
    if (raw === null) return;
    const price = Number(raw);
    if (!Number.isSafeInteger(price) || price < 0) { setFeatureMessage("Giá phải là số nguyên không âm."); return; }
    const response = await fetch(`/api/admin/catalog/features/${id}/price`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ price })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setFeatureMessage(result.error?.message ?? "Không thể cập nhật giá.");
      return;
    }
    await loadCatalog();
  }

  async function addDependency(featureId: string) {
    const requiredFeatureId = dependencyTargets[featureId];
    if (!requiredFeatureId) { setFeatureMessage("Hãy chọn Feature bắt buộc."); return; }
    setDependencyBusy(featureId);
    setFeatureMessage("");
    try {
      const response = await fetch(`/api/admin/catalog/features/${featureId}/dependencies`, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({ requiredFeatureId })
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể thêm dependency.");
      setDependencyTargets((current) => ({ ...current, [featureId]: "" }));
      setFeatureMessage("Đã thêm quan hệ phụ thuộc.");
      await loadCatalog();
    } catch (reason) {
      setFeatureMessage(reason instanceof Error ? reason.message : "Thêm dependency thất bại.");
    } finally { setDependencyBusy(null); }
  }

  async function removeDependency(featureId: string, dependencyId: string) {
    if (!window.confirm("Gỡ quan hệ phụ thuộc này?")) return;
    setDependencyBusy(featureId);
    setFeatureMessage("");
    try {
      const response = await fetch(`/api/admin/catalog/features/${featureId}/dependencies/${dependencyId}`, {
        method: "DELETE", credentials: "same-origin", headers: { "X-CSRF-Protection": "1" }
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể gỡ dependency.");
      setFeatureMessage("Đã gỡ quan hệ phụ thuộc.");
      await loadCatalog();
    } catch (reason) {
      setFeatureMessage(reason instanceof Error ? reason.message : "Gỡ dependency thất bại.");
    } finally { setDependencyBusy(null); }
  }

  async function createBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBundleSaving(true);
    setBundleMessage("");
    try {
      const response = await fetch("/api/admin/catalog/bundles", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({ ...bundleForm, featureIds: [] })
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể tạo Bundle.");
      setBundleForm({ code: "", slug: "", name: "", description: "" });
      setBundleMessage("Đã tạo Bundle ở trạng thái DRAFT. Hãy thêm Feature vào gói.");
      await loadCatalog();
    } catch (reason) {
      setBundleMessage(reason instanceof Error ? reason.message : "Tạo Bundle thất bại.");
    } finally { setBundleSaving(false); }
  }

  async function saveBundleItems(bundleId: string) {
    setBundleSaving(true);
    setBundleMessage("");
    try {
      const response = await fetch(`/api/admin/catalog/bundles/${bundleId}/items`, {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({ featureIds: bundleFeatureSelections[bundleId] ?? [] })
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể cập nhật thành phần Bundle.");
      setBundleMessage("Đã cập nhật các Feature trong Bundle.");
      await loadCatalog();
    } catch (reason) {
      setBundleMessage(reason instanceof Error ? reason.message : "Cập nhật Bundle thất bại.");
    } finally { setBundleSaving(false); }
  }

  async function changeBundlePrice(id: string, currentPrice: number) {
    const raw = window.prompt("Nhập giá Bundle mới (VND):", String(currentPrice));
    if (raw === null) return;
    const price = Number(raw);
    if (!Number.isSafeInteger(price) || price < 0) { setBundleMessage("Giá phải là số nguyên không âm."); return; }
    const response = await fetch(`/api/admin/catalog/bundles/${id}/price`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ price })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setBundleMessage(result.error?.message ?? "Không thể cập nhật giá Bundle.");
      return;
    }
    await loadCatalog();
  }

  async function changeBundleStatus(id: string, status: "PUBLISHED" | "ARCHIVED" | "DRAFT") {
    const response = await fetch(`/api/admin/catalog/bundles/${id}/status`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ status })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setBundleMessage(result.error?.message ?? "Không thể cập nhật trạng thái Bundle.");
      return;
    }
    await loadCatalog();
  }

  async function createTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setThemeSaving(true);
    setThemeMessage("");
    try {
      const response = await fetch("/api/admin/catalog/themes", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
        body: JSON.stringify({
          ...themeForm,
          projectTypes: themeForm.projectTypes.split(",").map((item) => item.trim()).filter(Boolean),
          previewImage: themeForm.previewImage.trim() || null,
          manifest: createDefaultThemeManifest(themeForm.projectTypes.split(",").map((item) => item.trim()).filter(Boolean))
        })
      });
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      if (!response.ok) throw new Error(result.error?.message ?? "Không thể tạo Theme.");
      setThemeForm({ code: "", slug: "", name: "", category: "", projectTypes: "ecommerce", description: "", previewImage: "" });
      setThemeMessage("Đã tạo Theme ở trạng thái DRAFT.");
      await loadCatalog();
    } catch (reason) {
      setThemeMessage(reason instanceof Error ? reason.message : "Tạo Theme thất bại.");
    } finally { setThemeSaving(false); }
  }

  async function changeThemePrice(id: string, currentPrice: number) {
    const raw = window.prompt("Nhập giá Theme mới (VND):", String(currentPrice));
    if (raw === null) return;
    const price = Number(raw);
    if (!Number.isSafeInteger(price) || price < 0) { setThemeMessage("Giá phải là số nguyên không âm."); return; }
    const response = await fetch(`/api/admin/catalog/themes/${id}/price`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ price })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setThemeMessage(result.error?.message ?? "Không thể cập nhật giá Theme.");
      return;
    }
    await loadCatalog();
  }

  async function changeThemeStatus(id: string, status: "PUBLISHED" | "ARCHIVED" | "DRAFT") {
    const response = await fetch(`/api/admin/catalog/themes/${id}/status`, {
      method: "PATCH", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" }, body: JSON.stringify({ status })
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as { error?: { message?: string } };
      setThemeMessage(result.error?.message ?? "Không thể cập nhật trạng thái Theme.");
      return;
    }
    await loadCatalog();
  }

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/admin/auth/logout", {
        method: "POST", credentials: "same-origin",
        headers: { "X-CSRF-Protection": "1" }
      });
    } finally {
      setUser(null);
      setCatalog({ features: [], bundles: [], themes: [] });
      setBusy(false);
    }
  }

  const filteredFeatures = useMemo(() => catalog.features.filter((item) => [item.name, item.code, item.category].join(" ").toLowerCase().includes(query.toLowerCase())), [catalog.features, query]);
  const filteredBundles = useMemo(() => catalog.bundles.filter((item) => [item.name, item.code].join(" ").toLowerCase().includes(query.toLowerCase())), [catalog.bundles, query]);
  const filteredThemes = useMemo(() => catalog.themes.filter((item) => [item.name, item.code, item.category, ...item.projectTypes].join(" ").toLowerCase().includes(query.toLowerCase())), [catalog.themes, query]);

  if (authLoading) return <main className="auth-screen"><div className="auth-card"><p className="eyebrow">SELLCODE CONTROL CENTER</p><h1>Đang xác thực phiên...</h1></div></main>;
  if (!user) return <main className="auth-screen"><form className="auth-card" onSubmit={login}>
    <a className="admin-brand auth-brand" href="/">sellcode<span>.</span><small>CONTROL CENTER</small></a>
    <p className="eyebrow">SECURE ADMIN ACCESS</p><h1>Đăng nhập quản trị</h1>
    <p className="auth-description">Sử dụng tài khoản quản trị được cấp. Hệ thống không hỗ trợ tự đăng ký Admin.</p>
    <label>Email quản trị<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
    <label>Mật khẩu<input type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    {authError && <p className="auth-error" role="alert">{authError}</p>}
    <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Đang xác thực..." : "Đăng nhập"}</button>
  </form></main>;

  return <main className="admin-shell">
    <aside className="sidebar">
      <a className="admin-brand" href="/">sellcode<span>.</span><small>CONTROL CENTER</small></a>
      <p className="nav-label">WORKSPACE</p>
      {nav.map((item) => <button key={item.id} className={section === item.id ? "nav-active" : "nav-item"} onClick={() => { setSection(item.id); setQuery(""); }}>{item.label}</button>)}
      <p className="nav-label">PLATFORM</p>
      <div className="nav-disabled">Orders & Licenses <small>Chưa triển khai</small></div>
      <div className="nav-disabled">Users & Projects <small>Chưa triển khai</small></div>
      <div className="sidebar-foot">Authenticated session<br /><span>{roleNames[user.role] ?? user.role}</span></div>
    </aside>
    <section className="admin-main">
      <header className="admin-top"><div><span className="crumb">SELLCODE STUDIO /</span> {section.toUpperCase()}</div><div className="top-actions"><span className="env">{roleNames[user.role] ?? user.role}</span><button className="refresh" onClick={() => void loadCatalog()}>↻ Làm mới</button><button className="refresh" disabled={busy} onClick={() => void logout()}>Đăng xuất</button></div></header>
      <div className="admin-content">
        <p className="eyebrow">CONTROL CENTER / CATALOG</p>
        <h1>{section === "overview" ? "Quản trị nền tảng" : nav.find((item) => item.id === section)?.label}</h1>
        <p className="sub">{section === "overview" ? "Theo dõi dữ liệu catalog đang được Marketplace sử dụng." : nav.find((item) => item.id === section)?.hint}</p>
        <div className="notice"><strong>Quản trị có kiểm soát quyền</strong><span>Thao tác ghi được kiểm tra tại API theo vai trò. Feature mới ở trạng thái DRAFT cho đến khi Super Admin công bố.</span></div>
        {error && <div className="error-panel"><strong>Không thể tải catalog</strong><p>{error}</p><button onClick={() => void loadCatalog()}>Thử lại</button></div>}
        {loading && <p className="loading-line">Đang đồng bộ dữ liệu từ Catalog API...</p>}
        {!loading && !error && section === "overview" && <>
          <div className="stat-grid">
            <article className="stat-card"><span>FEATURES</span><strong>{catalog.features.length}</strong><small>Chức năng đã công bố</small></article>
            <article className="stat-card"><span>BUNDLES</span><strong>{catalog.bundles.length}</strong><small>Gói tính năng</small></article>
            <article className="stat-card"><span>THEMES</span><strong>{catalog.themes.length}</strong><small>Giao diện đã công bố</small></article>
            <article className="stat-card"><span>FEATURE VALUE</span><strong>{money(catalog.features.reduce((sum, item) => sum + item.price, 0))}</strong><small>Tổng giá mua lẻ các Feature</small></article>
          </div>
          <div className="content-heading"><div><h2>Catalog mới nhất</h2><p>Dữ liệu được đọc trực tiếp từ API.</p></div><button className="text-button" onClick={() => setSection("features")}>Quản lý Features →</button></div>
          <div className="overview-columns">
            <section className="data-panel"><h3>Chức năng</h3>{catalog.features.slice(0, 5).map((item) => <div className="mini-row" key={item.id}><span>{item.name}<small>{item.code}</small></span><strong>{money(item.price)}</strong></div>)}</section>
            <section className="data-panel"><h3>Gói tính năng</h3>{catalog.bundles.map((item) => <div className="mini-row" key={item.id}><span>{item.name}<small>{item.features.length} chức năng</small></span><strong>{money(item.price)}</strong></div>)}</section>
          </div>
        </>}
        {!loading && !error && section !== "overview" && <>
          <div className="table-toolbar"><div><strong>{section === "features" ? filteredFeatures.length : section === "bundles" ? filteredBundles.length : filteredThemes.length}</strong><span> bản ghi</span></div><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo tên, mã hoặc danh mục..." /></div>
          {section === "features" && <>
            {(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <form className="data-panel" onSubmit={createFeature}>
              <h3>Tạo Feature mới</h3>
              <div className="table-toolbar">
                <input required maxLength={64} placeholder="Mã: PRODUCT_CATALOG" value={featureForm.code} onChange={(e) => setFeatureForm({ ...featureForm, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "_") })} />
                <input required maxLength={96} placeholder="slug: product-catalog" value={featureForm.slug} onChange={(e) => setFeatureForm({ ...featureForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
                <input required maxLength={120} placeholder="Tên Feature" value={featureForm.name} onChange={(e) => setFeatureForm({ ...featureForm, name: e.target.value })} />
                <input required maxLength={64} placeholder="Danh mục" value={featureForm.category} onChange={(e) => setFeatureForm({ ...featureForm, category: e.target.value })} />
                <input maxLength={32} placeholder="Phiên bản" value={featureForm.version} onChange={(e) => setFeatureForm({ ...featureForm, version: e.target.value })} />
              </div>
              <textarea maxLength={2000} placeholder="Mô tả Feature" value={featureForm.description} onChange={(e) => setFeatureForm({ ...featureForm, description: e.target.value })} />
              <button className="auth-submit" type="submit" disabled={featureSaving}>{featureSaving ? "Đang lưu..." : "Tạo Feature (DRAFT)"}</button>
            </form>}
            {featureMessage && <p className="auth-description" role="status">{featureMessage}</p>}
            <div className="table-wrap"><table><thead><tr><th>Chức năng</th><th>Danh mục</th><th>Giá</th><th>Phụ thuộc</th><th>Phiên bản</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{filteredFeatures.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><small>{item.code}</small></td><td>{item.category}</td><td>{money(item.price)}</td><td><div className="dependency-list">{item.dependencies.length ? item.dependencies.map((dependency) => <div className="dependency-chip" key={dependency.dependencyId}><span>{dependency.name}<small>{dependency.code}</small></span>{(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <button className="dependency-remove" disabled={dependencyBusy === item.id} title="Gỡ dependency" onClick={() => void removeDependency(item.id, dependency.dependencyId)}>×</button>}</div>) : <span>—</span>}</div>
              {(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <div className="dependency-add"><select aria-label={`Chọn dependency cho ${item.name}`} value={dependencyTargets[item.id] ?? ""} onChange={(e) => setDependencyTargets((current) => ({ ...current, [item.id]: e.target.value }))}><option value="">+ Chọn Feature bắt buộc</option>{catalog.features.filter((candidate) => candidate.id !== item.id && !item.dependencies.some((dependency) => dependency.id === candidate.id)).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} ({candidate.code})</option>)}</select><button className="text-button" disabled={!dependencyTargets[item.id] || dependencyBusy === item.id} onClick={() => void addDependency(item.id)}>Thêm</button></div>}
            </td><td>{item.version}</td><td>{item.status}</td><td>
              {(user.role === "SUPER_ADMIN" || user.role === "PRICING_MANAGER") && <button className="text-button" onClick={() => void changeFeaturePrice(item.id, item.price)}>Sửa giá</button>}
              {user.role === "SUPER_ADMIN" && item.status !== "PUBLISHED" && <button className="text-button" onClick={() => void changeFeatureStatus(item.id, "PUBLISHED")}>Công bố</button>}
              {user.role === "SUPER_ADMIN" && item.status !== "ARCHIVED" && <button className="text-button" onClick={() => void changeFeatureStatus(item.id, "ARCHIVED")}>Lưu trữ</button>}
            </td></tr>)}</tbody></table>{filteredFeatures.length === 0 && <p className="empty">Không tìm thấy chức năng phù hợp.</p>}</div>
          </>}
          {section === "bundles" && <>
            {(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <form className="data-panel bundle-create" onSubmit={createBundle}>
              <h3>Tạo Bundle mới</h3>
              <div className="table-toolbar"><input required maxLength={64} placeholder="Mã: STARTER_COMMERCE" value={bundleForm.code} onChange={(e) => setBundleForm({ ...bundleForm, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "_") })} /><input required maxLength={96} placeholder="slug: starter-commerce" value={bundleForm.slug} onChange={(e) => setBundleForm({ ...bundleForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} /><input required maxLength={120} placeholder="Tên Bundle" value={bundleForm.name} onChange={(e) => setBundleForm({ ...bundleForm, name: e.target.value })} /></div>
              <textarea maxLength={2000} placeholder="Mô tả Bundle" value={bundleForm.description} onChange={(e) => setBundleForm({ ...bundleForm, description: e.target.value })} />
              <button className="auth-submit" type="submit" disabled={bundleSaving}>{bundleSaving ? "Đang lưu..." : "Tạo Bundle (DRAFT)"}</button>
            </form>}
            {bundleMessage && <p className="auth-description" role="status">{bundleMessage}</p>}
            <div className="table-wrap"><table><thead><tr><th>Bundle</th><th>Giá</th><th>Thành phần Feature</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{filteredBundles.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><small>{item.code}</small><small>{item.slug}</small></td><td>{money(item.price)}{(user.role === "SUPER_ADMIN" || user.role === "PRICING_MANAGER") && <button className="text-button" onClick={() => void changeBundlePrice(item.id, item.price)}>Sửa giá</button>}</td><td>
              {(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") ? <><select className="bundle-feature-select" multiple value={bundleFeatureSelections[item.id] ?? item.features.map((feature) => feature.id)} onChange={(e) => setBundleFeatureSelections((current) => ({ ...current, [item.id]: Array.from(e.target.selectedOptions, (option) => option.value) }))}>{catalog.features.filter((feature) => feature.status !== "ARCHIVED").map((feature) => <option key={feature.id} value={feature.id}>{feature.name} ({feature.code})</option>)}</select><small>Giữ Ctrl để chọn nhiều Feature</small><button className="text-button" disabled={bundleSaving} onClick={() => void saveBundleItems(item.id)}>Lưu thành phần</button></> : item.features.map((feature) => feature.name).join(", ")}
            </td><td>{item.status}</td><td>{user.role === "SUPER_ADMIN" && item.status !== "PUBLISHED" && <button className="text-button" onClick={() => void changeBundleStatus(item.id, "PUBLISHED")}>Công bố</button>}{user.role === "SUPER_ADMIN" && item.status !== "ARCHIVED" && <button className="text-button" onClick={() => void changeBundleStatus(item.id, "ARCHIVED")}>Lưu trữ</button>}</td></tr>)}</tbody></table>{filteredBundles.length === 0 && <p className="empty">Không tìm thấy Bundle phù hợp.</p>}</div>
          </>}
          {section === "themes" && <>
            {(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <form className="data-panel theme-create" onSubmit={createTheme}>
              <h3>Tạo Theme Package</h3>
              <div className="table-toolbar"><input required maxLength={64} placeholder="Mã: MINIMAL_STORE" value={themeForm.code} onChange={(e) => setThemeForm({ ...themeForm, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "_") })} /><input required maxLength={96} placeholder="slug: minimal-store" value={themeForm.slug} onChange={(e) => setThemeForm({ ...themeForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} /><input required maxLength={120} placeholder="Tên Theme" value={themeForm.name} onChange={(e) => setThemeForm({ ...themeForm, name: e.target.value })} /><input required maxLength={64} placeholder="Danh mục: ecommerce" value={themeForm.category} onChange={(e) => setThemeForm({ ...themeForm, category: e.target.value })} /><input required maxLength={500} placeholder="Loại dự án, phân cách bằng dấu phẩy" value={themeForm.projectTypes} onChange={(e) => setThemeForm({ ...themeForm, projectTypes: e.target.value })} /><input maxLength={2048} placeholder="Preview image HTTPS (không bắt buộc)" value={themeForm.previewImage} onChange={(e) => setThemeForm({ ...themeForm, previewImage: e.target.value })} /></div>
              <textarea maxLength={2000} placeholder="Mô tả Theme" value={themeForm.description} onChange={(e) => setThemeForm({ ...themeForm, description: e.target.value })} />
              <button className="auth-submit" type="submit" disabled={themeSaving}>{themeSaving ? "Đang lưu..." : "Tạo Theme (DRAFT)"}</button>
            </form>}
            {themeMessage && <p className="auth-description" role="status">{themeMessage}</p>}
            <div className="table-wrap"><table><thead><tr><th>Theme</th><th>Danh mục</th><th>Loại dự án</th><th>Giá</th><th>Phiên bản</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{filteredThemes.map((item) => <tr key={item.id}><td><strong>{item.name}</strong><small>{item.code}</small><small>{item.slug}</small></td><td>{item.category}</td><td>{item.projectTypes.join(", ")}</td><td>{money(item.price)}{(user.role === "SUPER_ADMIN" || user.role === "PRICING_MANAGER") && <button className="text-button" onClick={() => void changeThemePrice(item.id, item.price)}>Sửa giá</button>}</td><td>{item.version}</td><td>{item.status}</td><td>{user.role === "SUPER_ADMIN" && item.status !== "PUBLISHED" && <button className="text-button" onClick={() => void changeThemeStatus(item.id, "PUBLISHED")}>Công bố</button>}{(user.role === "SUPER_ADMIN" || user.role === "PRODUCT_MANAGER") && <button className="text-button" onClick={() => setSelectedThemeId(item.id)}>Mở Studio</button>}{user.role === "SUPER_ADMIN" && item.status !== "ARCHIVED" && <button className="text-button" onClick={() => void changeThemeStatus(item.id, "ARCHIVED")}>Lưu trữ</button>}</td></tr>)}</tbody></table>{filteredThemes.length === 0 && <p className="empty">Không tìm thấy Theme phù hợp.</p>}</div>
            {selectedThemeId && catalog.themes.find((item) => item.id === selectedThemeId) && <ThemeStudio theme={catalog.themes.find((item) => item.id === selectedThemeId)!} onClose={() => setSelectedThemeId(null)} onSaved={loadCatalog} />}
          </>}
        </>}
      </div>
    </section>
  </main>;
}
