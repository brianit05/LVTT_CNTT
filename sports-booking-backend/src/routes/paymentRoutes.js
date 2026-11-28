const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

// Tạo URL thanh toán cọc VNPay (yêu cầu đăng nhập)
router.post(
  '/create-vnpay-url',
  protect,
  body('booking_id').isMongoId().withMessage('booking_id không hợp lệ'),
  paymentController.createVNPayPaymentUrl
);

// Xử lý callback Return URL từ Frontend sau khi khách thanh toán xong
router.get('/vnpay-return', paymentController.handleVNPayReturn);

// Xử lý IPN Webhook ngầm từ VNPay Server
router.get('/vnpay-ipn', paymentController.handleVNPayIPN);

module.exports = router;
