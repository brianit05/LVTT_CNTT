const mongoose = require('mongoose');

const postParticipantSchema = new mongoose.Schema({
  post_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true, index: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending', index: true },
}, { timestamps: true });

postParticipantSchema.index({ post_id: 1, user_id: 1 }, { unique: true });
module.exports = mongoose.model('PostParticipant', postParticipantSchema);
