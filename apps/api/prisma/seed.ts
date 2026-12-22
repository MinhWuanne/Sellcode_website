import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });
import { PrismaClient, type CatalogStatus } from "@prisma/client";

const prisma = new PrismaClient();

const features = [
  { code: "PRODUCT_CATALOG", slug: "product-catalog", name: "Quản lý sản phẩm", description: "Danh mục, chi tiết, phân loại và tìm kiếm sản phẩm.", category: "commerce", price: 0, sortOrder: 10 },
  { code: "SHOPPING_CART", slug: "shopping-cart", name: "Giỏ hàng", description: "Thêm, sửa số lượng và quản lý sản phẩm trong giỏ.", category: "commerce", price: 120000, sortOrder: 20 },
  { code: "CHECKOUT", slug: "checkout", name: "Đặt hàng và thanh toán", description: "Quy trình đặt hàng và ghi nhận thanh toán.", category: "commerce", price: 180000, sortOrder: 30 },
  { code: "ORDER_MANAGEMENT", slug: "order-management", name: "Quản lý đơn hàng", description: "Theo dõi trạng thái và xử lý đơn hàng.", category: "operations", price: 160000, sortOrder: 40 },
  { code: "VOUCHER", slug: "voucher", name: "Mã giảm giá", description: "Tạo, áp dụng và quản lý mã khuyến mãi.", category: "marketing", price: 120000, sortOrder: 50 },
  { code: "MEMBERSHIP", slug: "membership", name: "Hội viên và tích điểm", description: "Hạng thành viên, điểm thưởng và ưu đãi.", category: "customer", price: 220000, sortOrder: 60 },
  { code: "LIVE_CHAT", slug: "live-chat", name: "Chat trực tuyến", description: "Trao đổi trực tiếp giữa khách hàng và cửa hàng.", category: "customer", price: 150000, sortOrder: 70 },
  { code: "ANALYTICS", slug: "analytics", name: "Thống kê kinh doanh", description: "Báo cáo doanh thu, đơn hàng và hiệu quả bán hàng.", category: "analytics", price: 200000, sortOrder: 80 },
  { code: "INVENTORY", slug: "inventory", name: "Quản lý kho", description: "Theo dõi tồn kho và biến động số lượng.", category: "operations", price: 180000, sortOrder: 90 }
] as const;

const bundles = [
  { code: "STARTER_COMMERCE", slug: "starter-commerce", name: "Gói bán hàng cơ bản", description: "Danh mục sản phẩm, giỏ hàng và đặt hàng.", price: 250000, sortOrder: 10, features: ["PRODUCT_CATALOG", "SHOPPING_CART", "CHECKOUT"] },
  { code: "STORE_OPERATIONS", slug: "store-operations", name: "Gói vận hành cửa hàng", description: "Đơn hàng, kho và mã giảm giá.", price: 390000, sortOrder: 20, features: ["ORDER_MANAGEMENT", "INVENTORY", "VOUCHER"] },
  { code: "CUSTOMER_GROWTH", slug: "customer-growth", name: "Gói chăm sóc khách hàng", description: "Hội viên, tích điểm và chat trực tuyến.", price: 320000, sortOrder: 30, features: ["MEMBERSHIP", "LIVE_CHAT"] }
] as const;

const themes = [
  { code: "MINIMAL_STORE", slug: "minimal-store", name: "Minimal Store", description: "Giao diện thương mại điện tử tối giản, tập trung sản phẩm.", category: "minimal", projectTypes: ["ecommerce", "fashion", "cosmetics"], price: 0, sortOrder: 10, manifest: { layout: "storefront", tokens: { radius: "12px", density: "comfortable" }, pages: ["home", "catalog", "product", "cart", "checkout"], responsive: true } },
  { code: "BOLD_COMMERCE", slug: "bold-commerce", name: "Bold Commerce", description: "Giao diện bán hàng nổi bật với banner và khối danh mục lớn.", category: "modern", projectTypes: ["ecommerce", "electronics", "fashion"], price: 150000, sortOrder: 20, manifest: { layout: "editorial-commerce", tokens: { radius: "8px", density: "comfortable" }, pages: ["home", "catalog", "product", "cart", "checkout"], responsive: true } },
  { code: "CREATIVE_PORTFOLIO", slug: "creative-portfolio", name: "Creative Portfolio", description: "Giao diện giới thiệu dự án và hồ sơ năng lực.", category: "portfolio", projectTypes: ["portfolio", "agency"], price: 100000, sortOrder: 30, manifest: { layout: "portfolio", tokens: { radius: "16px", density: "spacious" }, pages: ["home", "projects", "about", "contact"], responsive: true } }
];

async function main() {
  const published: CatalogStatus = "PUBLISHED";
  const featureIds = new Map<string, string>();

  for (const item of features) {
    const saved = await prisma.feature.upsert({
      where: { code: item.code },
      update: { ...item, status: published },
      create: { ...item, status: published }
    });
    featureIds.set(item.code, saved.id);
  }

  const dependencies = [
    ["SHOPPING_CART", "PRODUCT_CATALOG"],
    ["CHECKOUT", "SHOPPING_CART"],
    ["ORDER_MANAGEMENT", "CHECKOUT"],
    ["VOUCHER", "CHECKOUT"],
    ["MEMBERSHIP", "PRODUCT_CATALOG"]
  ] as const;

  for (const [featureCode, requiredCode] of dependencies) {
    const featureId = featureIds.get(featureCode)!;
    const requiredFeatureId = featureIds.get(requiredCode)!;
    await prisma.featureDependency.upsert({
      where: { featureId_requiredFeatureId: { featureId, requiredFeatureId } },
      update: {},
      create: { featureId, requiredFeatureId }
    });
  }

  for (const bundle of bundles) {
    const { features: includedCodes, ...data } = bundle;
    const saved = await prisma.bundle.upsert({
      where: { code: bundle.code },
      update: { ...data, status: published },
      create: { ...data, status: published }
    });
    for (const code of includedCodes) {
      await prisma.bundleItem.upsert({
        where: { bundleId_featureId: { bundleId: saved.id, featureId: featureIds.get(code)! } },
        update: {},
        create: { bundleId: saved.id, featureId: featureIds.get(code)! }
      });
    }
  }

  for (const theme of themes) {
    await prisma.theme.upsert({
      where: { code: theme.code },
      update: { ...theme, status: published },
      create: { ...theme, status: published }
    });
  }

  console.log(`Seed completed: ${features.length} features, ${bundles.length} bundles, ${themes.length} themes.`);
}

main()
  .catch((error) => { console.error("Catalog seed failed:", error); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); });
