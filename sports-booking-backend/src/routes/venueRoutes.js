const express = require('express');
const venueController = require('../controllers/venueController');
const courtController = require('../controllers/courtController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const checkOwnership = require('../middlewares/checkOwnership');
const validate = require('../middlewares/validateMiddleware');
const Venue = require('../models/Venue');
const { ROLES } = require('../constants');
const {
  createVenueValidation,
  updateVenueValidation,
  createCourtValidation,
  reviewVenueValidation,
} = require('../validations/venueValidation');

const router = express.Router();

// ----- Public -----
router.get('/', venueController.searchVenues);

// ----- Admin / Owner: đặt TRƯỚC route "/:id" để tránh bị nuốt bởi param -----
router.get('/pending', protect, authorize(ROLES.ADMIN), venueController.listPendingVenues);
router.get('/mine', protect, authorize(ROLES.OWNER, ROLES.ADMIN), venueController.getMyVenues);

router.get('/:id', venueController.getVenue);
router.get('/:id/equipment-availability', venueController.getEquipmentAvailability);
router.get('/:venueId/courts', courtController.listCourtsByVenue);

// ----- Owner (Chỉ Chủ sân sở hữu trực tiếp mới được sửa giá, cấu hình cơ sở và thêm sân con) -----
router.post('/', protect, authorize(ROLES.OWNER), validate(createVenueValidation), venueController.createVenue);

router.put(
  '/:id/equipment',
  protect,
  authorize(ROLES.OWNER),
  checkOwnership(Venue),
  venueController.updateVenueEquipment
);

router.put(
  '/:id',
  protect,
  authorize(ROLES.OWNER),
  checkOwnership(Venue),
  validate(updateVenueValidation),
  venueController.updateVenue
);

router.delete(
  '/:id',
  protect,
  authorize(ROLES.OWNER),
  checkOwnership(Venue),
  venueController.deleteVenue
);

router.post(
  '/:venueId/courts',
  protect,
  authorize(ROLES.OWNER),
  checkOwnership(Venue, { paramName: 'venueId' }),
  validate(createCourtValidation),
  courtController.createCourt
);

// ----- Admin duyệt venue -----
router.patch(
  '/:id/review',
  protect,
  authorize(ROLES.ADMIN),
  validate(reviewVenueValidation),
  venueController.reviewVenue
);

module.exports = router;
