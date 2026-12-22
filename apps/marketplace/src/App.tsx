import { useEffect, useMemo, useState } from "react";
import { resolveDependencies } from "@sellcode/dependency-engine";
import { calculatePrice } from "@sellcode/pricing-engine";
import ThemePreview from "./ThemePreview";

type ApiFeature = {
  id: string; code: string; name: string; description: string | null;
  category: string; price: number; dependencies: { id: string; code: string; name: string }[];
};
type ApiBundle = {
  id: string; code: string; name: string; description: string | null;
  price: number; features: { id: string; code: string; name: string }[];
};
type ApiTheme = {
  id: string; code: string; name: string; description: string | null;
  category: string; projectTypes: string[]; previewImage: string | null; manifest: unknown; price: number;
};
type CatalogResponse = { data: { features: ApiFeature[]; bundles: ApiBundle[]; themes: ApiTheme[] } };

const money = (value: number) => new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "VND", maximumFractionDigits: 0
}).format(value);

const categoryNames: Record<string, string> = {
  commerce: "Bán hàng", operations: "Vận hành", marketing: "Tăng trưởng",
  customer: "Chăm sóc khách hàng", analytics: "Phân tích"
};

export default function App() {
  const [catalog, setCatalog] = useState<CatalogResponse["data"]>({ features: [], bundles: [], themes: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [projectType, setProjectType] = useState("fashion");
  const [selectedTheme, setSelectedTheme] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Không thể tải catalog (HTTP ${response.status}).`);
        return response.json() as Promise<CatalogResponse>;
      })
      .then((result) => {
        setCatalog(result.data);
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Không thể kết nối Catalog API.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const engineFeatures = useMemo(() => catalog.features.map((feature) => ({
    id: feature.code,
    requires: feature.dependencies.map((dependency) => dependency.code)
  })), [catalog.features]);

  const resolution = useMemo(
    () => resolveDependencies(engineFeatures, selectedIds),
    [engineFeatures, selectedIds]
  );
  const engineBundles = useMemo(() => catalog.bundles.map((bundle) => ({
    id: bundle.code, price: bundle.price, includes: bundle.features.map((feature) => feature.code)
  })), [catalog.bundles]);
  const pricing = useMemo(() => calculatePrice(
    resolution.features.map((feature) => feature.id),
    [],
    catalog.features.map((feature) => ({ id: feature.code, price: feature.price })),
    engineBundles
  ), [resolution, catalog.features, engineBundles]);

  const selectedCount = resolution.features.length;
  const groups = [...new Set(catalog.features.map((feature) => feature.category))];
  const themes = catalog.themes.filter((theme) =>
    theme.projectTypes.length === 0 || theme.projectTypes.includes(projectType) || theme.projectTypes.includes("ecommerce")
  );

  function toggleFeature(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="/">sellcode<span>.</span></a>
        <nav aria-label="Điều hướng chính">
          <a href="#builder">Studio Builder</a>
          <a href="#themes">Kho giao diện</a>
          <a href="#process">Cách hoạt động</a>
        </nav>
        <a className="login" href="#account">Đăng nhập</a>
      </header>

      <section className="hero">
        <p className="eyebrow">SOURCE CODE • THEME • CUSTOMIZATION</p>
        <h1>Đồ án của bạn.<br /><span>Cấu hình theo cách của bạn.</span></h1>
        <p className="intro">Chọn đúng chức năng, giao diện và dịch vụ cần thiết. Sellcode Studio giúp bạn ghép thành một bộ source phù hợp thay vì phải mua nguyên gói không cần thiết.</p>
        <a className="primary" href="#builder">Bắt đầu cấu hình <span aria-hidden="true">→</span></a>
        <div className="hero-note"><span className="status-dot" /> Feature và Theme được quản lý độc lập</div>
      </section>

      <section className="builder" id="builder">
        <div className="builder-intro">
          <p className="eyebrow">YOUR PROJECT WORKSPACE</p>
          <h2>Cấu hình bộ source</h2>
          <p>Chọn loại dự án, sau đó bật các chức năng bạn cần. Module bắt buộc sẽ tự sáng theo quan hệ phụ thuộc từ database.</p>
          <label className="field-label" htmlFor="project-type">Loại dự án</label>
          <select id="project-type" className="project-select" value={projectType} onChange={(event) => setProjectType(event.target.value)}>
            <option value="fashion">Website thời trang</option>
            <option value="flower">Website cửa hàng hoa</option>
            <option value="electronics">Website điện tử</option>
            <option value="cosmetics">Website mỹ phẩm</option>
            <option value="furniture">Website nội thất</option>
            <option value="portfolio">Portfolio / giới thiệu</option>
          </select>
          <div className="lamp-legend">
            <span><i className="legend-lamp selected" /> Đã chọn</span>
            <span><i className="legend-lamp required" /> Bắt buộc</span>
            <span><i className="legend-lamp" /> Chưa bật</span>
          </div>
        </div>

        <div className="feature-workspace">
          <div className="feature-toolbar">
            <span>FEATURE SELECTOR · LIVE CATALOG</span>
            <strong>{selectedCount} module đang bật</strong>
          </div>
          {loading && <p className="catalog-state">Đang tải kho chức năng từ hệ thống...</p>}
          {!loading && loadError && <div className="catalog-error"><strong>Không tải được catalog</strong><p>{loadError}</p><button type="button" onClick={() => window.location.reload()}>Thử tải lại</button></div>}
          {!loading && !loadError && catalog.features.length === 0 && <p className="catalog-state">Chưa có chức năng được công bố.</p>}
          {!loading && !loadError && groups.map((group) => (
            <section className="feature-group" key={group}>
              <h3>{categoryNames[group] ?? group}</h3>
              <div className="feature-grid">
                {catalog.features.filter((feature) => feature.category === group).map((feature) => {
                  const state = resolution.features.find((item) => item.id === feature.code);
                  const status = state?.status ?? "off";
                  return (
                    <button
                      className={`feature-card ${status}`}
                      key={feature.code}
                      type="button"
                      aria-pressed={selectedIds.includes(feature.code)}
                      onClick={() => toggleFeature(feature.code)}
                    >
                      <span className="feature-card-top">
                        <i className={`feature-lamp ${status}`} />
                        <small>{status === "selected" ? "ĐÃ CHỌN" : status === "required" ? "BẮT BUỘC" : "CHƯA BẬT"}</small>
                      </span>
                      <strong>{feature.name}</strong>
                      <span className="feature-description">{feature.description}</span>
                      <span className="feature-price">{feature.price === 0 ? "Miễn phí" : money(feature.price)}</span>
                      {feature.dependencies.length > 0 && <span className="feature-dependency">Cần: {feature.dependencies.map((item) => item.name).join(", ")}</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          {resolution.errors.length > 0 && <p className="catalog-error">{resolution.errors.join(" · ")}</p>}
          <p className="engine-note">Dữ liệu và giá hiển thị được tải trực tiếp từ Catalog API. Các đèn phụ thuộc được tính bởi Dependency Engine.</p>
        </div>
      </section>

      <section className="quote-section">
        <div>
          <p className="eyebrow">LIVE ESTIMATE</p>
          <h2>Báo giá cấu hình</h2>
          <p>Hệ thống tính theo dependency closure, bỏ qua module đã sở hữu và tìm tổ hợp bundle có tổng chi phí thấp nhất.</p>
          <div className="quote-stats">
            <div><strong>{selectedCount}</strong><span>Module được bật</span></div>
            <div><strong>{pricing.selectedBundles.length}</strong><span>Bundle áp dụng</span></div>
          </div>
        </div>
        <aside className="quote-card">
          <div className="quote-card-heading"><span>TẠM TÍNH</span><small>CATALOG · VND</small></div>
          <strong className="quote-total">{money(pricing.total)}</strong>
          {pricing.savings > 0 && <p className="saving">Tiết kiệm {money(pricing.savings)} nhờ bundle</p>}
          <div className="quote-divider" />
          <div className="quote-line"><span>Module cần mua</span><strong>{pricing.selectedItems.length}</strong></div>
          {pricing.selectedBundles.map((id) => {
            const bundle = catalog.bundles.find((item) => item.code === id);
            return bundle ? <div className="quote-line" key={id}><span>{bundle.name}</span><strong>{money(bundle.price)}</strong></div> : null;
          })}
          <div className="quote-line"><span>Module miễn phí / phụ thuộc</span><strong>{resolution.features.filter((item) => catalog.features.find((feature) => feature.code === item.id)?.price === 0).length}</strong></div>
          <button className="checkout-button" type="button" disabled={selectedCount === 0 || loading || Boolean(loadError)}>Tiếp tục cấu hình <span>→</span></button>
          <p className="quote-disclaimer">Báo giá lấy từ dữ liệu Catalog hiện tại. Chưa có thanh toán hoặc ghi nhận quyền sở hữu.</p>
        </aside>
      </section>

      <section className="themes-section" id="themes">
        <div><p className="eyebrow">INDEPENDENT THEME LIBRARY</p><h2>Chọn giao diện</h2><p>Theme độc lập với Feature. Bạn có thể đổi giao diện mà không làm thay đổi logic nghiệp vụ.</p></div>
        {loading ? <p className="catalog-state">Đang tải giao diện...</p> : themes.length === 0 ? <p className="catalog-state">Chưa có Theme phù hợp với loại dự án này.</p> : (
          <div className="theme-grid">
            {themes.map((theme) => (
              <button className={`theme-card ${selectedTheme === theme.code ? "active" : ""}`} key={theme.code} type="button" onClick={() => setSelectedTheme(theme.code)} aria-pressed={selectedTheme === theme.code}>
                {theme.previewImage ? <img src={theme.previewImage} alt={`Xem trước ${theme.name}`} /> : <div className="theme-preview"><span>{theme.category.toUpperCase()}</span><strong>{theme.name}</strong></div>}
                <span className="theme-card-info"><strong>{theme.name}</strong><b>{theme.price === 0 ? "Miễn phí" : money(theme.price)}</b></span>
                <small>{theme.description}</small>
                {selectedTheme === theme.code && <em>ĐÃ CHỌN</em>}
              </button>
            ))}
          </div>
        )}
        {selectedTheme && themes.find((theme) => theme.code === selectedTheme) && (() => {
          const theme = themes.find((item) => item.code === selectedTheme)!;
          return <ThemePreview name={theme.name} description={theme.description} projectTypes={theme.projectTypes} manifest={theme.manifest} />;
        })()}
      </section>

      <section className="process" id="process">
        <p className="eyebrow">FOUR SIMPLE STEPS</p>
        <h2>Từ ý tưởng đến bộ source hoàn chỉnh</h2>
        <div className="steps">
          {[
            ["01", "Chọn loại dự án", "Bắt đầu từ lĩnh vực và mô hình website bạn muốn xây dựng."],
            ["02", "Chọn chức năng", "Bật/tắt module; hệ thống tự phân giải các chức năng phụ thuộc."],
            ["03", "Chọn giao diện", "Chọn Theme độc lập với logic nghiệp vụ và có thể thay đổi sau."],
            ["04", "Nhận báo giá", "Tối ưu bundle, trừ quyền sở hữu đã có và xem chi phí minh bạch."]
          ].map(([number, title, detail]) => (
            <article className="step" key={number}><span>{number}</span><h3>{title}</h3><p>{detail}</p></article>
          ))}
        </div>
      </section>
      <footer>© {new Date().getFullYear()} Sellcode Studio <span>Build what you need.</span></footer>
    </main>
  );
}
