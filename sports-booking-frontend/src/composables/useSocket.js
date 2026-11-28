import { ref } from 'vue'
import { initializeSocket, getSocket } from '../services/notificationSocket'
import { useAuthStore } from '../stores/auth'

/**
 * Composable quản lý kết nối Socket.IO có xác thực JWT dùng chung cho Chat & Notification.
 */
export function useSocket() {
  const isConnected = ref(false)
  const auth = useAuthStore()

  const connect = () => {
    const sock = getSocket() || initializeSocket(auth.user)
    if (sock) {
      isConnected.value = Boolean(sock.connected)
      sock.on('connect', () => {
        isConnected.value = true
      })
      sock.on('disconnect', () => {
        isConnected.value = false
      })
    }
    return sock
  }

  const joinChatRoom = (friendUserId) => {
    const sock = connect()
    if (sock && friendUserId) {
      sock.emit('join_chat_room', String(friendUserId))
    }
  }

  return {
    isConnected,
    connect,
    getSocket,
    joinChatRoom,
  }
}
