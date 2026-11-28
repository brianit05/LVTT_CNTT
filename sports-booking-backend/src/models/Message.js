const mongoose = require('mongoose');
const messageSchema = new mongoose.Schema({
  sender_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  recipient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  content: { type: String, trim: true, maxlength: 1000, default: '' },
  image_url: { type: String, trim: true, default: '' },
  read_at: Date,
}, { timestamps: true });
messageSchema.index({ sender_id: 1, recipient_id: 1, createdAt: -1 });
module.exports = mongoose.model('Message', messageSchema);
