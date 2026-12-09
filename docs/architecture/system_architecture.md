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
|  - Routing Layer (14 module routes: auth, venue, court, booking,        |
|                   equipmentRental, post, recommendation, social,        |
|                   payment, admin, aiChatbot, notification...)           |
|  - Middleware Layer: authMiddleware (JWT RBAC), checkOwnership,         |
|                      validateMiddleware (express-validator), errorHandler|
|  - Validation & Constants Layer: validations/*, constants/*             |
|  - Controller & Service Layer: Xử lý nghiệp vụ đặt sân, phiếu thuê dụng |
|                                cụ 5 trạng thái, tính giá GMT+7, VNPay,  |
|                                Vé QR HMAC-SHA256, Điểm uy tín Laplace   |
|  - Background Worker: Auto-Expire Unpaid VNPay Hold (chu kỳ 60 giây)    |
|  - Realtime Socket Layer: sockets/index.js (JWT Auth), chatSocket,      |
|                           notificationSocket, slot_released broadcast   |
|  - Data Access Layer: 17 Mongoose ODM Schemas + Geospatial Haversine    |
+-------------------------------------------------------------------------+
                                   |
                                   v
+-------------------------------------------------------------------------+
|                   PERSISTENCE LAYER (MongoDB 7.0)                       |
|  - 17 Collections với Compound Indexes, Text Indexes và TTL Index       |
+-------------------------------------------------------------------------+
```

---

### 2. Ma trận Phân quyền Hệ thống & Ranh giới Quản trị Thực tế (RBAC & Marketplace Governance)

Mọi tài khoản đăng ký mới qua `/api/auth/register` đều mặc định mang vai trò `player`. Để trở thành `owner`, người dùng phải nộp hồ sơ qua `/api/owner-requests` và được `admin` phê duyệt (chống leo thang đặc quyền trên toàn bộ API cập nhật hồ sơ). Ranh giới giữa **Chủ sân (`owner` — vận hành thương mại cơ sở sân & kho dụng cụ)** và **Quản trị viên (`admin` — quản trị pháp lý, đối soát tài chính, trọng tài tranh chấp & cấu hình sàn)** được phân tách chặt chẽ:

| Chức năng nghiệp vụ | Khách (Guest) | Người chơi (`player`) | Chủ sân (`owner`) | Quản trị viên (`admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Tìm kiếm cụm sân, xem lịch trống & đánh giá | ✅ | ✅ | ✅ | ✅ |
| Đặt sân (1 sân / cụm sân), Cọc VNPay & Báo cáo khiếu nại cọc | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Đặt thuê dụng cụ độc lập theo khung giờ & hủy phiếu giữ kho (`EquipmentRental`) | ❌ | ✅ | ✅ *(trừ sân mình)* | ✅ |
| Quản lý Kho tài sản dụng cụ, POS thuê lẻ tại quầy, Bàn giao thế chấp & Kiểm thu đền bù | ❌ | ❌ | ✅ | ❌ |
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
2. Mở phiên giao dịch `session.withTransaction` (trên MongoDB 7.0 Replica Set `rs0` được cấu hình sẵn trong `docker-compose.yml`):
   * Thực hiện thao tác ghi tăng bộ đếm khóa phiên bản trên bản ghi sân con được chọn:
     `Court.updateOne({ _id: court_id }, { $inc: { lockVersion: 1 } }, { session })` (hoặc `updateMany` đối với cụm nhiều sân).
   * **Chống Cross-Entity Write Skew trên Kho dụng cụ:** Nếu đơn đặt sân có đi kèm thuê dụng cụ (`equipment_items.length > 0`), giao dịch đồng thời tăng `Venue.lockVersion` trong cùng phiên `session`, đảm bảo xung đột tập ghi với cả luồng khách thuê dụng cụ độc lập (`standalone_online`).
   * Nhờ thao tác ghi này, nếu có 2 request đồng thời đặt cùng 1 sân hoặc cùng 1 thiết bị cuối cùng trong kho, MongoDB sẽ phát hiện xung đột tập ghi (`WriteConflict`), tự động hủy và thử lại giao dịch thứ hai sau khi giao dịch thứ nhất đã commit.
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

5. **Phân hệ Quản lý Kho Tài sản & Vòng đời Cho thuê Dụng cụ 5 Trạng thái (`EquipmentRental.js`, `equipmentRentalService.js`):**
   * Được thiết kế như một **luồng nghiệp vụ cốt lõi độc lập song hành với Đặt sân**, hỗ trợ **3 kênh giao dịch**: `with_booking` (thuê kèm đơn đặt sân), `standalone_online` (người chơi đi ghép kèo đặt giữ riêng vợt/giày/bóng theo khung giờ & kích cỡ mà không cần đặt sân) và `walk_in_pos` (phiếu thuê lẻ tại quầy lễ tân miễn hoa hồng sàn).
   * Tồn kho khả dụng của thiết bị $k$ trong khoảng thời gian $[t_1, t_2)$ trừ cả số lượng đang cách ly bảo trì (`maintenance_quantity`) lẫn tổng số lượng đang giữ/cho mượn (`reserved`, `handed_over`) mà không đếm trùng giữa `EquipmentRental` và `Booking` cũ:
     $$Q_{\text{avail}}(k, t_1, t_2) = \max\Big(0,\; \big(Q_{\text{total}}(k) - Q_{\text{maint}}(k)\big) - \sum_{r \in \mathcal{R}_{\text{active}}(t_1, t_2)} q_r(k)\Big)$$
   * Chống xung đột đặt giữ kho đồng thời bằng khóa phiên bản `Venue.lockVersion` trong giao dịch nguyên tử; vận hành khép kín qua **5 trạng thái**: `reserved` (khóa kho theo giờ) $\rightarrow$ `handed_over` (bàn giao & ghi nhận thế chấp CCCD / cọc tiền / thẻ SV) $\rightarrow$ `returned` (kiểm thu đủ, giải phóng kho & hoàn trả thế chấp) hoặc `damaged` (lập biên bản hư hỏng/mất, thu `compensation_fee` & **tự động chuyển số lượng hỏng sang `maintenance_quantity`**) / `cancelled`.

6. **Chia Tiền Quỹ Kèo Có Trọng Số & Sinh Mã Napas 247 VietQR (`splitBillService.js`):**
   * Tổng quỹ trận đấu $P = C_{\text{court}} + C_{\text{equip}} + C_{\text{extra}}$ được phân bổ cho $n$ thành viên theo trọng số đóng góp $w_i \in \{0, 0.5, 1, 2\}$, làm tròn chẵn $1.000\text{đ}$ cho các thành viên phụ và cân bằng chính xác phần dư về Chủ kèo ($i = h$):
     $$a_i = 1000 \cdot \text{round}\left(\frac{P \cdot w_i}{1000 \sum_j w_j}\right) \;\forall i \neq h, \qquad a_h = P - \sum_{i \neq h} a_i$$
   * Kết hợp đồng bộ tự động danh sách `PostParticipant` từ bài đăng ghép kèo liên kết (`Post.booking_id`) và phát hành mã QR chuyển khoản chuẩn Napas 247 (`VietQR`).

7. **Trợ lý AI Đa Cổng LLM Kết Hợp Truy Xuất Dữ Liệu Thật — Grounded RAG (`aiChatbotService.js`):**
   * Định tuyến linh hoạt giữa `Google Gemini`, `Groq (Llama 3.3 70B)`, `OpenAI` và bộ suy luận RAG nội bộ dự phòng; mọi câu trả lời đều được neo (grounded) trực tiếp vào dữ liệu sân bãi, giá thuê, kho dụng cụ và kèo cộng đồng thời gian thực từ MongoDB.

8. **Phân tích Tài chính Đa Kỳ & Đối chiếu Chuỗi Cơ sở Chủ sân (`ownerRevenueAnalyticsService.js`):**
   * Tách bạch kế toán giữa Doanh thu ghi nhận hợp lệ (`confirmed`/`completed`, không hoàn cọc), Dòng tiền thực thu, Đơn chờ duyệt và Tỷ lệ hủy; đối chiếu tăng trưởng Period-over-Period (`PoP %`) chuẩn GMT+7 và xếp hạng hiệu suất ngang giữa các cơ sở sân / sân con.
   * **Đồng bộ Sổ cái Hoa hồng 3 bên (`Admin` – `Owner` – `VNPay`):** Chỉ ghi nhận công nợ phải thu và quyết toán đối với các ca chơi / phiếu thuê dụng cụ độc lập đã hoàn thành (`status = 'completed'`, `owner_confirmed_completed = true` hoặc `end_time <= now`), tuyệt đối không ghi đè sớm trạng thái các ca đặt trước trong tương lai.

9. **Quy tắc Chốt hủy Đơn (`Cancellation Cutoff`) & Đối chứng Khiếu nại Hai Chiều:**
   * Đơn đã xác nhận hoặc đã đặt cọc VNPay chỉ được tự hủy trực tuyến trước giờ bắt đầu tối thiểu `cancellationCutoffHours` (mặc định **6 giờ**, cấu hình động trên `SystemSetting`). Hủy hợp lệ trước hạn (hoặc do Chủ sân chủ động hủy đơn đã cọc) tự động mở hồ sơ hoàn tiền cọc ưu tiên; đồng thời đóng các bài đăng tuyển đồng đội liên kết (`Post.booking_id`) và chỉ tính phạt `TrustScore` khi lỗi hủy thuộc về Người chơi (`cancelled_by !== 'owner' && cancelled_by !== 'admin'`).
   * Khi phát sinh khiếu nại (`BOOKING_DISPUTE`), hệ thống thông báo đồng thời cho cả `Admin` và `Owner`; Chủ sân gửi nội dung giải trình đối chứng (`owner_dispute_response`) để Ban quản trị đối chiếu hai chiều trước khi ra phán quyết hoàn cọc hay bác bỏ.

---

### 6. Định hướng Mở rộng Thực tế (Future Enhancements)

1. **Phân quyền Nhân viên Trực quầy (`staff` / Sub-account theo Ca):** Bổ sung tài khoản phụ trực thuộc `owner` chỉ được phép quét vé QR Check-in, tạo đơn POS khách vãng lai và bàn giao/thu hồi dụng cụ thế chấp, không truy cập được báo cáo lợi nhuận ròng hay chỉnh sửa pháp lý cơ sở sân.
2. **Đặt lịch Cố định Định kỳ theo Tháng / Quý (`Recurring Subscription Bookings`):** Hỗ trợ câu lạc bộ và nhóm khách quen giữ lịch cố định hàng tuần (ví dụ tối Thứ 3 & Thứ 5 suốt quý) kèm thanh toán theo kỳ và kiểm tra xung đột hàng loạt.
3. **Cổng Đối soát & Giải ngân Tự động (`Automated Split Payout / Escrow Settlement`):** Tích hợp API chi hộ tự động cấn trừ tiền cọc khách thanh toán qua cổng trung gian với phí hoa hồng sàn theo chu kỳ đối soát T+1/T+7.
