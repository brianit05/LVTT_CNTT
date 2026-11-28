# 📋 PLAYNEX - BẢNG THEO DÕI TIẾN ĐỘ & NHẬT KÝ PHÁT TRIỂN (PROJECT TRACKING & CHANGELOG)

> **Mục đích**: Tài liệu theo dõi tập trung (*Single Source of Truth*) ghi nhận toàn bộ kiến trúc, nghiệp vụ cốt lõi và lịch sử chuẩn hóa dự án phục vụ bảo vệ Luận văn Tốt nghiệp ngành Công nghệ Thông tin.

---

## 📌 THÔNG TIN CHUNG DỰ ÁN
* **Tên dự án**: PlayNEX - Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng
* **Quy mô**: Luận văn / Đồ án Tốt nghiệp Đại học ngành Công nghệ Thông tin
* **Tech Stack**:
  * **Backend**: Node.js, Express.js, MongoDB 7.0 (Mongoose 8), Socket.IO (JWT Authenticated), `express-validator`, `bcryptjs`, `nodemailer`, `multer`.
  * **Frontend**: Vue 3 (Composition API `<script setup>`), Pinia, Vue Router 4, Vite, Tailwind CSS 3, FontAwesome.
  * **DevOps / Testing / Docs**: Docker, Docker Compose, Nginx SPA & WebSocket Proxy, Node.js Unit Test Runner (`node:test`), Từ điển dữ liệu 16 bảng, Tài liệu kiến trúc, Postman Collection.

---

## 🏛️ LƯU Ý NGHIỆP VỤ & BẢO MẬT CỐT LÕI (CRITICAL BUSINESS LOGIC)

1. **Phân quyền hệ thống & Ranh giới Quản trị Sàn (RBAC & Marketplace Governance)**:
   * Đăng ký mới mặc định luôn là `player`; API cập nhật hồ sơ cá nhân chặn tuyệt đối chỉnh sửa `role` và `permissions` (chống leo thang đặc quyền).
   * `owner`: Nâng cấp thông qua phê duyệt `OwnerRequest` của Admin; độc quyền vận hành thương mại cơ sở sân (`Venue`, `Court`, `pricingRules`, giờ mở/đóng cửa `open_time`/`close_time`, tạo đơn POS vãng lai miễn hoa hồng, phản hồi đánh giá khách hàng và tất toán hoa hồng qua cổng VNPay `HMAC-SHA512`). Mọi thay đổi thông tin pháp lý trên sân đã duyệt tự động chuyển về `pending` để Admin tái thẩm định; cấm xóa cứng sân/sân con đã phát sinh lịch sử giao dịch.
   * `admin`: Không can thiệp sửa giá sân hay duyệt đơn đặt sân thay Chủ sân; tập trung thẩm định pháp lý đối tác & cơ sở sân, đối soát công nợ hoa hồng theo từng Chủ sân (nhắc nợ / khóa cụm sân vượt trần nợ), phân xử tranh chấp & hoàn cọc (`dispute_status`), cấu hình động tham số vận hành sàn (`SystemSetting`) và lưu vết kiểm toán bất biến (`AuditLog`).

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
| **Giai đoạn 7 (2026-11-28)** | **Bổ sung 5 Tính năng Nâng cao & Thuật toán Chuyên sâu** | - **1. Auto-Expire 15m VNPay Hold**: Tiến trình nền tự động giải phóng khung giờ đặt sân cọc VNPay chưa thanh toán sau 15 phút, bắn sự kiện Socket `slot_released` cập nhật lịch sân thời gian thực.<br>- **2. Trust Score & Membership Tier**: Thuật toán tính điểm uy tín có làm trơn Laplace $\text{TrustScore} = \text{round}(\frac{\text{completed} + 2}{\text{completed} + \text{cancelled} + 2} \times 100)$ và phân hạng tự động cho cả Người chơi (Tân binh $\rightarrow$ Kim Cương) lẫn Đối tác Chủ sân.<br>- **3. Vé điện tử QR Ký số `HMAC-SHA256` & Cổng Check-in + Hóa đơn PDF**: Cấp mã vé `PNX-<BookingId>-<Sig>` chống giả mạo bằng `crypto.timingSafeEqual`, cổng quét/xác thực Check-in cho Chủ sân và xuất hóa đơn A4/PDF.<br>- **4. Hệ Gợi ý Đa tiêu chí (Multi-Criteria Recommendation Engine)**: Chấm điểm tương thích `%` cho Kèo cộng đồng và Đề xuất Sân thể thao kết hợp hành vi đặt sân, môn yêu thích, khung giờ, Bayesian Rating và khoảng cách địa lý.<br>- **5. Định vị Haversine GPS & Bản đồ tương tác OpenStreetMap**: Tính khoảng cách đường chim bay theo mặt cầu Trái Đất ($R = 6371\text{ km}$), lọc sân gần vị trí người dùng và nhúng bản đồ tương tác kèm chỉ đường.<br>- **Kiểm thử tự động**: Nâng cấp lên **24/24 Unit Tests** trên 7 test suites (`npm test` pass 100%). |
| **Giai đoạn 8 (2026-11-28)** | **Chuẩn hóa Nghiệp vụ Thực tế Chủ sân vs Admin & Quản trị Sàn** | - **Loại bỏ quyền chồng chéo / rủi ro**: Tái thẩm định pháp lý tự động (`status = 'pending'`) khi Chủ sân đổi tên/địa chỉ/giấy phép sân đã duyệt; chặn xóa cứng `Venue`/`Court` đã có lịch sử đặt sân (`409` $\rightarrow$ dùng `isArchived`/`isActive`); nâng cấp tất toán hoa hồng Chủ sân sang cổng VNPay ký số `HMAC-SHA512` (`COMM-<ownerId>`); gỡ quyền Admin duyệt đơn `confirmed` thay Chủ sân và gỡ quyền Admin sửa giá sân con của Chủ sân; chuyển kiểm duyệt bài "cáp kèo" sang lọc từ khóa tự động duyệt tức thì + cơ chế cộng đồng báo cáo vi phạm (`reportCount >= 3` tự động cách ly).<br>- **Bổ sung cho Chủ sân**: Quầy POS tạo đơn khách vãng lai (`OwnerWalkInModal.vue`, miễn hoa hồng sàn), giao diện quản lý Sân con & khung giá giờ vàng/cuối tuần (`OwnerCourtPricingModal.vue`), cấu hình giờ mở/đóng cửa riêng từng cụm sân (`open_time`, `close_time`) & lưu trữ sân (`isArchived`), phản hồi công khai đánh giá khách hàng (`owner_reply`).<br>- **Bổ sung cho Admin**: Sổ cái công nợ hoa hồng từng Chủ sân kèm nhắc nợ & khóa cụm sân vượt hạn mức, quy trình phân xử khiếu nại & hoàn cọc (`dispute_status`), cấu hình động tham số vận hành sàn (`SystemSetting.js`) và Nhật ký kiểm toán bất biến (`AuditLog.js`, `AdminSettingsAuditTab.vue`).<br>- **Kiểm thử & Tài liệu**: Nâng cấp lên **34/34 Unit Tests** trên 9 test suites (`npm test` pass 100%) và cập nhật Từ điển dữ liệu đủ **16 Collections**. |
