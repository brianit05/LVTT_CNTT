const Comment = require('../models/Comment');
const Post = require('../models/Post');

const addComment = async (postId, userId, content) => {
  const post = await Post.findById(postId);
  if (!post) {
    const error = new Error('Không tìm thấy bài đăng');
    error.statusCode = 404;
    throw error;
  }

  const comment = await Comment.create({ post_id: postId, user_id: userId, content });

  // Cập nhật nhanh commentCount để feed không cần count() riêng
  post.commentCount += 1;
  await post.save();

  return comment.populate('user_id', 'name avatar');
};

const listCommentsByPost = async (postId) => {
  return Comment.find({ post_id: postId }).populate('user_id', 'name avatar').sort({ createdAt: 1 });
};

const deleteComment = async (commentId, userId, isAdmin) => {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    const error = new Error('Không tìm thấy bình luận');
    error.statusCode = 404;
    throw error;
  }

  if (!isAdmin && comment.user_id.toString() !== userId.toString()) {
    const error = new Error('Bạn không có quyền xóa bình luận này');
    error.statusCode = 403;
    throw error;
  }

  await comment.deleteOne();

  await Post.findByIdAndUpdate(comment.post_id, { $inc: { commentCount: -1 } });

  return comment;
};

module.exports = { addComment, listCommentsByPost, deleteComment };
