const mongoose = require('mongoose');

// Một khung giá áp dụng theo loại ngày (thường/cuối tuần) và khoảng giờ trong ngày.
// Ví dụ: { dayType: 'weekday', startTime: '06:00', endTime: '17:00', pricePerHour: 150000 }
const pricingRuleSchema = new mongoose.Schema(
  {
    dayType: {
      type: String,
      enum: ['weekday', 'weekend'], // weekday: Thứ 2-6, weekend: Thứ 7-CN
      required: true,
    },
    startTime: {
      type: String, // định dạng 'HH:mm', ví dụ '17:00'
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'startTime phải theo định dạng HH:mm'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'endTime phải theo định dạng HH:mm'],
    },
    pricePerHour: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const courtSchema = new mongoose.Schema(
  {
    venue_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    name: {
      type: String, // ví dụ: "Sân số 1", "Sân 5 người A"
      required: [true, 'Vui lòng nhập tên sân'],
      trim: true,
    },
    sport_type: {
      type: String,
      required: [true, 'Vui lòng chọn môn thể thao'],
      enum: ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'],
    },
    capacity: {
      // ví dụ: 5, 7, 11 (đối với bóng đá)
      type: Number,
    },
    pricingRules: {
      type: [pricingRuleSchema],
      default: [],
    },
    defaultPricePerHour: {
      // Giá fallback nếu không khớp rule nào ở trên
      type: Number,
      required: [true, 'Vui lòng nhập giá mặc định theo giờ'],
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true, // Owner có thể tắt (ẩn) sân tạm thời để bảo trì
    },
    lockVersion: {
      // Khóa phiên bản phục vụ chống Write Skew Anomaly trong MongoDB Snapshot Isolation Transaction
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const VN_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Ho_Chi_Minh',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/**
 * Tính giá theo giờ tại một thời điểm cụ thể, dựa vào pricingRules (luôn chuẩn hóa theo múi giờ GMT+7 Việt Nam).
 * Nếu không có rule nào khớp, trả về defaultPricePerHour.
 */
courtSchema.methods.getPriceForTime = function getPriceForTime(date) {
  const parts = VN_TIME_FORMATTER.formatToParts(date);
  const partMap = {};
  for (const { type, value } of parts) {
    partMap[type] = value;
  }

  const isWeekend = partMap.weekday === 'Sat' || partMap.weekday === 'Sun';
  const dayType = isWeekend ? 'weekend' : 'weekday';
  const hour = partMap.hour === '24' ? '00' : partMap.hour;
  const hhmm = `${hour}:${partMap.minute}`; // 'HH:mm' theo giờ Việt Nam

  const matched = this.pricingRules.find(
    (rule) => rule.dayType === dayType && hhmm >= rule.startTime && hhmm < rule.endTime
  );

  return matched ? matched.pricePerHour : this.defaultPricePerHour;
};

module.exports = mongoose.model('Court', courtSchema);
