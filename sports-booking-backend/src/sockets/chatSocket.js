const registerChatHandlers = (io, socket) => {
  socket.on('join_chat_room', (roomId) => {
    if (roomId) {
      socket.join(`chat_${roomId}`);
      console.log(`[Socket.io] ${socket.id} tham gia chat room chat_${roomId}`);
    }
  });

  socket.on('send_message', (data) => {
    if (data && data.roomId) {
      io.to(`chat_${data.roomId}`).emit('receive_message', data);
    }
  });
};

module.exports = registerChatHandlers;
