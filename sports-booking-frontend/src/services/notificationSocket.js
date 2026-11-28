import { io } from 'socket.io-client'

let socket = null
let currentUser = null
let activeToken = null

function resolveSocketServerUrl() {
  if (import.meta.env.VITE_SERVER_URL) return import.meta.env.VITE_SERVER_URL
  const apiUrl = import.meta.env.VITE_API_URL || ''
  if (apiUrl.startsWith('http')) {
    return apiUrl.replace(/\/api\/?$/, '')
  }
  if (typeof window !== 'undefined' && window.location.port !== '5173') {
    return window.location.origin
  }
  return 'http://localhost:5000'
}

export const initializeSocket = (user = null) => {
  const token = localStorage.getItem('sanviet_token') || sessionStorage.getItem('sanviet_token') || null
  if (!token) {
    disconnectSocket()
    return null
  }

  // Nếu đổi tài khoản / đổi JWT token thì ngắt socket cũ và tạo kết nối xác thực mới
  if (socket && activeToken && activeToken !== token) {
    disconnectSocket()
  }

  if (user) currentUser = user
  activeToken = token

  const uid = currentUser?._id || currentUser?.id

  if (socket) {
    if (currentUser?.role === 'admin') {
      socket.emit('join_admin_notifications')
    }
    if (uid) {
      socket.emit('join_user_notifications', String(uid))
    }
    return socket
  }

  const serverUrl = resolveSocketServerUrl()

  socket = io(serverUrl, {
    auth: { token },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
  })

  socket.on('connect', () => {
    if (currentUser?.role === 'admin') {
      socket.emit('join_admin_notifications')
    }
    const currentUid = currentUser?._id || currentUser?.id
    if (currentUid) {
      socket.emit('join_user_notifications', String(currentUid))
    }
  })

  socket.on('connect_error', (error) => {
    console.warn('[Socket.io] Kết nối realtime thất bại:', error.message)
  })

  return socket
}

export const joinAdminNotifications = () => {
  if (!socket) return
  socket.emit('join_admin_notifications')
}

export const joinUserNotifications = (userId) => {
  if (!socket || !userId) return
  socket.emit('join_user_notifications', userId)
}

export const leaveAdminNotifications = () => {
  if (!socket) return
  socket.emit('leave_admin_notifications')
}

export const onNewNotification = (callback) => {
  if (!socket) return
  socket.off('new_notification')
  socket.on('new_notification', callback)
}

export const onNotificationsRead = (callback) => {
  if (!socket) return
  socket.off('notifications_read')
  socket.on('notifications_read', callback)
}

export const getSocket = () => socket

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect()
    socket = null
  }
  currentUser = null
  activeToken = null
}
