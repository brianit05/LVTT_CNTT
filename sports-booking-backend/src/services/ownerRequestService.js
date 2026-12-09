const mongoose = require('mongoose');
const OwnerRequest = require('../models/OwnerRequest');
const User = require('../models/User');
const Venue = require('../models/Venue');
const notificationService = require('./notificationService');
const Profile = require('../models/Profile');
const { ROLES, HTTP_STATUS } = require('../constants');

/**
 * Kiểm tra chặt chẽ điều kiện nghiệp vụ khi tạo yêu cầu đối tác / đăng ký sân mới:
 * - type === 'become_owner': Chỉ tài khoản 'player' mới được gửi (chặn nếu đã là 'owner' hoặc 'admin').
 * - type === 'venue_registration': BẮT BUỘC tài khoản phải có role === 'owner', và venueId phải thuộc quyền sở hữu của chủ sân đó.
 */
const validateOwnerRequestEligibility = async (user, data) => {
  if (!user || !user.isActive) {
    const err = new Error('Tài khoản không hợp lệ hoặc đã bị khóa.');
    err.statusCode = HTTP_STATUS.FORBIDDEN;
    throw err;
  }

  if (data.type === 'become_owner') {
    if (user.role === ROLES.OWNER || user.role === ROLES.ADMIN) {
      const err = new Error('Tài khoản của bạn đã có quyền Chủ sân, không cần đăng ký lại.');
      err.statusCode = HTTP_STATUS.BAD_REQUEST;
      throw err;
    }
    return;
  }

  if (data.type === 'venue_registration') {
    if (user.role !== ROLES.OWNER) {
      const err = new Error('Chỉ tài khoản đã được duyệt làm Chủ sân mới được phép đăng ký cơ sở sân mới.');
      err.statusCode = HTTP_STATUS.FORBIDDEN;
      throw err;
    }

    const venueId = data.payload?.venueId || data.payload?.venue_id;
    if (!venueId || !mongoose.Types.ObjectId.isValid(venueId)) {
      const err = new Error('Thiếu mã cơ sở sân (venueId) hợp lệ cho yêu cầu đăng ký sân.');
      err.statusCode = HTTP_STATUS.BAD_REQUEST;
      throw err;
    }

    const venue = await Venue.findById(venueId).lean();
    if (!venue) {
      const err = new Error('Không tìm thấy cơ sở sân tương ứng.');
      err.statusCode = HTTP_STATUS.NOT_FOUND;
      throw err;
    }

    if (String(venue.owner_id) !== String(user._id)) {
      const err = new Error('Bạn không phải chủ sở hữu của cơ sở sân này.');
      err.statusCode = HTTP_STATUS.FORBIDDEN;
      throw err;
    }
  }
};

const createRequest = async (userOrId, data) => {
  const user =
    userOrId && typeof userOrId === 'object' && userOrId.role
      ? userOrId
      : await User.findById(userOrId);

  await validateOwnerRequestEligibility(user, data);
  const userId = user._id;

  const duplicateQuery = {
    user_id: userId,
    type: data.type,
    status: 'pending',
  };

  if (data.type === 'venue_registration') {
    const venueId = data.payload?.venueId || data.payload?.venue_id;
    duplicateQuery['payload.venueId'] = venueId;
    // Idempotent: nếu POST /api/venues vừa tự động tạo bản ghi OwnerRequest cho venue này, trả về bản ghi sẵn có kèm cờ alreadyExisted
    const existingVenueReq = await OwnerRequest.findOne(duplicateQuery);
    if (existingVenueReq) {
      existingVenueReq._alreadyExisted = true;
      return existingVenueReq;
    }
  } else {
    const pendingRequest = await OwnerRequest.exists(duplicateQuery);
    if (pendingRequest) {
      const error = new Error('Bạn đã có một yêu cầu làm Chủ sân đang chờ Ban quản trị xét duyệt.');
      error.statusCode = HTTP_STATUS.CONFLICT;
      throw error;
    }
  }

  const request = await OwnerRequest.create({
    user_id: userId,
    type: data.type,
    title: data.title || (data.type === 'become_owner' ? 'Đăng ký làm chủ sân đối tác' : 'Đăng ký sân mới'),
    description: data.description || '',
    payload: data.payload || {},
    status: 'pending',
  });

  return request;
};

const listMyRequests = async (userId) => {
  return OwnerRequest.find({ user_id: userId })
    .sort({ createdAt: -1 })
    .populate({
      path: 'payload.venueId',
      model: 'Venue',
      select: 'name province region status createdAt',
    })
    .lean();
};

const listRequests = async () => {
  const requests = await OwnerRequest.find()
    .sort({ createdAt: -1 })
    .populate('user_id', 'name email phone role avatar createdAt')
    .populate({
      path: 'payload.venueId',
      model: 'Venue',
    })
    .lean();

  const userIds = requests.map((r) => r.user_id?._id).filter(Boolean);
  const profiles = await Profile.find({ user_id: { $in: userIds } }).lean();
  const profileMap = new Map(profiles.map((p) => [String(p.user_id), p]));

  return requests.map((r) => ({
    ...r,
    applicantProfile: r.user_id ? profileMap.get(String(r.user_id._id)) || null : null,
  }));
};

const reviewRequest = async (requestId, reviewerId, status, note) => {
  if (!['approved', 'rejected'].includes(status)) {
    const err = new Error("Trạng thái xét duyệt phải là 'approved' hoặc 'rejected'");
    err.statusCode = HTTP_STATUS.BAD_REQUEST;
    throw err;
  }

  const request = await OwnerRequest.findById(requestId);
  if (!request) {
    const error = new Error('Không tìm thấy yêu cầu');
    error.statusCode = 404;
    throw error;
  }

  if (request.status !== 'pending') {
    const err = new Error('Hồ sơ này đã được xét duyệt trước đó.');
    err.statusCode = HTTP_STATUS.CONFLICT;
    throw err;
  }

  request.status = status;
  request.reviewed_by = reviewerId;
  request.reviewed_at = new Date();
  if (note) {
    request.description = request.description + `\nAdmin: ${note}`;
  }
  await request.save();

  if (request.type === 'become_owner' && status === 'approved') {
    const user = await User.findById(request.user_id);
    if (user) {
      user.role = 'owner';
      await user.save();
    }
    await Profile.findOneAndUpdate(
      { user_id: request.user_id },
      { role: 'owner', permissions: ['manage_venues'] },
      { upsert: true }
    );
  }

  if (request.type === 'venue_registration') {
    const venueId = request.payload?.venueId || request.payload?.venue_id;
    if (venueId) {
      const venue = await Venue.findById(venueId);
      if (venue) {
        venue.status = status === 'approved' ? 'approved' : 'rejected';
        await venue.save();
        if (status === 'approved') {
          const { ensureCourts } = require('./venueService');
          await ensureCourts(venue);
        }
      }
    }
  }

  // Tự động đánh dấu các thông báo Admin liên quan là đã đọc
  try {
    const venueId = request.payload?.venueId || request.payload?.venue_id;
    await notificationService.markAdminNotificationsAsReadByTarget([request._id, venueId]);
  } catch (markErr) {
    console.error('Lỗi đánh dấu đã đọc thông báo Admin:', markErr);
  }

  // Tự động tạo thông báo gửi cho người dùng gửi yêu cầu
  try {
    const isApproved = status === 'approved';
    const isVenueRegistration = request.type === 'venue_registration';
    const notifType = isVenueRegistration
      ? (isApproved ? 'VENUE_APPROVED' : 'VENUE_REJECTED')
      : (isApproved ? 'REQUEST_APPROVED' : 'REQUEST_REJECTED');
    const notifTitle = isVenueRegistration
      ? (isApproved ? 'Cơ sở sân của bạn đã được duyệt' : 'Đăng ký sân bị từ chối')
      : (isApproved ? 'Yêu cầu làm chủ sân được duyệt' : 'Yêu cầu làm chủ sân bị từ chối');
    const notifMessage = isVenueRegistration
      ? (isApproved
          ? `Cơ sở sân của bạn đã được Admin phê duyệt thành công!`
          : `Yêu cầu đăng ký sân của bạn đã bị từ chối.${note ? ` Lý do: ${note}` : ''}`)
      : (isApproved
          ? `Yêu cầu trở thành chủ sân của bạn đã được phê duyệt.`
          : `Yêu cầu trở thành chủ sân của bạn đã bị từ chối.${note ? ` Lý do: ${note}` : ''}`);

    await notificationService.createNotification({
      user_id: request.user_id,
      type: notifType,
      title: notifTitle,
      message: notifMessage,
      targetId: request._id,
      targetUrl: isVenueRegistration ? '/owner/venues' : (isApproved ? '/owner/dashboard' : '/owner/register'),
      actorId: reviewerId,
      actorName: 'Admin',
      metadata: {
        requestId: request._id,
        requestType: request.type,
        status,
        reason: note || '',
      },
    });
  } catch (err) {
    console.error('Lỗi tạo thông báo duyệt yêu cầu:', err);
  }

  return request;
};

module.exports = {
  validateOwnerRequestEligibility,
  createRequest,
  listMyRequests,
  listRequests,
  reviewRequest,
};
