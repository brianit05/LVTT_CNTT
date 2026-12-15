const mongoose = require('mongoose');

const pricingRuleSchema = new mongoose.Schema(
  {
    dayType: {
      type: String,
      enum: ['weekday', 'weekend'],
      required: true,
    },
    startTime: {
      type: String,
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
      type: String,
      required: [true, 'Vui lòng nhập tên sân'],
      trim: true,
    },
    sport_type: {
      type: String,
      required: [true, 'Vui lòng chọn môn thể thao'],
      enum: ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'],
    },
    capacity: {
      type: Number,
    },
    pricingRules: {
      type: [pricingRuleSchema],
      default: [],
    },
    defaultPricePerHour: {
      type: Number,
      required: [true, 'Vui lòng nhập giá mặc định theo giờ'],
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lockVersion: {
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
  const hhmm = `${hour}:${partMap.minute}`;

  const matched = this.pricingRules.find(
    (rule) => rule.dayType === dayType && hhmm >= rule.startTime && hhmm < rule.endTime
  );

  return matched ? matched.pricePerHour : this.defaultPricePerHour;
};

module.exports = mongoose.model('Court', courtSchema);
