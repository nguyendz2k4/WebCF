# Hướng Dẫn SEO, Google Search Console & Email Sau Khi Mượn Mail Khách

Tài liệu này tổng hợp những phần khung SEO đã cấu hình sẵn trong mã nguồn `FE/` và các bước thao tác bên ngoài cần thực hiện khi bạn mượn được email chủ quán (`vovandung1996@gmail.com`).

---

## 1. Những hạng mục SEO kỹ thuật đã tích hợp sẵn trên `https://coffeenowservices.vn`

- **Sitemap tự động (`/sitemap.xml`)**:
  - Tự động gom toàn bộ trang tĩnh, danh mục (`/danh-muc/equipment`, `/danh-muc/ingredients`, danh mục con), thương hiệu (`/thuong-hieu/...`), sản phẩm đã xuất bản (`/products/...` kèm ảnh) và bài viết tin tức (`/news/...` kèm ảnh bìa).
  - Đã phân tầng `priority` (1.0 → 0.4) và `changeFrequency` rõ ràng theo vai trò trang.
- **Robots (`/robots.txt`) & Chống trùng lặp nội dung**:
  - Cho phép bot thu thập toàn bộ cửa hàng công khai, chặn các khu vực riêng tư (`/admin`, `/account/`, `/api/`, `/thank-you`).
  - Tự động gắn `noindex, follow` cho các URL có tham số lọc (`?brand=...`, `?roast=...`) và trang 404; tự động redirect `308` từ `www.coffeenowservices.vn` về `https://coffeenowservices.vn`.
- **OpenGraph, Zalo, Facebook & Twitter Card**:
  - Mọi trang công khai đều có đầy đủ `og:title`, `og:description`, `og:url`, `og:site_name`, `og:locale` (`vi_VN`), `twitter:card` (`summary_large_image`) và ảnh mặc định `/images/og-default.png` (1200×630) khi trang chưa có ảnh riêng.
- **Web App Manifest & Icons**:
  - Đã có `/manifest.webmanifest`, `/icon.svg`, `/apple-touch-icon.png` (180×180), `/icons/icon-192.png`, `/icons/icon-512.png`.
- **Dữ liệu có cấu trúc JSON-LD (Schema.org)**:
  - Trang chủ (`/`): `Organization` (logo, email, hotline, địa chỉ Nghệ An) + `WebSite`.
  - Trang liên hệ (`/contact`): `ContactPage` + `FAQPage` (5 câu hỏi thường gặp) + `BreadcrumbList`.
  - Trang danh mục / thương hiệu / tin tức: `CollectionPage` + `ItemList` + `BreadcrumbList`.
  - Trang chi tiết sản phẩm: `Product` + `Brand` + `AggregateRating` / `Review` + `BreadcrumbList`.
  - Trang bài viết: `Article` + `Person` + `Organization` + `BreadcrumbList`.
- **Quản trị SEO trực tiếp trên Admin (`/admin/seo`)**:
  - Quản trị viên có thể tùy chỉnh riêng `Title`, `Description`, `Keywords` và `Alt/Title` từng ảnh theo đường dẫn URL mà không cần sửa code.

---

## 2. Các bước cần làm khi mượn được Gmail khách (`vovandung1996@gmail.com`)

### Bước 1: Kết nối Google Search Console & gửi Sitemap

1. Đăng nhập Gmail của khách tại `https://search.google.com/search-console`.
2. Chọn **Thêm tài sản (Add property)** — có 2 cách xác minh (chọn **1 trong 2**):
   - **Cách A — Xác minh bằng DNS trên Cloudflare (Khuyên dùng, nhanh nhất, không cần deploy lại code):**
     1. Chọn ô **Miền (Domain)** → nhập `coffeenowservices.vn` → **Tiếp tục**.
     2. Sao chép chuỗi TXT dạng `google-site-verification=xxxxxxxx...`.
     3. Vào **Cloudflare Dashboard** → tên miền `coffeenowservices.vn` → **DNS → Records → Add record**:
        - **Type:** `TXT`
        - **Name:** `@`
        - **Content:** dán chuỗi `google-site-verification=...`
     4. Quay lại Google Search Console bấm **Xác minh (Verify)**.
   - **Cách B — Xác minh bằng thẻ HTML Meta (Khung đã làm sẵn trong code):**
     1. Chọn ô **Tiền tố URL (URL prefix)** → nhập `https://coffeenowservices.vn` → chọn phương thức **Thẻ HTML (HTML tag)**.
     2. Chỉ copy phần mã bên trong `content="..."` (không copy cả thẻ `<meta>`).
     3. Dán mã đó vào trường `"NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION"` trong `FE/wrangler.jsonc` (và thêm cùng biến đó trong Cloudflare Dashboard → Workers → `aura-coffee` → **Settings → Build → Variables and secrets**), sau đó `git push` để Cloudflare tự cập nhật.
3. **Gửi Sitemap cho Google:**
   - Trong menu trái của Google Search Console → chọn **Sơ đồ trang web (Sitemaps)**.
   - Nhập: `https://coffeenowservices.vn/sitemap.xml` → bấm **Gửi (Submit)**.
4. *(Mẹo tiện quản lý)*: Vào **Cài đặt (Settings) → Người dùng và quyền (Users and permissions)** trong Google Search Console → thêm luôn email cá nhân của bạn (`votrung920@gmail.com`) làm quyền **Đầy đủ (Full)** để sau này bạn tự theo dõi SEO mà không cần mượn lại mail khách.

### Bước 2: Tạo Google Business Profile (Google Maps)
- Dùng mail khách đăng ký `https://business.google.com` cho Showroom **Aura Coffee Solutions** tại Nghệ An, gắn website `https://coffeenowservices.vn` và số hotline `0349 849 996` để hiển thị khung bản đồ khi khách tìm thiết bị cà phê tại Nghệ An.

### Bước 3: Bật gửi Email thật (Quên mật khẩu Admin & Thông báo form liên hệ)
1. Đăng ký tài khoản tại `https://resend.com` (có gói miễn phí 3.000 email/tháng).
2. Trong Resend → **Domains → Add Domain** → thêm `coffeenowservices.vn` (hoặc `mail.coffeenowservices.vn`) → thêm các bản ghi `DKIM` / `SPF` (`TXT`, `MX`) mà Resend cung cấp vào **Cloudflare DNS** của `coffeenowservices.vn`.
3. Tạo API Key trên Resend, rồi mở PowerShell tại thư mục `D:\WebCF(VanDung)\FE` chạy 3 lệnh sau để lưu vào Cloudflare Secrets:
   ```powershell
   npx wrangler secret put RESEND_API_KEY
   # Dán API key của Resend (bắt đầu bằng re_...)

   npx wrangler secret put RESEND_FROM
   # Ví dụ: Aura Coffee Solutions <no-reply@coffeenowservices.vn>

   npx wrangler secret put RESEND_INQUIRY_TO
   # Nhập: vovandung1996@gmail.com
   ```
4. Cron Trigger (`* * * * *`) đã chạy sẵn mỗi phút trên Cloudflare Worker sẽ tự động gửi thư đặt lại mật khẩu và thông báo khách điền form tư vấn.

---

## 3. Đặt lại mật khẩu hoặc MFA Admin khi quên

Mở PowerShell tại `D:\WebCF(VanDung)\FE` và chạy:

```powershell
# Đổi mật khẩu SuperAdmin trên Cloudflare D1 production
npm run admin:set -- --email vovandung1996@gmail.com --remote

# Nếu mất điện thoại / mất mã Authenticator MFA, thêm --reset-mfa
npm run admin:set -- --email vovandung1996@gmail.com --reset-mfa --remote
```
