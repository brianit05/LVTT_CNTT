const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề bài đăng'],
      trim: true,
      maxlength: [120, 'Tiêu đề tối đa 120 ký tự'],
    },
    content: {
      type: String,
      required: [true, 'Vui lòng nhập nội dung bài đăng'],
      trim: true,
      maxlength: [1000, 'Nội dung tối đa 1000 ký tự'],
    },
    sport_type: {
      type: String,
      required: [true, 'Vui lòng chọn môn thể thao'],
      enum: ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'],
      index: true,
    },
    level: {
      // Trình độ: giúp người đọc biết có "cáp" được không
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'any'],
      default: 'any',
    },
    time: {
      // Thời điểm hẹn đá/thi đấu (không nhất thiết gắn với 1 Booking cụ thể)
      type: Date,
      required: [true, 'Vui lòng chọn thời gian hẹn'],
    },
    end_time: {
      type: Date,
      required: true,
    },
    location_text: {
      // Địa điểm dạng text tự do (có thể không phải venue trong hệ thống)
      type: String,
      trim: true,
    },
    venue_id: {
      // Tùy chọn: nếu bài đăng gắn với 1 venue cụ thể trong hệ thống
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      set: (v) => (v === '' || v === null || v === 'null' || v === 'undefined' ? undefined : v),
    },
    booking_id: {
      // Tùy chọn: tham chiếu trực tiếp đơn đặt sân đã có trên hệ thống (1-chạm tìm đồng đội sau đặt sân)
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
      index: true,
      set: (v) => (v === '' || v === null || v === 'null' || v === 'undefined' ? null : v),
    },
    booked_court_label: {
      type: String,
      trim: true,
      default: '',
    },
    booked_equipment_summary: {
      type: String,
      trim: true,
      default: '',
    },
    estimated_share_per_person: {
      type: Number,
      min: 0,
      default: 0,
    },
    region: {
      type: String,
      required: [true, 'Vui lòng chọn khu vực'],
      trim: true,
      index: true,
    },
    province: {
      type: String,
      required: [true, 'Vui lòng chọn tỉnh/thành phố'],
      trim: true,
      index: true,
    },
    expected_players: {
      type: Number,
      required: [true, 'Vui lòng nhập số người dự kiến'],
      min: [1, 'Số người dự kiến phải lớn hơn 0'],
    },
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
      index: true,
    },
    publishStatus: {
      // Trạng thái duyệt bài đăng (admin approval workflow)
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      set: (v) => (v === '' || v === null || v === 'null' || v === 'undefined' ? undefined : v),
    },
    reviewedAt: {
      type: Date,
    },
    rejectionReason: {
      // Lý do từ chối (nếu bị reject)
      type: String,
      trim: true,
    },
    commentCount: {
      // Đếm nhanh số bình luận, tránh phải count() mỗi lần load feed
      type: Number,
      default: 0,
    },
    reportCount: {
      type: Number,
      default: 0,
      index: true,
    },
    reports: {
      type: [
        {
          user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          reason: { type: String, trim: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

postSchema.index({ title: 'text', content: 'text', location_text: 'text' });

module.exports = mongoose.model('Post', postSchema);
