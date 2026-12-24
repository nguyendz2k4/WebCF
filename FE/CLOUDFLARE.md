# Chạy Aura Coffee trên Cloudflare Workers

Chạy các lệnh từ thư mục `FE` với Node.js 22.20 trở lên. Ứng dụng dùng OpenNext, D1 cho dữ liệu nghiệp vụ, R2 cho ảnh và Cloudflare Images để kiểm tra kích thước và chuyển ảnh sang WebP. Các URL ảnh đã phát hành giữ dạng `/media/products/<uuid>.webp`.

## Chạy tại máy

```sh
npm ci
npm run db:migrate:local
npm run build:cf
npm run preview:cf
```

Mở `https://127.0.0.1:8787` và chấp nhận chứng chỉ phát triển của Wrangler. Script preview đặt `APP_ORIGIN` trùng với URL này để cookie Secure và kiểm tra Origin hoạt động. Sau khi đổi mã nguồn, chạy lại build trước khi preview. Khi dùng `npm run dev`, đặt `APP_ORIGIN` theo địa chỉ trình duyệt trong môi trường phát triển của Next. Mẫu biến local nằm trong `.dev.vars.example`.

## Triển khai production lần đầu với danh mục trống

Build và deploy chỉ đóng gói mã nguồn và static assets. D1 mới nhận schema từ `migrations/`; quản trị viên tạo danh mục, thương hiệu và sản phẩm sau khi đăng nhập. R2 nhận ảnh khi upload.

1. Từ `FE`, đăng nhập đúng tài khoản Cloudflare, tạo một D1 và một R2 bucket riêng cho website.

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create aura-coffee
npx wrangler r2 bucket create aura-coffee-uploads
```

2. Trong `wrangler.jsonc`, thay UUID mẫu bằng `database_id` vừa nhận, thay `replace-with-aura-uploads` bằng tên bucket vừa tạo. Giữ các binding `DB`, `UPLOADS` và `IMAGES`. Bật Cloudflare Images transformations cho luồng upload. Nếu đổi tên Worker, cập nhật cả `WORKER_SELF_REFERENCE.service`.
3. Đặt `APP_ORIGIN` bằng HTTPS origin thực tế sẽ truy cập, kể cả khi chạy thử trên `workers.dev`. Đặt `NEXT_PUBLIC_SITE_URL` cùng giá trị trong môi trường **build** để tạo canonical và sitemap. Cấu hình hiện tại dùng `https://coffeenowservices.vn`; khi dùng domain này hãy gắn Custom Domain vào Worker trên dashboard.
4. Áp dụng migration cho D1 mới, sau đó build và deploy từ máy.

```sh
npx wrangler d1 migrations apply DB --remote
npm run build:cf
npm run deploy:cf
```

Nếu deploy từ GitHub, commit cấu hình binding và mã nguồn, chọn **Workers Builds**, root directory `FE`, build command `npm run build:cf`, deploy command `npm run deploy:cf`. Áp dụng migration remote trước lần phát hành đầu tiên. Mở `/health/ready` và `/danh-muc/equipment` trên hostname đã cấu hình để kiểm tra.

### Tạo hoặc đặt lại mật khẩu quản trị viên

Cách nhanh nhất từ thư mục `FE` (mật khẩu được băm `PBKDF2` và cập nhật thẳng vào D1, không lưu trong Git):

```sh
npm run admin:set -- --email vovandung1996@gmail.com --remote
```

Nếu cần đặt lại cả MFA (khi đổi điện thoại / mất ứng dụng Authenticator), thêm cờ `--reset-mfa`:

```sh
npm run admin:set -- --email vovandung1996@gmail.com --reset-mfa --remote
```

Hoặc bạn có thể cấp quyền thủ công: đăng ký tài khoản trên cửa hàng, mở `/api/backend/auth/me` lấy `data.user.id`, rồi chạy SQL dưới đây trong console của **đúng D1 production**, thay `YOUR_USER_ID` bằng ID đó.

```sql
INSERT INTO AspNetRoles (Id, Name, NormalizedName)
SELECT lower(hex(randomblob(16))), 'SuperAdmin', 'SUPERADMIN'
WHERE NOT EXISTS (SELECT 1 FROM AspNetRoles WHERE Name='SuperAdmin');

INSERT OR IGNORE INTO AspNetUserRoles (UserId, RoleId)
SELECT u.Id, r.Id FROM AppUser u JOIN AspNetRoles r ON r.Name='SuperAdmin'
WHERE u.Id='YOUR_USER_ID' AND u.DisabledAt IS NULL;

SELECT u.Id, r.Name FROM AppUser u
JOIN AspNetUserRoles ur ON ur.UserId=u.Id
JOIN AspNetRoles r ON r.Id=ur.RoleId WHERE u.Id='YOUR_USER_ID';
```

Xác nhận kết quả là `SuperAdmin`, sau đó mở `/admin/login`, đăng nhập, thiết lập MFA và lưu mã khôi phục. Tạo danh mục, thương hiệu và sản phẩm đầu tiên tại khu vực quản trị.

### Email và JWT

Để gửi thư và đặt lại mật khẩu qua Resend, cấu hình `RESEND_API_KEY`, `RESEND_FROM` và `RESEND_INQUIRY_TO` trong Worker secrets. Cron xử lý hàng đợi mỗi phút. Nếu có client cần khóa JWT cố định, đặt `AURA_JWT_KEY` tối thiểu 32 byte cùng issuer/audience tương ứng. Dùng `npx wrangler secret put TEN_BIEN` để nhập từng giá trị.

## Kiểm thử

`npm test` chạy các kiểm thử nghiệp vụ với binding local. Sau khi build, `npm run test:backend-browser` chạy Chrome với dữ liệu thử riêng để kiểm tra SSR, CSP, MFA và ảnh. `npm run test:imported` nạp một bản sao SQLite vào D1 tạm rồi đối chiếu ID và phân trang qua bản Worker. Các bài kiểm thử này sử dụng dữ liệu tách biệt với trạng thái preview.
