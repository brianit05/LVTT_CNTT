const express = require('express');
const { body } = require('express-validator');
const venueController = require('../controllers/venueController');
const courtController = require('../controllers/courtController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const checkOwnership = require('../middlewares/checkOwnership');
const Venue = require('../models/Venue');

const router = express.Router();

const createVenueValidation = [
  body('name').trim().notEmpty().withMessage('Vui lòng nhập tên cơ sở'),
  body('description').optional().trim(),
  body('detailed_address').trim().notEmpty().withMessage('Vui lòng nhập địa chỉ chi tiết sân'),
  body('region').trim().notEmpty().withMessage('Vui lòng chọn khu vực'),
  body('province').trim().notEmpty().withMessage('Vui lòng chọn tỉnh/thành phố'),
  body('images').optional().isArray().withMessage('images phải là mảng URL'),
  body('business_license_url').trim().notEmpty().withMessage('Vui lòng cung cấp giấy phép kinh doanh sân'),
  body('price_per_hour').isFloat({ min: 0 }).withMessage('Giá sân/giờ phải là số >= 0'),
  body('court_count').isInt({ min: 1 }).withMessage('Số lượng sân phải là số nguyên >= 1'),
  body('sports')
    .optional()
    .customSanitizer((val) => (typeof val === 'string' ? (val ? [val] : []) : val))
    .isArray()
    .withMessage('sports phải là mảng'),
  body('quick_updates').optional().isArray().withMessage('quick_updates phải là mảng'),
];

// PUT chỉ cập nhật những field được gửi lên, nhưng vẫn phải kiểm tra kiểu dữ liệu
// để tránh lưu dữ liệu không hợp lệ hoặc làm hỏng giao diện owner.
const updateVenueValidation = [
  body('name').optional().trim().notEmpty().withMessage('Vui lòng nhập tên cơ sở'),
  body('description').optional().trim(),
  body('detailed_address').optional().trim(),
  body('region').optional().trim(),
  body('province').optional().trim(),
  body('images').optional().isArray().withMessage('images phải là mảng URL'),
  body('business_license_url').optional().trim(),
  body('price_per_hour').optional().isFloat({ min: 0 }).withMessage('Giá sân/giờ phải là số >= 0'),
  body('court_count').optional().isInt({ min: 1 }).withMessage('Số lượng sân phải là số nguyên >= 1'),
  body('sports')
    .optional()
    .customSanitizer((val) => (typeof val === 'string' ? (val ? [val] : []) : val))
    .isArray()
    .withMessage('sports phải là mảng'),
  body('quick_updates').optional().isArray().withMessage('quick_updates phải là mảng'),
];

const createCourtValidation = [
  body('name').trim().notEmpty().withMessage('Vui lòng nhập tên sân'),
  body('sport_type')
    .isIn(['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'])
    .withMessage('sport_type không hợp lệ'),
  body('defaultPricePerHour').isFloat({ min: 0 }).withMessage('defaultPricePerHour phải là số >= 0'),
];

// ----- Public -----
router.get('/', venueController.searchVenues);

// ----- Admin: đặt TRƯỚC route "/:id" để tránh bị nuốt bởi param -----
router.get('/pending', protect, authorize('admin'), venueController.listPendingVenues);
router.get('/mine', protect, authorize('owner', 'admin'), venueController.getMyVenues);

router.get('/:id', venueController.getVenue);
router.get('/:venueId/courts', courtController.listCourtsByVenue);

// ----- Owner -----
router.post('/', protect, authorize('owner'), createVenueValidation, venueController.createVenue);

router.put(
  '/:id',
  protect,
  authorize('owner', 'admin'),
  checkOwnership(Venue),
  updateVenueValidation,
  venueController.updateVenue
);

router.delete(
  '/:id',
  protect,
  authorize('owner', 'admin'),
  checkOwnership(Venue),
  venueController.deleteVenue
);

router.post(
  '/:venueId/courts',
  protect,
  authorize('owner', 'admin'),
  checkOwnership(Venue, { paramName: 'venueId' }),
  createCourtValidation,
  courtController.createCourt
);

// ----- Admin duyệt venue -----
router.patch(
  '/:id/review',
  protect,
  authorize('admin'),
  body('status').isIn(['approved', 'rejected']).withMessage("status phải là 'approved' hoặc 'rejected'"),
  venueController.reviewVenue
);

module.exports = router;
