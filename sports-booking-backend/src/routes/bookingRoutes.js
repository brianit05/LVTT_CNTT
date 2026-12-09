const express = require('express');
const bookingController = require('../controllers/bookingController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');
const { ROLES } = require('../constants');
const {
  createBookingValidation,
  walkInBookingValidation,
  disputeBookingValidation,
  ownerDisputeResponseValidation,
  cancelBookingValidation,
  updateBookingStatusValidation,
  settleCommissionValidation,
  verifyCheckInValidation,
} = require('../validations/bookingValidation');

const router = express.Router();

// Mọi role đã đăng nhập đều có thể đặt sân (chủ sân bị chặn tự đặt sân của chính mình tại tầng Service)
router.post('/', protect, validate(createBookingValidation), bookingController.createBooking);
router.post(
  '/owner/walk-in',
  protect,
  authorize(ROLES.OWNER),
  validate(walkInBookingValidation),
  bookingController.createWalkInBooking
);
router.get('/me', protect, bookingController.getMyBookings);
router.get('/venue/:venueId', protect, bookingController.getVenueBookings);
router.post(
  '/verify-checkin',
  protect,
  authorize(ROLES.OWNER, ROLES.ADMIN),
  validate(verifyCheckInValidation),
  bookingController.verifyTicketCheckIn
);
router.get('/:id/ticket', protect, bookingController.getBookingTicket);
router.get('/:id/matchmaking-prefill', protect, bookingController.getMatchmakingPrefill);
router.get('/:id/split-bill', protect, bookingController.getSplitBill);
router.put('/:id/split-bill', protect, bookingController.saveSplitBill);
router.patch('/:id/split-bill/participants/:participantId', protect, bookingController.updateSplitBillParticipant);
router.post('/:id/split-bill/remind', protect, bookingController.remindSplitBill);
router.post('/:id/dispute', protect, validate(disputeBookingValidation), bookingController.reportDispute);
router.patch(
  '/:id/dispute-response',
  protect,
  authorize(ROLES.OWNER),
  validate(ownerDisputeResponseValidation),
  bookingController.respondDisputeByOwner
);
router.patch('/:id/cancel', protect, validate(cancelBookingValidation), bookingController.cancelBooking);
router.get('/owner/revenue-report', protect, authorize(ROLES.OWNER), bookingController.getOwnerRevenueReport);
router.post('/settle-commission', protect, authorize(ROLES.OWNER), validate(settleCommissionValidation), bookingController.settleCommission);
router.patch('/:id/owner-confirm-play', protect, authorize(ROLES.OWNER), bookingController.ownerConfirmPlayed);
router.patch('/:id/status', protect, validate(updateBookingStatusValidation), bookingController.updateBookingStatus);

module.exports = router;
