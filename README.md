# Sellcode Studio

Nền tảng xây dựng và phân phối source code đồ án theo mô hình **Studio Builder**: người dùng chọn loại dự án, chức năng, giao diện và dịch vụ tùy chỉnh; hệ thống kiểm tra tương thích, tính giá và tạo gói source riêng.

## Kiến trúc

- `apps/marketplace`: website dành cho khách hàng.
- `apps/admin`: trang quản trị nội bộ.
- `apps/api`: backend API.
- `packages/shared-types`: hợp đồng dữ liệu dùng chung.
- `packages/dependency-engine`: phân giải phụ thuộc chức năng.
- `packages/pricing-engine`: tính giá cơ bản và so sánh bundle.
- `packages/theme-system`: cấu trúc và metadata giao diện.
- `packages/ui-components`: component dùng chung.
- `prisma`: schema cơ sở dữ liệu.
- `docs`: tài liệu kiến trúc, nghiệp vụ, bảo mật và roadmap.

## Yêu cầu

- Node.js 22+
- npm 10+

## Chạy local

Tại thư mục gốc dự án:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Sau khi chạy:
- Marketplace: http://localhost:5173
- Admin scaffold: http://localhost:5174
- API health: http://localhost:4000/api/health

Có thể chạy riêng từng ứng dụng bằng `npm run dev:marketplace`, `npm run dev:admin` hoặc `npm run dev:api`.

## Kiểm tra

```powershell
npm run typecheck
npm run build
```

## Nguyên tắc thiết kế

1. Feature, Theme và Customization là ba kho độc lập.
2. Dependency bắt buộc được phân giải tự động; UI phân biệt lựa chọn trực tiếp và phụ thuộc.
3. Quyền sở hữu từng feature được ghi nhận riêng, kể cả khi mua qua bundle.
4. Marketplace và Admin build/deploy độc lập, dùng chung API.
5. Mọi quyền truy cập Admin phải được kiểm tra ở backend; không dựa vào việc ẩn URL hay giao diện.
6. Không commit secrets, credentials hoặc dữ liệu khách hàng.

## Trạng thái hiện tại

Đây là **scaffold khởi tạo**, chưa phải phiên bản thương mại hoàn chỉnh. Hai frontend đã có giao diện nền; API có health endpoint; dependency và pricing engine mới là phần lõi ban đầu. Đăng nhập, phân quyền Admin, dữ liệu nghiệp vụ, thanh toán, quản lý Theme/Feature và tạo gói source sẽ được triển khai ở các giai đoạn tiếp theo. Xem `docs/roadmap.md`.

## Bảo mật

Repository hiện có thể được xem công khai. Nếu cần bảo vệ source code, hãy chuyển repository sang **Private** trước khi đưa mã nguồn có giá trị hoặc cấu hình nội bộ lên đây. Không đưa secrets vào Git.
