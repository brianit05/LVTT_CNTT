import { ref, onMounted, onUnmounted } from 'vue'
import { io } from 'socket.io-client'

let socketInstance = null

/**
 * Composable quản lý kết nối Socket.IO toàn cục
 */
export function useSocket() {
  const isConnected = ref(false)

  const getSocket = () => {
    if (!socketInstance) {
      const serverUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
      socketInstance = io(serverUrl, {
        withCredentials: true,
        autoConnect: true,
      })

      socketInstance.on('connect', () => {
        isConnected.value = true
        console.log('[Socket Composable] Đã kết nối Socket server:', socketInstance.id)
      })

      socketInstance.on('disconnect', () => {
        isConnected.value = false
        console.log('[Socket Composable] Ngắt kết nối Socket server')
      })
    }
    return socketInstance
  }

  const joinRoom = (roomName) => {
    const socket = getSocket()
    if (socket && roomName) {
      socket.emit('join_room', roomName)
    }
  }

  const leaveRoom = (roomName) => {
    const socket = getSocket()
    if (socket && roomName) {
      socket.emit('leave_room', roomName)
    }
  }

  return {
    socket: getSocket(),
    isConnected,
    joinRoom,
    leaveRoom,
  }
}
