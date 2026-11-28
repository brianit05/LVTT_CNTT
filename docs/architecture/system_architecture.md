# 🏛️ TÀI LIỆU THIẾT KẾ KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE DESIGN)
## Luận văn Tốt nghiệp CNTT: Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng PlayNEX

---

### 1. Mô hình Kiến trúc Phân tầng (Layered Architecture)

Hệ thống được thiết kế theo kiến trúc Client–Server phân tầng rõ ràng, kết hợp giao thức RESTful HTTP và kết nối song công thời gian thực WebSocket (Socket.IO có xác thực JWT):

```
+-------------------------------------------------------------------------+
|                     CLIENT LAYER (Vue 3 + Vite + Pinia)                 |
|  - Layouts: DefaultLayout, AdminLayout, AuthLayout (gắn kết tại App.vue)|
|  - Views: Home, Search, VenueDetail, MyBookings, Community, Messages,   |
|           OwnerDashboard, OwnerRegistration, AdminSystem, VNPay...      |
|  - State Management (Pinia): auth, chat, adminNotification, toast       |
|  - Services & Composables: api (Axios JWT), notificationSocket,         |
|                            pricing, useCurrency, useSocket, use3DTilt   |
+-------------------------------------------------------------------------+
                                   |
               RESTful API (JSON)  |  WebSocket (Socket.IO + JWT Handshake)
                                   v
+-------------------------------------------------------------------------+
|                   BACKEND API LAYER (Node.js / Express)                 |
|  - Routing Layer (12 module routes: auth, venue, court, booking, ...)   |
|  - Middleware Layer: authMiddleware (JWT RBAC), checkOwnership,         |
|                      validateMiddleware (express-validator), errorHandler|
|  - Validation & Constants Layer: validations/*, constants/*             |
|  - Controller & Service Layer: Xử lý nghiệp vụ đặt sân, tính giá GMT+7, |
|                                chữ ký số VNPay HMAC-SHA512, hoa hồng 5% |
|  - Realtime Socket Layer: sockets/index.js (JWT Auth), chatSocket,      |
|                           notificationSocket                            |
|  - Data Access Layer: 14 Mongoose ODM Schemas                           |
+-------------------------------------------------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------------+
|                   PERSISTENCE LAYER (MongoDB 7.0)                       |
|  - 14 Collections với Compound Indexes, Text Indexes và TTL Index       |
+-------------------------------------------------------------------------+
```

---

### 2. Ma trận Phân quyền Hệ thống (Role-Based Access Control — RBAC)

Mọi tài khoản đăng ký mới qua `/api/auth/register` đều mặc định mang vai trò `player`. Để trở thành `owner`, người dùng phải nộp hồ sơ qua `/api/owner-requests` và được `admin` phê duyệt (chống leo thang đặc quyền trên toàn bộ API cập nhật hồ sơ).

| Chức năng nghiệp vụ | Khách (Guest) | Người chơi (`player`) | Chủ sân (`owner`) | Quản trị viên (`admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Tìm kiếm cụm sân, xem lịch trống & đánh giá | ✅ | ✅ | ✅ | ✅ |
| Đặt sân (1 sân hoặc cụm sân liên tiếp) & Cọc VNPay | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Đánh giá sân (sau khi hoàn tất buổi chơi & thanh toán) | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Đăng bài "cáp kèo", xin tham gia kèo & bình luận | ❌ | ✅ | ✅ | ✅ |
| Kết bạn & Nhắn tin trực tiếp Realtime (Socket.IO) | ❌ | ✅ | ✅ | ✅ |
| Gửi hồ sơ đăng ký làm Chủ sân đối tác | ❌ | ✅ | ➖ | ➖ |
| Đăng ký Cụm sân mới (kèm giấy phép kinh doanh) | ❌ | ❌ | ✅ | ✅ |
| Cấu hình Sân con & Biểu phí khung giờ (`pricingRules`) | ❌ | ❌ | ✅ | ✅ |
| Duyệt đơn đặt sân, xác nhận đã chơi & tất toán hoa hồng 5% | ❌ | ❌ | ✅ | ✅ |
| Phê duyệt Chủ sân, Cơ sở sân, Bài đăng & Đánh giá | ❌ | ❌ | ❌ | ✅ |
| Khóa tài khoản / Khóa sân vi phạm & Giám sát toàn sàn | ❌ | ❌ | ❌ | ✅ |

---

### 3. Thuật toán Phòng chống Xung đột Đặt sân & Chống Write Skew Anomaly

MongoDB Multi-document Transactions mặc định vận hành ở mức cô lập **Snapshot Isolation**. Nếu hai giao dịch song song cùng kiểm tra `Booking.findOne(...)` trên khung giờ trống và chỉ thực hiện `Booking.create(...)` (hai bản ghi mới có `_id` rời nhau), Snapshot Isolation sẽ không tự phát hiện xung đột ghi (*Write Skew Anomaly*).

Để giải quyết triệt để bài toán này ở mức Hệ quản trị CSDL, `bookingService.createBooking` áp dụng cơ chế **Khóa ghi lạc quan trên thực thể cha (`Court.lockVersion`) kết hợp Giao dịch nguyên tử**:
1. Kiểm tra hợp lệ đầu vào: `end_time > start_time`, thời lượng tối thiểu $\ge 30$ phút, `start_time` ở tương lai, `venue.status === 'approved'`, và người đặt không phải chủ sở hữu sân.
2. Mở phiên giao dịch `session.withTransaction`:
   * Thực hiện thao tác ghi tăng bộ đếm khóa phiên bản trên bản ghi sân con được chọn:
     `Court.updateOne({ _id: court_id }, { $inc: { lockVersion: 1 } }, { session })` (hoặc `updateMany` đối với cụm nhiều sân).
   * Nhờ thao tác ghi này, nếu có 2 request đồng thời đặt cùng 1 sân, MongoDB sẽ phát hiện xung đột tập ghi (`WriteConflict`) trên bản ghi `Court`, tự động hủy và thử lại giao dịch thứ hai sau khi giao dịch thứ nhất đã commit.
   * Kiểm tra điều kiện giao nhau của 2 khoảng thời gian $[A, B)$ và $[C, D)$:
     `status IN ['pending', 'confirmed'] AND start_time < Request.end_time AND end_time > Request.start_time`.
   * Nếu phát hiện giao nhau $\rightarrow$ Ném lỗi `409 Conflict`.
   * Nếu hợp lệ $\rightarrow$ Tính giá phía Server theo từng bước 30 phút chuẩn hóa múi giờ `Asia/Ho_Chi_Minh` (GMT+7) và lưu đơn đặt sân.

---

### 4. Thiết kế Thanh toán Cọc VNPay & Bảo mật WebSocket

1. **Thanh toán Cọc VNPay (30% / 50% / 100%):**
   * `vnpayService.js` triển khai chuẩn giao thức VNPay v2.1.0 sử dụng chữ ký số `HMAC-SHA512` trên chuỗi tham số đã sắp xếp theo thứ tự từ điển.
   * Tại `paymentController.js`, cả luồng `Return URL` và `IPN Webhook` đều kiểm tra chữ ký hợp lệ, kiểm tra tính bất biến (`!booking.deposit_paid`), đối khớp chính xác số tiền thanh toán với tổng tiền cọc của đơn/nhóm sân (`group_id`), và từ chối tuyệt đối cờ mô phỏng `isMock` khi `NODE_ENV=production`.
2. **Bảo mật Kênh Realtime (Socket.IO):**
   * Mọi kết nối tới Socket.IO đều bắt buộc đi qua middleware `io.use(...)` xác thực JWT token.
   * Server tự động định tuyến người dùng vào phòng `user_{userId}` dựa trên danh tính từ JWT (chặn giả mạo `userId`) và chỉ cho phép tài khoản có `role === 'admin'` tham gia phòng `admin_notifications`.
