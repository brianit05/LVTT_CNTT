const express = require('express');
const { protect, authorize } = require('../middlewares/authMiddleware');
const {
  createRating,
  getApprovedRatingsForVenue,
  checkRatingEligibility,
  replyToRating,
} = require('../controllers/ratingController');

const router = express.Router();

router.get('/venue/:id/eligibility', protect, checkRatingEligibility);

router.post('/', protect, createRating);

router.patch('/:id/reply', protect, authorize('owner'), replyToRating);

router.get('/venue/:id', getApprovedRatingsForVenue);

module.exports = router;
