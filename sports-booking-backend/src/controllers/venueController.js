const { validationResult } = require('express-validator');
const venueService = require('../services/venueService');
const notificationService = require('../services/notificationService');
const { resolveVenueCoordinates, calculateHaversineDistanceKm } = require('../utils/geoService');

// @route   POST /api/venues
// @access  Private (owner)
//hiện thông báo có yêu cầu đăng ký cơ sở sân mới tới Admin
const createVenue = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const venue = await venueService.createVenue(req.user, req.body);

    if (venue._createdRequest) {
      try {
        await notificationService.createNotification({
          type: 'NEW_VENUE',
          title: 'Yêu cầu đăng ký sân mới',
          message: `Chủ sân ${req.user.name} vừa gửi hồ sơ đăng ký cơ sở "${venue.name}"`,
          targetId: venue._createdRequest._id,
          targetUrl: `/admin/requests/${venue._createdRequest._id}`,
          actorId: req.user._id,
          actorName: req.user.name,
          metadata: {
            requestId: venue._createdRequest._id,
            userId: req.user._id,
            requestType: 'venue_registration',
            venueId: venue._id,
          },
        });
      } catch (notifErr) {
        console.error('Lỗi gửi thông báo đăng ký sân mới cho Admin:', notifErr.message);
      }
    }

    const responseVenue = venue.toObject();
    delete responseVenue.business_license_url;

    res.status(201).json({
      success: true,
      message: 'Đăng ký cơ sở thành công. Đang chờ Admin duyệt.',
      data: { venue: responseVenue, request: venue._createdRequest || null },
    });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues
// @access  Public
const searchVenues = async (req, res, next) => {
  try {
    const { area, keyword, sport, page, limit, region, province, lat, lng, maxDistanceKm, sortByDistance } = req.query;
    const result = await venueService.searchVenues({
      area,
      keyword,
      sport,
      page,
      limit,
      region,
      province,
      lat,
      lng,
      maxDistanceKm,
      sortByDistance,
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues/:id
// @access  Public
const getVenue = async (req, res, next) => {
  try {
    const venue = await venueService.getVenueById(req.params.id);
    const publicVenue = venue.toObject();
    delete publicVenue.business_license_url;
    publicVenue.coordinates = resolveVenueCoordinates(publicVenue);
    if (req.query.lat !== undefined && req.query.lng !== undefined && req.query.lat !== '' && req.query.lng !== '') {
      publicVenue.distanceKm = calculateHaversineDistanceKm(
        req.query.lat,
        req.query.lng,
        publicVenue.coordinates.lat,
        publicVenue.coordinates.lng
      );
    } else {
      publicVenue.distanceKm = null;
    }
    res.status(200).json({ success: true, data: { venue: publicVenue } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/venues/:id
// @access  Private (owner của venue đó hoặc admin) — req.venue được gắn bởi checkOwnership
//hiện thông báo yêu cầu hậu kiểm thay đổi thông tin pháp lý sân tới Admin
const updateVenue = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const venue = await venueService.updateVenue(req.venue, req.body);
    if (venue._reApprovalRequest) {
      try {
        await notificationService.createNotification({
          type: 'NEW_VENUE',
          title: 'Yêu cầu hậu kiểm thay đổi thông tin sân',
          message: `Chủ sân ${req.user.name} vừa thay đổi thông tin pháp lý/địa điểm của cơ sở "${venue.name}" cần xét duyệt lại.`,
          targetId: venue._reApprovalRequest._id,
          targetUrl: `/admin/requests/${venue._reApprovalRequest._id}`,
          actorId: req.user._id,
          actorName: req.user.name,
          metadata: {
            requestId: venue._reApprovalRequest._id,
            venueId: venue._id,
            requestType: 'venue_registration',
          },
        });
      } catch (notifErr) {
        console.error('Lỗi thông báo hậu kiểm venue:', notifErr.message);
      }
    }
    const responseVenue = venue.toObject();
    if (req.user.role !== 'admin') delete responseVenue.business_license_url;
    res.status(200).json({
      success: true,
      reApprovalRequired: Boolean(venue._reApprovalRequest),
      message: venue._reApprovalRequest
        ? 'Đã lưu thay đổi. Do cập nhật tên/địa điểm/giấy phép pháp lý, cơ sở tạm chuyển sang chờ Admin hậu kiểm.'
        : 'Cập nhật thành công',
      data: { venue: responseVenue },
    });
  } catch (err) {
    next(err);
  }
};

// @route   DELETE /api/venues/:id
// @access  Private (owner của venue đó hoặc admin)
const deleteVenue = async (req, res, next) => {
  try {
    await venueService.deleteVenue(req.venue);
    res.status(200).json({ success: true, message: 'Đã xóa cơ sở' });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues/pending
// @access  Private (admin)
const listPendingVenues = async (req, res, next) => {
  try {
    const venues = await venueService.listPendingVenues();
    res.status(200).json({ success: true, data: { venues } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues/mine
// @access  Private (owner) — trả về venue của chính owner đang đăng nhập, mọi status
const getMyVenues = async (req, res, next) => {
  try {
    const venues = await venueService.getVenuesByOwner(req.user._id, { includeLicense: req.user.role === 'admin' });
    res.status(200).json({ success: true, data: { venues } });
  } catch (err) {
    next(err);
  }
};

// @route   PATCH /api/venues/:id/review
// @access  Private (admin)
const reviewVenue = async (req, res, next) => {
  try {
    const venue = await venueService.reviewVenue(req.params.id, req.body.status);
    res.status(200).json({ success: true, message: `Cơ sở đã được ${req.body.status}`, data: { venue } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues/:id/equipment-availability
// @access  Public
const getEquipmentAvailability = async (req, res, next) => {
  try {
    const { start_time, end_time } = req.query;
    const equipment = await venueService.getVenueEquipmentAvailability(req.params.id, start_time, end_time);
    res.status(200).json({ success: true, data: { equipment, items: equipment } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/venues/:id/equipment
// @access  Private (owner của venue đó)
const updateVenueEquipment = async (req, res, next) => {
  try {
    const equipment = await venueService.updateVenueEquipmentCatalog(
      req.venue,
      req.body.equipment_catalog || req.body.equipment || []
    );
    res.status(200).json({
      success: true,
      message: 'Đã cập nhật danh mục kho dụng cụ cho thuê tại sân!',
      data: { venue: req.venue, equipment },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createVenue,
  searchVenues,
  getVenue,
  updateVenue,
  getEquipmentAvailability,
  updateVenueEquipment,
  deleteVenue,
  listPendingVenues,
  getMyVenues,
  reviewVenue,
};
