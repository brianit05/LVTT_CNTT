# SânViệt — Frontend (Bước 6)

Frontend Vue.js 3 + Vite cho nền tảng Đặt sân Thể thao & Kết nối Cộng đồng.
Kết nối trực tiếp với `sports-booking-backend` (xem README của backend để chạy API trước).

## 1. Cài đặt & chạy

```bash
npm install
cp .env.example .env
# Sửa VITE_API_URL nếu backend không chạy ở localhost:5000

npm run dev       # chạy dev server (mặc định http://localhost:5173)
npm run build     # build production vào thư mục dist/
npm run preview   # xem thử bản build
```

**Lưu ý:** cần chạy `sports-booking-backend` song song (xem README trong thư mục đó) và
đảm bảo `CLIENT_URL` trong `.env` của backend trỏ đúng về `http://localhost:5173` để CORS hoạt động.

## 2. Công nghệ đã dùng

| Hạng mục | Thư viện |
|---|---|
| Framework | Vue.js 3 (Composition API + `<script setup>`) |
| Routing | Vue Router 4 (SPA, có route guard theo role) |
| State management | Pinia (`stores/auth.js` — trạng thái đăng nhập) |
| HTTP client | Axios (`services/api.js` — tự gắn JWT, tự xử lý 401) |
| UI | Tailwind CSS 3 (custom design tokens riêng, không dùng theme mặc định) |
| Lịch/khung giờ | Component tự viết dạng "lưới đèn pha" (xem mục 4) — đã cài sẵn `@fullcalendar/vue3` nếu muốn mở rộng thêm view lịch tháng/tuần cho Dashboard |

## 3. Cấu trúc thư mục

```
src/
  main.js              # Khởi tạo app, gắn Pinia + Router
  App.vue              # Layout gốc: Navbar + RouterView + Footer
  router/index.js      # Định nghĩa route + guard (requiresAuth, requiresOwner)
  stores/auth.js        # Pinia store: login, register, logout, session
  services/
    api.js              # Axios instance dùng chung
    pricing.js           # Tính giá ước tính theo khung giờ (đồng bộ logic backend)
  components/
    Navbar.vue
  views/
    HomeView.vue          # Trang chủ — hero tối màu + thanh tìm kiếm lớn
    SearchResultsView.vue # Kết quả tìm kiếm sân
    VenueDetailView.vue   # Chi tiết sân — LƯỚI ĐÈN PHA chọn khung giờ + đặt sân
    LoginView.vue / RegisterView.vue
    MyBookingsView.vue    # Lịch sử đặt sân của người dùng
    CommunityFeedView.vue # Bảng tin "cáp kèo" — đăng bài, bình luận
    OwnerDashboardView.vue # Dashboard chủ sân — venue/court, đơn đặt, thống kê
    NotFoundView.vue
```

## 4. Về hệ thống thiết kế (Design System)

Giao diện lấy cảm hứng từ **"sân cỏ dưới đèn pha ban đêm"** thay vì theme SaaS chung chung:

- **Màu** (`tailwind.config.js`): `pitch` (#0F1B14 — đêm sân cỏ), `turf` (#2F6B3C — xanh cỏ),
  `flood` (#F5E6A8 — ánh đèn pha), `chalk` (#F7F5EF — nền sáng), `whistle` (#D64541 — cảnh báo).
- **Font**: `Oswald` (display, kiểu biển sân vận động) + `Inter` (nội dung/UI) + `JetBrains Mono` (số liệu, giờ giấc).
- **Signature**: khung giờ đặt sân ở `VenueDetailView.vue` hiển thị dạng **lưới đèn pha** —
  mỗi khung giờ là 1 ô sáng (còn trống) hoặc tối (đã đặt), người dùng bấm chọn giờ bắt đầu
  rồi giờ kết thúc để tạo booking, thay vì dùng bảng lịch dạng Excel nhàm chán.

Class tiện ích cho signature element nằm trong `src/style.css` (`.slot-light`, `.slot-light--free`,
`.slot-light--selected`, `.slot-light--booked`, `.slot-light--past`).

## 5. Luồng người dùng đã hoàn thiện

- **Player**: Trang chủ → tìm kiếm → xem chi tiết sân → chọn khung giờ trên lưới đèn pha →
  đặt sân → xem lịch sử đặt ở "Lịch đặt của tôi" → đăng bài/bình luận ở Bảng tin cộng đồng.
- **Owner**: Đăng ký với role "Chủ sân" → vào Dashboard → tạo cơ sở (chờ Admin duyệt) →
  thêm sân + giá → xem/duyệt/hủy đơn đặt của khách, đánh dấu đã thanh toán → xem thống kê nhanh.
- **Admin**: Hiện chưa có trang riêng trong UI (API `/api/venues/pending` và
  `/api/venues/:id/review` đã sẵn sàng ở backend) — có thể gọi trực tiếp qua Postman/curl,
  hoặc mở rộng thêm 1 view `AdminDashboardView.vue` tương tự Owner Dashboard nếu cần.

## 6. Việc còn để mở rộng thêm (ngoài phạm vi 6 bước ban đầu)

- Trang Admin riêng để duyệt venue qua giao diện (thay vì API trực tiếp).
- Upload ảnh thật cho Venue/Court (hiện dùng placeholder) — tích hợp Cloudinary/S3 theo đặc tả.
- Tích hợp Google Maps API để hiển thị vị trí + tính khoảng cách.
- Thanh toán online qua VNPAY/Momo (hiện chỉ có `payment_method: cash`).
- Chat trực tiếp giữa người chơi (Socket.io) — hiện chỉ có bình luận công khai trên bài đăng.
- Quản lý Đội bóng (Team) — có trong đặc tả gốc nhưng chưa nằm trong 6 bước thực hiện.
