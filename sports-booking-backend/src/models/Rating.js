const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    venue_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Venue', required: true, index: true },
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, default: '' },
    owner_reply: { type: String, trim: true, maxlength: 500, default: '' },
    owner_replied_at: { type: Date, default: null },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Rating', ratingSchema);
