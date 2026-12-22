# Sellcode Studio

Nền tảng xây dựng và phân phối source code đồ án theo mô hình **Studio Builder**: người dùng chọn loại dự án, chức năng, giao diện và dịch vụ tùy chỉnh; hệ thống kiểm tra tương thích, tính giá và tạo gói source riêng.

## Kiến trúc

- `apps/marketplace`: website dành cho khách hàng.
- `apps/admin`: trang quản trị nội bộ.
- `apps/api`: backend API.
- `packages/shared-types`: hợp đồng dữ liệu dùng chung.
- `packages/dependency-engine`: phân giải phụ thuộc chức năng.
- `packages/pricing-engine`: tính giá và tối ưu bundle.
- `packages/theme-system`: cấu trúc và metadata giao diện.
- `packages/ui-components`: component dùng chung.
- `prisma`: schema và migration cơ sở dữ liệu.
- `docs`: tài liệu kiến trúc, nghiệp vụ và bảo mật.

## Nguyên tắc thiết kế

1. Feature, Theme và Customization là ba kho độc lập.
2. Dependency bắt buộc được phân giải tự động; UI phân biệt lựa chọn trực tiếp và phụ thuộc.
3. Quyền sở hữu từng feature được ghi nhận riêng, kể cả khi mua qua bundle.
4. Marketplace và Admin build/deploy độc lập, dùng chung API.
5. Mọi quyền truy cập Admin phải được kiểm tra ở backend; không dựa vào việc ẩn URL hay giao diện.
6. Không commit secrets, credentials hoặc dữ liệu khách hàng.

## Trạng thái

Đây là scaffold khởi tạo. Các luồng nghiệp vụ, schema và tích hợp thanh toán sẽ được triển khai theo từng giai đoạn, có kiểm thử trước khi phát hành.

## Phát triển

Yêu cầu Node.js 22+ và npm 10+.

```bash
npm install
npm run dev
```

Xem `docs/architecture/overview.md` và `docs/roadmap.md` để biết phạm vi hiện tại.
