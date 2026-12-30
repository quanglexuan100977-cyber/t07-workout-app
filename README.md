# T07 Student Workout - app cài được

## 1. Đưa lên Cloudflare (cần Node.js và tài khoản Cloudflare)
Mở Terminal trong thư mục này:

    npx wrangler login
    npx wrangler d1 create t07-db

Lệnh trên in ra database_id. Mở wrangler.jsonc, dán id đó thay cho DAN_ID_DATABASE_VAO_DAY
(nếu wrangler hỏi có tự thêm vào cấu hình không, chọn No để khỏi bị trùng). Sau đó:

    npx wrangler deploy

Lệnh trả về địa chỉ dạng https://studentworkout-app.<tên-của-bạn>.workers.dev
AI dùng Workers AI, không cần khóa API.
Muốn thay trang cũ, đổi "name" trong wrangler.jsonc thành "studentworkout" (trang cũ sẽ bị ghi đè).

## 2. Cài thành app
- Android (Chrome): menu ⋮ > Cài đặt ứng dụng
- iPhone (Safari): Chia sẻ > Thêm vào MH chính
- Máy tính (Chrome/Edge): biểu tượng cài đặt ở thanh địa chỉ

## 3. File APK (tùy chọn)
Vào https://www.pwabuilder.com, dán địa chỉ mới, chọn Package for stores > Android.

## Lưu ý
- Ai có địa chỉ đều đăng ký được; mọi người chung hạn mức AI miễn phí trong ngày.
- Chưa có chức năng quên mật khẩu (tài khoản không dùng email).
- Dùng cùng lúc hai thiết bị khi mất mạng: lần lưu sau cùng sẽ ghi đè.
- Khi mất mạng, AI không dùng được.
