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
|  - Routing Layer (13 module routes: auth, venue, court, booking,        |
|                   post, recommendation, social, payment, admin...)      |
|  - Middleware Layer: authMiddleware (JWT RBAC), checkOwnership,         |
|                      validateMiddleware (express-validator), errorHandler|
|  - Validation & Constants Layer: validations/*, constants/*             |
|  - Controller & Service Layer: Xử lý nghiệp vụ đặt sân, tính giá GMT+7, |
|                                VNPay HMAC-SHA512, Vé QR HMAC-SHA256,    |
|                                Điểm uy tín Laplace, Gợi ý Đa tiêu chí   |
|  - Background Worker: Auto-Expire Unpaid VNPay Hold (chu kỳ 60 giây)    |
|  - Realtime Socket Layer: sockets/index.js (JWT Auth), chatSocket,      |
|                           notificationSocket, slot_released broadcast   |
|  - Data Access Layer: 16 Mongoose ODM Schemas + Geospatial Haversine    |
+-------------------------------------------------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------------+
|                   PERSISTENCE LAYER (MongoDB 7.0)                       |
|  - 16 Collections với Compound Indexes, Text Indexes và TTL Index       |
+-------------------------------------------------------------------------+
```

---

### 2. Ma trận Phân quyền Hệ thống & Ranh giới Quản trị Thực tế (RBAC & Marketplace Governance)

Mọi tài khoản đăng ký mới qua `/api/auth/register` đều mặc định mang vai trò `player`. Để trở thành `owner`, người dùng phải nộp hồ sơ qua `/api/owner-requests` và được `admin` phê duyệt (chống leo thang đặc quyền trên toàn bộ API cập nhật hồ sơ). Ranh giới giữa **Chủ sân (`owner` — vận hành thương mại cơ sở sân)** và **Quản trị viên (`admin` — quản trị pháp lý, đối soát tài chính, trọng tài tranh chấp & cấu hình sàn)** được phân tách chặt chẽ:

| Chức năng nghiệp vụ | Khách (Guest) | Người chơi (`player`) | Chủ sân (`owner`) | Quản trị viên (`admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Tìm kiếm cụm sân, xem lịch trống & đánh giá | ✅ | ✅ | ✅ | ✅ |
| Đặt sân (1 sân / cụm sân), Cọc VNPay & Báo cáo khiếu nại cọc | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Đánh giá sân (sau khi hoàn tất buổi chơi & thanh toán) | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Đăng bài "cáp kèo" (tự động duyệt bài sạch), báo cáo bài vi phạm | ❌ | ✅ | ✅ | ✅ |
| Kết bạn & Nhắn tin trực tiếp Realtime (Socket.IO) | ❌ | ✅ | ✅ | ✅ |
| Gửi hồ sơ đăng ký làm Chủ sân đối tác (`become_owner`) | ❌ | ✅ | ➖ | ➖ |
| Đăng ký Cụm sân mới, cấu hình giờ mở/đóng cửa & lưu trữ (`isArchived`) | ❌ | ❌ | ✅ *(tái duyệt nếu đổi pháp lý)* | ❌ |
| Quản lý Sân con, Biểu phí giờ vàng/cuối tuần (`pricingRules`) & POS Vãng lai | ❌ | ❌ | ✅ | ❌ |
| Duyệt đơn đặt sân, Check-in QR, phản hồi đánh giá & nộp hoa hồng VNPay | ❌ | ❌ | ✅ | ❌ *(không duyệt thay Chủ sân)* |
| Phê duyệt Chủ sân, Cơ sở sân, Bài đăng bị báo cáo & Đánh giá | ❌ | ❌ | ❌ | ✅ |
| Đối soát công nợ hoa hồng, Nhắc nợ / Khóa sân quá hạn & Xử lý tranh chấp hoàn cọc | ❌ | ❌ | ❌ | ✅ |
| Cấu hình tham số hệ thống (`SystemSetting`) & Tra cứu Nhật ký kiểm toán (`AuditLog`) | ❌ | ❌ | ❌ | ✅ |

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

---

### 5. Các Thuật toán & Cơ chế Nghiệp vụ Nâng cao (Advanced Engineering Features)

1. **Tự động Giải phóng Giữ chỗ Quá hạn 15 phút (`Auto-Expire Unpaid VNPay Hold`):**
   * Tiến trình nền chạy chu kỳ 60 giây tại `server.js` kết hợp kiểm tra tức thời tại `bookingService.getAvailability` tự động hủy các đơn đặt sân chọn phương thức `vnpay`, trạng thái `pending`, `deposit_paid = false` có `createdAt <= now - 15 phút`, đồng thời phát sóng sự kiện WebSocket `slot_released` để giao diện làm mới lịch sân theo thời gian thực.

2. **Chỉ số Uy tín Làm trơn Laplace & Phân hạng Thành viên Tự động (`reputationService.js`):**
   * Để tránh hiện tượng phạt cực đoan khi kích thước mẫu nhỏ (*Small-Sample Zero-Frequency Problem*), điểm uy tín nhận sân của người chơi sử dụng công thức **Laplace Smoothing ($+2$)**:
     $$\text{TrustScore} = \text{round}\left( \frac{N_{\text{completed}} + 2}{N_{\text{completed}} + N_{\text{cancelled}} + 2} \times 100 \right)$$
   * Kết hợp điểm hoạt động tích lũy $\text{XP} = 10 \cdot N_{\text{completed}} + 3 \cdot N_{\text{posts}} + 2 \cdot N_{\text{ratings}}$ để phân hạng tự động từ **Tân binh** $\rightarrow$ **Đồng** $\rightarrow$ **Bạc** $\rightarrow$ **Vàng** $\rightarrow$ **Kim Cương** (và hệ thống hạng **Đối tác Xác thực / Vàng / Bạch Kim** riêng cho Chủ sân).

3. **Vé Điện tử QR Ký số `HMAC-SHA256` & Cổng Check-in Chống Giả mạo (`ticketService.js`):**
   * Mỗi đơn đặt sân sinh chữ ký mật mã 12 ký tự Hex trên chuỗi chuẩn hóa `bookingId|userId|startTimeISO` bằng khóa bí mật máy chủ `TICKET_HMAC_SECRET`.
   * Khi Chủ sân quét/nhập mã vé tại cổng `POST /api/bookings/verify-checkin`, hệ thống kiểm tra bằng `crypto.timingSafeEqual` (chống *Timing Side-Channel Attack*), chặn sử dụng lại vé đã Check-in (`checked_in = true`) và hỗ trợ xuất hóa đơn A4/PDF.

4. **Hệ Gợi ý Đa tiêu chí (`recommendationService.js`) & Khoảng cách Mặt cầu Haversine (`geoService.js`):**
   * Khoảng cách địa không gian giữa tọa độ GPS người dùng $(\phi_1, \lambda_1)$ và cụm sân $(\phi_2, \lambda_2)$ được tính bằng công thức **Haversine** ($R = 6371\text{ km}$):
     $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right)$$
   * Điểm đề xuất sân kết hợp 4 tiêu chí trọng số: độ khớp môn thể thao ($35$), suy giảm mũ theo khoảng cách $30 \cdot e^{-d/12}$ ($30$), chất lượng đánh giá bình quân **Bayesian Rating** $\frac{v}{v+m}R + \frac{m}{v+m}C$ ($20$), và mức độ tương thích ngân sách lịch sử ($15$).
