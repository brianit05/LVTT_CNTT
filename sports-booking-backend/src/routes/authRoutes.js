const express = require('express');
const {
  register,
  login,
  getMe,
  updateProfile,
  getPublicStats,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const { authRateLimiter } = require('../middlewares/rateLimitMiddleware');
const validate = require('../middlewares/validateMiddleware');
const {
  registerValidation,
  updateProfileValidation,
  loginValidation,
  forgotPasswordValidation,
  verifyOtpValidation,
  resetPasswordValidation,
  changePasswordValidation,
} = require('../validations/authValidation');

const router = express.Router();

router.get('/stats', getPublicStats);
router.post('/register', authRateLimiter, validate(registerValidation), register);
router.post('/login', authRateLimiter, validate(loginValidation), login);
router.get('/me', protect, getMe);
router.put('/profile', protect, validate(updateProfileValidation), updateProfile);
router.put('/change-password', protect, validate(changePasswordValidation), changePassword);

// Password Reset Flow routes
router.post('/forgot-password', authRateLimiter, validate(forgotPasswordValidation), forgotPassword);
router.post('/verify-otp', authRateLimiter, validate(verifyOtpValidation), verifyResetOtp);
router.post('/reset-password', authRateLimiter, validate(resetPasswordValidation), resetPassword);

module.exports = router;
