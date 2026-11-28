const registerNotificationHandlers = require('./notificationSocket');
const registerChatHandlers = require('./chatSocket');

const initSockets = (io) => {
  io.on('connection', (socket) => {
    console.log(`[Socket.io] Người dùng kết nối: ${socket.id}`);

    registerNotificationHandlers(io, socket);
    registerChatHandlers(io, socket);

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Người dùng ngắt kết nối: ${socket.id}`);
    });
  });
};

module.exports = initSockets;
