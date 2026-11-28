# 📚 TỪ ĐIỂN DỮ LIỆU CƠ SỞ DỮ LIỆU (DATABASE DATA DICTIONARY)
## Luận văn Tốt nghiệp CNTT: Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng PlayNEX

Tài liệu này đặc tả đầy đủ **14 Collections** trong cơ sở dữ liệu MongoDB của hệ thống PlayNEX, đối chiếu chính xác 100% với tầng Mongoose ODM (`sports-booking-backend/src/models/`).

---

### 1. Collection `users` (`User.js` — Tài khoản & Định danh)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính tự sinh |
| `name` | `String` | Có | Họ và tên hiển thị (`trim: true`) |
| `email` | `String` | Có | Email đăng nhập (`unique: true`, lowercase, regex chuẩn) |
| `password` | `String` | Có | Mật khẩu băm `bcryptjs` (`minlength: 8`, `select: false`) |
| `phone` | `String` | Không | Số điện thoại Việt Nam (`/^0\d{9}$/`) |
| `role` | `String (Enum)` | Có | Vai trò RBAC: `'player'`, `'owner'`, `'admin'` (mặc định `'player'`) |
| `avatar` | `String` | Không | Đường dẫn ảnh đại diện |
| `isActive` | `Boolean` | Có | Trạng thái hoạt động (`true` = hoạt động, `false` = bị khóa) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tạo / cập nhật tự động |

---

### 2. Collection `profiles` (`Profile.js` — Hồ sơ Mở rộng Người dùng)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Liên kết 1–1 với `users` (`unique: true`, `index: true`) |
| `full_name` | `String` | Không | Họ tên đầy đủ |
| `birth_year` | `Number` | Không | Năm sinh (`1900` – `2100`) |
| `gender` | `String (Enum)` | Không | `'male'`, `'female'`, `'other'`, `'prefer_not_to_say'` |
| `phone` | `String` | Không | Số điện thoại liên hệ |
| `address` | `String` | Không | Địa chỉ liên hệ |
| `interests` | `Array<String>` | Không | Môn thể thao yêu thích (`football`, `badminton`, `tennis`, `pickleball`...) |
| `role` | `String (Enum)` | Có | Đồng bộ vai trò (`player`, `owner`, `admin`) |
| `permissions` | `Array<String>` | Không | Danh sách quyền chi tiết (`manage_venues`, `manage_users`...) |
| `avatar` | `String` | Không | Ảnh đại diện đồng bộ |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 3. Collection `passwordresets` (`PasswordReset.js` — Phiên OTP Quên mật khẩu)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `email` | `String` | Có | Email yêu cầu khôi phục mật khẩu |
| `otp` | `String` | Có | Mã xác thực 6 chữ số sinh bằng CSPRNG (`crypto.randomInt`) |
| `resetToken` | `String` | Không | Token ngẫu nhiên 32-byte cấp sau khi xác thực OTP thành công |
| `verified` | `Boolean` | Có | Đánh dấu đã xác thực OTP (`default: false`) |
| `attempts` | `Number` | Có | Số lần nhập sai OTP (tối đa 5 lần) |
| `expiresAt` | `Date` | Có | Thời điểm hết hạn (**TTL Index** `expireAfterSeconds: 0` tự động xóa) |
| `createdAt` / `updatedAt` | `Date` | Có | Phục vụ kiểm tra chống spam 60 giây |

---

### 4. Collection `venues` (`Venue.js` — Cơ sở / Cụm sân Thể thao)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `owner_id` | `ObjectId (Ref: User)` | Có | Chủ sân sở hữu (`index: true`) |
| `name` | `String` | Có | Tên cụm sân (**Text Index** cùng `detailed_address`) |
| `description` | `String` | Không | Mô tả giới thiệu sân |
| `detailed_address` | `String` | Không | Số nhà, tên đường, phường/xã |
| `region` | `String` | Không | Miền (`Miền Bắc`, `Miền Trung`, `Miền Nam` — `index: true`) |
| `province` | `String` | Không | Tỉnh / Thành phố (`index: true`) |
| `sports` | `Array<String>` | Không | Danh sách môn thể thao phục vụ |
| `amenities` | `Array<String>` | Không | Danh sách tiện ích đi kèm (Wi-Fi, bãi đỗ xe, phòng tắm...) |
| `images` | `Array<String>` | Không | Danh sách đường dẫn hình ảnh thực tế |
| `business_license_url` | `String` | Không | Ảnh/PDF giấy phép kinh doanh (ẩn khỏi API tìm kiếm công khai) |
| `price_per_hour` | `Number` | Không | Giá tham chiếu trung bình mỗi giờ (`min: 0`) |
| `court_count` | `Number` | Không | Số lượng sân con khởi tạo (`min: 1`) |
| `quick_updates` | `Array<String>` | Không | Thông báo nhanh của chủ sân tới khách hàng |
| `rating` | `Number` | Có | Điểm đánh giá trung bình (`0` – `5`, mặc định `0`) |
| `ratingCount` | `Number` | Có | Tổng lượt đánh giá đã duyệt |
| `slug` | `String` | Không | Đường dẫn thân thiện SEO (`unique: true`, `sparse: true`) |
| `status` | `String (Enum)` | Có | `'pending'`, `'approved'`, `'rejected'`, `'locked'` (`index: true`) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 5. Collection `courts` (`Court.js` — Sân con thuộc Cụm sân)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cụm sân cha (`index: true`) |
| `name` | `String` | Có | Tên sân con (VD: `"Sân số 1"`) |
| `sport_type` | `String (Enum)` | Có | `'football'`, `'badminton'`, `'tennis'`, `'pickleball'`, `'basketball'`, `'volleyball'`, `'other'` |
| `capacity` | `Number` | Không | Sức chứa người chơi (VD: sân 5, sân 7) |
| `defaultPricePerHour` | `Number` | Có | Giá thuê mặc định mỗi giờ (`min: 0`) |
| `pricingRules` | `Array<PricingRule>` | Không | Khung giá động `{ dayType: 'weekday'\|'weekend', startTime: 'HH:mm', endTime: 'HH:mm', pricePerHour }` tính theo GMT+7 |
| `isActive` | `Boolean` | Có | Đang mở đặt sân (`true`) hay tạm bảo trì (`false`) |
| `lockVersion` | `Number` | Có | Bộ đếm khóa ghi chống **Write Skew Anomaly** trong Transaction |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 6. Collection `bookings` (`Booking.js` — Đơn đặt sân, Tiền cọc & Hoa hồng)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Khách hàng đặt sân (`index: true`) |
| `court_id` | `ObjectId (Ref: Court)` | Có | Sân con được đặt (**Compound Index** `{ court_id: 1, start_time: 1, end_time: 1 }`) |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cụm sân tương ứng (`index: true`) |
| `group_id` | `ObjectId` | Không | Mã gom nhóm khi đặt nhiều sân liên tiếp trong 1 lần giao dịch (`index: true`) |
| `start_time` | `Date` | Có | Thời điểm bắt đầu ca chơi |
| `end_time` | `Date` | Có | Thời điểm kết thúc (`end_time > start_time`, tối thiểu 30 phút) |
| `total_price` | `Number` | Có | Tổng tiền thuê sân tính tại Server (`min: 0`) |
| `status` | `String (Enum)` | Có | `'pending'`, `'confirmed'`, `'cancelled'`, `'completed'` (`index: true`) |
| `payment_method` | `String (Enum)` | Có | `'cash'`, `'bank_transfer'`, `'vnpay'` |
| `paid` | `Boolean` | Có | Đã thanh toán đủ 100% hay chưa |
| `deposit_rate` | `Number` | Có | Tỷ lệ cọc (`0.3` = 30%, `0.5` = 50%, `1.0` = 100%) |
| `deposit_amount` | `Number` | Có | Số tiền cọc tương ứng (VNĐ) |
| `deposit_paid` | `Boolean` | Có | Trạng thái đã thanh toán tiền cọc (`index: true`) |
| `deposit_paid_at` | `Date` | Không | Thời điểm hoàn tất thanh toán cọc |
| `vnpay_transaction_no` | `String` | Không | Mã giao dịch trả về từ VNPay |
| `vnpay_bank_code` | `String` | Không | Mã ngân hàng thanh toán VNPay |
| `vnpay_pay_date` | `String` | Không | Chuỗi thời gian thanh toán định dạng `yyyyMMddHHmmss` |
| `vnpay_order_info` | `String` | Không | Nội dung thanh toán đơn hàng |
| `owner_confirmed_completed` | `Boolean` | Có | Chủ sân xác nhận khách đã hoàn thành buổi chơi & thu tiền (`index: true`) |
| `commission_paid_to_system` | `Boolean` | Có | Chủ sân đã tất toán phí hoa hồng 5% cho sàn PlayNEX (`index: true`) |
| `commission_paid_at` | `Date` | Không | Thời điểm tất toán hoa hồng |
| `commission_amount` | `Number` | Có | Số tiền hoa hồng 5% nộp về hệ thống |
| `note` | `String` | Không | Ghi chú của người đặt |
| `cancel_reason` | `String` | Không | Lý do hủy đơn |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 7. Collection `ownerrequests` (`OwnerRequest.js` — Hồ sơ Xét duyệt Đối tác & Cơ sở)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Người gửi yêu cầu (`index: true`) |
| `type` | `String (Enum)` | Có | `'become_owner'` (xin nâng quyền chủ sân) hoặc `'venue_registration'` (`index: true`) |
| `title` | `String` | Không | Tiêu đề hồ sơ |
| `description` | `String` | Không | Mô tả chi tiết & ghi chú phản hồi xét duyệt |
| `payload` | `Mixed` | Không | Dữ liệu đính kèm (VD: `{ venueId }`) |
| `status` | `String (Enum)` | Có | `'pending'`, `'approved'`, `'rejected'` (`index: true`) |
| `reviewed_by` | `ObjectId (Ref: User)` | Không | Quản trị viên xét duyệt |
| `reviewed_at` | `Date` | Không | Thời điểm xét duyệt |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 8. Collection `ratings` (`Rating.js` — Đánh giá Chất lượng Sân)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Khách hàng đánh giá (`index: true`) |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cơ sở sân được đánh giá (`index: true`) |
| `booking_id` | `ObjectId (Ref: Booking)` | Không | Đơn đặt sân đã hoàn thành làm căn cứ xác thực trải nghiệm |
| `score` | `Number` | Có | Điểm số từ `1` đến `5` sao |
| `comment` | `String` | Không | Nội dung nhận xét |
| `status` | `String (Enum)` | Có | Kiểm duyệt bởi Admin: `'pending'`, `'approved'`, `'rejected'` (`index: true`) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 9. Collection `posts` (`Post.js` — Bài đăng Cộng đồng "Cáp kèo" / Tuyển người)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Tác giả bài đăng (`index: true`) |
| `title` | `String` | Có | Tiêu đề tối đa 120 ký tự (**Text Index**) |
| `content` | `String` | Có | Nội dung tối đa 1000 ký tự (**Text Index**) |
| `sport_type` | `String (Enum)` | Có | Môn thể thao (`index: true`) |
| `level` | `String (Enum)` | Không | Trình độ: `'beginner'`, `'intermediate'`, `'advanced'`, `'any'` |
| `time` | `Date` | Có | Thời gian bắt đầu trận giao lưu |
| `end_time` | `Date` | Có | Thời gian kết thúc |
| `location_text` | `String` | Không | Địa điểm tự do (**Text Index**) |
| `venue_id` | `ObjectId (Ref: Venue)` | Không | Cụm sân liên kết trên hệ thống (nếu có) |
| `region` | `String` | Có | Khu vực / Miền (`index: true`) |
| `province` | `String` | Có | Tỉnh / Thành phố (`index: true`) |
| `expected_players` | `Number` | Có | Số lượng thành viên cần tuyển (`min: 1`) |
| `status` | `String (Enum)` | Có | `'open'` (đang tuyển) hoặc `'closed'` (đủ người — `index: true`) |
| `publishStatus` | `String (Enum)` | Có | Kiểm duyệt nội dung: `'pending'`, `'approved'`, `'rejected'` (`index: true`) |
| `reviewedBy` | `ObjectId (Ref: User)` | Không | Admin kiểm duyệt |
| `reviewedAt` | `Date` | Không | Thời điểm kiểm duyệt |
| `rejectionReason` | `String` | Không | Lý do từ chối bài đăng |
| `commentCount` | `Number` | Có | Bộ đếm bình luận denormalized (`default: 0`) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 10. Collection `postparticipants` (`PostParticipant.js` — Đăng ký Tham gia Kèo)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `post_id` | `ObjectId (Ref: Post)` | Có | Bài đăng tuyển người (**Unique Compound Index** `{ post_id: 1, user_id: 1 }`) |
| `user_id` | `ObjectId (Ref: User)` | Có | Người xin tham gia (`index: true`) |
| `status` | `String (Enum)` | Có | `'pending'`, `'accepted'`, `'rejected'` (`index: true`) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 11. Collection `comments` (`Comment.js` — Bình luận Bài đăng Cộng đồng)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `post_id` | `ObjectId (Ref: Post)` | Có | Bài đăng gốc (`index: true`, tự động xóa theo bài đăng) |
| `user_id` | `ObjectId (Ref: User)` | Có | Người bình luận |
| `content` | `String` | Có | Nội dung bình luận (tối đa 500 ký tự) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 12. Collection `friendships` (`Friendship.js` — Quan hệ Kết bạn)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `requester_id` | `ObjectId (Ref: User)` | Có | Người gửi lời mời (**Unique Compound Index** `{ requester_id: 1, recipient_id: 1 }`) |
| `recipient_id` | `ObjectId (Ref: User)` | Có | Người nhận lời mời |
| `status` | `String (Enum)` | Có | `'pending'`, `'accepted'`, `'rejected'` |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 13. Collection `messages` (`Message.js` — Tin nhắn Trò chuyện Trực tiếp)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `sender_id` | `ObjectId (Ref: User)` | Có | Người gửi (**Compound Index** `{ sender_id: 1, recipient_id: 1, createdAt: -1 }`) |
| `recipient_id` | `ObjectId (Ref: User)` | Có | Người nhận (`index: true`) |
| `content` | `String` | Không | Nội dung văn bản (tối đa 1000 ký tự) |
| `image_url` | `String` | Không | Đường dẫn ảnh đính kèm trong tin nhắn |
| `read_at` | `Date` | Không | Thời điểm người nhận đã đọc (`null` = chưa đọc) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 14. Collection `notifications` (`Notification.js` — Thông báo Realtime Hệ thống)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Không | Người nhận thông báo (`null` = thông báo chung cho toàn bộ Admin; `index: true`) |
| `type` | `String (Enum)` | Có | 21 loại sự kiện (`BOOKING_CREATED`, `BOOKING_CONFIRMED`, `COMMISSION_RECEIVED`, `NEW_REVIEW`, `VENUE_APPROVED`...) |
| `title` | `String` | Có | Tiêu đề thông báo |
| `message` | `String` | Có | Nội dung chi tiết |
| `targetId` | `ObjectId` | Có | Định danh thực thể đích (Booking, Venue, Post, Request...) |
| `targetUrl` | `String` | Có | Đường dẫn điều hướng trên Frontend khi bấm vào thông báo |
| `isRead` | `Boolean` | Có | Trạng thái đã đọc (**Compound Index** `{ user_id: 1, isRead: 1, createdAt: -1 }`) |
| `actorId` | `ObjectId (Ref: User)` | Không | Tác nhân kích hoạt sự kiện |
| `actorName` | `String` | Có | Tên hiển thị của tác nhân |
| `metadata` | `Mixed` | Không | Dữ liệu bổ trợ phục vụ đồng bộ trạng thái |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |
