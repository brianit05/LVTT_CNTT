const { ROLES } = require('../constants');

const registerNotificationHandlers = (_io, socket) => {
  socket.on('join_admin_notifications', () => {
    if (socket.user?.role !== ROLES.ADMIN) {
      socket.emit('socket_error', { message: 'Chỉ Quản trị viên mới có quyền nhận thông báo hệ thống.' });
      return;
    }
    socket.join('admin_notifications');
  });

  socket.on('join_user_notifications', () => {
    if (socket.user?._id) {
      // Bảo mật: Luôn khóa cứng theo user._id từ JWT, bỏ qua mọi userId giả mạo từ client
      socket.join(`user_${socket.user._id}`);
    }
  });

  socket.on('leave_admin_notifications', () => {
    socket.leave('admin_notifications');
  });
};

module.exports = registerNotificationHandlers;
