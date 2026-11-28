const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware "protect": kiểm tra Header Authorization: Bearer <token>.
 * Nếu hợp lệ, gắn req.user = user hiện tại (không có password) để
 * các controller phía sau dùng.
 */
const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Chưa đăng nhập. Không tìm thấy token.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ success: false, message: 'Người dùng không tồn tại.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Tài khoản đã bị khóa.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token không hợp lệ hoặc đã hết hạn.' });
  }
};

/**
 * Middleware "authorize": kiểm tra req.user.role có nằm trong danh sách
 * role được phép hay không. Dùng sau middleware protect.
 *
 * Ví dụ dùng: router.post('/venues', protect, authorize('owner', 'admin'), createVenue)
 */
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Chưa đăng nhập.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' không có quyền truy cập tài nguyên này.`,
      });
    }
    next();
  };
};

/**
 * Middleware "optionalProtect": kiểm tra Header Authorization nếu có.
 * Nếu có token hợp lệ, gắn req.user. Nếu không có hoặc không hợp lệ thì bỏ qua, không chặn request.
 */
const optionalProtect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (user && user.isActive) {
      req.user = user;
    }
  } catch (err) {
    // Ignore invalid token for optional auth
  }

  next();
};

module.exports = { protect, optionalProtect, authorize };

