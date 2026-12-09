const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'NEW_VENUE_OWNER',
        'NEW_VENUE',
        'NEW_REVIEW',
        'NEW_POST',
        'NEW_USER',
        'BOOKING_CREATED',
        'BOOKING_CONFIRMED',
        'BOOKING_CANCELLED',
        'BOOKING_COMPLETED',
        'REQUEST_APPROVED',
        'REQUEST_REJECTED',
        'COMMISSION_RECEIVED',
        'POST_APPROVED',
        'POST_REJECTED',
        'VENUE_APPROVED',
        'VENUE_REJECTED',
        'POST_JOIN_REQUEST',
        'POST_JOIN_ACCEPTED',
        'POST_JOIN_REJECTED',
        'POST_COMMENT',
        'RATING_APPROVED',
        'RATING_REJECTED',
        'BOOKING_DISPUTE',
        'DISPUTE_RESOLVED',
        'POST_REPORTED',
        'OWNER_REPLY',
        'COMMISSION_REMINDER',
        'SPLIT_BILL_REMINDER',
        'SPLIT_BILL_PAID',
        'EQUIPMENT_RENTAL_CREATED',
        'EQUIPMENT_RENTAL_STATUS',
      ],
      required: [true, 'Vui lòng chọn loại thông báo'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề thông báo'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Vui lòng nhập nội dung thông báo'],
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    targetUrl: {
      type: String,
      required: [true, 'Vui lòng cung cấp đường dẫn thông báo'],
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

// Index để nhanh chóng lấy unread notifications
notificationSchema.index({ isRead: 1, createdAt: -1 });
notificationSchema.index({ user_id: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
