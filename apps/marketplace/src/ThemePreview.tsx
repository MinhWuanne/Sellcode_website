import {
  createThemeCssVariables,
  resolveThemeManifest
} from "@sellcode/theme-system";
import type { CSSProperties } from "react";

type Props = {
  name: string;
  description?: string | null;
  projectTypes: string[];
  manifest: unknown;
};

export default function ThemePreview({ name, description, projectTypes, manifest: rawManifest }: Props) {
  const manifest = resolveThemeManifest(rawManifest, projectTypes);
  const variables = createThemeCssVariables(manifest) as CSSProperties;
  const { layouts, components, pageTemplates, assets } = manifest;

  return (
    <section className={`theme-renderer theme-header-${layouts.header} theme-nav-${layouts.navigation} theme-footer-${layouts.footer}`} style={variables} aria-label={`Bản xem trước Theme ${name}`}>
      <div className="renderer-topline"><span>THEME RENDERER · {name}</span><span>{projectTypes.join(" / ")}</span></div>
      <div className="renderer-storefront">
        <header className="renderer-header">
          <a className="renderer-brand" href="#theme-preview">
            {assets.logoUrl ? <img src={assets.logoUrl} alt={name} /> : <span>{name}</span>}
          </a>
          <nav aria-label="Điều hướng xem trước"><a href="#renderer-home">Trang chủ</a><a href="#renderer-products">Sản phẩm</a><a href="#renderer-about">Giới thiệu</a></nav>
          <span className="renderer-cart">Giỏ hàng · 0</span>
        </header>
        <main id="renderer-home" className="renderer-main">
          <section className="renderer-hero">
            {assets.bannerUrl && <img className="renderer-banner" src={assets.bannerUrl} alt="" />}
            <div className="renderer-hero-copy">
              <span className="renderer-kicker">CURATED FOR YOUR BUSINESS</span>
              <h3>Không gian thương hiệu<br />mang dấu ấn riêng.</h3>
              <p>{description || "Một trải nghiệm mua sắm được thiết kế theo phong cách thương hiệu của bạn."}</p>
              <button className={`renderer-button renderer-button-${components.button}`} type="button">Khám phá bộ sưu tập</button>
            </div>
          </section>
          <section className="renderer-products" id="renderer-products">
            <div className="renderer-section-heading"><div><span className="renderer-kicker">SELECTED FOR YOU</span><h4>Sản phẩm nổi bật</h4></div><span>Khám phá tất cả ↗</span></div>
            <div className={`renderer-product-grid renderer-cards-${components.productCard}`}>
              {["Essential collection", "Modern daily wear", "Signature selection"].map((product, index) => (
                <article className="renderer-product" key={product}>
                  <div className={`renderer-product-art art-${index + 1}`}><span>0{index + 1}</span></div>
                  <span className="renderer-product-category">FEATURED ITEM</span>
                  <strong>{product}</strong>
                  <span className="renderer-product-price">Từ 490.000₫</span>
                  <button className={`renderer-button renderer-button-${components.button}`} type="button">Xem sản phẩm</button>
                </article>
              ))}
            </div>
          </section>
          <footer className="renderer-footer">
            <strong>{name}</strong><span>{pageTemplates.length} page templates · {layouts.footer} footer</span><span>© Sellcode Studio</span>
          </footer>
        </main>
      </div>
    </section>
  );
}
