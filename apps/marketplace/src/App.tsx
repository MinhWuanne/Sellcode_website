import { useMemo, useState } from "react";
import { resolveDependencies } from "@sellcode/dependency-engine";
import { calculatePrice } from "@sellcode/pricing-engine";

const features = [
  { id: "catalog", name: "Danh mục & sản phẩm", group: "Nền tảng", description: "Quản lý danh mục, sản phẩm và trang chi tiết.", price: 0, requires: [] },
  { id: "accounts", name: "Tài khoản khách hàng", group: "Nền tảng", description: "Đăng ký, đăng nhập và hồ sơ khách hàng.", price: 0, requires: [] },
  { id: "cart", name: "Giỏ hàng", group: "Bán hàng", description: "Thêm, sửa số lượng và quản lý giỏ hàng.", price: 120000, requires: ["catalog"] },
  { id: "orders", name: "Quản lý đơn hàng", group: "Bán hàng", description: "Tạo đơn, theo dõi trạng thái và lịch sử mua.", price: 180000, requires: ["cart"] },
  { id: "payment", name: "Thanh toán trực tuyến", group: "Bán hàng", description: "Tích hợp quy trình thanh toán trực tuyến.", price: 250000, requires: ["orders"] },
  { id: "voucher", name: "Voucher & khuyến mãi", group: "Tăng trưởng", description: "Mã giảm giá, điều kiện áp dụng và chiến dịch.", price: 120000, requires: ["orders"] },
  { id: "membership", name: "Hạng thành viên", group: "Tăng trưởng", description: "Điểm thưởng, hạng thành viên và ưu đãi.", price: 300000, requires: ["accounts"] },
  { id: "chat", name: "Chat hỗ trợ", group: "Tăng trưởng", description: "Trao đổi giữa khách hàng và nhân viên.", price: 150000, requires: ["accounts"] }
];

const bundles = [
  { id: "sales-starter", name: "Bộ bán hàng cơ bản", price: 250000, includes: ["cart", "orders"] }
];

const money = (value: number) => new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "VND", maximumFractionDigits: 0
}).format(value);

export default function App() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [projectType, setProjectType] = useState("fashion");

  const resolution = useMemo(
    () => resolveDependencies(features, selectedIds),
    [selectedIds]
  );
  const pricing = useMemo(
    () => calculatePrice(
      resolution.features.map((feature) => feature.id),
      [],
      features.map(({ id, price, requires }) => ({ id, price, requires })),
      bundles
    ),
    [resolution]
  );

  const selectedCount = resolution.features.length;
  const groups = [...new Set(features.map((feature) => feature.group))];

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
          <p>Chọn loại dự án, sau đó bật các chức năng bạn cần. Module bắt buộc sẽ tự sáng theo quan hệ phụ thuộc.</p>
          <label className="field-label" htmlFor="project-type">Loại dự án</label>
          <select id="project-type" className="project-select" value={projectType} onChange={(event) => setProjectType(event.target.value)}>
            <option value="fashion">Website thời trang</option>
            <option value="flower">Website cửa hàng hoa</option>
            <option value="electronics">Website điện tử</option>
            <option value="cosmetics">Website mỹ phẩm</option>
            <option value="furniture">Website nội thất</option>
          </select>
          <div className="lamp-legend">
            <span><i className="legend-lamp selected" /> Đã chọn</span>
            <span><i className="legend-lamp required" /> Bắt buộc</span>
            <span><i className="legend-lamp" /> Chưa bật</span>
          </div>
        </div>

        <div className="feature-workspace">
          <div className="feature-toolbar">
            <span>FEATURE SELECTOR</span>
            <strong>{selectedCount} module đang bật</strong>
          </div>
          {groups.map((group) => (
            <section className="feature-group" key={group}>
              <h3>{group}</h3>
              <div className="feature-grid">
                {features.filter((feature) => feature.group === group).map((feature) => {
                  const state = resolution.features.find((item) => item.id === feature.id);
                  const status = state?.status ?? "off";
                  return (
                    <button
                      className={`feature-card ${status}`}
                      key={feature.id}
                      type="button"
                      aria-pressed={selectedIds.includes(feature.id)}
                      onClick={() => toggleFeature(feature.id)}
                    >
                      <span className="feature-card-top">
                        <i className={`feature-lamp ${status}`} />
                        <small>{status === "selected" ? "ĐÃ CHỌN" : status === "required" ? "BẮT BUỘC" : "CHƯA BẬT"}</small>
                      </span>
                      <strong>{feature.name}</strong>
                      <span className="feature-description">{feature.description}</span>
                      <span className="feature-price">{feature.price === 0 ? "Miễn phí" : money(feature.price)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="engine-note">Đây là catalog dữ liệu mẫu để nghiệm thu luồng chọn chức năng. Danh mục chính thức sẽ được quản lý từ Admin và API.</p>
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
          <div className="quote-card-heading"><span>TẠM TÍNH</span><small>DEMO · VND</small></div>
          <strong className="quote-total">{money(pricing.total)}</strong>
          {pricing.savings > 0 && <p className="saving">Tiết kiệm {money(pricing.savings)} nhờ bundle</p>}
          <div className="quote-divider" />
          <div className="quote-line"><span>Module cần mua</span><strong>{pricing.selectedItems.length}</strong></div>
          {pricing.selectedBundles.map((id) => {
            const bundle = bundles.find((item) => item.id === id)!;
            return <div className="quote-line" key={id}><span>{bundle.name}</span><strong>{money(bundle.price)}</strong></div>;
          })}
          <div className="quote-line"><span>Module miễn phí / phụ thuộc</span><strong>{resolution.features.filter((item) => features.find((feature) => feature.id === item.id)?.price === 0).length}</strong></div>
          <button className="checkout-button" type="button" disabled={selectedCount === 0}>Tiếp tục cấu hình <span>→</span></button>
          <p className="quote-disclaimer">Báo giá minh họa, chưa phải giá bán chính thức. Chưa có thanh toán hoặc ghi nhận quyền sở hữu.</p>
        </aside>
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
