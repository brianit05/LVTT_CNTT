const jwt = require('jsonwebtoken');

/**
 * Tạo JWT token chứa id và role của user.
 * role được nhúng sẵn trong token để middleware phân quyền
 * không cần query lại DB ở mỗi request.
 */
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

module.exports = generateToken;
