const bookingService = require('../services/bookingService');
const ticketService = require('../services/ticketService');
const notificationService = require('../services/notificationService');
const Venue = require('../models/Venue');
const { HTTP_STATUS, ROLES } = require('../constants');

// @route   POST /api/bookings/owner/walk-in
// @access  Private (Owner)
const createWalkInBooking = async (req, res, next) => {
  try {
    const booking = await bookingService.createWalkInBooking(req.user._id, req.body);
    res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: 'Đã ghi nhận khách vãng lai / khóa khung giờ tại quầy thành công!',
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/bookings/:id/dispute
// @access  Private (Khách đặt đơn)
const reportDispute = async (req, res, next) => {
  try {
    const { booking, venue } = await bookingService.reportBookingDispute(
      req.params.id,
      req.user._id,
      req.body.reason
    );

    try {
      await notificationService.createNotification({
        user_id: null,
        type: 'BOOKING_DISPUTE',
        title: 'Khiếu nại / Yêu cầu hoàn cọc đơn đặt sân',
        message: `Khách hàng ${req.user.name} gửi khiếu nại đơn #${String(booking._id).slice(-6).toUpperCase()} tại "${venue?.name || 'Cơ sở'}": ${req.body.reason}`,
        targetId: booking._id,
        targetUrl: '/admin?tab=bookings',
        actorId: req.user._id,
        actorName: req.user.name,
        metadata: {
          bookingId: booking._id,
          venueId: venue?._id,
          reason: req.body.reason,
        },
      });
    } catch (notifErr) {
      console.error('Lỗi gửi thông báo khiếu nại cho Admin:', notifErr.message);
    }

    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: 'Đã gửi khiếu nại / yêu cầu hoàn cọc tới Ban quản trị PlayNEX để đối soát giải quyết.',
      data: { booking },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/bookings
// @access  Private (đã đăng nhập, mọi role đều được đặt sân)
const createBooking = async (req, res, next) => {
  try {
    const ipAddr =
      req.headers['x-forwarded-for'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const booking = await bookingService.createBooking(req.user._id, { ...req.body, ipAddr });
    res.status(HTTP_STATUS.CREATED).json({ success: true, message: 'Đặt sân thành công, đang chờ xác nhận', data: { booking } });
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

    const isAdmin = req.user.role === ROLES.ADMIN;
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
// @access  Private (owner của venue liên quan; admin chỉ được hủy đơn khi xử lý tranh chấp)
const updateBookingStatus = async (req, res, next) => {
  try {
    const booking = await bookingService.getBookingById(req.params.id);
    const venue = await Venue.findById(booking.venue_id);

    const isAdmin = req.user.role === ROLES.ADMIN;
    const isOwner = venue && venue.owner_id.toString() === req.user._id.toString();
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: 'Bạn không có quyền cập nhật đơn này' });
    }

    if (isAdmin && !isOwner && req.body.status === 'confirmed') {
      return res.status(403).json({
        success: false,
        message: 'Chỉ Chủ sân trực tiếp vận hành mới được xác nhận nhận khách; Quản trị viên chỉ can thiệp hủy đơn khi giải quyết khiếu nại.',
      });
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

// @route   GET /api/bookings/:id/ticket
// @access  Private (Khách đặt đơn, Chủ sân của đơn hoặc Admin)
const getBookingTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.getBookingTicketData(req.params.id, req.user);
    res.status(HTTP_STATUS.OK).json({ success: true, data: { ticket } });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/bookings/verify-checkin
// @access  Private (Owner / Admin)
const verifyTicketCheckIn = async (req, res, next) => {
  try {
    const result = await ticketService.verifyAndCheckInTicket(req.body.ticketCode, req.user);
    const msg = result.alreadyCheckedIn
      ? 'Vé hợp lệ — Khách hàng này đã được Check-in trước đó!'
      : 'Xác thực chữ ký số hợp lệ — Đã Check-in nhận sân thành công!';
    res.status(HTTP_STATUS.OK).json({ success: true, message: msg, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createBooking,
  createWalkInBooking,
  reportDispute,
  getMyBookings,
  getVenueBookings,
  cancelBooking,
  updateBookingStatus,
  ownerConfirmPlayed,
  settleCommission,
  getOwnerRevenueReport,
  getBookingTicket,
  verifyTicketCheckIn,
};
