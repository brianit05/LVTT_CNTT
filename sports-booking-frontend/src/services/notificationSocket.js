import { io } from 'socket.io-client'

let socket = null
let currentUser = null

export const initializeSocket = (user = null) => {
  if (user) currentUser = user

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

  const serverUrl = import.meta.env.VITE_SERVER_URL || 'http://localhost:5000'

  socket = io(serverUrl, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
  })

  socket.on('connect', () => {
    console.log('[Socket.io] Connected to server')
    if (currentUser?.role === 'admin') {
      socket.emit('join_admin_notifications')
      console.log('[Socket.io] Re-joined admin_notifications room')
    }
    const currentUid = currentUser?._id || currentUser?.id
    if (currentUid) {
      socket.emit('join_user_notifications', String(currentUid))
      console.log('[Socket.io] Re-joined user room:', String(currentUid))
    }
  })

  socket.on('disconnect', () => {
    console.log('[Socket.io] Disconnected from server')
  })

  socket.on('error', (error) => {
    console.error('[Socket.io] Error:', error)
  })

  return socket
}

export const joinAdminNotifications = () => {
  if (!socket) {
    console.error('[Socket.io] Socket not initialized')
    return
  }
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
  if (!socket) {
    console.error('[Socket.io] Socket not initialized')
    return
  }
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
}
