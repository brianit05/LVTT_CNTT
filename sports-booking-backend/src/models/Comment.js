const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    post_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: true,
      index: true,
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Vui lòng nhập nội dung bình luận'],
      trim: true,
      maxlength: [500, 'Bình luận tối đa 500 ký tự'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Comment', commentSchema);
