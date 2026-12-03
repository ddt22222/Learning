# Kotoba · Từ vựng Nhật–Việt

## Chạy lại backend

Trong terminal đang chạy backend, nhấn **Ctrl + C** để dừng. Sau đó chạy:

```powershell
cd "D:\Tieng Nhat Web 3"
powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\start.ps1
```

Nhập mật khẩu database khi được hỏi (ký tự được ẩn). Đợi log hiện **Started Kotoba**
để xác nhận backend đã khởi động. Lệnh này chạy backend local; không khởi động lại
dịch vụ trên Render.

## Tài khoản do backend Java quản lý

Đăng ký và đăng nhập bằng email + mật khẩu, không dùng Supabase Auth, SMTP hay
liên kết Gmail. Supabase chỉ cung cấp PostgreSQL. Email là tên đăng nhập và không
được xác minh quyền sở hữu qua email.

- Mật khẩu được băm BCrypt; không lưu hoặc ghi log mật khẩu gốc.
- Token phiên ngẫu nhiên 256 bit có hạn 7 ngày; database chỉ lưu SHA-256 của token.
  Đăng xuất thu hồi phiên hiện tại. Trình duyệt lưu token để duy trì đăng nhập.
- Giới hạn thử đăng nhập: 10 lần/email và 120 lần/địa chỉ kết nối trong
  15 phút. Không tin địa chỉ do client tự gửi qua header.
- Từ vựng và lịch sử ôn tập vẫn được phân tách theo ID tài khoản đã xác thực.

## Chuyển tài khoản cũ và cập nhật website

Migration `V3__local_accounts.sql` tạo các bảng tài khoản/phiên riêng trong schema
`kotoba`, sao chép ID và email cũ một lần. Bản băm BCrypt của tài khoản đã xác nhận
được giữ lại. Tài khoản cũ chỉ dùng link email không được phép tự đặt mật khẩu bằng
cách nhập email vào đăng ký. Nếu quên mật khẩu, cần chủ dự án hỗ trợ sau khi xác minh.
Không xóa người dùng hoặc các bảng `auth.*` của Supabase trong quá trình chuyển đổi.

1. Đẩy code lên GitHub. Chờ Render deploy backend xong trước khi dùng frontend mới.
   Flyway chạy V3 khi backend khởi động. Migration có thể chạy lại an toàn nếu các
   bảng V3 đã được tạo qua Supabase; dữ liệu tài khoản hiện tại không bị ghi đè.
2. Render giữ `KOTOBA_DB_URL`, `KOTOBA_DB_USER`, `KOTOBA_DB_PASSWORD`,
   `KOTOBA_FRONTEND_ORIGIN`, `OPENAI_API_KEY` và `OPENAI_MODEL` như trước.
   `KOTOBA_SUPABASE_ISSUER` không còn dùng.
3. Vercel chỉ cần
   `VITE_API_URL=https://learning-api-ax4r.onrender.com/api`.
   `VITE_SUPABASE_URL` và `VITE_SUPABASE_KEY` không còn dùng và có thể xóa.
4. Đăng nhập lại bằng email + mật khẩu cũ. Phiên Supabase cũ
   không chuyển sang hệ thống mới. Tài khoản vẫn giữ nguyên ID và từ vựng.

## Quản trị viên đặt lại mật khẩu

Tại thư mục dự án, chạy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\reset-password.ps1
```

Nhập email tài khoản, mật khẩu mới hai lần (ẩn ký tự), rồi mật khẩu database nếu
được hỏi. Công cụ đọc kết nối trong `backend/.env.local`, chỉ cập nhật một tài khoản
hiện có và thu hồi các phiên cũ; giữ nguyên ID, từ vựng và lịch sử ôn tập.
Không cần backend đang chạy hoặc deploy lại để dùng công cụ này.
Mật khẩu mới được băm BCrypt trước khi lưu, không ghi vào file hoặc gửi qua chat.
Chỉ chủ dự án có quyền kết nối DB được dùng công cụ, sau khi xác minh tài khoản.

## Chạy local

Yêu cầu Node.js 22.12+ hoặc 24+, Java 21+, Maven 3.9+.

1. Sao chép `backend/.env.example` thành `backend/.env.local`, điền kết nối JDBC
   Session pooler cổng **5432** với `sslmode=require`, username và frontend origin.
   Tài khoản DB phải sở hữu và có quyền tạo bảng trong schema `kotoba`.
2. Chạy backend tại thư mục dự án (script hỏi mật khẩu DB bằng ô nhập ẩn):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\start.ps1
```

3. Sao chép `frontend/.env.example` thành `frontend/.env.local`, đặt
   `VITE_API_URL=http://localhost:8080/api`, sau đó chạy trong `frontend`:

```sh
npm ci
npm run dev
```

`VITE_AUTH_MODE=server` là chế độ mặc định. Để thử giao diện không cần backend,
đặt `VITE_AUTH_MODE=demo`, khởi động lại Vite. Chế độ demo có 10 từ mẫu và lưu trong
trình duyệt; không tự chuyển dữ liệu demo vào tài khoản.
`npm run build` tạo `frontend/dist`. Cache Maven của script nằm trên ổ D trong
`.maven-repository` và được Git bỏ qua.

Với DB mới chưa có bảng, để `KOTOBA_DB_BASELINE=false` (mặc định). Riêng DB đã được
tạo sẵn đúng hai bảng V1, dùng `KOTOBA_DB_BASELINE=true` để Flyway ghi nhận V1 lần
đầu. Không dùng baseline để bỏ qua schema không tương thích.

## Import Excel và AI

Chọn **Import Excel**, chọn file `.xlsx`, `.xls` hoặc `.csv`, chọn sheet và xem
trước rồi bấm **Nhập … từ**. Cần cột **Từ vựng** và **Nghĩa**; **Cách đọc**,
**Ví dụ**, **Bản dịch** có thể để trống. Ô Ví dụ có thể gồm `Câu: …` và `Dịch: …`.
Từ trùng và dòng lỗi được đánh dấu và bỏ qua, không ghi đè từ cũ. Tối đa 10 MB và
1.000 dòng/lượt. Import không gọi AI.

`OPENAI_API_KEY` chỉ đặt ở backend. Có thể để trống nếu nhập tay hoặc import Excel.
Gợi ý AI chỉ điền những ô còn trống, giữ nội dung người dùng đã nhập.

## Kiểm tra

Chạy `npm test` và `npm run build` trong `frontend`.
Chạy `mvn test` trong `backend`; khi dùng cache ổ D, thêm
`-Dmaven.repo.local="D:\Tieng Nhat Web 3\.maven-repository"`.
