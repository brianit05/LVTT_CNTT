const { validationResult } = require('express-validator');
const bookingService = require('../services/bookingService');
const Venue = require('../models/Venue');

// @route   POST /api/bookings
// @access  Private (đã đăng nhập, mọi role đều được đặt sân)
const createBooking = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

  try {
    const ipAddr =
      req.headers['x-forwarded-for'] ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      req.connection.socket.remoteAddress ||
      '127.0.0.1';
    const booking = await bookingService.createBooking(req.user._id, { ...req.body, ipAddr });
    res.status(201).json({ success: true, message: 'Đặt sân thành công, đang chờ xác nhận', data: { booking } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/bookings/me
// @access  Private
const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await bookingService.getBookingsByUser(req.user._id);
    res.status(200).json({ success: true, data: { bookings } });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/bookings/venue/:venueId
// @access  Private (owner của venue đó hoặc admin)
const getVenueBookings = async (req, res, next) => {
  try {
    const venue = await Venue.findById(req.params.venueId);
    if (!venue) return res.status(404).json({ success: false, message: 'Không tìm thấy cơ sở' });

    const isAdmin = req.user.role === 'admin';
    const isOwner = venue.owner_id.toString() === req.user._id.toString();
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền xem đơn của cơ sở này' });
    }

    const bookings = await bookingService.getBookingsByVenue(req.params.venueId, { status: req.query.status });
    res.status(200).json({ success: true, data: { bookings } });
  } catch (err) {
    next(err);
  }
};

// @route   PATCH /api/bookings/:id/cancel
// @access  Private (chính người đặt)
const cancelBooking = async (req, res, next) => {
  try {
    const reason = req.body?.reason || '';
    const booking = await bookingService.cancelBookingByUser(req.params.id, req.user._id, reason);
    res.status(200).json({ success: true, message: 'Đã hủy đơn đặt sân', data: { booking } });
  } catch (err) {
    next(err);
  }
};

// @route   PATCH /api/bookings/:id/status
// @access  Private (owner của venue liên quan hoặc admin)
const updateBookingStatus = async (req, res, next) => {
  try {
    const booking = await bookingService.getBookingById(req.params.id);
    const venue = await Venue.findById(booking.venue_id);

    const isAdmin = req.user.role === 'admin';
    const isOwner = venue && venue.owner_id.toString() === req.user._id.toString();
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền cập nhật đơn này' });
    }

    const updated = await bookingService.updateBookingStatusByOwner(req.params.id, req.body);
    res.status(200).json({ success: true, message: 'Cập nhật đơn thành công', data: { booking: updated } });
  } catch (err) {
    next(err);
  }
};

// @route   PATCH /api/bookings/:id/owner-confirm-play
// @access  Private (Owner của venue liên quan)
const ownerConfirmPlayed = async (req, res, next) => {
  try {
    const booking = await bookingService.ownerConfirmPlayed(req.params.id, req.user._id);
    res.status(200).json({ success: true, message: 'Đã xác nhận khách hoàn thành buổi chơi và đã thu tiền', data: { booking } });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/bookings/settle-commission
// @access  Private (Owner)
const settleCommission = async (req, res, next) => {
  try {
    const result = await bookingService.settleCommissionToSystem(req.user._id, req.body);
    res.status(200).json({ success: true, message: result.message, data: result });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/bookings/owner/revenue-report
// @access  Private (Owner)
const getOwnerRevenueReport = async (req, res, next) => {
  try {
    const report = await bookingService.getOwnerRevenueReport(req.user._id);
    res.status(200).json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getVenueBookings,
  cancelBooking,
  updateBookingStatus,
  ownerConfirmPlayed,
  settleCommission,
  getOwnerRevenueReport,
};
