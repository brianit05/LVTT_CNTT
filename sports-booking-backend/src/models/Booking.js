const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    court_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Court',
      required: true,
      index: true,
    },
    venue_id: {
      // Lưu thêm venue_id để owner query nhanh "tất cả đơn của venue của tôi"
      // mà không cần join qua Court mỗi lần.
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    start_time: {
      type: Date,
      required: true,
    },
    end_time: {
      type: Date,
      required: true,
      validate: {
        validator: function validateEndAfterStart(value) {
          return this.start_time && value > this.start_time;
        },
        message: 'end_time phải sau start_time',
      },
    },
    total_price: {
      type: Number,
      required: true,
      min: 0,
    },
    court_price: {
      type: Number,
      min: 0,
      default: 0,
    },
    equipment_items: {
      type: [
        {
          equipment_id: { type: mongoose.Schema.Types.ObjectId, required: true },
          name: { type: String, required: true, trim: true },
          selected_size: { type: String, trim: true, default: '' },
          unit: { type: String, trim: true, default: 'cái' },
          unit_price: { type: Number, required: true, min: 0 },
          quantity: { type: Number, required: true, min: 1 },
          subtotal: { type: Number, required: true, min: 0 },
        },
      ],
      default: [],
    },
    equipment_total: {
      type: Number,
      min: 0,
      default: 0,
    },
    split_bill: {
      enabled: { type: Boolean, default: false },
      bank_bin: { type: String, trim: true, default: '970422' },
      bank_short_name: { type: String, trim: true, default: 'MBBank' },
      account_no: { type: String, trim: true, default: '' },
      account_name: { type: String, trim: true, default: '' },
      extra_cost: { type: Number, min: 0, default: 0 },
      extra_note: { type: String, trim: true, default: '' },
      participants: {
        type: [
          {
            user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
            name: { type: String, required: true, trim: true },
            is_host: { type: Boolean, default: false },
            share_weight: { type: Number, min: 0, default: 1 },
            amount: { type: Number, min: 0, default: 0 },
            status: { type: String, enum: ['unpaid', 'claimed', 'paid'], default: 'unpaid' },
            paid_at: { type: Date, default: null },
            transfer_memo: { type: String, trim: true, default: '' },
          },
        ],
        default: [],
      },
      updated_at: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
      index: true,
    },
    payment_method: {
      type: String,
      enum: ['cash', 'bank_transfer', 'vnpay'],
      default: 'cash',
    },
    paid: {
      type: Boolean,
      default: false,
    },
    deposit_rate: {
      type: Number,
      default: 0.3, // 30%
      min: 0,
      max: 1,
    },
    deposit_amount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deposit_paid: {
      type: Boolean,
      default: false,
      index: true,
    },
    deposit_paid_at: {
      type: Date,
    },
    vnpay_transaction_no: {
      type: String,
      default: '',
    },
    vnpay_bank_code: {
      type: String,
      default: '',
    },
    vnpay_pay_date: {
      type: String,
      default: '',
    },
    vnpay_order_info: {
      type: String,
      default: '',
    },
    owner_confirmed_completed: {
      type: Boolean,
      default: false,
      index: true,
    },
    checked_in: {
      type: Boolean,
      default: false,
      index: true,
    },
    checked_in_at: {
      type: Date,
    },
    commission_paid_to_system: {
      type: Boolean,
      default: false,
      index: true,
    },
    commission_paid_at: {
      type: Date,
    },
    commission_amount: {
      type: Number,
      default: 0,
    },
    note: {
      type: String,
      trim: true,
    },
    cancel_reason: {
      type: String,
      trim: true,
      default: '',
    },
    cancelled_by: {
      type: String,
      enum: ['', 'player', 'owner', 'admin', 'system_timeout'],
      default: '',
      index: true,
    },
    cancelled_at: {
      type: Date,
      default: null,
    },
    is_walk_in: {
      type: Boolean,
      default: false,
      index: true,
    },
    walk_in_customer_name: {
      type: String,
      trim: true,
      default: '',
    },
    walk_in_customer_phone: {
      type: String,
      trim: true,
      default: '',
    },
    dispute_status: {
      type: String,
      enum: ['none', 'reported', 'refunded', 'rejected'],
      default: 'none',
      index: true,
    },
    dispute_reason: {
      type: String,
      trim: true,
      default: '',
    },
    owner_dispute_response: {
      type: String,
      trim: true,
      default: '',
    },
    owner_dispute_responded_at: {
      type: Date,
      default: null,
    },
    dispute_resolved_note: {
      type: String,
      trim: true,
      default: '',
    },
    refunded_at: {
      type: Date,
      default: null,
    },
    group_id: {
      type: mongoose.Schema.Types.ObjectId,
      index: true,
      required: false,
    },
  },
  { timestamps: true }
);

// Index hỗ trợ truy vấn tìm khoảng trùng lịch nhanh (court_id + khoảng thời gian)
bookingSchema.index({ court_id: 1, start_time: 1, end_time: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
