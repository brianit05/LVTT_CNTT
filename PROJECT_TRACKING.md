# 📋 PLAYNEX - BẢNG THEO DÕI TIẾN ĐỘ & NHẬT KÝ PHÁT TRIỂN (PROJECT TRACKING & CHANGELOG)

> **Mục đích**: File này là tài liệu theo dõi duy nhất (*Single Source of Truth*) ghi nhận toàn bộ các hạng mục đã hoàn thành, các thay đổi đã thực hiện, các công việc tồn đọng và các lưu ý nghiệp vụ quan trọng.
> **Quy tắc bắt buộc**: Trước khi thực hiện bất kỳ chỉnh sửa nào trong mã nguồn, AI và Lập trình viên phải đọc lại file này để nắm rõ bối cảnh, tránh sửa nhầm, tránh xung đột logic và cập nhật lại file sau khi hoàn thành.

---

## 📌 THÔNG TIN CHUNG DỰ ÁN
* **Tên dự án**: PlayNEX - Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng
* **Quy mô**: Đồ án tốt nghiệp / Luận văn ngành Công nghệ Thông tin (Kỹ thuật phần mềm)
* **Tech Stack**:
  * **Backend**: Node.js, Express.js, MongoDB (Mongoose), Socket.IO, JWT, Nodemailer, Multer.
  * **Frontend**: Vue 3 (Composition API / Pinia), Vite, Tailwind CSS, Vue Router, Lucide / FontAwesome Icons.
  * **DevOps / Docs**: Docker, Docker Compose, Postman Collection, Sơ đồ ERD, Data Dictionary, Architecture Docs.

---

## 🏛️ LƯU Ý NGHIỆP VỤ CỐT LÕI (CRITICAL BUSINESS LOGIC)
*(Cần đọc kỹ trước khi sửa bất kỳ logic nào để không làm gãy hệ thống)*

1. **Phân quyền hệ thống (RBAC)**:
   * `ADMIN`: Toàn quyền quản trị hệ thống, duyệt yêu cầu đăng ký chủ sân (`OwnerRequest`), quản lý người dùng, duyệt/xóa bài viết vi phạm, cấu hình hệ thống.
   * `OWNER` (Chủ sân): Quản lý địa điểm sân (`Venue`), danh sách sân con (`Court`), biểu phí theo khung giờ, duyệt/xác nhận lịch đặt sân, theo dõi doanh thu.
   * `PLAYER` / `USER` (Khách hàng): Tìm kiếm sân, đặt sân (chọn ngày, khung giờ, sân con), quản lý lịch sử đặt, tham gia cộng đồng (đăng bài, bình luận, kết bạn, nhắn tin realtime).

2. **Quy trình Đặt sân (Booking Flow)**:
   * Khách hàng chọn Sân con (`Court`) + Ngày (`Date`) + Khung giờ (`Time Slots`).
   * Kiểm tra trùng lặp lịch (*Conflict Checking*): Không cho phép 2 đơn cùng đặt 1 sân con trong cùng 1 khung giờ nếu đơn trước đã được `pending` hoặc `confirmed`.
   * Trạng thái đơn đặt sân: `pending` -> `confirmed` / `cancelled` -> `completed`.
   * Gửi thông báo realtime (Socket.IO) và Email thông báo khi trạng thái đơn thay đổi.

3. **Giao tiếp Realtime (Socket.IO)**:
   * Kênh Chat: Trao đổi trực tiếp giữa Người dùng - Chủ sân, Người dùng - Người dùng (`sockets/chatSocket.js`).
   * Kênh Thông báo: Bắn thông báo tức thì cho phòng Admin (`admin_notifications`) và từng User (`user_{userId}`).

---

## ✅ 1. CÁC TÍNH NĂNG & HẠNG MỤC ĐÃ HOÀN THÀNH (COMPLETED)

### Giai đoạn 1: Chuẩn hóa Backend (Đã hoàn thành)
- [x] Tạo hằng số tập trung `constants/` (`roles.constant.js`, `bookingStatus.constant.js`, `httpStatus.constant.js`).
- [x] Tách tầng Validation schema độc lập `validations/` (`authValidation.js`, `bookingValidation.js`, `venueValidation.js`, `postValidation.js`).
- [x] Tạo middleware validate tự động `middlewares/validateMiddleware.js`.
- [x] Module hóa Socket.IO vào thư mục `sockets/` (`index.js`, `notificationSocket.js`, `chatSocket.js`).
- [x] Xây dựng bộ Database Seeders `database/seeds/` (`userSeed.js`, `venueSeed.js`, `index.js`) nạp sẵn tài khoản Admin, Chủ sân, Người dùng và các sân mẫu.

### Giai đoạn 2: Tái cấu trúc Frontend (Đã hoàn thành)
- [x] Tạo tầng Layouts `layouts/` (`DefaultLayout.vue`, `AdminLayout.vue`, `AuthLayout.vue`).
- [x] Tạo Base Components dùng chung `components/common/` (`BaseButton.vue`, `BaseBadge.vue`, `BaseModal.vue`, `LoadingSpinner.vue`).
- [x] Phân rã & xây dựng sub-components chuyên biệt:
  - `components/owner/OwnerStatsCards.vue`
  - `components/community/CreatePostCard.vue`
  - `components/search/SearchFilterSidebar.vue`

### Giai đoạn 3: Bổ sung Composables & Utils (Đã hoàn thành)
- [x] Xây dựng bộ Vue 3 Composables `composables/`:
  - `composables/useCurrency.js`: Format tiền tệ VNĐ và số học.
  - `composables/useDebounce.js`: Tối ưu tìm kiếm và lọc dữ liệu.
  - `composables/usePagination.js`: Quản lý phân trang.
  - `composables/useSocket.js`: Quản lý kết nối và join room Socket.IO.

### Giai đoạn 4: DevOps, Testing & Tài liệu Luận văn (Đã hoàn thành)
- [x] Cấu hình Dockerization: `docker-compose.yml`, `sports-booking-backend/Dockerfile`, `sports-booking-frontend/Dockerfile`.
- [x] Xây dựng thư mục tài liệu luận văn tốt nghiệp `docs/`:
  - `docs/database/data_dictionary.md`: Từ điển dữ liệu chi tiết 14 collections MongoDB.
  - `docs/architecture/system_architecture.md`: Tài liệu kiến trúc phân tầng, phân quyền RBAC & thuật toán phòng chống xung đột đặt sân.
  - `docs/api/playnex_api_collection.json`: Bộ Postman API Collection chuẩn RESTful.
- [x] Bổ sung Automated Unit Tests `tests/unit/` (`auth.test.js`, `booking.test.js`).

---

## 🛠️ 2. NHẬT KÝ THAY ĐỔI & CHỈNH SỬA (CHANGELOG / MODIFICATIONS)

| Ngày / Mốc | Khu vực thay đổi | Chi tiết thay đổi | Người thực hiện / Ghi chú |
| :--- | :--- | :--- | :--- |
| **2026-09-22** | **Project Architecture & Tracking** | - Đánh giá toàn diện kiến trúc dự án phục vụ Luận văn tốt nghiệp CNTT.<br>- Tạo file `PROJECT_TRACKING.md` làm tài liệu theo dõi tiến độ. | AI Assistant & Dev Team |
| **2026-09-22** | **Phase 1: Backend Standardization** | - Tạo `constants/` (`roles`, `bookingStatus`, `httpStatus`).<br>- Tạo `validations/` và `middlewares/validateMiddleware.js`.<br>- Module hóa Socket.IO vào `sockets/`.<br>- Tạo `database/seeds/` và script `npm run seed`. | AI Assistant & Dev Team |
| **2026-09-22** | **Phase 2: Frontend Layouts & Components** | - Tạo `layouts/` (`DefaultLayout`, `AdminLayout`, `AuthLayout`).<br>- Tạo Base Components (`BaseButton`, `BaseModal`, `BaseBadge`, `LoadingSpinner`).<br>- Tạo sub-components (`OwnerStatsCards`, `CreatePostCard`, `SearchFilterSidebar`). | AI Assistant & Dev Team |
| **2026-09-22** | **Phase 3: Composables & Utils** | - Tạo `useCurrency`, `useDebounce`, `usePagination`, `useSocket`. | AI Assistant & Dev Team |
| **2026-09-22** | **Phase 4: DevOps, Docs & Testing** | - Tạo `docker-compose.yml`, 2 Dockerfiles cho FE và BE.<br>- Tạo `docs/` (`data_dictionary.md`, `system_architecture.md`, `playnex_api_collection.json`).<br>- Tạo `tests/unit/` cho Backend. | AI Assistant & Dev Team |
| **2026-09-22** | **Phase 5: VNPay Payment Gateway Integration** | - Mở rộng `Booking` schema lưu trữ thông tin cọc (`deposit_amount`, `deposit_rate`, `deposit_paid`, `vnpay_transaction_no`).<br>- Viết `vnpayService.js` (HMAC-SHA512 checksum, URL generator, checksum verify).<br>- Tạo `paymentController.js` và `paymentRoutes.js` (`/create-vnpay-url`, `/vnpay-return`, `/vnpay-ipn`).<br>- Tạo màn hình `VNPayReturnView.vue` và route `/payment/vnpay-return`.<br>- Tích hợp lựa chọn Cọc Online VNPay (30%/50%/100%) tại `VenueDetailView.vue`.<br>- Hiển thị trạng thái cọc và số tiền cần thu tại `MyBookingsView.vue` và `OwnerDashboardView.vue`.<br>- Bổ sung automated unit test cho `vnpayService`. | AI Assistant & Dev Team |

---

## ⏳ 3. CÁC HẠNG MỤC CÓ THỂ MỞ RỘNG THÊM (FUTURE EXTENSIONS)
- [x] Tích hợp thêm Cổng thanh toán VNPay Sandbox trực tiếp để cọc tiền sân.
- [ ] Bổ sung báo cáo PDF xuất hóa đơn đặt sân cho Chủ sân.

