const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
  createRating,
  getApprovedRatingsForVenue,
  checkRatingEligibility,
  replyToRating,
} = require('../controllers/ratingController');

const router = express.Router();

// Kiểm tra quyền đánh giá (đã đăng nhập)
router.get('/venue/:id/eligibility', protect, checkRatingEligibility);

// Tạo đánh giá — người dùng đã đăng nhập và đã hoàn tất booking
router.post('/', protect, createRating);

// Chủ sân phản hồi công khai đánh giá của khách hàng
router.patch('/:id/reply', protect, authorize('owner'), replyToRating);

// Lấy đánh giá đã duyệt cho một venue (public)
router.get('/venue/:id', getApprovedRatingsForVenue);

module.exports = router;
