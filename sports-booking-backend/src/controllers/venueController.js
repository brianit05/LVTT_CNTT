const { validationResult } = require('express-validator');
const venueService = require('../services/venueService');
const notificationService = require('../services/notificationService');

// @route   POST /api/venues
// @access  Private (owner)
const createVenue = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const venue = await venueService.createVenue(req.user._id, req.body);
    const responseVenue = venue.toObject();
    delete responseVenue.business_license_url;

    res.status(201).json({
      success: true,
      message: 'Đăng ký cơ sở thành công. Đang chờ Admin duyệt.',
      data: { venue: responseVenue },
    });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues
// @access  Public
const searchVenues = async (req, res, next) => {
  try {
    const { area, keyword, sport, page, limit, region, province } = req.query;
    const result = await venueService.searchVenues({ area, keyword, sport, page, limit, region, province });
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
    res.status(200).json({ success: true, data: { venue: publicVenue } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/venues/:id
// @access  Private (owner của venue đó hoặc admin) — req.venue được gắn bởi checkOwnership
const updateVenue = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const venue = await venueService.updateVenue(req.venue, req.body);
    const responseVenue = venue.toObject();
    if (req.user.role !== 'admin') delete responseVenue.business_license_url;
    res.status(200).json({ success: true, message: 'Cập nhật thành công', data: { venue: responseVenue } });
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

module.exports = {
  createVenue,
  searchVenues,
  getVenue,
  updateVenue,
  deleteVenue,
  listPendingVenues,
  getMyVenues,
  reviewVenue,
};
