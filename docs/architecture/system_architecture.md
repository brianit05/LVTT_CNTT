# 🏛️ TÀI LIỆU THIẾT KẾ KIẾN TRÚC HỆ THỐNG (SYSTEM ARCHITECTURE DESIGN)
## Đồ án Tốt nghiệp: Hệ thống Đặt sân Thể thao PlayNEX

---

### 1. Mô hình Kiến trúc Tổng thể (Layered Architecture)

Hệ thống được thiết kế theo mô hình phân tầng chuẩn công nghiệp (Separation of Concerns):

```
+-------------------------------------------------------------+
|                  CLIENT LAYER (Vue 3 + Vite)                |
|  - Layouts (DefaultLayout, AdminLayout, AuthLayout)         |
|  - Views (Home, Search, Booking, Community, Owner Dashboard)|
|  - Components (Common UI, Domain-specific Subcomponents)    |
|  - State Management: Pinia Store (Auth, Booking, Socket)    |
|  - Composables: useSocket, useCurrency, usePagination...    |
+-------------------------------------------------------------+
                               |  HTTP RESTful & WebSocket (Socket.IO)
                               v
+-------------------------------------------------------------+
|                  BACKEND API LAYER (Node.js/Express)        |
|  - Routing Layer (authRoutes, bookingRoutes, venueRoutes...) |
|  - Validation Layer (express-validator schemas & middleware)|
|  - Controller Layer (Request mapping & Response format)     |
|  - Service Layer (Core Business Logic, Conflict Check)      |
|  - Socket Layer (Realtime Chat & Notification Handlers)     |
|  - Data Access Layer (Mongoose ODM Models)                  |
+-------------------------------------------------------------+
                               |  TCP / IP
                               v
+-------------------------------------------------------------+
|                  PERSISTENCE LAYER (MongoDB 7.0)            |
|  - Users, Venues, Courts, Bookings, Posts, Notifications... |
+-------------------------------------------------------------+
```

---

### 2. Mô hình Phân quyền Hệ thống (Role-Based Access Control - RBAC)

| Chức năng | Khách vãng lai | Người dùng (Player) | Chủ sân (Owner) | Quản trị viên (Admin) |
| :--- | :---: | :---: | :---: | :---: |
| Xem danh sách sân & Tìm kiếm | ✅ | ✅ | ✅ | ✅ |
| Đặt sân & Thanh toán | ❌ | ✅ | ✅ | ✅ |
| Đăng bài, giao lưu cộng đồng | ❌ | ✅ | ✅ | ✅ |
| Nhắn tin realtime | ❌ | ✅ | ✅ | ✅ |
| Đăng ký làm đối tác Chủ sân | ❌ | ✅ | ➖ | ➖ |
| Quản lý Cụm sân & Sân con | ❌ | ❌ | ✅ | ✅ |
| Cấu hình Bảng giá theo khung giờ | ❌ | ❌ | ✅ | ✅ |
| Duyệt/Từ chối đơn đặt sân | ❌ | ❌ | ✅ | ✅ |
| Xem Báo cáo Doanh thu cá nhân | ❌ | ❌ | ✅ | ❌ |
| Phê duyệt hồ sơ Chủ sân mới | ❌ | ❌ | ❌ | ✅ |
| Quản trị người dùng & bài viết | ❌ | ❌ | ❌ | ✅ |

---

### 3. Quy trình Kiểm tra Xung đột Lịch Đặt Sân (Booking Conflict Prevention Algorithm)

Để đảm bảo không bao giờ xảy ra tình trạng 2 khách hàng đặt trùng 1 sân con trong cùng 1 khung giờ:
1. Khi có yêu cầu đặt sân: `Court_ID`, `Start_Time`, `End_Time`.
2. Truy vấn cơ sở dữ liệu tìm các đơn hiện có thỏa mãn:
   - `court_id == Request.Court_ID`
   - `status in ['pending', 'confirmed']`
   - `start_time < Request.End_Time AND end_time > Request.Start_Time`
3. Nếu tìm thấy ít nhất 1 bản ghi thỏa mãn $\rightarrow$ Ném lỗi `409 Conflict: Khung giờ đã có người đặt`.
4. Nếu không có xung đột $\rightarrow$ Tạo mới đơn đặt sân ở trạng thái `pending` và phát tín hiệu Realtime Socket đến Chủ sân.
