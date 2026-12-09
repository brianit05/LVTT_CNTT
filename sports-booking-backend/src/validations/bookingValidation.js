const { body } = require('express-validator');
const { BOOKING_STATUS, PAYMENT_METHODS } = require('../constants');

const createBookingValidation = [
  body('court_id').isMongoId().withMessage('court_id không hợp lệ'),
  body('court_ids').optional().isArray({ min: 1, max: 20 }).withMessage('court_ids phải là mảng từ 1 đến 20 sân'),
  body('court_ids.*').optional().isMongoId().withMessage('Phần tử trong court_ids không hợp lệ'),
  body('count').optional().isInt({ min: 1, max: 20 }).withMessage('count phải là số nguyên từ 1 đến 20'),
  body('start_time').isISO8601().withMessage('start_time phải theo định dạng ISO8601'),
  body('end_time').isISO8601().withMessage('end_time phải theo định dạng ISO8601'),
  body('payment_method')
    .optional()
    .isIn(Object.values(PAYMENT_METHODS))
    .withMessage('Phương thức thanh toán không hợp lệ'),
  body('deposit_rate')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Tỷ lệ cọc phải nằm trong khoảng từ 0 đến 1'),
  body('equipment_items')
    .optional()
    .isArray({ max: 30 })
    .withMessage('equipment_items phải là mảng tối đa 30 loại dụng cụ'),
  body('equipment_items.*.equipment_id')
    .optional()
    .isMongoId()
    .withMessage('Mã dụng cụ thuê không hợp lệ'),
  body('equipment_items.*.quantity')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Số lượng thuê mỗi dụng cụ phải từ 1 đến 100'),
  body('equipment_items.*.selected_size')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Kích cỡ dụng cụ chọn thuê tối đa 30 ký tự'),
  body('note').optional().isString().trim().isLength({ max: 500 }).withMessage('Ghi chú tối đa 500 ký tự'),
];

const cancelBookingValidation = [
  body('reason').optional().isString().trim().isLength({ max: 500 }).withMessage('Lý do hủy tối đa 500 ký tự'),
];

const updateBookingStatusValidation = [
  body('status')
    .optional()
    .isIn(Object.values(BOOKING_STATUS))
    .withMessage('Trạng thái đơn đặt sân không hợp lệ'),
  body('paid').optional().isBoolean().withMessage('Trường paid phải là kiểu boolean'),
  body('reason').optional().isString().trim(),
  body('cancel_reason').optional().isString().trim(),
];

const settleCommissionValidation = [
  body('venueId').optional({ values: 'falsy' }).isMongoId().withMessage('venueId không hợp lệ'),
  body('bookingIds').optional().isArray().withMessage('bookingIds phải là một mảng'),
  body('bookingIds.*').optional().isMongoId().withMessage('Phần tử trong bookingIds không hợp lệ'),
];

const verifyCheckInValidation = [
  body('ticketCode').trim().notEmpty().withMessage('Vui lòng nhập hoặc quét mã vé điện tử'),
];

const walkInBookingValidation = [
  body('court_id').isMongoId().withMessage('court_id không hợp lệ'),
  body('start_time').isISO8601().withMessage('start_time phải theo định dạng ISO8601'),
  body('end_time').isISO8601().withMessage('end_time phải theo định dạng ISO8601'),
  body('customer_name').optional().isString().trim().isLength({ max: 120 }),
  body('customer_phone').optional().isString().trim().isLength({ max: 20 }),
  body('paid').optional().isBoolean(),
  body('note').optional().isString().trim().isLength({ max: 500 }),
];

const disputeBookingValidation = [
  body('reason').trim().notEmpty().withMessage('Vui lòng mô tả chi tiết lý do khiếu nại / yêu cầu hoàn cọc'),
];

const ownerDisputeResponseValidation = [
  body('response')
    .trim()
    .isLength({ min: 5, max: 1000 })
    .withMessage('Nội dung giải trình từ phía cơ sở sân phải từ 5 đến 1000 ký tự'),
];

module.exports = {
  createBookingValidation,
  walkInBookingValidation,
  disputeBookingValidation,
  ownerDisputeResponseValidation,
  cancelBookingValidation,
  updateBookingStatusValidation,
  settleCommissionValidation,
  verifyCheckInValidation,
};
