const Post = require('../models/Post');
const notificationService = require('../services/notificationService');
const auditService = require('../services/auditService');

// Lấy danh sách bài đăng cho Admin (hỗ trợ lọc chờ duyệt + bài bị người dùng báo cáo vi phạm)
const getPendingPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, publishStatus, reportedOnly } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const query = {};
    if (reportedOnly === 'true') {
      query.reportCount = { $gt: 0 };
    } else if (publishStatus && publishStatus !== 'all') {
      query.publishStatus = publishStatus;
    }

    const [posts, total] = await Promise.all([
      Post.find(query)
        .populate('user_id', 'name avatar email')
        .populate('reports.user_id', 'name avatar email')
        .sort({ reportCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Post.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: {
        posts,
        total,
      },
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Lấy chi tiết một bài đăng (admin)
const getPostDetail = async (req, res, next) => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id)
      .populate('user_id', 'name avatar email phone')
      .populate('reviewedBy', 'name email')
      .populate('reports.user_id', 'name avatar email');

    if (!post) {
      const error = new Error('Không tìm thấy bài đăng');
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// Duyệt bài đăng (approve)
//hiện thông báo bài đăng ghép kèo đã được duyệt tới tác giả
const approvePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;
    const adminName = req.user.name;

    const post = await Post.findById(id);

    if (!post) {
      const error = new Error('Không tìm thấy bài đăng');
      error.statusCode = 404;
      throw error;
    }

    if (post.publishStatus !== 'pending') {
      const error = new Error('Bài đăng này không ở trạng thái chờ duyệt');
      error.statusCode = 400;
      throw error;
    }

    post.publishStatus = 'approved';
    post.reviewedBy = adminId;
    post.reviewedAt = new Date();
    if (post.reportCount > 0 || (post.reports && post.reports.length > 0)) {
      post.reports = [];
      post.reportCount = 0;
    }
    await post.save();

    await notificationService.markAdminNotificationsAsReadByTarget([post._id]);
    await auditService.recordAuditLog({
      adminUser: req.user,
      action: 'APPROVE_POST',
      targetType: 'post',
      targetId: post._id,
      summary: `Phê duyệt bài đăng cộng đồng "${post.title}"`,
    });

    await notificationService.createNotification({
      user_id: post.user_id,
      type: 'POST_APPROVED',
      title: 'Bài đăng được duyệt',
      message: `Bài đăng "${post.title}" của bạn đã được duyệt và hiển thị trên cộng đồng.`,
      targetId: post._id,
      targetUrl: '/community',
      actorId: adminId,
      actorName: adminName || 'Admin',
      metadata: {
        postId: post._id,
        postTitle: post.title,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Duyệt bài đăng thành công',
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// Từ chối bài đăng (reject)
//hiện thông báo bài đăng ghép kèo bị từ chối tới tác giả
const rejectPost = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const postId = req.params.id;
    const adminId = req.user._id;
    const adminName = req.user.name;

    if (!reason || !reason.trim()) {
      const error = new Error('Lý do từ chối là bắt buộc');
      error.statusCode = 400;
      throw error;
    }

    const post = await Post.findById(postId);

    if (!post) {
      const error = new Error('Không tìm thấy bài đăng');
      error.statusCode = 404;
      throw error;
    }

    const isReportedApprovedPost = post.publishStatus === 'approved' && (post.reportCount > 0 || (post.reports && post.reports.length > 0));
    if (post.publishStatus !== 'pending' && !isReportedApprovedPost) {
      const error = new Error('Bài đăng này không ở trạng thái chờ duyệt hoặc bị báo cáo vi phạm');
      error.statusCode = 400;
      throw error;
    }

    post.publishStatus = 'rejected';
    post.reviewedBy = adminId;
    post.reviewedAt = new Date();
    post.rejectionReason = reason;
    await post.save();

    await notificationService.markAdminNotificationsAsReadByTarget([post._id]);
    await auditService.recordAuditLog({
      adminUser: req.user,
      action: 'REJECT_POST',
      targetType: 'post',
      targetId: post._id,
      summary: `Từ chối bài đăng "${post.title}"`,
      metadata: { reason },
    });

    await notificationService.createNotification({
      user_id: post.user_id,
      type: 'POST_REJECTED',
      title: 'Bài đăng bị từ chối',
      message: `Bài đăng "${post.title}" của bạn không được duyệt. Lý do: ${reason}`,
      targetId: post._id,
      targetUrl: '/community',
      actorId: adminId,
      actorName: adminName || 'Admin',
      metadata: {
        postId: post._id,
        postTitle: post.title,
        reason: reason,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Từ chối bài đăng thành công',
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// Xóa bài đăng (admin) kèm dọn dẹp bình luận và danh sách tham gia
const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    const Comment = require('../models/Comment');
    const PostParticipant = require('../models/PostParticipant');

    const post = await Post.findByIdAndDelete(id);

    if (!post) {
      const error = new Error('Không tìm thấy bài đăng');
      error.statusCode = 404;
      throw error;
    }

    await Promise.all([
      Comment.deleteMany({ post_id: post._id }),
      PostParticipant.deleteMany({ post_id: post._id }),
      notificationService.markAdminNotificationsAsReadByTarget([post._id]),
      auditService.recordAuditLog({
        adminUser: req.user,
        action: 'DELETE_POST',
        targetType: 'post',
        targetId: post._id,
        summary: `Xóa vĩnh viễn bài đăng cộng đồng "${post.title}"`,
      }),
    ]);

    res.status(200).json({
      success: true,
      message: 'Xóa bài đăng thành công',
    });
  } catch (error) {
    next(error);
  }
};

// Bỏ qua báo cáo vi phạm và giữ lại bài đăng sau khi Admin hậu kiểm
const dismissPostReports = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user._id;

    const post = await Post.findById(id);
    if (!post) {
      const error = new Error('Không tìm thấy bài đăng');
      error.statusCode = 404;
      throw error;
    }

    const clearedCount = post.reportCount || (post.reports ? post.reports.length : 0);
    post.reports = [];
    post.reportCount = 0;
    if (post.publishStatus === 'pending' && clearedCount > 0) {
      post.publishStatus = 'approved';
      post.reviewedBy = adminId;
      post.reviewedAt = new Date();
    }
    await post.save();

    await notificationService.markAdminNotificationsAsReadByTarget([post._id]);
    await auditService.recordAuditLog({
      adminUser: req.user,
      action: 'DISMISS_POST_REPORTS',
      targetType: 'post',
      targetId: post._id,
      summary: `Bỏ qua ${clearedCount} báo cáo vi phạm và giữ lại bài đăng "${post.title}"`,
      metadata: { clearedCount },
    });

    res.status(200).json({
      success: true,
      message: 'Đã bỏ qua báo cáo vi phạm và giữ lại bài đăng.',
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPendingPosts,
  getPostDetail,
  approvePost,
  rejectPost,
  dismissPostReports,
  deletePost,
};
