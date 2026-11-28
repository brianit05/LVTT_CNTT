const { body } = require('express-validator');

const createBookingValidation = [
  body('court_id').isMongoId().withMessage('court_id không hợp lệ'),
  body('start_time').isISO8601().withMessage('start_time phải là định dạng ngày giờ hợp lệ'),
  body('end_time').isISO8601().withMessage('end_time phải là định dạng ngày giờ hợp lệ'),
  body('payment_method')
    .optional()
    .isIn(['cash', 'bank_transfer', 'vnpay'])
    .withMessage('Phương thức thanh toán không hợp lệ'),
];

const cancelBookingValidation = [
  body('cancel_reason').optional().isString().trim(),
];

module.exports = {
  createBookingValidation,
  cancelBookingValidation,
};
