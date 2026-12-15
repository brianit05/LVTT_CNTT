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

router.post('/create-vnpay-url', protect, validate(createVNPayUrlValidation), paymentController.createVNPayPaymentUrl);

router.post('/create-rental-vnpay-url', protect, validate(createRentalVNPayUrlValidation), paymentController.createEquipmentRentalVNPayUrl);

router.post('/create-commission-vnpay-url', protect, authorize('owner'), paymentController.createCommissionVNPayUrl);

router.post('/query-dr', protect, validate(queryDrValidation), paymentController.queryVNPayTransaction);

router.get('/vnpay-return', paymentController.handleVNPayReturn);

router.get('/vnpay-ipn', paymentController.handleVNPayIPN);

module.exports = router;
