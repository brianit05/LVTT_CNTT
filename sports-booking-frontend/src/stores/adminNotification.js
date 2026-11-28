import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../services/api'
import { initializeSocket, joinAdminNotifications, joinUserNotifications, onNewNotification, onNotificationsRead, leaveAdminNotifications, disconnectSocket } from '../services/notificationSocket'
import { useAuthStore } from './auth'

export const useAdminNotificationStore = defineStore('adminNotification', () => {
  const notifications = ref([])
  const unreadCount = ref(0)
  const isLoading = ref(false)
  const socket = ref(null)
  // Chỉ lưu các thông báo mới nhận realtime qua socket trong phiên làm việc hiện tại
  const liveAlerts = ref([])

  const dismissAlert = (id) => {
    liveAlerts.value = liveAlerts.value.filter((a) => String(a._id) !== String(id))
  }

  // Computed properties
  const unreadNotifications = computed(() => notifications.value.filter((n) => !n.isRead))

  // Fetch all notifications
  const fetchNotifications = async (page = 1, limit = 50) => {
    try {
      isLoading.value = true
      const response = await api.get('/notifications', {
        params: { page, limit },
      })

      if (response.data.success) {
        notifications.value = response.data.data
        return response.data
      }
    } catch (error) {
      console.error('Error fetching notifications:', error)
    } finally {
      isLoading.value = false
    }
  }

  // Fetch unread count
  const fetchUnreadCount = async () => {
    try {
      const response = await api.get('/notifications/unread/count')
      if (response.data.success) {
        unreadCount.value = response.data.unreadCount
      }
    } catch (error) {
      console.error('Error fetching unread count:', error)
    }
  }

  // Fetch unread notifications
  const fetchUnreadNotifications = async () => {
    try {
      const response = await api.get('/notifications/unread')
      if (response.data.success) {
        notifications.value = response.data.data
        unreadCount.value = response.data.count
      }
    } catch (error) {
      console.error('Error fetching unread notifications:', error)
    }
  }

  // Mark notification as read
  const markAsRead = async (notificationId) => {
    try {
      dismissAlert(notificationId)
      const response = await api.put(`/notifications/${notificationId}/read`)
      if (response.data.success) {
        const notification = notifications.value.find((n) => String(n._id) === String(notificationId))
        if (notification) {
          notification.isRead = true
        }
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      }
    } catch (error) {
      console.error('Error marking notification as read:', error)
    }
  }

  // Mark all as read
  const markAllAsRead = async () => {
    try {
      liveAlerts.value = []
      const response = await api.put('/notifications/mark-all-read')
      if (response.data.success) {
        notifications.value.forEach((n) => {
          n.isRead = true
        })
        unreadCount.value = 0
      }
    } catch (error) {
      console.error('Error marking all as read:', error)
    }
  }

  // Delete notification
  const deleteNotification = async (notificationId) => {
    try {
      dismissAlert(notificationId)
      await api.delete(`/notifications/${notificationId}`)
      notifications.value = notifications.value.filter((n) => String(n._id) !== String(notificationId))
      unreadCount.value = notifications.value.filter((n) => !n.isRead).length
    } catch (error) {
      console.error('Error deleting notification:', error)
    }
  }

  // Initialize Socket.io and listen for new notifications
  const initializeNotificationSocket = (user = null) => {
    socket.value = initializeSocket(user)

    if (user?.role === 'admin') {
      joinAdminNotifications()
    }
    const uid = user?._id || user?.id
    if (uid) {
      joinUserNotifications(String(uid))
    }

    onNewNotification(async (notification) => {
      if (!notification || !notification._id) return
      // Deduplicate by ID
      const exists = notifications.value.some((n) => String(n._id) === String(notification._id))
      if (exists) return

      console.log('[Notification] Received new notification:', notification)
      // Add to beginning of list
      notifications.value.unshift(notification)
      unreadCount.value += 1
      // Bật banner realtime duy nhất khi nhận qua socket
      liveAlerts.value.unshift(notification)

      if (['REQUEST_APPROVED', 'VENUE_APPROVED', 'REQUEST_REJECTED', 'VENUE_REJECTED'].includes(notification.type)) {
        try {
          const auth = useAuthStore()
          await auth.refreshUser()
        } catch (e) {
          // ignore
        }
      }
    })

    onNotificationsRead(async ({ targetIds } = {}) => {
      if (targetIds && targetIds.length) {
        liveAlerts.value = liveAlerts.value.filter(
          (a) =>
            !targetIds.includes(String(a.targetId)) &&
            !targetIds.includes(String(a.metadata?.requestId)) &&
            !targetIds.includes(String(a.metadata?.venueId)) &&
            !targetIds.includes(String(a.metadata?.postId))
        )
        notifications.value.forEach((n) => {
          if (
            targetIds.includes(String(n.targetId)) ||
            targetIds.includes(String(n.metadata?.requestId)) ||
            targetIds.includes(String(n.metadata?.venueId)) ||
            targetIds.includes(String(n.metadata?.postId))
          ) {
            n.isRead = true
          }
        })
      }
      await fetchUnreadCount()
    })
  }

  // Cleanup socket
  const cleanupSocket = () => {
    leaveAdminNotifications()
  }

  // Reset store & ngắt kết nối Socket an toàn khi đăng xuất
  const reset = () => {
    disconnectSocket()
    socket.value = null
    notifications.value = []
    liveAlerts.value = []
    unreadCount.value = 0
  }

  // Initialize on store creation
  const initialize = async (user = null) => {
    try {
      initializeNotificationSocket(user)
      await fetchUnreadCount()
      await fetchNotifications(1, 50)
    } catch (error) {
      console.error('Error initializing notification store:', error)
    }
  }

  return {
    notifications,
    unreadCount,
    isLoading,
    liveAlerts,
    dismissAlert,
    unreadNotifications,
    fetchNotifications,
    fetchUnreadCount,
    fetchUnreadNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    initializeNotificationSocket,
    cleanupSocket,
    reset,
    initialize,
  }
})
