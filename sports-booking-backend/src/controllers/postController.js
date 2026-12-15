const { validationResult } = require('express-validator');
const postService = require('../services/postService');
const commentService = require('../services/commentService');
const notificationService = require('../services/notificationService');

// @route   POST /api/posts
// @access  Private
//hiện thông báo bài đăng ghép kèo mới cần kiểm duyệt tới Admin
const createPost = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const post = await postService.createPost(req.user._id, req.body);

    if (post.publishStatus === 'pending') {
      await notificationService.createNotification({
        type: 'NEW_POST',
        title: 'Bài đăng cần kiểm duyệt',
        message: `Người dùng ${req.user.name} vừa tạo bài đăng cần kiểm duyệt: "${post.title}"`,
        targetId: post._id,
        targetUrl: `/admin/posts/${post._id}`,
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          postId: post._id,
          postTitle: post.title,
          userId: req.user._id,
          sport_type: post.sport_type,
        },
      });
    }

    res.status(201).json({
      success: true,
      autoApproved: post.publishStatus === 'approved',
      message:
        post.publishStatus === 'approved'
          ? 'Bài đăng hợp lệ và đã được hiển thị ngay trên Bảng tin Cộng đồng!'
          : 'Bài đăng đã được ghi nhận và đang chờ Quản trị viên kiểm duyệt nội dung.',
      data: { post },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/posts/:id/report
// @access  Private
//hiện thông báo bài đăng bị báo cáo vi phạm cần hậu kiểm tới Admin
const reportPost = async (req, res, next) => {
  try {
    const reason = String(req.body.reason || '').trim();
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập lý do báo cáo vi phạm' });
    }
    const post = await postService.reportPost(req.params.id, req.user._id, reason);

    await notificationService.createNotification({
      type: 'POST_REPORTED',
      title: 'Báo cáo bài đăng vi phạm (Hậu kiểm)',
      message: `${req.user.name} đã báo cáo bài đăng "${post.title}" (${post.reportCount} lượt báo cáo): ${reason}`,
      targetId: post._id,
      targetUrl: `/admin/posts/${post._id}`,
      actorId: req.user._id,
      actorName: req.user.name,
      metadata: {
        postId: post._id,
        reportCount: post.reportCount,
        reason,
      },
    });

    res.status(200).json({
      success: true,
      message: 'Đã gửi báo cáo vi phạm tới Quản trị viên để hậu kiểm. Cảm ơn bạn đã góp phần giữ gìn cộng đồng!',
      data: { reportCount: post.reportCount, publishStatus: post.publishStatus },
    });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/posts
// @access  Public (với optional token để lấy myJoinStatus)
const listPosts = async (req, res, next) => {
  try {
    const { sport_type, status, level, keyword, region, province, page, limit } = req.query;
    const result = await postService.listPosts({
      sport_type,
      status,
      level,
      keyword,
      region,
      province,
      page,
      limit,
      currentUserId: req.user?._id || null,
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/posts/:id
// @access  Public (optionalProtect để lấy trạng thái tham gia)
const getPost = async (req, res, next) => {
  try {
    const post = await postService.getEnrichedPostById(req.params.id, req.user || null);
    res.status(200).json({ success: true, data: { post } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/posts/:id
// @access  Private (chủ bài đăng)
//hiện thông báo bài đăng chỉnh sửa cần kiểm duyệt lại tới Admin
const updatePost = async (req, res, next) => {
  try {
    const post = await postService.getPostById(req.params.id);
    const updated = await postService.updatePost(post, req.user._id, req.body);

    if (updated._movedToPending) {
      await notificationService.createNotification({
        type: 'NEW_POST',
        title: 'Bài đăng cập nhật cần kiểm duyệt lại',
        message: `Người dùng ${req.user.name} vừa chỉnh sửa nội dung bài đăng cần kiểm duyệt: "${updated.title}"`,
        targetId: updated._id,
        targetUrl: `/admin/posts/${updated._id}`,
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          postId: updated._id,
          postTitle: updated.title,
          userId: req.user._id,
          sport_type: updated.sport_type,
        },
      });
    }

    res.status(200).json({
      success: true,
      autoApproved: updated.publishStatus === 'approved',
      message:
        updated.publishStatus === 'approved'
          ? 'Cập nhật bài đăng thành công!'
          : 'Bài đăng đã cập nhật và chuyển sang chờ Quản trị viên kiểm duyệt lại.',
      data: { post: updated },
    });
  } catch (err) {
    next(err);
  }
};

// @route   DELETE /api/posts/:id
// @access  Private (chủ bài đăng hoặc admin)
const deletePost = async (req, res, next) => {
  try {
    const post = await postService.getPostById(req.params.id);
    await postService.deletePost(post, req.user._id, req.user.role === 'admin');
    res.status(200).json({ success: true, message: 'Đã xóa bài đăng' });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/posts/:id/comments
// @access  Private
//hiện thông báo bình luận mới trên bài ghép kèo tới chủ bài viết
const addComment = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const comment = await commentService.addComment(req.params.id, req.user._id, req.body.content);

    if (comment._postOwnerId && String(comment._postOwnerId) !== String(req.user._id)) {
      try {
        const preview = String(req.body.content || '').trim().slice(0, 80);
        await notificationService.createNotification({
          user_id: comment._postOwnerId,
          type: 'POST_COMMENT',
          title: 'Bình luận mới trên bài tuyển đồng đội',
          message: `${req.user.name} đã bình luận trong bài "${comment._postTitle || ''}": "${preview}${req.body.content.length > 80 ? '...' : ''}"`,
          targetId: req.params.id,
          targetUrl: `/community?post=${req.params.id}`,
          actorId: req.user._id,
          actorName: req.user.name,
          metadata: {
            postId: req.params.id,
            postTitle: comment._postTitle || '',
            commentId: comment._id,
          },
        });
      } catch (notifErr) {
        console.error('[Comment] Lỗi gửi thông báo bình luận:', notifErr.message);
      }
    }

    res.status(201).json({ success: true, message: 'Đã thêm bình luận', data: { comment } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/posts/:id/comments
// @access  Public
const listComments = async (req, res, next) => {
  try {
    const comments = await commentService.listCommentsByPost(req.params.id);
    res.status(200).json({ success: true, data: { comments } });
  } catch (err) {
    next(err);
  }
};

// @route   DELETE /api/posts/comments/:commentId
// @access  Private (chủ bình luận hoặc admin)
const deleteComment = async (req, res, next) => {
  try {
    await commentService.deleteComment(req.params.commentId, req.user._id, req.user.role === 'admin');
    res.status(200).json({ success: true, message: 'Đã xóa bình luận' });
  } catch (err) {
    next(err);
  }
};

//hiện thông báo có người xin tham gia ghép kèo tới chủ bài viết
const requestJoin = async (req, res, next) => {
  try {
    const request = await postService.requestJoin(req.params.id, req.user._id);
    const post = await postService.getPostById(req.params.id);

    if (post && post.user_id && post.user_id._id) {
      await notificationService.createNotification({
        user_id: post.user_id._id,
        type: 'POST_JOIN_REQUEST',
        title: 'Yêu cầu tham gia trận đấu',
        message: `${req.user.name} vừa gửi yêu cầu tham gia bài đăng: "${post.title}"`,
        targetId: post._id,
        targetUrl: `/community?post=${post._id}`,
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          postId: post._id,
          postTitle: post.title,
          requesterId: req.user._id,
          requesterName: req.user.name,
        },
      });
    }

    res.status(201).json({ success: true, message: 'Đã gửi yêu cầu tham gia', data: { request } });
  } catch (err) {
    next(err);
  }
};

const getJoinRequests = async (req, res, next) => {
  try {
    const requests = await postService.getJoinRequests(req.params.id, req.user._id);
    res.status(200).json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
};

//hiện thông báo kết quả duyệt tham gia ghép kèo tới người xin vào
const reviewJoinRequest = async (req, res, next) => {
  try {
    const { status, reason } = req.body;
    const request = await postService.reviewJoinRequest(req.params.id, req.params.requestId, req.user._id, status, reason);
    const post = await postService.getPostById(req.params.id);

    if (request && request.user_id) {
      const isAccepted = status === 'accepted';
      let notifMessage = isAccepted
        ? `Bạn đã được ${req.user.name} duyệt tham gia trận đấu: "${post.title}"`
        : `Yêu cầu tham gia bài đăng "${post.title}" của bạn đã bị từ chối.${reason ? ` Lý do: ${reason}` : ''}`;

      await notificationService.createNotification({
        user_id: request.user_id,
        type: isAccepted ? 'POST_JOIN_ACCEPTED' : 'POST_JOIN_REJECTED',
        title: isAccepted ? 'Yêu cầu tham gia đã được duyệt' : 'Yêu cầu tham gia bị từ chối',
        message: notifMessage,
        targetId: post._id,
        targetUrl: `/community?post=${post._id}`,
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          postId: post._id,
          postTitle: post.title,
          status,
          reason: reason || '',
        },
      });
    }

    res.status(200).json({
      success: true,
      message: status === 'accepted' ? 'Đã duyệt thành viên tham gia' : 'Đã từ chối yêu cầu tham gia',
      data: { request },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { createPost, reportPost, listPosts, getPost, updatePost, deletePost, addComment, listComments, deleteComment, requestJoin, getJoinRequests, reviewJoinRequest };
