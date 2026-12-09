# ⚙️ PlayNEX Backend API & Realtime Server

Phân hệ Backend của nền tảng **PlayNEX**, xây dựng trên Node.js, Express.js, Mongoose 8 và Socket.IO.

## 1. Cấu trúc Thư mục (`src/`)
* `config/`: Kết nối MongoDB (`db.js`) và cấu hình cổng thanh toán VNPay (`vnpayConfig.js`).
* `constants/`: Định nghĩa tập trung `ROLES`, `BOOKING_STATUS`, `PAYMENT_METHODS`, `HTTP_STATUS`.
* `models/`: 16 Mongoose Schemas (`User`, `Profile`, `PasswordReset`, `Venue`, `Court`, `Booking`, `OwnerRequest`, `Rating`, `Post`, `PostParticipant`, `Comment`, `Friendship`, `Message`, `Notification`, `SystemSetting`, `AuditLog`).
* `validations/` & `middlewares/`: Kiểm tra dữ liệu đầu vào (`express-validator` + `validateMiddleware`), xác thực JWT & phân quyền RBAC (`authMiddleware`), kiểm tra chủ sở hữu (`checkOwnership`), xử lý lỗi tập trung (`errorMiddleware`).
* `services/` & `controllers/`: Xử lý nghiệp vụ đặt sân chống xung đột (khóa `Court.lockVersion` trong Transaction), tính giá linh hoạt theo múi giờ `Asia/Ho_Chi_Minh` (GMT+7), vé QR ký số `HMAC-SHA256`, ký số VNPay `HMAC-SHA512`, đối soát hoa hồng sàn động theo `SystemSetting`, phân xử tranh chấp cọc và nhật ký kiểm toán `AuditLog`.
* `sockets/`: Quản lý kết nối WebSocket có xác thực JWT (`index.js`, `notificationSocket.js`, `chatSocket.js`).
* `database/seeds/`: Bộ khởi tạo dữ liệu mẫu chuẩn hóa (`npm run seed`).
* `tests/unit/`: Bộ kiểm thử đơn vị tự động 9 suites / 34+ kịch bản (`npm test`).

## 2. Lệnh Thực thi
```bash
npm install
cp .env.example .env
npm run dev     # Chạy chế độ phát triển với nodemon
npm start       # Chạy chế độ production
npm run seed    # Nạp dữ liệu mẫu (SystemSetting, Users, Profiles, Venues & Courts)
npm test        # Thực thi toàn bộ 34+ Unit Tests tự động (node:test)
```
