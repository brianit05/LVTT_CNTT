<template>
  <div v-if="auth.isAuthenticated && notifications.length > 0" class="header-notification-bar">
    <transition-group name="notif-slide" tag="div" class="bar-container">
      <div
        v-for="n in notifications.slice(0, 2)"
        :key="n._id"
        class="notif-card cursor-pointer"
        :class="`theme-${getNotificationCategory(n)}`"
        @click="handleAction(n)"
      >
        <!-- Icon Badge -->
        <div class="badge-icon">
          <span v-if="getNotificationCategory(n) === 'approved'">✓</span>
          <span v-else-if="getNotificationCategory(n) === 'rejected'">✕</span>
          <span v-else>⏳</span>
        </div>

        <!-- Main Body -->
        <div class="card-body">
          <div class="card-header">
            <h4 class="card-title">{{ getDisplayTitle(n) }}</h4>
            <span class="card-time">{{ formatTime(n.createdAt) }}</span>
          </div>

          <p class="card-message">{{ getDisplayMessage(n) }}</p>

          <!-- Rejection reason if available -->
          <div v-if="getNotificationCategory(n) === 'rejected' && getRejectionReason(n)" class="rejection-box">
            <strong>Lý do từ chối:</strong> {{ getRejectionReason(n) }}
          </div>
        </div>

        <!-- Action Button & Close -->
        <div class="card-actions">
          <button type="button" class="btn-action" @click.stop="handleAction(n)">
            {{ getActionButtonLabel(n) }}
            <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4 inline ml-1"><path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd"/></svg>
          </button>

          <button type="button" class="btn-close" @click.stop="dismissNotification(n._id)" title="Đóng">
            ✕
          </button>
        </div>
      </div>
    </transition-group>
  </div>
</template>

<script setup>
import { computed, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useAdminNotificationStore } from '../stores/adminNotification'

const router = useRouter()
const auth = useAuthStore()
const notificationStore = useAdminNotificationStore()

// Chỉ hiển thị các thông báo realtime vừa phát sinh qua socket
const notifications = computed(() => {
  if (!auth.isAuthenticated) return []
  return notificationStore.liveAlerts || []
})

// Auto-dismiss banner notifications from popup after 6 seconds (without marking as read in DB)
const activeTimers = new Map()

const setupAutoDismiss = (items) => {
  if (!Array.isArray(items)) return
  items.forEach((n) => {
    if (!n?._id || activeTimers.has(String(n._id))) return
    const timer = setTimeout(() => {
      dismissNotification(n._id)
    }, 6000)
    activeTimers.set(String(n._id), timer)
  })
}

watch(
  notifications,
  (newVal) => {
    setupAutoDismiss(newVal)
  },
  { immediate: true, deep: true }
)

onBeforeUnmount(() => {
  activeTimers.forEach((timer) => clearTimeout(timer))
  activeTimers.clear()
})

// Determine status category: 'approved' (Green) | 'rejected' (Red) | 'pending' (Yellow)
const getNotificationCategory = (n) => {
  const type = n.type || ''
  if (['POST_APPROVED', 'BOOKING_CONFIRMED', 'BOOKING_COMPLETED', 'REQUEST_APPROVED', 'VENUE_APPROVED', 'RATING_APPROVED', 'POST_JOIN_ACCEPTED'].includes(type)) {
    return 'approved'
  }
  if (['POST_REJECTED', 'BOOKING_CANCELLED', 'REQUEST_REJECTED', 'VENUE_REJECTED', 'RATING_REJECTED', 'POST_JOIN_REJECTED'].includes(type)) {
    return 'rejected'
  }
  return 'pending'
}

// Format display title based on role and notification type
const getDisplayTitle = (n) => {
  if (n.type === 'NEW_POST' && auth.isAdmin) {
    return '1 bài đăng mới cần xác nhận'
  }
  if (n.type === 'NEW_VENUE' && auth.isAdmin) {
    return '1 yêu cầu đăng ký sân mới cần duyệt'
  }
  if (n.type === 'NEW_VENUE_OWNER' && auth.isAdmin) {
    return '1 yêu cầu trở thành chủ sân cần duyệt'
  }
  if (n.type === 'NEW_REVIEW' && auth.isAdmin) {
    return '1 đánh giá mới cần kiểm duyệt'
  }
  if (n.type === 'POST_APPROVED') {
    return 'Bài đăng của bạn đã được duyệt'
  }
  if (n.type === 'POST_REJECTED') {
    return 'Bài đăng của bạn đã bị từ chối'
  }
  if (n.type === 'POST_JOIN_REQUEST') {
    return 'Yêu cầu tham gia trận đấu mới'
  }
  if (n.type === 'POST_JOIN_ACCEPTED') {
    return 'Yêu cầu tham gia đã được duyệt'
  }
  if (n.type === 'POST_JOIN_REJECTED') {
    return 'Yêu cầu tham gia bị từ chối'
  }
  if (n.type === 'POST_COMMENT') {
    return 'Bình luận mới trên bài đăng của bạn'
  }
  if (n.type === 'REQUEST_APPROVED') {
    return 'Yêu cầu làm chủ sân đã được phê duyệt'
  }
  if (n.type === 'REQUEST_REJECTED') {
    return 'Yêu cầu làm chủ sân bị từ chối'
  }
  if (n.type === 'VENUE_APPROVED') {
    return 'Cơ sở sân của bạn đã được phê duyệt'
  }
  if (n.type === 'VENUE_REJECTED') {
    return 'Đăng ký cơ sở sân bị từ chối'
  }
  if (n.type === 'BOOKING_CONFIRMED') {
    return 'Đơn đặt sân đã được xác nhận'
  }
  if (n.type === 'BOOKING_CANCELLED') {
    return 'Đơn đặt sân bị hủy'
  }
  if (n.type === 'RATING_APPROVED') {
    return 'Đánh giá của bạn đã được duyệt'
  }
  if (n.type === 'RATING_REJECTED') {
    return 'Đánh giá không được phê duyệt'
  }
  return n.title || 'Thông báo mới'
}

// Format display message
const getDisplayMessage = (n) => {
  if (n.type === 'POST_REJECTED' && getRejectionReason(n)) {
    // Return message without embedded reason since reason has a separate box
    return `Bài đăng "${n.metadata?.postTitle || ''}" không được phê duyệt.`
  }
  if (n.type === 'RATING_REJECTED' && getRejectionReason(n)) {
    return n.message.split('Lý do:')[0]?.trim() || n.message
  }
  return n.message || ''
}

// Format rejection reason
const getRejectionReason = (n) => {
  if (n.metadata?.reason) return n.metadata.reason
  if (n.message && n.message.includes('Lý do:')) {
    return n.message.split('Lý do:')[1]?.trim()
  }
  return null
}

// Get action button label
const getActionButtonLabel = (n) => {
  if (n.type === 'POST_APPROVED' || n.type === 'POST_REJECTED') {
    return 'Xem bài đăng'
  }
  if (n.type === 'RATING_APPROVED' || n.type === 'RATING_REJECTED') {
    return 'Xem cơ sở sân'
  }
  return 'Xem chi tiết'
}

const formatTime = (timestamp) => {
  if (!timestamp) return 'Vừa xong'
  const date = new Date(timestamp)
  const now = new Date()
  const diff = Math.floor((now - date) / 1000)
  if (diff < 60) return 'Vừa xong'
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`
  return `${Math.floor(diff / 86400)} ngày trước`
}

// Dismiss from banner popup view only - preserves unread state in DB & bell count
const dismissNotification = (id) => {
  const strId = String(id)
  if (activeTimers.has(strId)) {
    clearTimeout(activeTimers.get(strId))
    activeTimers.delete(strId)
  }
  notificationStore.dismissAlert(strId)
}

function normalizeNotificationUrl(rawUrl) {
  if (!rawUrl) return ''
  const url = String(rawUrl).trim()
  if (url === '/social') return '/community'
  if (url === '/owner-registration' || url === '/owner-register') return '/owner/register'
  if (url === '/dashboard' || url === '/owner-dashboard') return '/owner/dashboard'
  if (url.startsWith('/dashboard?tab=')) {
    const tab = new URLSearchParams(url.split('?')[1] || '').get('tab')
    return tab && tab !== 'schedule' ? `/owner/${tab}` : '/owner/dashboard'
  }
  if (url === '/admin/ratings/pending' || url === '/admin/ratings' || url === '/admin?tab=ratings') {
    return '/admin/reviews'
  }
  if (url.startsWith('/admin/ratings/')) {
    return `/admin/reviews/${url.slice('/admin/ratings/'.length)}`
  }
  if (url.startsWith('/admin?tab=')) {
    const tab = new URLSearchParams(url.split('?')[1] || '').get('tab')
    const mapped = tab === 'ratings' ? 'reviews' : tab
    return mapped && mapped !== 'overview' ? `/admin/${mapped}` : '/admin'
  }
  return url
}

const handleAction = async (n) => {
  try {
    dismissNotification(n._id)
    await notificationStore.markAsRead(n._id)
    const url = normalizeNotificationUrl(n.targetUrl)
    if (url) {
      router.push(url)
    }
  } catch (err) {
    console.error('Error handling notification action:', err)
  }
}
</script>

<style scoped>
.header-notification-bar {
  width: 100%;
  padding: 0.5rem 1rem;
  background: rgba(11, 29, 32, 0.95);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
  z-index: 40;
}

.bar-container {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.notif-card {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  border: 1px solid transparent;
  transition: all 0.25s ease;
}

/* 🟢 APPROVED / SUCCESS (GREEN) */
.theme-approved {
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  border: 1px solid #34d399;
  box-shadow: 0 4px 15px rgba(16, 185, 129, 0.3);
}
.theme-approved .badge-icon {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.4);
}
.theme-approved .card-title {
  color: #ffffff;
}
.theme-approved .card-message {
  color: #e6f4ea;
}
.theme-approved .btn-action {
  background: #ffffff;
  color: #047857;
  border: 1px solid #ffffff;
  font-weight: 700;
}
.theme-approved .btn-action:hover {
  background: #f0fdf4;
  color: #065f46;
}

/* 🔴 REJECTED / ERROR (RED) */
.theme-rejected {
  background: linear-gradient(135deg, #e11d48 0%, #be123c 100%);
  border: 1px solid #fda4af;
  box-shadow: 0 4px 15px rgba(225, 29, 72, 0.3);
}
.theme-rejected .badge-icon {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.4);
}
.theme-rejected .card-title {
  color: #ffffff;
}
.theme-rejected .card-message {
  color: #ffe4e6;
}
.theme-rejected .rejection-box {
  background: rgba(0, 0, 0, 0.25);
  border-left: 3px solid #ffffff;
  color: #ffffff;
}
.theme-rejected .btn-action {
  background: #ffffff;
  color: #be123c;
  border: 1px solid #ffffff;
  font-weight: 700;
}
.theme-rejected .btn-action:hover {
  background: #fff1f2;
  color: #9f1239;
}

/* 🟡 PENDING / WARNING (YELLOW / GOLD) */
.theme-pending {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  border: 1px solid #fef08a;
  box-shadow: 0 4px 15px rgba(245, 158, 11, 0.35);
}
.theme-pending .badge-icon {
  background: rgba(0, 0, 0, 0.15);
  color: #000000;
  border: 1px solid rgba(0, 0, 0, 0.25);
}
.theme-pending .card-title {
  color: #000000;
  font-weight: 800;
}
.theme-pending .card-message {
  color: #1c1917;
  font-weight: 600;
}
.theme-pending .card-time {
  color: #451a03;
  font-weight: 600;
}
.theme-pending .btn-action {
  background: #000000;
  color: #fbbf24;
  border: 1px solid #000000;
  font-weight: 700;
}
.theme-pending .btn-action:hover {
  background: #1c1917;
  color: #fef08a;
}

.badge-icon {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 1rem;
  flex-shrink: 0;
}

.card-body {
  flex: 1;
  min-width: 0;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.card-title {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  line-height: 1.3;
}

.card-time {
  font-size: 0.75rem;
  color: #94a3b8;
}

.card-message {
  margin: 0.2rem 0 0 0;
  font-size: 0.825rem;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rejection-box {
  margin-top: 0.35rem;
  padding: 0.3rem 0.6rem;
  background: rgba(244, 63, 94, 0.15);
  border-left: 3px solid #f43f5e;
  border-radius: 0.375rem;
  font-size: 0.8rem;
  color: #ffe4e6;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.btn-action {
  padding: 0.35rem 0.85rem;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.btn-close {
  background: transparent;
  border: none;
  color: #94a3b8;
  font-size: 0.9rem;
  cursor: pointer;
  padding: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  transition: color 0.2s ease;
}

.btn-close:hover {
  color: #ffffff;
}

.notif-slide-enter-active,
.notif-slide-leave-active {
  transition: all 0.3s ease;
}
.notif-slide-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}
.notif-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
