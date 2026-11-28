# 📋 PLAYNEX - BẢNG THEO DÕI TIẾN ĐỘ & NHẬT KÝ PHÁT TRIỂN (PROJECT TRACKING & CHANGELOG)

> **Mục đích**: Tài liệu theo dõi tập trung (*Single Source of Truth*) ghi nhận toàn bộ kiến trúc, nghiệp vụ cốt lõi và lịch sử chuẩn hóa dự án phục vụ bảo vệ Luận văn Tốt nghiệp ngành Công nghệ Thông tin.

---

## 📌 THÔNG TIN CHUNG DỰ ÁN
* **Tên dự án**: PlayNEX - Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng
* **Quy mô**: Luận văn / Đồ án Tốt nghiệp Đại học ngành Công nghệ Thông tin
* **Tech Stack**:
  * **Backend**: Node.js, Express.js, MongoDB 7.0 (Mongoose 8), Socket.IO (JWT Authenticated), `express-validator`, `bcryptjs`, `nodemailer`, `multer`.
  * **Frontend**: Vue 3 (Composition API `<script setup>`), Pinia, Vue Router 4, Vite, Tailwind CSS 3, FontAwesome.
  * **DevOps / Testing / Docs**: Docker, Docker Compose, Nginx SPA & WebSocket Proxy, Node.js Unit Test Runner (`node:test`), Từ điển dữ liệu 14 bảng, Tài liệu kiến trúc, Postman Collection.

---

## 🏛️ LƯU Ý NGHIỆP VỤ & BẢO MẬT CỐT LÕI (CRITICAL BUSINESS LOGIC)

1. **Phân quyền hệ thống chặt chẽ (RBAC)**:
   * Đăng ký mới mặc định luôn là `player`; API cập nhật hồ sơ cá nhân chặn tuyệt đối chỉnh sửa `role` và `permissions` (chống leo thang đặc quyền).
   * `owner`: Nâng cấp thông qua phê duyệt `OwnerRequest` của Admin; quản lý `Venue`, `Court`, `pricingRules`, xác nhận ca chơi và tất toán hoa hồng 5%.
   * `admin`: Phê duyệt đối tác chủ sân, cơ sở sân, bài đăng cộng đồng, đánh giá; khóa/mở khóa tài khoản và cơ sở sân; theo dõi số liệu hệ thống thực tế.

2. **Quy trình Đặt sân, Tính giá GMT+7 & Thanh toán VNPay**:
   * Tính giá phía Server theo từng bước 30 phút chuẩn hóa múi giờ `Asia/Ho_Chi_Minh` (GMT+7).
   * Chống trùng lịch & chống *Write Skew Anomaly* dưới Snapshot Isolation bằng khóa phiên bản `Court.lockVersion` kết hợp giao dịch nguyên tử.
   * Đặt cọc VNPay (30% / 50% / 100%) sử dụng chữ ký `HMAC-SHA512`, đối khớp số tiền cọc cho cả đơn lẻ và cụm nhiều sân (`group_id`), khóa chế độ mô phỏng `isMock` khi chạy `production`.

3. **Giao tiếp Thời gian thực có Xác thực (Authenticated Socket.IO)**:
   * Xác thực JWT ngay tại bắt tay kết nối `io.use(...)`; khóa phòng `user_{userId}` theo token và giới hạn phòng `admin_notifications` cho riêng `admin`.
   * Truyền phát tức thì cả Thông báo hệ thống (`new_notification`) và Tin nhắn trò chuyện trực tiếp (`receive_message`, `new_chat_message`).

---

## 🛠️ NHẬT KÝ CHUẨN HÓA & RÀ SOÁT CHẤT LƯỢNG

| Mốc thời gian | Hạng mục | Chi tiết hoàn thiện |
| :--- | :--- | :--- |
| **Giai đoạn 1–5** | **Xây dựng Hệ thống Cốt lõi** | Hoàn thiện 14 Mongoose Models, hệ thống Đặt sân, Cộng đồng ghép kèo, Kết bạn/Nhắn tin, Quản trị Admin và Thanh toán cọc VNPay. |
| **Giai đoạn 6 (2026-11-28)** | **Rà soát Phản biện & Chuẩn hóa Toàn diện LVTN** | - **Bảo mật**: Vá lỗ hổng leo thang đặc quyền `PUT /api/auth/profile` & `/register`; thêm xác thực JWT cho Socket.IO; chống IDOR trên thông báo & tất toán hoa hồng; ẩn `business_license_url` khỏi tìm kiếm công khai; khóa `isMock` VNPay trên `production` và đối khớp số tiền cọc.<br>- **Nghiệp vụ & CSDL**: Chuẩn hóa múi giờ `Asia/Ho_Chi_Minh` trong `Court.js` & lịch trống; bổ sung khóa `Court.lockVersion` chống Write Skew; sửa toàn bộ schema Notification khi đặt sân/cọc VNPay/duyệt đánh giá; sửa lỗi `StrictPopulateError` ở quản trị bình luận & bổ sung trạng thái `'locked'` cho `Venue`; thay chỉ số sức khỏe giả bằng đo lường thật từ OS/Node.js/Mongoose.<br>- **Kiến trúc & Frontend**: Đấu nối thực tế `constants/` & `validations/` vào tất cả routes; kết nối `DefaultLayout`/`AdminLayout`/`AuthLayout` tại `App.vue`; chuyển Chat sang nhận tin nhắn thời gian thực qua Socket.IO; dọn dẹp file thừa và xử lý triệt để cảnh báo CSS `:deep()`.<br>- **Testing, DevOps & Tài liệu**: Tạo `.gitignore`, `.dockerignore`, `nginx.conf` (SPA fallback + proxy API/WebSocket); viết lại 12 Unit Tests thực tế (`npm test` đạt 12/12 pass); đồng bộ `README.md`, `data_dictionary.md` (đủ 14 bảng) và `playnex_api_collection.json`. |
