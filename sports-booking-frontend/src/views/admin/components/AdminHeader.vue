<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../../../stores/auth'
import { useAdminNotificationStore } from '../../../stores/adminNotification'

const props = defineProps({
  activeSection: {
    type: String,
    required: true,
  },
  navSections: {
    type: Array,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  pendingRequestsCount: {
    type: Number,
    default: 0,
  },
  theme: {
    type: String,
    default: 'dark',
  },
})

const emit = defineEmits(['refresh', 'navigate', 'toggleTheme'])
const auth = useAuthStore()
const router = useRouter()
const notificationStore = useAdminNotificationStore()

const showNotifications = ref(false)
const notifications = computed(() => notificationStore.notifications)
const unreadCount = computed(() => notificationStore.unreadCount)

const currentSectionObj = computed(() => {
  return props.navSections.find((item) => item.id === props.activeSection) || { label: 'Tổng quan', faIcon: 'gauge-high' }
})

function toggleNotifications() {
  showNotifications.value = !showNotifications.value
  if (showNotifications.value) {
    notificationStore.fetchNotifications(1, 30)
    notificationStore.fetchUnreadCount()
  }
}

async function markAllAsRead() {
  await notificationStore.markAllAsRead()
}

function handleNotifClick(notif) {
  showNotifications.value = false
  if (!notif.isRead) {
    notificationStore.markAsRead(notif._id)
  }
  const url = String(notif.targetUrl || '')
  const tabMatch = url.match(/[?&]tab=([^&]+)/)
  if (tabMatch && tabMatch[1]) {
    emit('navigate', tabMatch[1] === 'ratings' ? 'reviews' : tabMatch[1])
    return
  }
  if (url === '/admin/posts' || url.startsWith('/admin/posts/')) {
    emit('navigate', 'posts')
  } else if (url === '/admin/requests' || url.startsWith('/admin/requests/')) {
    emit('navigate', 'requests')
  } else if (url === '/admin/venues' || url.startsWith('/admin/venues/')) {
    emit('navigate', 'venues')
  } else if (url === '/admin/users' || url.startsWith('/admin/users/')) {
    emit('navigate', 'users')
  } else if (url === '/admin/owners' || url.startsWith('/admin/owners/')) {
    emit('navigate', 'owners')
  } else if (url === '/admin/bookings' || url.startsWith('/admin/bookings/')) {
    emit('navigate', 'bookings')
  } else if (url === '/admin/ratings' || url.startsWith('/admin/ratings/')) {
    emit('navigate', 'reviews')
  } else if (url) {
    router.push(url)
  }
}

function handleLogout() {
  notificationStore.reset()
  auth.logout()
  router.push('/login')
}

function goToHome() {
  router.push('/')
}
</script>

<template>
  <header class="admin-top-header">
    <div class="header-left">
      <div class="breadcrumb-trail">
        <span class="breadcrumb-root">PlayNEX Admin</span>
        <span class="breadcrumb-separator">/</span>
        <span class="breadcrumb-current">{{ currentSectionObj.label }}</span>
      </div>
      <h1 class="header-title">
        <font-awesome-icon :icon="currentSectionObj.faIcon" class="header-icon-accent" />
        <span>{{ currentSectionObj.label }}</span>
      </h1>
    </div>

    <div class="header-right">
      <!-- Theme Switcher Toggle Button -->
      <button
        type="button"
        class="admin-theme-toggle-btn"
        :class="{ 'is-light': theme === 'light' }"
        :title="theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'"
        @click="emit('toggleTheme')"
      >
        <span class="theme-toggle-indicator">
          <font-awesome-icon :icon="theme === 'light' ? 'sun' : 'moon'" />
        </span>
        <span class="theme-toggle-text">{{ theme === 'light' ? 'Giao diện Sáng' : 'Giao diện Tối' }}</span>
      </button>

      <!-- Notifications Bell Button with Popover -->
      <div class="relative">
        <button
          type="button"
          class="header-action-btn relative"
          :class="{ 'is-active-notif': showNotifications }"
          title="Thông báo hệ thống"
          @click="toggleNotifications"
        >
          <font-awesome-icon icon="bell" />
          <span
            v-if="unreadCount > 0"
            class="admin-notif-unread-badge"
          >
            {{ unreadCount > 9 ? '9+' : unreadCount }}
          </span>
        </button>

        <!-- Notification Popover Dropdown -->
        <div
          v-if="showNotifications"
          class="admin-notif-popover"
        >
          <div class="admin-notif-header">
            <div class="flex items-center gap-2">
              <font-awesome-icon icon="bell" class="admin-notif-icon-bell" />
              <strong class="admin-notif-title">Thông báo Hệ thống</strong>
            </div>
            <button
              v-if="unreadCount > 0"
              type="button"
              class="admin-notif-mark-read"
              @click="markAllAsRead"
            >
              Đánh dấu đã đọc
            </button>
          </div>

          <div class="space-y-2 max-h-72 overflow-y-auto admin-notif-list">
            <div
              v-for="notif in notifications"
              :key="notif._id"
              class="admin-notif-card cursor-pointer"
              :class="{ 'is-unread': !notif.isRead }"
              @click="handleNotifClick(notif)"
            >
              <div class="flex items-start gap-2.5">
                <span
                  class="admin-notif-type-icon"
                  :class="notif.type === 'COMMISSION_RECEIVED' ? 'is-commission' : 'is-general'"
                >
                  <font-awesome-icon :icon="notif.type === 'COMMISSION_RECEIVED' ? 'money-bill-wave' : 'bell'" />
                </span>

                <div class="flex-1 min-w-0">
                  <h4 class="admin-notif-item-title" :class="{ 'is-highlight': notif.type === 'COMMISSION_RECEIVED' }">
                    {{ notif.title }}
                  </h4>
                  <p class="admin-notif-item-msg">
                    {{ notif.message }}
                  </p>
                  <span class="admin-notif-item-time">
                    {{ new Date(notif.createdAt).toLocaleString('vi-VN') }}
                  </span>
                </div>
              </div>
            </div>

            <div v-if="!notifications.length" class="admin-notif-empty">
              Chưa có thông báo nào.
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Refresh Button -->
      <button
        type="button"
        class="header-action-btn"
        :class="{ 'is-spinning': loading }"
        title="Làm mới dữ liệu"
        @click="emit('refresh')"
      >
        <font-awesome-icon icon="rotate-right" />
      </button>

      <!-- View Public Site Button -->
      <button
        type="button"
        class="header-link-btn"
        title="Xem giao diện người dùng"
        @click="goToHome"
      >
        <font-awesome-icon icon="house" class="btn-ico" />
        <span>Trang chủ</span>
      </button>

      <!-- Admin Profile & Logout -->
      <div class="admin-profile-pill">
        <div class="profile-avatar">
          <font-awesome-icon icon="circle-user" />
        </div>
        <div class="profile-info">
          <span class="admin-name">{{ auth.user?.name || 'Administrator' }}</span>
          <span class="admin-role-badge">Super Admin</span>
        </div>
        <button
          type="button"
          class="logout-icon-btn"
          title="Đăng xuất"
          @click="handleLogout"
        >
          <font-awesome-icon icon="right-from-bracket" />
        </button>
      </div>
    </div>
  </header>
</template>
