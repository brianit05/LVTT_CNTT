const express = require('express');
const { body } = require('express-validator');
const bookingController = require('../controllers/bookingController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

const createBookingValidation = [
  body('court_id').isMongoId().withMessage('court_id không hợp lệ'),
  body('count').optional().isInt({ min: 1, max: 20 }).withMessage('count phải là số nguyên từ 1 đến 20'),
  body('start_time').isISO8601().withMessage('start_time phải theo định dạng ISO8601'),
  body('end_time').isISO8601().withMessage('end_time phải theo định dạng ISO8601'),
  body('payment_method').optional().isIn(['cash', 'bank_transfer', 'vnpay']),
];

// Mọi role đã đăng nhập đều có thể đặt sân (player thường dùng, nhưng không giới hạn)
router.post('/', protect, createBookingValidation, bookingController.createBooking);
router.get('/me', protect, bookingController.getMyBookings);
router.get('/venue/:venueId', protect, bookingController.getVenueBookings);
router.patch('/:id/cancel', protect, body('reason').optional().isString(), bookingController.cancelBooking);
router.get('/owner/revenue-report', protect, bookingController.getOwnerRevenueReport);
router.post('/settle-commission', protect, bookingController.settleCommission);
router.patch('/:id/owner-confirm-play', protect, bookingController.ownerConfirmPlayed);
router.patch(
  '/:id/status',
  protect,
  body('status').optional().isIn(['pending', 'confirmed', 'cancelled', 'completed']),
  body('paid').optional().isBoolean(),
  bookingController.updateBookingStatus
);

module.exports = router;
