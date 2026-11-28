const { body } = require('express-validator');

const SPORT_TYPES = ['football', 'badminton', 'tennis', 'pickleball', 'basketball', 'volleyball', 'other'];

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
  body('sport_type').isIn(SPORT_TYPES).withMessage('sport_type không hợp lệ'),
  body('defaultPricePerHour').isFloat({ min: 0 }).withMessage('defaultPricePerHour phải là số >= 0'),
];

const reviewVenueValidation = [
  body('status').isIn(['approved', 'rejected']).withMessage("status phải là 'approved' hoặc 'rejected'"),
];

module.exports = {
  createVenueValidation,
  updateVenueValidation,
  createCourtValidation,
  reviewVenueValidation,
};
