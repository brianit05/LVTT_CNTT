const Post = require('../models/Post');
const PostParticipant = require('../models/PostParticipant');
const Comment = require('../models/Comment');
const Venue = require('../models/Venue');
const User = require('../models/User');
const systemSettingService = require('./systemSettingService');
const { HTTP_STATUS } = require('../constants');

const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
  const postData = { ...data };
  if (!postData.venue_id || postData.venue_id === '' || postData.venue_id === 'null' || postData.venue_id === 'undefined') {
    delete postData.venue_id;
  }
  if (!postData.booking_id || postData.booking_id === '' || postData.booking_id === 'null' || postData.booking_id === 'undefined') {
    delete postData.booking_id;
  }

  // Nếu tạo bài đăng tìm đồng đội từ 1 đơn đặt sân có sẵn -> xác thực và tự động đồng bộ thông tin sân & dụng cụ
  if (postData.booking_id) {
    const Booking = require('../models/Booking');
    let primaryBooking = await Booking.findById(postData.booking_id)
      .populate('venue_id', 'name detailed_address province region')
      .populate('court_id', 'name sport_type');

    let groupDocs = [];
    if (!primaryBooking) {
      groupDocs = await Booking.find({ group_id: postData.booking_id })
        .populate('venue_id', 'name detailed_address province region')
        .populate('court_id', 'name sport_type')
        .sort({ createdAt: 1 });
      primaryBooking = groupDocs[0] || null;
    } else if (primaryBooking.group_id) {
      groupDocs = await Booking.find({ group_id: primaryBooking.group_id })
        .populate('venue_id', 'name detailed_address province region')
        .populate('court_id', 'name sport_type')
        .sort({ createdAt: 1 });
    } else {
      groupDocs = [primaryBooking];
    }

    if (!primaryBooking) {
      const err = new Error('Không tìm thấy đơn đặt sân liên kết');
      err.statusCode = HTTP_STATUS.NOT_FOUND;
      throw err;
    }
    if (String(primaryBooking.user_id) !== String(userId)) {
      const err = new Error('Bạn chỉ có thể gắn bài tìm đồng đội với đơn đặt sân của chính mình');
      err.statusCode = HTTP_STATUS.FORBIDDEN;
      throw err;
    }
    if (primaryBooking.status === 'cancelled') {
      const err = new Error('Đơn đặt sân này đã bị hủy, không thể tạo bài tuyển đồng đội');
      err.statusCode = HTTP_STATUS.BAD_REQUEST;
      throw err;
    }

    const totalCost = groupDocs.reduce((s, b) => s + Number(b.total_price || 0), 0);
    const equipItems = groupDocs.flatMap((b) => (Array.isArray(b.equipment_items) ? b.equipment_items : []));
    const courtNames = groupDocs.map((b) => b.court_id?.name).filter(Boolean);

    postData.booking_id = primaryBooking._id;
    postData.venue_id = primaryBooking.venue_id?._id || primaryBooking.venue_id;
    postData.province = primaryBooking.venue_id?.province || postData.province;
    postData.region = primaryBooking.venue_id?.region || postData.region || postData.province;
    postData.time = primaryBooking.start_time;
    postData.end_time = primaryBooking.end_time;
    postData.booked_court_label = courtNames.join(', ');
    postData.booked_equipment_summary = equipItems.map((e) => `${e.quantity} ${e.name}`).join(', ');
    if (!postData.estimated_share_per_person && totalCost > 0) {
      const totalPeople = (Number(postData.expected_players) || 2) + 1;
      postData.estimated_share_per_person = Math.round(totalCost / totalPeople / 1000) * 1000;
    }
  }

  if (new Date(postData.end_time) <= new Date(postData.time)) {
    const error = new Error('Giờ kết thúc phải sau giờ bắt đầu');
    error.statusCode = 400;
    throw error;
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

const enrichPostsWithParticipation = async (posts, currentUserId = null) => {
  if (!posts.length) return [];
  const postIds = posts.map((post) => post._id);

  const [counts, myParticipations] = await Promise.all([
    PostParticipant.aggregate([
      { $match: { post_id: { $in: postIds }, status: 'accepted' } },
      { $group: { _id: '$post_id', count: { $sum: 1 } } },
    ]),
    currentUserId
      ? PostParticipant.find({ post_id: { $in: postIds }, user_id: currentUserId }).lean()
      : Promise.resolve([]),
  ]);

  const countByPost = new Map(counts.map((item) => [item._id.toString(), item.count]));
  const myStatusByPost = new Map(myParticipations.map((item) => [item.post_id.toString(), item.status]));

  return posts.map((post) => {
    const plain = typeof post.toObject === 'function' ? post.toObject() : { ...post };
    return {
      ...plain,
      participantCount: countByPost.get(post._id.toString()) || 0,
      myJoinStatus: myStatusByPost.get(post._id.toString()) || null,
    };
  });
};

/**
 * Lấy danh sách bài đăng cho Bảng tin cộng đồng, mới nhất lên đầu.
 * Hỗ trợ filter theo sport_type, status, level, province, và tìm kiếm keyword đa trường.
 * Chỉ hiển thị các bài đăng đã được admin duyệt (publishStatus = 'approved')
 */
const listPosts = async ({
  sport_type,
  status,
  level,
  keyword,
  region,
  province,
  page = 1,
  limit = 12,
  currentUserId = null,
}) => {
  const query = { publishStatus: 'approved' };
  if (sport_type) query.sport_type = sport_type;
  if (status) query.status = status;
  if (level && level !== 'any') query.level = level;
  if (region) query.region = region;

  if (province && province !== 'Tất cả') {
    const cleanProv = String(province)
      .replace(/^(tp\.?|thành phố|thanh pho)\s*/i, '')
      .trim();
    if (cleanProv) {
      query.province = { $regex: escapeRegex(cleanProv), $options: 'i' };
    }
  }

  if (keyword && String(keyword).trim()) {
    const kwRegex = new RegExp(escapeRegex(String(keyword).trim()), 'i');
    const [matchingVenues, matchingUsers] = await Promise.all([
      Venue.find({ name: kwRegex }).select('_id').limit(30).lean(),
      User.find({ name: kwRegex }).select('_id').limit(30).lean(),
    ]);
    const orClauses = [
      { title: kwRegex },
      { content: kwRegex },
      { location_text: kwRegex },
      { province: kwRegex },
      { booked_court_label: kwRegex },
    ];
    if (matchingVenues.length) {
      orClauses.push({ venue_id: { $in: matchingVenues.map((v) => v._id) } });
    }
    if (matchingUsers.length) {
      orClauses.push({ user_id: { $in: matchingUsers.map((u) => u._id) } });
    }
    query.$or = orClauses;
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 12));
  const skip = (safePage - 1) * safeLimit;
  const now = new Date();

  const [posts, total, totalApprovedPosts, openInvites, postAuthorIds, acceptedParticipantIds] =
    await Promise.all([
      Post.find(query)
        .populate('user_id', 'name avatar')
        .populate('venue_id', 'name slug detailed_address province')
        .populate('booking_id', 'status start_time end_time total_price deposit_paid equipment_total split_bill.enabled')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit),
      Post.countDocuments(query),
      Post.countDocuments({ publishStatus: 'approved' }),
      Post.countDocuments({ publishStatus: 'approved', status: 'open', end_time: { $gt: now } }),
      Post.distinct('user_id', { publishStatus: 'approved' }),
      PostParticipant.distinct('user_id', { status: 'accepted' }),
    ]);

  const postsWithParticipantCount = await enrichPostsWithParticipation(posts, currentUserId);

  const uniquePlayerSet = new Set([
    ...postAuthorIds.filter(Boolean).map((id) => String(id)),
    ...acceptedParticipantIds.filter(Boolean).map((id) => String(id)),
  ]);

  return {
    posts: postsWithParticipantCount,
    stats: {
      players: uniquePlayerSet.size,
      invites: openInvites,
      matches: totalApprovedPosts,
    },
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

const getPostById = async (id) => {
  const post = await Post.findById(id)
    .populate('user_id', 'name avatar')
    .populate('venue_id', 'name slug detailed_address province')
    .populate('booking_id', 'status start_time end_time total_price deposit_paid equipment_total split_bill.enabled');
  if (!post) {
    const error = new Error('Không tìm thấy bài đăng');
    error.statusCode = 404;
    throw error;
  }
  return post;
};

const getEnrichedPostById = async (id, currentUser = null) => {
  const post = await getPostById(id);
  const currentUserId = currentUser?._id || null;
  const isOwner = currentUserId && String(post.user_id?._id || post.user_id) === String(currentUserId);
  const isAdmin = currentUser?.role === 'admin';

  if (post.publishStatus !== 'approved' && !isOwner && !isAdmin) {
    const error = new Error('Bài đăng này hiện chưa được phê duyệt công khai');
    error.statusCode = HTTP_STATUS.NOT_FOUND;
    throw error;
  }

  const [enriched] = await enrichPostsWithParticipation([post], currentUserId);
  return enriched;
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
  if (acceptedCount >= post.expected_players) {
    post.status = 'closed';
    await post.save();
  } else if (post.status === 'closed' && new Date(post.end_time) > new Date()) {
    post.status = 'open';
    await post.save();
  }
  return request;
};

const updatePost = async (post, userId, updates) => {
  const ownerId = String(post.user_id?._id || post.user_id);
  if (ownerId !== String(userId)) {
    const error = new Error('Bạn không có quyền sửa bài đăng này');
    error.statusCode = HTTP_STATUS.FORBIDDEN;
    throw error;
  }

  const contentChanged =
    (updates.title !== undefined && updates.title !== post.title) ||
    (updates.content !== undefined && updates.content !== post.content);

  const allowedFields = [
    'title',
    'content',
    'sport_type',
    'region',
    'province',
    'level',
    'time',
    'end_time',
    'location_text',
    'venue_id',
    'expected_players',
    'estimated_share_per_person',
    'status',
  ];
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) {
      if (field === 'venue_id' && (!updates[field] || updates[field] === '' || updates[field] === 'null')) {
        post.venue_id = undefined;
      } else {
        post[field] = updates[field];
      }
    }
  });

  if (new Date(post.end_time) <= new Date(post.time)) {
    const error = new Error('Giờ kết thúc phải sau giờ bắt đầu');
    error.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw error;
  }

  // Bảo mật kiểm duyệt: Nếu sửa tiêu đề hoặc nội dung, kiểm tra lại từ khóa nhạy cảm và cấu hình duyệt tự động
  if (contentChanged) {
    const settings = await systemSettingService.getPlatformSettings();
    const isFlagged = containsFlaggedContent(post.title, post.content);
    post.publishStatus = settings.autoApproveCleanPosts && !isFlagged ? 'approved' : 'pending';
    post._movedToPending = post.publishStatus === 'pending';
  }

  await post.save();
  await post.populate([
    { path: 'user_id', select: 'name avatar' },
    { path: 'venue_id', select: 'name slug detailed_address province' },
  ]);
  return post;
};

const deletePost = async (post, userId, isAdmin) => {
  const ownerId = String(post.user_id?._id || post.user_id);
  if (!isAdmin && ownerId !== String(userId)) {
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
  getEnrichedPostById,
  updatePost,
  deletePost,
  requestJoin,
  getJoinRequests,
  reviewJoinRequest,
};
