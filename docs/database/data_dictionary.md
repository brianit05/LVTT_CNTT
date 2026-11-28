# 📚 TỪ ĐIỂN DỮ LIỆU CƠ SỞ DỮ LIỆU (DATABASE DATA DICTIONARY)
## Hệ thống Nền tảng Đặt sân Thể thao PlayNEX

Tài liệu này mô tả chi tiết các Collections chính trong cơ sở dữ liệu MongoDB của hệ thống PlayNEX.

---

### 1. Collection `users` (Quản lý Người dùng & Tài khoản)
| Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `_id` | ObjectId | Có | Mã định danh duy nhất của người dùng |
| `name` | String | Có | Họ và tên hiển thị |
| `email` | String (Unique) | Có | Địa chỉ Email dùng đăng nhập |
| `password` | String (Hash) | Có | Mật khẩu đã được mã hóa bằng `bcrypt` |
| `phone` | String | Không | Số điện thoại liên hệ (10 chữ số) |
| `role` | String (Enum) | Có | Vai trò: `player`, `owner`, `admin` (mặc định `player`) |
| `avatar` | String | Không | Đường dẫn ảnh đại diện |
| `isActive` | Boolean | Có | Trạng thái tài khoản (mặc định `true`) |
| `createdAt` | Date | Có | Thời gian tạo tài khoản |
| `updatedAt` | Date | Có | Thời gian cập nhật gần nhất |

---

### 2. Collection `venues` (Quản lý Cụm sân / Cơ sở thể thao)
| Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `_id` | ObjectId | Có | Mã định danh cơ sở thể thao |
| `owner_id` | ObjectId (Ref: User) | Có | Mã chủ sân sở hữu |
| `name` | String | Có | Tên cơ sở / cụm sân |
| `description` | String | Không | Giới thiệu chi tiết |
| `detailed_address`| String | Có | Địa chỉ chi tiết (số nhà, đường) |
| `region` | String | Không | Quận / Huyện |
| `province` | String | Không | Tỉnh / Thành phố |
| `sports` | Array<String> | Có | Danh sách các môn thể thao hỗ trợ |
| `amenities` | Array<String> | Không | Danh sách tiện ích (Wifi, Tắm, Bãi đỗ...) |
| `images` | Array<String> | Không | Danh sách hình ảnh thực tế |
| `rating` | Number | Có | Điểm đánh giá trung bình (0.0 - 5.0) |
| `ratingCount` | Number | Có | Tổng số lượt đánh giá |
| `slug` | String (Unique) | Có | Đường dẫn tĩnh thân thiện SEO |
| `status` | String (Enum) | Có | Trạng thái duyệt: `pending`, `approved`, `rejected` |

---

### 3. Collection `courts` (Quản lý Sân con trong cụm sân)
| Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `_id` | ObjectId | Có | Mã định danh sân con |
| `venue_id` | ObjectId (Ref: Venue) | Có | Thuộc cụm sân nào |
| `name` | String | Có | Tên sân (Ví dụ: "Sân 5 số 1", "Sân Tennis A") |
| `sport_type` | String (Enum) | Có | Môn: `football`, `badminton`, `tennis`, `pickleball` |
| `capacity` | Number | Không | Sức chứa người chơi |
| `defaultPricePerHour` | Number | Có | Giá thuê mặc định theo giờ (VNĐ) |
| `pricingRules` | Array<Object> | Không | Biểu phí theo khung giờ cao điểm / cuối tuần |
| `isActive` | Boolean | Có | Trạng thái hoạt động (bảo trì = false) |

---

### 4. Collection `bookings` (Quản lý Đơn đặt sân)
| Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `_id` | ObjectId | Có | Mã đơn đặt sân |
| `user_id` | ObjectId (Ref: User) | Có | Người thực hiện đặt sân |
| `court_id` | ObjectId (Ref: Court) | Có | Sân con được đặt |
| `venue_id` | ObjectId (Ref: Venue) | Có | Cụm sân tương ứng |
| `start_time` | Date | Có | Thời gian bắt đầu đá/chơi |
| `end_time` | Date | Có | Thời gian kết thúc |
| `total_price` | Number | Có | Tổng tiền thuê sân (VNĐ) |
| `status` | String (Enum) | Có | Trạng thái: `pending`, `confirmed`, `cancelled`, `completed` |
| `payment_method`| String (Enum) | Có | `cash`, `bank_transfer`, `vnpay` |
| `paid` | Boolean | Có | Đã thanh toán hay chưa |
| `note` | String | Không | Ghi chú của khách hàng |
| `cancel_reason` | String | Không | Lý do hủy đơn (nếu có) |
