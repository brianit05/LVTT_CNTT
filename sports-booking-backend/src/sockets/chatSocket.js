const Friendship = require('../models/Friendship');

const buildDirectRoomId = (userA, userB) => {
  return ['dm', String(userA), String(userB)].sort().join('_');
};

const registerChatHandlers = (io, socket) => {
  socket.on('join_chat_room', async (friendUserId) => {
    try {
      if (!socket.user?._id || !friendUserId) return;
      const isFriend = await Friendship.exists({
        status: 'accepted',
        $or: [
          { requester_id: socket.user._id, recipient_id: friendUserId },
          { requester_id: friendUserId, recipient_id: socket.user._id },
        ],
      });
      if (!isFriend) {
        socket.emit('socket_error', { message: 'Bạn chỉ có thể tham gia phòng chat với bạn bè.' });
        return;
      }
      const roomName = buildDirectRoomId(socket.user._id, friendUserId);
      socket.join(roomName);
    } catch (err) {
      console.error('[Socket Chat] Lỗi join_chat_room:', err.message);
    }
  });

  socket.on('typing_message', ({ recipientId, isTyping }) => {
    if (!socket.user?._id || !recipientId) return;
    io.to(`user_${recipientId}`).emit('friend_typing', {
      senderId: String(socket.user._id),
      isTyping: Boolean(isTyping),
    });
  });
};

module.exports = registerChatHandlers;
module.exports.buildDirectRoomId = buildDirectRoomId;
