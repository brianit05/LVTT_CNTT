const { validationResult } = require('express-validator');
const authService = require('../services/authService');
const notificationService = require('../services/notificationService');

// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { name, email, password, phone, role } = req.body;
    const { user, token } = await authService.registerUser({ name, email, password, phone, role });

    // Tạo notification cho admin về người dùng mới
    await notificationService.createNotification({
      type: 'NEW_USER',
      title: 'Người dùng mới đăng ký',
      message: `Người dùng ${name} (${email}) vừa tạo tài khoản mới`,
      targetId: user._id,
      targetUrl: `/admin/users/${user._id}`,
      actorId: user._id,
      actorName: name,
      metadata: {
        userId: user._id,
        userEmail: email,
        userRole: role || 'player',
      },
    });

    res.status(201).json({
      success: true,
      message: 'Đăng ký thành công',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { email, password } = req.body;
    const { user, token } = await authService.loginUser({ email, password });

    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/auth/me
// @access  Private (cần token)
const getMe = async (req, res, next) => {
  try {
    const profile = await authService.getUserProfile(req.user._id);
    res.status(200).json({ success: true, data: { user: req.user, profile } });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const result = await authService.updateUserProfile(req.user._id, req.body);

    res.status(200).json({
      success: true,
      message: 'Cập nhật hồ sơ thành công',
      data: { user: result.user, profile: result.profile },
    });
  } catch (err) {
    next(err);
  }
};

// @route   GET /api/auth/stats
// @access  Public
const getPublicStats = async (req, res, next) => {
  try {
    const stats = await authService.getPublicStats();
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { email } = req.body;
    const result = await authService.requestPasswordResetOtp({ email });
    res.status(200).json({
      success: true,
      message: result.message,
      data: { email: result.email },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/verify-otp
// @access  Public
const verifyResetOtp = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { email, otp } = req.body;
    const result = await authService.verifyPasswordResetOtp({ email, otp });
    res.status(200).json({
      success: true,
      message: result.message,
      data: { resetToken: result.resetToken },
    });
  } catch (err) {
    next(err);
  }
};

// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { email, resetToken, newPassword } = req.body;
    const result = await authService.resetPasswordWithToken({ email, resetToken, newPassword });
    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (err) {
    next(err);
  }
};

// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const { currentPassword, newPassword } = req.body;
    const result = await authService.changePassword({
      userId: req.user._id,
      currentPassword,
      newPassword,
    });

    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  getPublicStats,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
};
