const registerNotificationHandlers = (io, socket) => {
  socket.on('join_admin_notifications', () => {
    socket.join('admin_notifications');
    console.log(`[Socket.io] ${socket.id} tham gia room admin_notifications`);
  });

  socket.on('join_user_notifications', (userId) => {
    if (userId) {
      socket.join(`user_${userId}`);
      console.log(`[Socket.io] ${socket.id} tham gia room user_${userId}`);
    }
  });

  socket.on('leave_admin_notifications', () => {
    socket.leave('admin_notifications');
    console.log(`[Socket.io] ${socket.id} rời room admin_notifications`);
  });
};

module.exports = registerNotificationHandlers;
