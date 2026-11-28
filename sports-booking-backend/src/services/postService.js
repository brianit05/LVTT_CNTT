const Post = require('../models/Post');
const PostParticipant = require('../models/PostParticipant');
const Comment = require('../models/Comment');
const systemSettingService = require('./systemSettingService');
const { HTTP_STATUS } = require('../constants');

const FLAGGED_KEYWORDS = [
  'ca do',
  'co bac',
  'lua dao',
  'kubet',
  'rikvip',
  'vay nong',
  'ban do',
  'casino',
  'nha cai',
];

const normalizeSimple = (str = '') =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();

const containsFlaggedContent = (title = '', content = '') => {
  const combined = normalizeSimple(`${title} ${content}`);
  return FLAGGED_KEYWORDS.some((kw) => combined.includes(kw));
};

const createPost = async (userId, data) => {
  if (new Date(data.end_time) <= new Date(data.time)) {
    const error = new Error('Giờ kết thúc phải sau giờ bắt đầu');
    error.statusCode = 400;
    throw error;
  }
  const postData = { ...data };
  if (!postData.venue_id || postData.venue_id === '' || postData.venue_id === 'null' || postData.venue_id === 'undefined') {
    delete postData.venue_id;
  }

  const settings = await systemSettingService.getPlatformSettings();
  const isFlagged = containsFlaggedContent(postData.title, postData.content);
  const initialPublishStatus = settings.autoApproveCleanPosts && !isFlagged ? 'approved' : 'pending';

  const post = await Post.create({
    ...postData,
    user_id: userId,
    status: 'open',
    publishStatus: initialPublishStatus,
  });
  post._wasAutoApproved = initialPublishStatus === 'approved';
  return post;
};

const reportPost = async (postId, userId, reason = '') => {
  const post = await Post.findById(postId);
  if (!post) {
    const err = new Error('Không tìm thấy bài đăng');
    err.statusCode = HTTP_STATUS.NOT_FOUND;
    throw err;
  }
  if (String(post.user_id) === String(userId)) {
    const err = new Error('Bạn không thể tự báo cáo bài viết của chính mình');
    err.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw err;
  }
  const alreadyReported = (post.reports || []).some((r) => String(r.user_id) === String(userId));
  if (alreadyReported) {
    const err = new Error('Bạn đã gửi báo cáo cho bài đăng này trước đó');
    err.statusCode = HTTP_STATUS.CONFLICT;
    throw err;
  }

  post.reports.push({
    user_id: userId,
    reason: String(reason || 'Vi phạm quy tắc cộng đồng').trim(),
    createdAt: new Date(),
  });
  post.reportCount = post.reports.length;

  // Nếu bị >= 3 người chơi báo cáo độc lập -> Tự động tạm ẩn về 'pending' chờ Admin kiểm tra
  if (post.reportCount >= 3 && post.publishStatus === 'approved') {
    post.publishStatus = 'pending';
  }

  await post.save();
  return post;
};

/**
 * Lấy danh sách bài đăng cho Bảng tin cộng đồng, mới nhất lên đầu.
 * Hỗ trợ filter theo sport_type, status, và tìm kiếm keyword trong nội dung.
 * Chỉ hiển thị các bài đăng đã được admin duyệt (publishStatus = 'approved')
 */
const listPosts = async ({ sport_type, status, keyword, region, province, page = 1, limit = 20, currentUserId = null }) => {
  const query = { publishStatus: 'approved' }; // Chỉ hiển thị bài đã duyệt
  if (sport_type) query.sport_type = sport_type;
  if (status) query.status = status;
  if (region) query.region = region;
  if (province) query.province = province;
  if (keyword) query.$text = { $search: keyword };

  const skip = (Number(page) - 1) * Number(limit);

  const [posts, total] = await Promise.all([
    Post.find(query)
      .populate('user_id', 'name avatar')
      .populate('venue_id', 'name detailed_address province')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Post.countDocuments(query),
  ]);

  const postIds = posts.map((post) => post._id);

  const [counts, myParticipations] = await Promise.all([
    PostParticipant.aggregate([
      { $match: { post_id: { $in: postIds }, status: 'accepted' } },
      { $group: { _id: '$post_id', count: { $sum: 1 } } },
    ]),
    currentUserId
      ? PostParticipant.find({ post_id: { $in: postIds }, user_id: currentUserId })
      : Promise.resolve([]),
  ]);

  const countByPost = new Map(counts.map((item) => [item._id.toString(), item.count]));
  const myStatusByPost = new Map(myParticipations.map((item) => [item.post_id.toString(), item.status]));

  const postsWithParticipantCount = posts.map((post) => ({
    ...post.toObject(),
    participantCount: countByPost.get(post._id.toString()) || 0,
    myJoinStatus: myStatusByPost.get(post._id.toString()) || null,
  }));

  return {
    posts: postsWithParticipantCount,
    pagination: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / limit) },
  };
};

const getPostById = async (id) => {
  const post = await Post.findById(id).populate('user_id', 'name avatar').populate('venue_id', 'name detailed_address province');
  if (!post) {
    const error = new Error('Không tìm thấy bài đăng');
    error.statusCode = 404;
    throw error;
  }
  return post;
};

const requestJoin = async (postId, userId) => {
  const post = await getPostById(postId);
  if (post.publishStatus !== 'approved') {
    const error = new Error('Bài đăng này hiện chưa được phê duyệt công khai');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }
  if (post.user_id._id.toString() === userId.toString()) { const error = new Error('Bạn không thể tham gia bài viết của chính mình'); error.statusCode = 400; throw error; }
  if (post.status !== 'open') { const error = new Error('Bài đăng đã đóng tuyển thành viên'); error.statusCode = 400; throw error; }
  if (post.end_time <= new Date()) { const error = new Error('Bài đăng đã quá thời gian kết thúc, không thể tham gia'); error.statusCode = 400; throw error; }
  const acceptedCount = await PostParticipant.countDocuments({ post_id: postId, status: 'accepted' });
  if (acceptedCount >= post.expected_players) { const error = new Error('Bài đăng đã đủ thành viên'); error.statusCode = 400; throw error; }
  try { return await PostParticipant.create({ post_id: postId, user_id: userId }); }
  catch (err) { if (err.code === 11000) { const error = new Error('Bạn đã gửi yêu cầu tham gia'); error.statusCode = 409; throw error; } throw err; }
};

const getJoinRequests = async (postId, userId) => {
  const post = await getPostById(postId);
  if (post.user_id._id.toString() !== userId.toString()) { const error = new Error('Bạn không có quyền xem danh sách đăng ký'); error.statusCode = 403; throw error; }
  return PostParticipant.find({ post_id: postId }).populate('user_id', 'name avatar').sort({ createdAt: -1 });
};

const reviewJoinRequest = async (postId, requestId, userId, status) => {
  const post = await getPostById(postId);
  if (post.user_id._id.toString() !== userId.toString()) { const error = new Error('Bạn không có quyền xác nhận thành viên'); error.statusCode = 403; throw error; }
  const request = await PostParticipant.findOne({ _id: requestId, post_id: postId });
  if (!request) { const error = new Error('Không tìm thấy yêu cầu tham gia'); error.statusCode = 404; throw error; }
  if (status === 'accepted' && await PostParticipant.countDocuments({ post_id: postId, status: 'accepted' }) >= post.expected_players) { const error = new Error('Bài đăng đã đủ thành viên'); error.statusCode = 400; throw error; }
  request.status = status; await request.save();
  const acceptedCount = await PostParticipant.countDocuments({ post_id: postId, status: 'accepted' });
  if (acceptedCount >= post.expected_players) { post.status = 'closed'; await post.save(); }
  return request;
};

const updatePost = async (post, userId, updates) => {
  if (post.user_id.toString() !== userId.toString()) {
    const error = new Error('Bạn không có quyền sửa bài đăng này');
    error.statusCode = HTTP_STATUS.FORBIDDEN;
    throw error;
  }

  const contentChanged =
    (updates.title !== undefined && updates.title !== post.title) ||
    (updates.content !== undefined && updates.content !== post.content);

  const allowedFields = ['title', 'content', 'sport_type', 'region', 'province', 'level', 'time', 'end_time', 'location_text', 'venue_id', 'expected_players', 'status'];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) {
      if (field === 'venue_id' && (!updates[field] || updates[field] === '' || updates[field] === 'null')) {
        post.venue_id = undefined;
      } else {
        post[field] = updates[field];
      }
    }
  });

  // Bảo mật kiểm duyệt: Nếu sửa tiêu đề hoặc nội dung bài đã duyệt -> chuyển lại sang chờ Admin duyệt
  if (contentChanged && post.publishStatus === 'approved') {
    post.publishStatus = 'pending';
  }

  await post.save();
  return post;
};

const deletePost = async (post, userId, isAdmin) => {
  if (!isAdmin && post.user_id.toString() !== userId.toString()) {
    const error = new Error('Bạn không có quyền xóa bài đăng này');
    error.statusCode = HTTP_STATUS.FORBIDDEN;
    throw error;
  }
  await Promise.all([
    Comment.deleteMany({ post_id: post._id }),
    PostParticipant.deleteMany({ post_id: post._id }),
  ]);
  await post.deleteOne();
};

module.exports = {
  containsFlaggedContent,
  createPost,
  reportPost,
  listPosts,
  getPostById,
  updatePost,
  deletePost,
  requestJoin,
  getJoinRequests,
  reviewJoinRequest,
};
