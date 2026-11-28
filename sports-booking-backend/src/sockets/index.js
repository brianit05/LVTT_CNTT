const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES } = require('../constants');
const registerNotificationHandlers = require('./notificationSocket');
const registerChatHandlers = require('./chatSocket');

const initSockets = (io) => {
  // Middleware xác thực JWT cho kết nối WebSocket (Socket.IO)
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization || '';
      const headerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      const token = socket.handshake.auth?.token || headerToken;

      if (!token) {
        return next(new Error('Chưa đăng nhập: Thiếu JWT token cho kết nối Socket.IO'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id name email role avatar isActive').lean();

      if (!user || user.isActive === false) {
        return next(new Error('Tài khoản không hợp lệ hoặc đã bị khóa'));
      }

      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error('Token Socket.IO không hợp lệ hoặc đã hết hạn'));
    }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    console.log(`[Socket.io] Đã xác thực kết nối: ${socket.id} (User: ${userId}, Role: ${socket.user.role})`);

    // Tự động đưa người dùng vào phòng thông báo riêng của chính họ
    socket.join(`user_${userId}`);
    if (socket.user.role === ROLES.ADMIN) {
      socket.join('admin_notifications');
    }

    registerNotificationHandlers(io, socket);
    registerChatHandlers(io, socket);

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Người dùng ngắt kết nối: ${socket.id}`);
    });
  });
};

module.exports = initSockets;
