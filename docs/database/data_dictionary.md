# 📚 TỪ ĐIỂN DỮ LIỆU CƠ SỞ DỮ LIỆU (DATABASE DATA DICTIONARY)
## Luận văn Tốt nghiệp CNTT: Nền tảng Đặt sân Thể thao & Kết nối Cộng đồng PlayNEX

Tài liệu này đặc tả đầy đủ **18 Collections** trong cơ sở dữ liệu MongoDB của hệ thống PlayNEX, đối chiếu chính xác 100% với tầng Mongoose ODM (`sports-booking-backend/src/models/`).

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
| `interests` | `Array<String>` | Không | Môn thể thao yêu thích (hỗ trợ cả mã chuẩn và nhãn tiếng Việt) |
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
| `latitude` | `Number` | Không | Vĩ độ GPS (`-90` đến `90`, phục vụ tính khoảng cách Haversine & bản đồ Google Maps) |
| `longitude` | `Number` | Không | Kinh độ GPS (`-180` đến `180`, phục vụ tính khoảng cách Haversine & bản đồ Google Maps) |
| `open_time` | `String` | Có | Giờ mở cửa định dạng `HH:mm` (mặc định `'06:00'`) |
| `close_time` | `String` | Có | Giờ đóng cửa định dạng `HH:mm` (`close_time > open_time`, mặc định `'23:00'`) |
| `isArchived` | `Boolean` | Có | Trạng thái lưu trữ ngừng nhận khách mới mà vẫn bảo toàn sổ cái kế toán (`default: false`, `index: true`) |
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
| `equipment_catalog` | `Array<EquipmentItem>` | Không | Kho tài sản thiết bị cho thuê tại sân `{ code, name, brand, category, item_type ('returnable'\|'consumable'), pricing_type ('per_session'\|'per_hour'), sizes, image_url, unit, price_per_unit, security_deposit, replacement_fee, total_quantity, maintenance_quantity, is_active, note }` |
| `lockVersion` | `Number` | Có | Khóa ghi lạc quan (`default: 0`) chống Write Skew khi nhiều khách đặt giữ tồn kho dụng cụ độc lập đồng thời |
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

### 6. Collection `bookings` (`Booking.js` — Đơn đặt sân, POS Vãng lai, Tranh chấp & Hoa hồng)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Khách hàng đặt sân (hoặc Chủ sân khi tạo đơn vãng lai — `index: true`) |
| `court_id` | `ObjectId (Ref: Court)` | Có | Sân con được đặt (**Compound Index** `{ court_id: 1, start_time: 1, end_time: 1 }`) |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cụm sân tương ứng (`index: true`) |
| `group_id` | `ObjectId` | Không | Mã gom nhóm khi đặt nhiều sân liên tiếp trong 1 lần giao dịch (`index: true`) |
| `start_time` | `Date` | Có | Thời điểm bắt đầu ca chơi |
| `end_time` | `Date` | Có | Thời điểm kết thúc (`end_time > start_time`, tối thiểu 30 phút) |
| `court_price` | `Number` | Không | Tiền thuê sân gốc trước khi cộng tiền thuê dụng cụ (`min: 0`) |
| `equipment_items` | `Array<Subdoc>` | Không | Danh sách dụng cụ thuê kèm ca sân `{ equipment_id, name, selected_size, unit, unit_price, quantity, subtotal }` |
| `equipment_total` | `Number` | Không | Tổng tiền thuê dụng cụ đi kèm (`default: 0`) |
| `total_price` | `Number` | Có | Tổng giá trị đơn (`court_price + equipment_total`) tính tại Server (`min: 0`) |
| `split_bill` | `Object` | Không | Cấu hình Quỹ kèo & Chia tiền tự động VietQR `{ enabled, bank_bin, bank_short_name, account_no, account_name, extra_cost, extra_note, participants[] }` |
| `status` | `String (Enum)` | Có | `'pending'`, `'confirmed'`, `'cancelled'`, `'completed'` (`index: true`) |
| `payment_method` | `String (Enum)` | Có | `'cash'`, `'bank_transfer'`, `'vnpay'` |
| `paid` | `Boolean` | Có | Đã thanh toán đủ 100% hay chưa |
| `is_walk_in` | `Boolean` | Có | Đơn khách vãng lai tại quầy POS của Chủ sân (`default: false`, miễn hoa hồng sàn) |
| `walk_in_customer_name` | `String` | Không | Họ tên khách vãng lai tại quầy |
| `walk_in_customer_phone` | `String` | Không | Số điện thoại khách vãng lai tại quầy |
| `deposit_rate` | `Number` | Có | Tỷ lệ cọc (`0` cho POS vãng lai, `0.3` = 30%, `0.5` = 50%, `1.0` = 100%) |
| `deposit_amount` | `Number` | Có | Số tiền cọc tương ứng (VNĐ) |
| `deposit_paid` | `Boolean` | Có | Trạng thái đã thanh toán tiền cọc (`index: true`) |
| `deposit_paid_at` | `Date` | Không | Thời điểm hoàn tất thanh toán cọc |
| `vnpay_transaction_no` | `String` | Không | Mã giao dịch trả về từ VNPay |
| `vnpay_bank_code` | `String` | Không | Mã ngân hàng thanh toán VNPay |
| `vnpay_pay_date` | `String` | Không | Chuỗi thời gian thanh toán định dạng `yyyyMMddHHmmss` |
| `vnpay_order_info` | `String` | Không | Nội dung thanh toán đơn hàng |
| `owner_confirmed_completed` | `Boolean` | Có | Chủ sân xác nhận khách đã hoàn thành buổi chơi & thu tiền (`index: true`) |
| `commission_paid_to_system` | `Boolean` | Có | Chủ sân đã tất toán phí hoa hồng qua VNPay cho sàn PlayNEX (`index: true`) |
| `commission_paid_at` | `Date` | Không | Thời điểm tất toán hoa hồng |
| `commission_amount` | `Number` | Có | Số tiền hoa hồng nộp về hệ thống |
| `dispute_status` | `String (Enum)` | Có | Trạng thái khiếu nại cọc: `'none'`, `'reported'`, `'refunded'`, `'rejected'` (`index: true`) |
| `dispute_reason` | `String` | Không | Nội dung khiếu nại của khách hàng (hoặc yêu cầu hoàn cọc tự động khi hủy đúng hạn / sân hủy / VNPay muộn) |
| `owner_dispute_response` / `owner_dispute_responded_at` | `String` / `Date` | Không | Nội dung giải trình đối chứng từ phía Chủ sân và thời điểm phản hồi |
| `dispute_resolved_note` | `String` | Không | Phán quyết xử lý tranh chấp của Admin |
| `refunded_at` | `Date` | Không | Thời điểm Admin xác nhận hoàn tiền cọc |
| `checked_in` | `Boolean` | Có | Trạng thái khách đã Check-in nhận sân qua vé điện tử QR ký số (`index: true`, mặc định `false`) |
| `checked_in_at` | `Date` | Không | Thời điểm Chủ sân xác thực vé QR Check-in thành công |
| `note` | `String` | Không | Ghi chú của người đặt |
| `cancel_reason` | `String` | Không | Lý do hủy đơn |
| `cancelled_by` / `cancelled_at` | `String (Enum)` / `Date` | Không | Tác nhân hủy đơn (`'player'`, `'owner'`, `'admin'`, `'system_timeout'`) và thời điểm hủy (`index: true`) |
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
| `payload` | `Mixed` | Không | Dữ liệu đính kèm (VD: `{ venueId, isReverification }`) |
| `status` | `String (Enum)` | Có | `'pending'`, `'approved'`, `'rejected'` (`index: true`) |
| `reviewed_by` | `ObjectId (Ref: User)` | Không | Quản trị viên xét duyệt |
| `reviewed_at` | `Date` | Không | Thời điểm xét duyệt |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 8. Collection `ratings` (`Rating.js` — Đánh giá Chất lượng Sân & Phản hồi Chủ sân)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `user_id` | `ObjectId (Ref: User)` | Có | Khách hàng đánh giá (`index: true`) |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cơ sở sân được đánh giá (`index: true`) |
| `booking_id` | `ObjectId (Ref: Booking)` | Không | Đơn đặt sân đã hoàn thành làm căn cứ xác thực trải nghiệm |
| `score` | `Number` | Có | Điểm số từ `1` đến `5` sao |
| `comment` | `String` | Không | Nội dung nhận xét |
| `owner_reply` | `String` | Không | Phản hồi công khai của Chủ sân đối với đánh giá (tối đa 500 ký tự) |
| `owner_replied_at` | `Date` | Không | Thời điểm Chủ sân gửi phản hồi |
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
| `booking_id` | `ObjectId (Ref: Booking)` | Không | Đơn đặt sân xác thực liên kết 1-chạm (`index: true`) |
| `booked_court_label` | `String` | Không | Nhãn các sân con đã đặt thực tế (VD: `"Sân Pickleball VIP 1"`) |
| `booked_equipment_summary` | `String` | Không | Tóm tắt dụng cụ đã thuê kèm ca sân (VD: `"4 cây Vợt Pickleball Carbon"`) |
| `estimated_share_per_person` | `Number` | Không | Chi phí dự kiến chia đều mỗi thành viên (`default: 0`) |
| `region` | `String` | Có | Khu vực / Miền (`index: true`) |
| `province` | `String` | Có | Tỉnh / Thành phố (`index: true`) |
| `expected_players` | `Number` | Có | Số lượng thành viên cần tuyển (`min: 1`) |
| `status` | `String (Enum)` | Có | `'open'` (đang tuyển) hoặc `'closed'` (đủ người — `index: true`) |
| `publishStatus` | `String (Enum)` | Có | Trạng thái hiển thị: `'pending'`, `'approved'`, `'rejected'` (`index: true`) |
| `reviewedBy` | `ObjectId (Ref: User)` | Không | Admin kiểm duyệt |
| `reviewedAt` | `Date` | Không | Thời điểm kiểm duyệt |
| `rejectionReason` | `String` | Không | Lý do từ chối bài đăng |
| `reportCount` | `Number` | Có | Số lượt cộng đồng báo cáo vi phạm (`index: true`; tự động ẩn tạm chờ hậu kiểm khi `>= 3`) |
| `reports` | `Array<Subdoc>` | Không | Danh sách `{ user_id, reason, createdAt }` chống báo cáo trùng lặp |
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
| `type` | `String (Enum)` | Có | 26 loại sự kiện (`BOOKING_CREATED`, `BOOKING_DISPUTE`, `DISPUTE_RESOLVED`, `POST_REPORTED`, `OWNER_REPLY`, `COMMISSION_REMINDER`...) |
| `title` | `String` | Có | Tiêu đề thông báo |
| `message` | `String` | Có | Nội dung chi tiết |
| `targetId` | `ObjectId` | Có | Định danh thực thể đích (Booking, Venue, Post, Request...) |
| `targetUrl` | `String` | Có | Đường dẫn điều hướng trên Frontend khi bấm vào thông báo |
| `isRead` | `Boolean` | Có | Trạng thái đã đọc (**Compound Index** `{ user_id: 1, isRead: 1, createdAt: -1 }`) |
| `actorId` | `ObjectId (Ref: User)` | Không | Tác nhân kích hoạt sự kiện |
| `actorName` | `String` | Có | Tên hiển thị của tác nhân |
| `metadata` | `Mixed` | Không | Dữ liệu bổ trợ phục vụ đồng bộ trạng thái |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 15. Collection `systemsettings` (`SystemSetting.js` — Cấu hình Tham số Vận hành Sàn)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `key` | `String` | Có | Khóa định danh cấu hình duy nhất (`unique: true`, mặc định `'platform_config'`) |
| `commissionRate` | `Number` | Có | Tỷ lệ hoa hồng chiết khấu sàn (`0.01` – `0.30`, mặc định `0.05` = 5%) |
| `vnpayHoldMinutes` | `Number` | Có | Thời gian giữ chỗ đơn cọc VNPay chưa thanh toán (`5` – `60` phút, mặc định `15`) |
| `cancellationCutoffHours` | `Number` | Có | Thời hạn chốt tự hủy đơn trực tuyến trước giờ bắt đầu ca chơi (`0` – `72` giờ, mặc định `6` giờ) |
| `maxUnsettledCommissionVnd` | `Number` | Có | Trần nợ hoa hồng tối đa của mỗi Chủ sân (mặc định `2.000.000 VNĐ`) |
| `autoApproveCleanPosts` | `Boolean` | Có | Tự động xuất bản ngay bài đăng cộng đồng sạch vượt qua bộ lọc từ khóa (`default: true`) |
| `updatedBy` | `ObjectId (Ref: User)` | Không | Quản trị viên cập nhật cấu hình gần nhất |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 16. Collection `auditlogs` (`AuditLog.js` — Nhật ký Kiểm toán Hành động Quản trị)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `admin_id` | `ObjectId (Ref: User)` | Có | Quản trị viên thực hiện thao tác (`index: true`) |
| `admin_name` | `String` | Có | Tên hiển thị của Quản trị viên tại thời điểm thao tác |
| `action` | `String` | Có | Mã hành động (`APPROVE_OWNER_REQUEST`, `DISPUTE_APPROVE_REFUND`, `DISPUTE_REJECT`, `LOCK_OVERDUE_OWNER_VENUES`, `APPROVE_RATING`, `APPROVE_POST`, `DELETE_COMMENT`, `UPDATE_SYSTEM_SETTINGS`... — `index: true`) |
| `target_type` | `String (Enum)` | Có | `'user'`, `'owner'`, `'venue'`, `'owner_request'`, `'booking'`, `'post'`, `'rating'`, `'comment'`, `'system_setting'` (`index: true`) |
| `target_id` | `String` | Không | Định danh đối tượng chịu tác động |
| `summary` | `String` | Có | Mô tả tóm tắt hành động phục vụ tra cứu kiểm toán |
| `metadata` | `Mixed` | Không | Dữ liệu ngữ cảnh chi tiết trước/sau thao tác |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động (`index: { createdAt: -1 }`) |

---

### 17. Collection `equipmentrentals` (`EquipmentRental.js` — Phiếu Cho Thuê Dụng Cụ & Kiểm Thu Thế Chấp)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính |
| `rental_code` | `String` | Có | Mã phiếu thuê định danh duy nhất định dạng `EQR-YYMMDD-XXXX` (`unique: true`, `index: true`) |
| `venue_id` | `ObjectId (Ref: Venue)` | Có | Cụm sân cho thuê dụng cụ (**Compound Index** `{ venue_id: 1, start_time: 1, end_time: 1, status: 1 }`) |
| `user_id` | `ObjectId (Ref: User)` | Có | Người chơi thuê dụng cụ hoặc Chủ sân tạo phiếu POS (`index: true`) |
| `booking_id` | `ObjectId (Ref: Booking)` | Không | Liên kết đơn đặt sân (nếu thuộc kênh `with_booking`, `default: null`) |
| `group_booking_id` | `ObjectId` | Không | Liên kết nhóm đặt nhiều sân (`group_id`, `default: null`) |
| `court_id` | `ObjectId (Ref: Court)` | Không | Sân con khách đang thi đấu để nhân viên giao/thu hồi đồ |
| `rental_mode` | `String (Enum)` | Có | Kênh giao dịch: `'with_booking'`, `'standalone_online'`, `'walk_in_pos'` (`index: true`) |
| `customer_name` / `customer_phone` | `String` | Không | Thông tin người nhận dụng cụ tại quầy lễ tân |
| `start_time` / `end_time` | `Date` | Có | Khung giờ khóa giữ tồn kho dụng cụ |
| `duration_hours` | `Number` | Có | Thời lượng thuê tính theo giờ (`min: 0.5`) |
| `items` | `Array<RentalItem>` | Có | Chi tiết thiết bị thuê `{ equipment_id, code, name, brand, category, item_type, pricing_type, unit, selected_size, unit_price, quantity, returned_good_qty, damaged_or_lost_qty, security_deposit_unit, replacement_fee_unit, subtotal }` |
| `rental_fee_total` | `Number` | Có | Tổng phí thuê dụng cụ (`min: 0`) |
| `security_deposit_suggested` | `Number` | Không | Tổng tiền cọc thế chấp đề xuất cho nhóm thiết bị hoàn trả |
| `collateral_type` | `String (Enum)` | Có | Hình thức thế chấp khi bàn giao: `'none'`, `'cccd'`, `'cash_deposit'`, `'student_card'` |
| `collateral_note` | `String` | Không | Ghi chú giấy tờ / ngăn tủ giữ thế chấp tại quầy |
| `deposit_held_amount` | `Number` | Không | Số tiền cọc mặt thực giữ tại quầy (`min: 0`) |
| `deposit_refunded` | `Boolean` | Có | Đánh dấu đã hoàn trả tiền cọc / giấy tờ thế chấp khi thu hồi (`default: false`) |
| `compensation_fee` | `Number` | Không | Phụ phí đền bù hư hỏng / mất mát thiết bị (`min: 0`, miễn hoa hồng sàn) |
| `compensation_note` | `String` | Không | Biên bản kiểm định tình trạng hư hỏng khi thu hồi |
| `payment_method` / `paid` | `String` / `Boolean` | Có | `'cash'`, `'vnpay'`, `'bundled_booking'` và trạng thái đã thu phí |
| `commission_amount` / `commission_paid_to_system` | `Number` / `Boolean` | Có | Hoa hồng sàn trên phí thuê độc lập Online (`0đ` đối với `walk_in_pos` và tránh tính trùng với `with_booking`) |
| `commission_paid_at` / `vnpay_transaction_no` | `Date` / `String` | Không | Thời điểm và mã giao dịch VNPay khi Chủ sân tất toán hoa hồng phiếu thuê dụng cụ độc lập |
| `status` | `String (Enum)` | Có | Vòng đời 5 trạng thái: `'reserved'`, `'handed_over'`, `'returned'`, `'damaged'`, `'cancelled'` (`index: true`) |
| `handed_over_at` / `returned_at` | `Date` | Không | Dấu thời gian bàn giao thiết bị và thu hồi cuối ca |
| `handover_note` / `return_note` / `cancel_reason` | `String` | Không | Ghi chú nghiệp vụ bàn giao, thu hồi hoặc lý do hủy phiếu |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |

---

### 18. Collection `aiconversations` (`AiConversation.js` — Lưu trữ & Đồng bộ Phiên Hội Thoại Trợ Lý AI Agent)
| Tên trường | Kiểu dữ liệu | Bắt buộc | Mô tả & Ràng buộc |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính định danh phiên hội thoại AI |
| `user_id` | `ObjectId (Ref: User)` | Không | Tài khoản người dùng sở hữu phiên chat (`null` đối với khách vãng lai; **Compound Index** `{ user_id: 1, is_active: 1, last_message_at: -1 }`) |
| `guest_session_id` | `String` | Không | Mã phiên trình duyệt ẩn danh cho khách chưa đăng nhập (**Compound Index** `{ guest_session_id: 1, is_active: 1, last_message_at: -1 }`, tự động gộp lên `user_id` khi khách đăng nhập) |
| `title` | `String` | Có | Tiêu đề tóm tắt tự động trích từ câu hỏi đầu tiên của phiên (tối đa 120 ký tự) |
| `is_active` | `Boolean` | Có | Phiên hội thoại hiện hành (`true`) hay đã lưu trữ vào lịch sử (`false`, `index: true`) |
| `messages` | `Array<AiMessage>` | Không | Lịch sử tối đa 100 tin nhắn gần nhất mỗi phiên (`$slice: -100`): `{ role: 'user'\|'assistant', content, provider, model, toolCalls[], suggestedVenues[], suggestedPosts[], created_at }` |
| `last_message_at` | `Date` | Có | Thời điểm phát sinh tin nhắn gần nhất phục vụ sắp xếp lịch sử (`index: true`) |
| `createdAt` / `updatedAt` | `Date` | Có | Dấu thời gian tự động |
