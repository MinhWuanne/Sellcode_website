const areas = [
  ["01", "Feature Manager", "Quản lý module và phiên bản"],
  ["02", "Dependency Manager", "Quan hệ phụ thuộc và tương thích"],
  ["03", "Pricing & Bundles", "Giá bán, combo và chính sách"],
  ["04", "Theme Manager", "Theme, template và tài nguyên"],
  ["05", "Orders & Licenses", "Đơn hàng và quyền sở hữu"],
  ["06", "Users & Projects", "Khách hàng và dự án"],
  ["07", "Customization", "Yêu cầu thiết kế riêng"],
  ["08", "Audit & Security", "Nhật ký và phân quyền"]
];

export default function App() {
  return <main className="admin-shell">
    <aside className="sidebar">
      <a className="admin-brand" href="/">sellcode<span>.</span><small>CONTROL CENTER</small></a>
      <p className="nav-label">WORKSPACE</p>
      <a className="nav-active" href="#overview">Tổng quan</a>
      <p className="nav-label">MANAGEMENT</p>
      {areas.map(([id, name]) => <a className="nav-item" href={"#" + id} key={id}>{name}</a>)}
      <div className="sidebar-foot">Internal console<br /><span>Access control required</span></div>
    </aside>
    <section className="admin-main">
      <header className="admin-top"><div><span className="crumb">SELLCODE STUDIO /</span> OVERVIEW</div><span className="env">DEVELOPMENT</span></header>
      <div className="admin-content" id="overview">
        <p className="eyebrow">CONTROL CENTER</p>
        <h1>Quản trị nền tảng</h1>
        <p className="sub">Quản lý sản phẩm, cấu hình, giao dịch và vận hành Sellcode Studio.</p>
        <div className="notice"><strong>Admin scaffold</strong><span>Giao diện khởi tạo chưa kết nối dữ liệu thật. Xác thực, RBAC và kiểm tra quyền ở API phải hoàn thiện trước khi triển khai production.</span></div>
        <h2>Phân hệ quản lý</h2>
        <div className="module-grid">{areas.map(([id, name, detail]) => <article className="module" id={id} key={id}><span>{id}</span><h3>{name}</h3><p>{detail}</p><small>COMING IN ROADMAP →</small></article>)}</div>
      </div>
    </section>
  </main>;
}
