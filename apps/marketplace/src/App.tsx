const steps = [
  { number: "01", title: "Chọn loại dự án", detail: "Bắt đầu từ lĩnh vực và mô hình website bạn muốn xây dựng." },
  { number: "02", title: "Chọn chức năng", detail: "Bật/tắt module; hệ thống tự phân giải các chức năng phụ thuộc." },
  { number: "03", title: "Chọn giao diện", detail: "Chọn Theme độc lập với logic nghiệp vụ và có thể thay đổi sau." },
  { number: "04", title: "Nhận báo giá", detail: "Tối ưu bundle, trừ quyền sở hữu đã có và xem chi phí minh bạch." }
];

export default function App() {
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
        <a className="primary" href="#builder">Khám phá Studio Builder <span aria-hidden="true">→</span></a>
        <div className="hero-note"><span className="status-dot" /> Feature và Theme được quản lý độc lập</div>
      </section>

      <section className="builder" id="builder">
        <div>
          <p className="eyebrow">YOUR PROJECT WORKSPACE</p>
          <h2>Bắt đầu từ nhu cầu của bạn</h2>
          <p>Không gian cấu hình sẽ hiển thị trạng thái từng module: được chọn trực tiếp, được yêu cầu bởi module khác, hoặc chưa kích hoạt.</p>
        </div>
        <div className="preview">
          <div className="preview-head"><span>FEATURE SELECTOR</span><span className="draft">BẢN KHỞI TẠO</span></div>
          {["Sản phẩm", "Giỏ hàng", "Đơn hàng", "Thanh toán"].map((item, index) => (
            <div className="feature-row" key={item}>
              <span className="lamp" />
              <span>{item}</span>
              <small>{index === 0 ? "CORE" : "CHƯA CHỌN"}</small>
            </div>
          ))}
          <p className="preview-foot">Bảng chọn tương tác và dependency engine sẽ được triển khai ở giai đoạn tiếp theo.</p>
        </div>
      </section>

      <section className="process" id="process">
        <p className="eyebrow">FOUR SIMPLE STEPS</p>
        <h2>Từ ý tưởng đến bộ source hoàn chỉnh</h2>
        <div className="steps">
          {steps.map(step => <article className="step" key={step.number}>
            <span>{step.number}</span><h3>{step.title}</h3><p>{step.detail}</p>
          </article>)}
        </div>
      </section>
      <footer>© {new Date().getFullYear()} Sellcode Studio <span>Build what you need.</span></footer>
    </main>
  );
}
