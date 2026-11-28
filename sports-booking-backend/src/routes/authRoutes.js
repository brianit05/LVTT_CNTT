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
router.post('/register', validate(registerValidation), register);
router.post('/login', validate(loginValidation), login);
router.get('/me', protect, getMe);
router.put('/profile', protect, validate(updateProfileValidation), updateProfile);
router.put('/change-password', protect, validate(changePasswordValidation), changePassword);

// Password Reset Flow routes
router.post('/forgot-password', validate(forgotPasswordValidation), forgotPassword);
router.post('/verify-otp', validate(verifyOtpValidation), verifyResetOtp);
router.post('/reset-password', validate(resetPasswordValidation), resetPassword);

module.exports = router;
