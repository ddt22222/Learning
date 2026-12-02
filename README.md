# Kotoba · Từ vựng Nhật–Việt

## Đăng nhập và tài khoản

Màn hình tài khoản hỗ trợ email + mật khẩu, đăng ký có xác nhận email,
quên mật khẩu và đăng nhập bằng liên kết email cho tài khoản hiện có.
Người đã dùng magic link chọn **Quên mật khẩu** với cùng email để tạo mật khẩu;
không cần tạo tài khoản mới và không mất dữ liệu cũ.

Supabase → Authentication → URL Configuration phải có Site URL và Redirect URL
là `https://learning-five-rho.vercel.app`; thêm `http://localhost:5173` cho local.
Email đặt lại mật khẩu quay về trang chủ và mở form đặt mật khẩu mới.
Mật khẩu chỉ gửi trực tiếp tới Supabase Auth, không lưu trong code hoặc backend.
Chạy `npm test` trong `frontend` để kiểm tra các luồng xử lý tài khoản và import.

## Chạy bản dùng thử

Yêu cầu Node.js 22.12+ hoặc 24+. Chạy trong thư mục `frontend`:

```sh
npm ci
npm run dev
```

Mở địa chỉ Vite in ra. Bản dùng thử có 10 từ mẫu và lưu dữ liệu trong trình duyệt hiện tại. Dữ liệu này tách riêng với dữ liệu tài khoản. Bản dựng tĩnh được tạo bằng `npm run build` và nằm ở `dist/` ngoài thư mục frontend.

## Bật đồng bộ và AI

## Import từ Excel

Trong màn hình **Từ vựng**, chọn **Import Excel**, chọn file `.xlsx`, `.xls`
hoặc `.csv`, chọn sheet và xem trước rồi bấm **Nhập … từ**.

- Hàng tiêu đề cần có **Từ vựng** và **Nghĩa**; thứ tự cột tùy ý.
- **Cách đọc**, **Ví dụ**, **Bản dịch** là các cột không bắt buộc.
- Ví dụ có thể chứa hai dòng `Câu: …` và `Dịch: …` trong cùng một ô.
  Nếu có cột Bản dịch riêng thì ưu tiên cột đó.
- Dòng thiếu dữ liệu, quá giới hạn độ dài hoặc trùng từ sẽ được đánh dấu và bỏ qua.
  Dữ liệu cũ không bị ghi đè. Mỗi file tối đa 10 MB, mỗi lượt tối đa 1.000 dòng.
- Khi đăng nhập, các từ được lưu qua backend vào Supabase. Chế độ dùng thử lưu
  trong trình duyệt. Import không gọi AI và không cần credit OpenAI.

Sau khi cập nhật tính năng, khởi động lại backend để có API `/api/words/import`.
Chạy `npm test` trong `frontend` để kiểm tra đọc Excel và xử lý các dòng nhập.

### Kết nối local với LearningEveryday

Frontend đã cấu hình dự án `erafowuqkdmlkzckdtgb` trong `frontend/.env.local`.
Database có schema riêng `kotoba` với hai bảng `kotoba_vocabulary` và
`kotoba_review_attempts`. Trình duyệt chỉ gọi API Java; schema này không cấp
quyền truy cập trực tiếp cho `anon` hoặc `authenticated`.

1. Trong Supabase → Connect → Session pooler → JDBC, lấy host ở cổng **5432**.
   Điền host vào `KOTOBA_DB_URL` trong `backend/.env.local` và kiểm tra username.
   Giữ `sslmode=require`. Không dùng transaction pooler cổng 6543 cho Hibernate.
2. Trong Authentication → URL Configuration, đặt Site URL là
   `http://localhost:5173` và thêm `http://localhost:5173` vào Redirect URLs.
3. Mở PowerShell tại thư mục dự án và chạy
   `powershell -NoProfile -ExecutionPolicy Bypass -File ./backend/start.ps1`.
   Tham số Bypass chỉ áp dụng cho tiến trình này, không đổi policy của máy. Script hỏi
   mật khẩu PostgreSQL bằng ô nhập ẩn. Không cần lưu hoặc gửi mật khẩu vào chat.
   Maven lưu dependency trong `.maven-repository` trên ổ D.
4. Chạy lại `npm run dev` trong `frontend`, sau đó đăng nhập bằng email.
   Dữ liệu tài khoản ban đầu trống; 10 từ mẫu của chế độ thử không tự chuyển vào DB.

Hai bảng V1 đã được tạo qua Supabase. Riêng cấu hình local này bật
`KOTOBA_DB_BASELINE=true` để Flyway ghi nhận schema ở phiên bản 1 khi khởi động
lần đầu, rồi chạy các migration tiếp theo. Với database mới chưa tạo bảng,
để biến này là `false`. Không dùng baseline để bỏ qua lỗi schema khác cấu trúc.
Khóa OpenAI có thể bổ sung sau trong backend; nhập từ và ôn tập không cần khóa AI.

Yêu cầu Java 21, Maven 3.9+ và một dự án Supabase PostgreSQL. Dùng dự án hoặc schema dành cho Kotoba, chưa có lịch sử Flyway khác.

1. Cấu hình Supabase Auth dùng email magic link, khóa ký JWT bất đối xứng ES256 hoặc RS256, và cho phép URL frontend trong phần Redirect URLs.
2. Đặt các biến môi trường cho backend rồi chạy `mvn spring-boot:run` trong thư mục `backend`. Tài khoản JDBC là tài khoản máy chủ có quyền tạo và sở hữu các bảng của Flyway. Với Supabase, dùng JDBC URL hỗ trợ SSL. Spring Boot cần chạy ở nơi kết nối được PostgreSQL và OpenAI.
3. Sao chép `frontend/.env.example` thành `frontend/.env.local`, nhập URL dự án, publishable key và URL API. Chạy lại Vite hoặc build lại khi đổi biến frontend. Dùng HTTPS cho frontend và API khi triển khai.

| Biến backend | Giá trị |
|---|---|
| `KOTOBA_DB_URL` | JDBC URL, ví dụ `jdbc:postgresql://HOST:5432/postgres?sslmode=require` |
| `KOTOBA_DB_USER` | Tên tài khoản PostgreSQL |
| `KOTOBA_DB_PASSWORD` | Mật khẩu từ cấu hình triển khai |
| `KOTOBA_SUPABASE_ISSUER` | `https://PROJECT.supabase.co/auth/v1` |
| `KOTOBA_FRONTEND_ORIGIN` | Origin của frontend, ví dụ `http://localhost:5173` |
| `OPENAI_API_KEY` | Khóa OpenAI. Có thể để trống nếu chỉ dùng nhập tay |
| `OPENAI_MODEL` | Tùy chọn, mặc định `gpt-4o-mini` |

Cơ sở dữ liệu tách dữ liệu theo ID tài khoản lấy từ JWT đã xác thực. Trình duyệt giao tiếp với API Spring Boot. Khóa OpenAI và mật khẩu PostgreSQL chỉ có ở backend.

Khi bấm **Gợi ý bằng AI**, API gửi từ tiếng Nhật đến OpenAI và nhận lại cách đọc, nghĩa, ví dụ và bản dịch. Người học có thể sửa tất cả nội dung trước khi lưu.
