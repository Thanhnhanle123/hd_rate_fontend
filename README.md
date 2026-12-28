# HD Rate Pro — Frontend

Backend: https://hd-rate.onrender.com

## Deploy lên Cloudflare Pages

- Framework preset: None
- Build command: để trống
- Build output directory: public
- Root directory: thư mục chứa public/ và functions/

Trong Settings > Variables and Secrets, đặt biến **PROXY_SECRET** (Secret) cho môi trường Production và Preview nếu sử dụng Preview. Giá trị phải khớp với cấu hình xác thực proxy trên backend Render. Không đưa giá trị này vào JavaScript frontend hoặc Git.
Không cần biến API_ORIGIN: địa chỉ backend được cố định trong functions/api/[[path]].js.

Deploy lại sau khi cập nhật các biến.

## Luồng request

Trình duyệt → /api/... cùng domain frontend → Cloudflare Pages Function → https://hd-rate.onrender.com/api/...

Đăng nhập, quản lý phiên, tính trả góp, CRM, quản trị và bảng giá public đều sử dụng luồng này. Cookie được chuyển tiếp; trình duyệt không cần gọi khác origin. Chỉ host tĩnh thư mục public/ sẽ không chạy được proxy.

## Chạy local

Cần Node.js và Wrangler. Tạo file .dev.vars tại thư mục gốc (không commit), với PROXY_SECRET là giá trị thật đã cấu hình trên backend.

    npx wrangler pages dev public

## Kiểm tra

    node --test tests/api-proxy.test.mjs

Các test mô phỏng API, không gọi dữ liệu thật. Kiểm tra thực tế sau deploy bằng /api/public/plans và đăng nhập tài khoản của mình. Backend vẫn phải hoạt động, xác thực proxy đúng và trả cookie phiên tương thích với frontend domain.
