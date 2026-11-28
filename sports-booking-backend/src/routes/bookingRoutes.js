const express = require('express');
const bookingController = require('../controllers/bookingController');
const { protect } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');
const {
  createBookingValidation,
  cancelBookingValidation,
  updateBookingStatusValidation,
  settleCommissionValidation,
} = require('../validations/bookingValidation');

const router = express.Router();

// Mọi role đã đăng nhập đều có thể đặt sân (chủ sân bị chặn tự đặt sân của chính mình tại tầng Service)
router.post('/', protect, validate(createBookingValidation), bookingController.createBooking);
router.get('/me', protect, bookingController.getMyBookings);
router.get('/venue/:venueId', protect, bookingController.getVenueBookings);
router.patch('/:id/cancel', protect, validate(cancelBookingValidation), bookingController.cancelBooking);
router.get('/owner/revenue-report', protect, bookingController.getOwnerRevenueReport);
router.post('/settle-commission', protect, validate(settleCommissionValidation), bookingController.settleCommission);
router.patch('/:id/owner-confirm-play', protect, bookingController.ownerConfirmPlayed);
router.patch('/:id/status', protect, validate(updateBookingStatusValidation), bookingController.updateBookingStatus);

module.exports = router;
