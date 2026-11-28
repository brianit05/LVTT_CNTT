const OwnerRequest = require('../models/OwnerRequest');
const User = require('../models/User');
const Venue = require('../models/Venue');
const notificationService = require('./notificationService');

const Profile = require('../models/Profile');

const createRequest = async (userId, data) => {
  const duplicateQuery = {
    user_id: userId,
    type: data.type,
    status: 'pending',
  };
  // Một chủ sân vẫn có thể đăng ký các cơ sở khác nhau, nhưng cùng một cơ sở
  // không được gửi lại nhiều yêu cầu đang chờ duyệt.
  if (data.type === 'venue_registration') duplicateQuery['payload.venueId'] = data.payload?.venueId;

  const pendingRequest = await OwnerRequest.exists(duplicateQuery);
  if (pendingRequest) {
    const error = new Error('Bạn đã có một yêu cầu đang chờ xét duyệt.');
    error.statusCode = 409;
    throw error;
  }

  const request = await OwnerRequest.create({
    user_id: userId,
    type: data.type,
    title: data.title || '',
    description: data.description || '',
    payload: data.payload || {},
    status: 'pending',
  });

  return request;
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
  const request = await OwnerRequest.findById(requestId);
  if (!request) {
    const error = new Error('Không tìm thấy yêu cầu');
    error.statusCode = 404;
    throw error;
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
      targetUrl: isVenueRegistration ? '/dashboard' : (isApproved ? '/dashboard' : '/owner/register'),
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

module.exports = { createRequest, listRequests, reviewRequest };
