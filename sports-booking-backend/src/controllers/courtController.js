const { validationResult } = require('express-validator');
const courtService = require('../services/courtService');
const bookingService = require('../services/bookingService');

// @route   POST /api/venues/:venueId/courts
// @access  Private (owner của venue đó hoặc admin) — req.venue được gắn bởi checkOwnership
const createCourt = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const court = await courtService.createCourt(req.venue._id, req.body);
    res.status(201).json({ success: true, message: 'Tạo sân thành công', data: { court } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/venues/:venueId/courts
// @access  Public
const listCourtsByVenue = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const courts = await courtService.listCourtsByVenue(req.params.venueId, { includeInactive });
    res.status(200).json({ success: true, data: { courts } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/courts/:id
// @access  Public
const getCourt = async (req, res, next) => {
  try {
    const court = await courtService.getCourtById(req.params.id);
    res.status(200).json({ success: true, data: { court } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/courts/:id
// @access  Private (owner của venue cha hoặc admin) — req.court gắn bởi checkCourtOwnership
const updateCourt = async (req, res, next) => {
  try {
    const court = await courtService.updateCourt(req.court, req.body);
    res.status(200).json({ success: true, message: 'Cập nhật sân thành công', data: { court } });
  } catch (err) {
    next(err);
  }
};

// @route   DELETE /api/courts/:id
// @access  Private (owner của venue cha hoặc admin)
const deleteCourt = async (req, res, next) => {
  try {
    await courtService.deleteCourt(req.court);
    res.status(200).json({ success: true, message: 'Đã xóa sân' });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/courts/:id/availability?date=YYYY-MM-DD
// @access  Public
const getAvailability = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Query param "date" phải theo định dạng YYYY-MM-DD' });
    }
    const result = await bookingService.getAvailability(req.params.id, date);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// @route   PATCH /api/courts/:id/toggle-status
// @access  Private (owner của venue cha hoặc admin)
const toggleCourtStatus = async (req, res, next) => {
  try {
    const court = await courtService.updateCourt(req.court, { isActive: !req.court.isActive });
    res.status(200).json({ success: true, message: 'Đã cập nhật trạng thái sân con', data: { court } });
  } catch (err) {
    next(err);
  }
};

module.exports = { createCourt, listCourtsByVenue, getCourt, updateCourt, toggleCourtStatus, deleteCourt, getAvailability };
