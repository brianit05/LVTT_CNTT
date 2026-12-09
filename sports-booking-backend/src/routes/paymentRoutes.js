const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const validate = require('../middlewares/validateMiddleware');

const router = express.Router();

const createVNPayUrlValidation = [
  body('booking_id').isMongoId().withMessage('booking_id không hợp lệ'),
  body('deposit_rate').optional().isFloat({ gt: 0, max: 1 }).withMessage('deposit_rate phải nằm trong khoảng (0, 1]'),
];

const createRentalVNPayUrlValidation = [
  body('rental_id').isMongoId().withMessage('rental_id không hợp lệ'),
];

const queryDrValidation = [
  body('txnRef').isString().trim().notEmpty().withMessage('Thiếu mã giao dịch vnp_TxnRef'),
  body('transDate')
    .isString()
    .trim()
    .matches(/^\d{14}$/)
    .withMessage('transDate phải đúng định dạng yyyyMMddHHmmss (14 chữ số)'),
];

// Tạo URL thanh toán cọc VNPay cho khách đặt sân
router.post('/create-vnpay-url', protect, validate(createVNPayUrlValidation), paymentController.createVNPayPaymentUrl);

// Tạo URL thanh toán trực tuyến VNPay cho phiếu thuê dụng cụ độc lập
router.post('/create-rental-vnpay-url', protect, validate(createRentalVNPayUrlValidation), paymentController.createEquipmentRentalVNPayUrl);

// Tạo URL quyết toán hoa hồng sàn cho Chủ sân qua chữ ký số VNPay HMAC-SHA512
router.post('/create-commission-vnpay-url', protect, authorize('owner'), paymentController.createCommissionVNPayUrl);

// Đối soát trực tiếp trạng thái giao dịch với máy chủ VNPay (QueryDR Server-to-Server)
router.post('/query-dr', protect, validate(queryDrValidation), paymentController.queryVNPayTransaction);

// Xử lý callback Return URL từ Frontend sau khi khách thanh toán xong
router.get('/vnpay-return', paymentController.handleVNPayReturn);

// Xử lý IPN Webhook ngầm từ VNPay Server
router.get('/vnpay-ipn', paymentController.handleVNPayIPN);

module.exports = router;
