# Sports Booking Backend — Bước 1-4: Setup + Auth + Venue/Court + Booking

Backend Node.js/Express/MongoDB cho nền tảng Đặt sân Thể thao & Kết nối Cộng đồng.

Đã hoàn thành:
- **Bước 1-2**: khởi tạo project, kết nối DB, đăng ký/đăng nhập JWT, phân quyền 3 role (`player`, `owner`, `admin`).
- **Bước 3**: CRUD Venue (cơ sở) + Court (sân lẻ) cho Owner, kiểm duyệt bởi Admin.
- **Bước 4**: Logic đặt sân — lấy lịch trống theo ngày, tạo Booking có chống trùng khung giờ
  bằng MongoDB Transaction, tính giá linh hoạt theo khung giờ/ngày trong tuần.

## 1. Cài đặt

```bash
npm install
cp .env.example .env
# Sửa lại MONGO_URI trong .env (MongoDB local hoặc MongoDB Atlas)
# Sửa lại JWT_SECRET thành một chuỗi ngẫu nhiên, đủ dài, giữ bí mật
```

## 2. Chạy server

```bash
npm run dev   # dùng nodemon, tự restart khi sửa code
# hoặc
npm start
```

Mặc định chạy tại `http://localhost:5000`.

## 3. Cấu trúc thư mục

```
src/
  config/db.js               # Kết nối MongoDB
  models/
    User.js                  # name, email, password, role...
    Venue.js                 # Cơ sở thể thao (owner_id, address, status duyệt...)
    Court.js                 # Sân lẻ thuộc Venue (sport_type, pricingRules...)
    Booking.js                # Đơn đặt sân (start_time, end_time, status...)
  services/
    authService.js
    venueService.js
    courtService.js
    bookingService.js         # Logic chống trùng lịch + tính giá
  controllers/
    authController.js
    venueController.js
    courtController.js
    bookingController.js
  routes/
    authRoutes.js
    venueRoutes.js
    courtRoutes.js
    bookingRoutes.js
  middlewares/
    authMiddleware.js         # protect (verify JWT), authorize(...roles)
    checkOwnership.js         # Kiểm tra quyền sở hữu Venue/Court
    errorMiddleware.js        # 404 + xử lý lỗi tập trung
  utils/generateToken.js
  app.js      # Cấu hình Express, đăng ký route
  server.js   # Điểm khởi chạy
```

## 4. Các API đã có

### Auth

| Method | Endpoint            | Quyền truy cập      | Mô tả                          |
|--------|----------------------|----------------------|---------------------------------|
| GET    | `/api/health`         | Public               | Kiểm tra server còn sống        |
| POST   | `/api/auth/register`  | Public               | Đăng ký (role: player/owner)   |
| POST   | `/api/auth/login`     | Public               | Đăng nhập, trả về JWT          |
| GET    | `/api/auth/me`        | Private (cần token)  | Lấy thông tin user hiện tại    |

### Venue (Cơ sở)

| Method | Endpoint                     | Quyền truy cập         | Mô tả                                    |
|--------|-------------------------------|--------------------------|--------------------------------------------|
| GET    | `/api/venues`                  | Public                   | Tìm kiếm venue đã duyệt (query: area, keyword, page, limit) |
| GET    | `/api/venues/pending`          | Admin                    | Danh sách venue đang chờ duyệt              |
| GET    | `/api/venues/:id`               | Public                   | Chi tiết 1 venue                           |
| POST   | `/api/venues`                  | Owner                    | Đăng ký venue mới (status='pending')       |
| PUT    | `/api/venues/:id`               | Owner (chủ sở hữu)/Admin | Sửa thông tin venue                        |
| DELETE | `/api/venues/:id`               | Owner (chủ sở hữu)/Admin | Xóa venue                                  |
| PATCH  | `/api/venues/:id/review`        | Admin                    | Duyệt/từ chối venue (`status: approved\|rejected`) |

### Court (Sân lẻ)

| Method | Endpoint                              | Quyền truy cập            | Mô tả                          |
|--------|-----------------------------------------|------------------------------|----------------------------------|
| GET    | `/api/venues/:venueId/courts`            | Public                       | Danh sách sân của 1 venue        |
| POST   | `/api/venues/:venueId/courts`            | Owner của venue đó / Admin   | Tạo sân mới                      |
| GET    | `/api/courts/:id`                        | Public                       | Chi tiết 1 sân                   |
| PUT    | `/api/courts/:id`                        | Owner của venue cha / Admin  | Sửa sân (giá, tên, pricingRules) |
| DELETE | `/api/courts/:id`                        | Owner của venue cha / Admin  | Xóa sân                          |
| GET    | `/api/courts/:id/availability?date=YYYY-MM-DD` | Public                 | Lịch trống/đã đặt trong ngày      |

### Booking (Đặt sân)

| Method | Endpoint                        | Quyền truy cập              | Mô tả                                       |
|--------|-----------------------------------|--------------------------------|------------------------------------------------|
| POST   | `/api/bookings`                    | Private (mọi role đăng nhập)   | Tạo đơn đặt sân (chống trùng lịch)             |
| GET    | `/api/bookings/me`                 | Private                        | Lịch sử đặt sân của tôi                        |
| GET    | `/api/bookings/venue/:venueId`     | Owner của venue đó / Admin      | Danh sách đơn đặt của 1 venue (chủ sân xem)   |
| PATCH  | `/api/bookings/:id/cancel`         | Private (chính người đặt)       | Tự hủy đơn của mình                            |
| PATCH  | `/api/bookings/:id/status`         | Owner của venue liên quan/Admin | Xác nhận/hủy/hoàn thành + đánh dấu đã thanh toán |

### Ví dụ đăng ký

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Nguyễn Văn A",
    "email": "a@example.com",
    "password": "123456",
    "phone": "0901234567",
    "role": "owner"
  }'
```

Response:
```json
{
  "success": true,
  "message": "Đăng ký thành công",
  "data": {
    "user": { "_id": "...", "name": "Nguyễn Văn A", "role": "owner", ... },
    "token": "eyJhbGciOi..."
  }
}
```

### Ví dụ đăng nhập

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "a@example.com", "password": "123456"}'
```

### Ví dụ gọi API cần đăng nhập

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <token nhận được ở bước login>"
```

### Ví dụ luồng Venue → Court → Booking

```bash
# 1. Owner tạo venue (cần token của user role=owner)
curl -X POST http://localhost:5000/api/venues \
  -H "Authorization: Bearer <owner_token>" -H "Content-Type: application/json" \
  -d '{"name":"Sân ABC","address":"123 Lê Lợi, Q1","area":"Quận 1"}'

# 2. Admin duyệt venue (cần token role=admin), dùng venue _id ở bước 1
curl -X PATCH http://localhost:5000/api/venues/<venue_id>/review \
  -H "Authorization: Bearer <admin_token>" -H "Content-Type: application/json" \
  -d '{"status":"approved"}'

# 3. Owner tạo sân (Court) trong venue
curl -X POST http://localhost:5000/api/venues/<venue_id>/courts \
  -H "Authorization: Bearer <owner_token>" -H "Content-Type: application/json" \
  -d '{
    "name": "Sân số 1",
    "sport_type": "football",
    "defaultPricePerHour": 200000,
    "pricingRules": [
      {"dayType":"weekday","startTime":"06:00","endTime":"17:00","pricePerHour":150000},
      {"dayType":"weekday","startTime":"17:00","endTime":"23:00","pricePerHour":250000}
    ]
  }'

# 4. Xem lịch trống của sân trong ngày
curl "http://localhost:5000/api/courts/<court_id>/availability?date=2026-08-15"

# 5. Player đặt sân
curl -X POST http://localhost:5000/api/bookings \
  -H "Authorization: Bearer <player_token>" -H "Content-Type: application/json" \
  -d '{
    "court_id": "<court_id>",
    "start_time": "2026-08-15T19:00:00",
    "end_time": "2026-08-15T21:00:00",
    "payment_method": "cash"
  }'
# Nếu gọi lại với cùng khung giờ -> trả về lỗi 409 "Khung giờ này đã có người đặt"
```

## 5. Ghi chú bảo mật quan trọng

- Mật khẩu được hash bằng `bcryptjs` trước khi lưu DB, không bao giờ trả về trong response.
- Route `/register` **không cho phép** tự đăng ký role `admin` — chỉ nhận `player` hoặc `owner`.
  Tài khoản admin cần được tạo thủ công (seed script) hoặc qua API riêng do admin quản lý sau này.
- Middleware `authorize('owner', 'admin')` dùng để giới hạn quyền ở các route sau này,
  ví dụ: chỉ `owner` và `admin` mới được tạo Venue (Bước 3-4).
- Đã có validate input (`express-validator`) cho email, password, phone, role.

## 6. Lưu ý quan trọng về MongoDB Transaction

Logic chống trùng lịch trong `bookingService.createBooking` dùng **MongoDB
Transaction** (`session.withTransaction`) để đảm bảo 2 request đặt cùng 1
khung giờ chạy song song không thể cùng thành công.

- **MongoDB Atlas** (cloud): mặc định đã là Replica Set, transaction hoạt động luôn, không cần cấu hình thêm.
- **MongoDB local cài qua apt/brew (standalone)**: transaction sẽ báo lỗi vì cần Replica Set.
  Cách khắc phục nhanh cho môi trường dev:
  ```bash
  # Khởi tạo mongod với 1 node replica set
  mongod --replSet rs0 --dbpath /path/to/data
  # Sau đó vào mongosh chạy 1 lần:
  rs.initiate()
  ```
  Rồi dùng `MONGO_URI=mongodb://127.0.0.1:27017/sports_booking?replicaSet=rs0`.

## 7. Bước tiếp theo (Bước 5-6)

- API CRUD cho Bài đăng cộng đồng (Posts/Matches — "cáp kèo") + Bình luận.
- Xây dựng Frontend: trang chủ tìm kiếm, trang chi tiết sân có Calendar (FullCalendar.io),
  Dashboard cho Chủ sân, trang Bảng tin cộng đồng.
