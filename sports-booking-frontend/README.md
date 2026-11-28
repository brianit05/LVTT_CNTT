# 🎨 PlayNEX Frontend (Vue 3 + Vite + Pinia)

Phân hệ giao diện người dùng SPA của nền tảng **PlayNEX**, thiết kế theo ngôn ngữ thị giác thể thao hiện đại (`pitch` / `turf` / `flood`).

## 1. Điểm nhấn Kiến trúc & Giao diện
* **Tầng Layouts chuẩn hóa (`src/layouts/`):** `DefaultLayout.vue` (trang người dùng/chủ sân), `AdminLayout.vue` (hệ thống quản trị), `AuthLayout.vue` (đăng nhập/đăng ký/thanh toán) được điều phối động tại `App.vue` và `router/index.js`.
* **Quản lý trạng thái tập trung (`src/stores/`):** `auth.js` (phiên JWT & tự động làm mới hồ sơ), `adminNotification.js` (thông báo thời gian thực qua Socket.IO), `chat.js` (đồng bộ hội thoại và bạn bè), `toast.js`.
* **Trải nghiệm Đặt sân trực quan (`VenueDetailView.vue`):** Chọn khung giờ dạng "lưới đèn pha", hỗ trợ đặt 1 sân hoặc cụm nhiều sân liên tiếp, ước tính giá tự động theo khung giờ và chọn mức đặt cọc VNPay (30% / 50% / 100%).
* **Đóng gói Production (`Dockerfile` + `nginx.conf`):** Hỗ trợ định tuyến SPA (`try_files`) và Reverse Proxy cho cả REST API `/api/`, ảnh tĩnh `/uploads/` và WebSocket `/socket.io/`.

## 2. Lệnh Thực thi
```bash
npm install
cp .env.example .env
npm run dev       # Chạy Vite dev server tại http://localhost:5173
npm run build     # Biên dịch bản production ra thư mục dist/
npm run preview   # Xem thử bản build production
```
