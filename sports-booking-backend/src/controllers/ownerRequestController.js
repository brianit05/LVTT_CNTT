const { validationResult } = require('express-validator');
const ownerRequestService = require('../services/ownerRequestService');
const notificationService = require('../services/notificationService');

const createRequest = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const request = await ownerRequestService.createRequest(req.user, req.body);

    // Chỉ bắn thông báo mới cho Admin nếu đây không phải bản ghi trùng idempotent vừa tạo từ POST /api/venues
    if (!request._alreadyExisted) {
      const isVenueRegistration = request.type === 'venue_registration';
      const notifType = isVenueRegistration ? 'NEW_VENUE' : 'NEW_VENUE_OWNER';
      const notifTitle = isVenueRegistration ? 'Yêu cầu đăng ký sân mới' : 'Yêu cầu trở thành chủ sân';
      const notifMessage = isVenueRegistration
        ? `Chủ sân ${req.user.name} vừa gửi yêu cầu đăng ký sân mới`
        : `Người dùng ${req.user.name} vừa gửi yêu cầu trở thành chủ sân`;

      await notificationService.createNotification({
        type: notifType,
        title: notifTitle,
        message: notifMessage,
        targetId: request._id,
        targetUrl: `/admin/requests/${request._id}`,
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          requestId: request._id,
          userId: req.user._id,
          requestType: request.type,
          venueId: request.payload?.venueId,
        },
      });
    }

    res.status(request._alreadyExisted ? 200 : 201).json({
      success: true,
      message: 'Đã gửi yêu cầu thành công',
      data: { request },
    });
  } catch (err) {
    next(err);
  }
};

const getMyRequests = async (req, res, next) => {
  try {
    const requests = await ownerRequestService.listMyRequests(req.user._id);
    res.status(200).json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
};

const listRequests = async (req, res, next) => {
  try {
    const requests = await ownerRequestService.listRequests();
    res.status(200).json({ success: true, data: { requests } });
  } catch (err) {
    next(err);
  }
};

const reviewRequest = async (req, res, next) => {
  try {
    const note = req.body.note || req.body.reason || '';
    const request = await ownerRequestService.reviewRequest(req.params.id, req.user._id, req.body.status, note);
    res.status(200).json({ success: true, message: req.body.status === 'approved' ? 'Đã duyệt yêu cầu thành công' : 'Đã từ chối yêu cầu', data: { request } });
  } catch (err) {
    next(err);
  }
};

module.exports = { createRequest, getMyRequests, listRequests, reviewRequest };
