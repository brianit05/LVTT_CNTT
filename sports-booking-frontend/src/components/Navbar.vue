<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useAdminNotificationStore } from '../stores/adminNotification'

// =========================================================
// AUTH / ROUTER / STORES
// =========================================================
const auth = useAuthStore()
const notificationStore = useAdminNotificationStore()
const route = useRoute()
const router = useRouter()

// =========================================================
// STATE
// =========================================================
const menuOpen = ref(false)
const profileOpen = ref(false)
const notifDropdownOpen = ref(false)

// =========================================================
// SLIDING GLOW INDICATOR
// =========================================================
const capsuleRef = ref(null)
const tab0Ref = ref(null)
const tab1Ref = ref(null)
const tab2Ref = ref(null)

const hoveredIndex = ref(null)

const activeIndex = computed(() => {
  if (route.path === '/') return 0
  if (route.path === '/search' || route.path.startsWith('/venues/')) return 1
  if (route.path === '/community') return 2
  return -1
})

const displayIndex = computed(() => {
  if (hoveredIndex.value !== null && hoveredIndex.value >= 0) {
    return hoveredIndex.value
  }
  return activeIndex.value
})

const indicatorStyle = ref({
  left: '0px',
  width: '0px',
  opacity: 0
})

const updateIndicator = () => {
  if (!capsuleRef.value) return
  const containerRect = capsuleRef.value.getBoundingClientRect()
  const tabElements = [tab0Ref.value, tab1Ref.value, tab2Ref.value]
  const target = tabElements[displayIndex.value]

  if (target) {
    const el = target.$el || target
    const elRect = el.getBoundingClientRect()
    const leftOffset = elRect.left - containerRect.left

    indicatorStyle.value = {
      left: `${leftOffset}px`,
      width: `${elRect.width}px`,
      opacity: 1
    }
  } else {
    indicatorStyle.value = {
      left: '0px',
      width: '0px',
      opacity: 0
    }
  }
}

watch(displayIndex, () => {
  nextTick(() => {
    updateIndicator()
  })
})

watch(() => route.path, () => {
  hoveredIndex.value = null
  nextTick(() => {
    updateIndicator()
  })
})

// =========================================================
// NOTIFICATIONS
// =========================================================
const unreadNotificationCount = computed(() => {
  return auth.isAuthenticated ? notificationStore.unreadCount : 0
})

const formatNotifTime = (timestamp) => {
  if (!timestamp) return 'Vừa xong'
  const date = new Date(timestamp)
  const now = new Date()
  const diff = Math.floor((now - date) / 1000)
  if (diff < 60) return 'Vừa xong'
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`
  return `${Math.floor(diff / 86400)} ngày trước`
}

const toggleNotifDropdown = () => {
  notifDropdownOpen.value = !notifDropdownOpen.value
  if (notifDropdownOpen.value) {
    profileOpen.value = false
    notificationStore.fetchNotifications(1, 30)
    notificationStore.fetchUnreadCount()
  }
}

const handleNotifClick = async (notif) => {
  notifDropdownOpen.value = false
  if (!notif.isRead) {
    notificationStore.markAsRead(notif._id)
  }
  if (notif.type === 'REQUEST_APPROVED' || notif.type === 'VENUE_APPROVED') {
    try {
      await auth.refreshUser()
    } catch {
      // ignore
    }
  }
  const url = normalizeNotificationUrl(notif.targetUrl)
  if (url) {
    router.push(url)
  }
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
// =========================================================
const closeMobileMenu = () => {
  menuOpen.value = false
}

const closeAllMenus = () => {
  profileOpen.value = false
  notifDropdownOpen.value = false
  menuOpen.value = false
}

const toggleProfile = () => {
  profileOpen.value = !profileOpen.value
  if (profileOpen.value) {
    notifDropdownOpen.value = false
  }
}

const toggleMobileMenu = () => {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) {
    profileOpen.value = false
    notifDropdownOpen.value = false
  }
}

const handleLogout = async () => {
  try {
    notificationStore.reset()
    await auth.logout()
  } catch (error) {
    console.error('Logout error:', error)
  }
  closeAllMenus()
  router.push('/')
}

// =========================================================
// LISTENERS
// =========================================================
const handleClickOutside = (event) => {
  const target = event.target
  if (!(target instanceof Element)) return

  if (!target.closest('.navbar-profile')) {
    profileOpen.value = false
  }
  if (!target.closest('.navbar-notif')) {
    notifDropdownOpen.value = false
  }
}

const handleKeydown = (event) => {
  if (event.key === 'Escape') {
    closeAllMenus()
  }
}

onMounted(() => {
  nextTick(() => {
    updateIndicator()
    // Small timeout to guarantee font layout calculation
    setTimeout(updateIndicator, 100)
  })
  window.addEventListener('resize', updateIndicator)
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateIndicator)
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <!-- THANH NAVBAR CỐ ĐỊNH Ở TRÊN (STICKY TOP) -->
  <header class="sticky top-0 z-50 w-full bg-slate-950 border-b border-slate-800/80 shadow-md">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-24 flex items-center justify-between">
      
      <!-- =================================================
           1. LOGO TO VỪA (BÊN TRÁI)
           ================================================== -->
      <RouterLink
        to="/"
        class="inline-flex items-center gap-2 transition hover:opacity-90 focus:outline-none"
        aria-label="PlayNEX - Trang chủ"
        @click="closeAllMenus"
      >
        <img
          src="../assets/logo.png"
          alt="PlayNEX"
          class="h-14 sm:h-20 w-auto object-contain"
        />
      </RouterLink>

      <!-- =================================================
           2. TOÀN BỘ CỤM BÊN PHẢI (MENU + CHUÔNG + TÀI KHOẢN)
           ================================================== -->
      <div class="flex items-center gap-3 sm:gap-4">
        
        <!-- CỤM MENU VIÊN NANG TRƯỢT PHÁT SÁNG (MODERN SLIDING GLOW CAPSULE) -->
        <nav
          ref="capsuleRef"
          class="modern-navbar-capsule hidden md:flex items-center"
          aria-label="Điều hướng chính"
          @mouseleave="hoveredIndex = null"
        >
          <!-- VIÊN NANG PHÁT SÁNG TRƯỢT (SLIDING GLOWING INDICATOR) -->
          <div
            class="indicator"
            :style="{
              left: indicatorStyle.left,
              width: indicatorStyle.width,
              opacity: indicatorStyle.opacity
            }"
          ></div>

          <!-- TAB: TRANG CHỦ -->
          <RouterLink
            ref="tab0Ref"
            to="/"
            class="nav-tab-link relative z-10"
            :class="displayIndex === 0 ? 'text-slate-950 font-black' : 'text-slate-300 hover:text-white'"
            @mouseenter="hoveredIndex = 0"
            @click="closeAllMenus"
          >
            Trang chủ
          </RouterLink>

          <!-- TAB: TÌM SÂN -->
          <RouterLink
            ref="tab1Ref"
            to="/search"
            class="nav-tab-link relative z-10"
            :class="displayIndex === 1 ? 'text-slate-950 font-black' : 'text-slate-300 hover:text-white'"
            @mouseenter="hoveredIndex = 1"
            @click="closeAllMenus"
          >
            Tìm sân
          </RouterLink>

          <!-- TAB: CỘNG ĐỒNG -->
          <RouterLink
            ref="tab2Ref"
            to="/community"
            class="nav-tab-link relative z-10"
            :class="displayIndex === 2 ? 'text-slate-950 font-black' : 'text-slate-300 hover:text-white'"
            @mouseenter="hoveredIndex = 2"
            @click="closeAllMenus"
          >
            Cộng đồng
          </RouterLink>
        </nav>

        <!-- KẾ BÊN PHẢI: CHUÔNG THÔNG BÁO & TÀI KHOẢN (ĐÃ ĐĂNG NHẬP) -->
        <template v-if="auth.isAuthenticated">
          <!-- CHUÔNG THÔNG BÁO -->
          <div class="navbar-notif relative flex items-center">
            <button
              type="button"
              class="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-[#BEEA4E] hover:border-[#BEEA4E]/40 cursor-pointer"
              :class="{ 'bg-white/10 text-[#BEEA4E] border-[#BEEA4E]/60': notifDropdownOpen }"
              @click.stop="toggleNotifDropdown"
              aria-label="Thông báo"
            >
              <font-awesome-icon icon="fa-solid fa-bell" class="text-base" />
              <span
                v-if="unreadNotificationCount > 0"
                class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white shadow-md animate-pulse"
              >
                {{ unreadNotificationCount > 99 ? '99+' : unreadNotificationCount }}
              </span>
            </button>

            <!-- DROPDOWN THÔNG BÁO (NỀN TRẮNG XÁM, CHỮ ĐEN) -->
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="opacity-0 translate-y-2 scale-95"
              enter-to-class="opacity-100 translate-y-0 scale-100"
              leave-active-class="transition duration-150 ease-in"
              leave-from-class="opacity-100 translate-y-0 scale-100"
              leave-to-class="opacity-0 translate-y-2 scale-95"
            >
              <div
                v-if="notifDropdownOpen"
                class="absolute right-0 top-12 z-[999] w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.05)]"
              >
                <!-- Header Thông báo -->
                <div class="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-black uppercase tracking-wider text-slate-950">Thông báo</span>
                    <span
                      v-if="unreadNotificationCount > 0"
                      class="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs"
                    >
                      {{ unreadNotificationCount }} mới
                    </span>
                  </div>
                  <button
                    v-if="unreadNotificationCount > 0"
                    type="button"
                    class="text-[11px] text-slate-500 hover:text-slate-950 transition font-bold cursor-pointer"
                    @click="notificationStore.markAllAsRead()"
                  >
                    Đánh dấu đã đọc
                  </button>
                </div>

                <!-- Danh sách thông báo -->
                <div class="mt-3 max-h-80 overflow-y-auto space-y-2 pr-1.5 custom-dropdown-scrollbar">
                  <div
                    v-for="notif in notificationStore.notifications.slice(0, 20)"
                    :key="notif._id"
                    class="group relative flex flex-col gap-1 rounded-xl p-3 text-xs transition-all duration-200 cursor-pointer border hover:bg-[#f7fee7] hover:border-[#84cc16] hover:shadow-md hover:translate-x-1"
                    :class="notif.isRead ? 'bg-white border-slate-100 opacity-80 hover:opacity-100' : 'bg-slate-50 border-slate-200 shadow-xs'"
                    @click="handleNotifClick(notif)"
                  >
                    <div class="flex items-center justify-between">
                      <strong class="font-bold text-slate-900 group-hover:text-slate-950 flex items-center gap-1.5">
                        <span v-if="!notif.isRead" class="inline-block h-2 w-2 rounded-full bg-[#84cc16] ring-2 ring-lime-200 shrink-0"></span>
                        {{ notif.title }}
                      </strong>
                      <span class="text-[10px] text-slate-400 group-hover:text-slate-500 font-medium shrink-0">{{ formatNotifTime(notif.createdAt) }}</span>
                    </div>
                    <p class="text-slate-600 group-hover:text-slate-800 leading-snug font-medium">{{ notif.message }}</p>
                    <div class="mt-1 flex items-center justify-end pt-1 border-t border-slate-200/60 group-hover:border-lime-200">
                      <span class="text-[10px] text-slate-600 font-bold group-hover:text-[#4d7c0f] flex items-center gap-1">
                        <span>Xem chi tiết</span>
                        <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[8px] transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>

                  <div v-if="!notificationStore.notifications.length" class="py-8 text-center text-xs text-slate-400 font-medium">
                    Chưa có thông báo nào.
                  </div>
                </div>
              </div>
            </Transition>
          </div>

          <!-- Ô TÀI KHOẢN CHỨA DROPDOWN CAO CẤP -->
          <div class="navbar-profile relative">
            <button
              type="button"
              class="group relative flex items-center gap-2.5 rounded-full border border-white/20 bg-white/10 hover:bg-white/15 backdrop-blur-xl pl-1.5 pr-3.5 py-1.5 text-xs font-bold text-slate-100 transition-all duration-300 shadow-[0_4px_20px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.25)] hover:border-[#BEEA4E]/60 hover:shadow-[0_0_20px_rgba(190,234,78,0.3)] cursor-pointer select-none"
              :class="{ 'ring-2 ring-[#BEEA4E]/50 border-[#BEEA4E] bg-slate-900': profileOpen }"
              @click.stop="toggleProfile"
            >
              <!-- Avatar với Vành sáng Neon & Online dot -->
              <div class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-[1.5px] bg-gradient-to-tr from-[#BEEA4E] to-cyan-400 shadow-sm">
                <span class="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-950 text-white font-black text-xs">
                  <template v-if="auth.user?.avatar || auth.user?.profile?.avatar">
                    <img :src="auth.user?.avatar || auth.user?.profile?.avatar" alt="Avatar" class="h-full w-full object-cover" />
                  </template>
                  <template v-else>
                    <span class="text-[#BEEA4E]">{{ auth.user?.name?.charAt(0)?.toUpperCase() || 'P' }}</span>
                  </template>
                </span>
                <!-- Chấm xanh Online -->
                <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#BEEA4E] ring-2 ring-slate-950"></span>
              </div>

              <!-- Tên tài khoản & Vai trò -->
              <div class="hidden sm:flex flex-col text-left min-w-0 pr-0.5">
                <span class="max-w-[110px] truncate text-xs font-black text-white group-hover:text-[#BEEA4E] transition-colors leading-tight">
                  {{ auth.user?.name || 'Tài khoản' }}
                </span>
                <span class="text-[9px] font-extrabold text-[#BEEA4E] uppercase tracking-wider leading-tight">
                  {{ auth.isAdmin ? 'Admin' : auth.isOwner ? 'Chủ sân' : 'Thành viên' }}
                </span>
              </div>

              <!-- Mũi tên Dropdown xoay 180 độ -->
              <span class="text-slate-400 transition-transform duration-300 ml-0.5 group-hover:text-white" :class="{ 'rotate-180 text-[#BEEA4E]': profileOpen }">
                <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
              </span>
            </button>

            <!-- DROPDOWN TÀI KHOẢN CAO CẤP (NỀN TRẮNG XÁM, CHỮ ĐEN) -->
            <Transition
              enter-active-class="transition duration-200 ease-out"
              enter-from-class="opacity-0 translate-y-2 scale-95"
              enter-to-class="opacity-100 translate-y-0 scale-100"
              leave-active-class="transition duration-150 ease-in"
              leave-from-class="opacity-100 translate-y-0 scale-100"
              leave-to-class="opacity-0 translate-y-2 scale-95"
            >
              <div
                v-if="profileOpen"
                class="absolute right-0 top-12 z-[999] w-72 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-[0_20px_50px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.05)]"
              >
                <!-- Header Thông tin tài khoản -->
                <div class="flex items-center gap-3 p-3 rounded-xl bg-slate-100 border border-slate-200/80 mb-2.5 shadow-sm">
                  <div class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full p-[1.5px] bg-[#BEEA4E] shadow-sm">
                    <span class="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-950 text-white font-black text-sm">
                      <template v-if="auth.user?.avatar || auth.user?.profile?.avatar">
                        <img :src="auth.user?.avatar || auth.user?.profile?.avatar" alt="Avatar" class="h-full w-full object-cover" />
                      </template>
                      <template v-else>
                        <span class="text-[#BEEA4E]">{{ auth.user?.name?.charAt(0)?.toUpperCase() || 'P' }}</span>
                      </template>
                    </span>
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="font-extrabold text-slate-950 text-xs truncate leading-tight">{{ auth.user?.name || 'Tài khoản' }}</p>
                    <p v-if="auth.user?.email" class="text-[10px] text-slate-500 truncate leading-tight mt-0.5">{{ auth.user.email }}</p>
                    <div class="mt-1 flex items-center">
                      <span class="inline-flex items-center gap-1 rounded-full bg-[#BEEA4E] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950 shadow-xs">
                        <span class="h-1.5 w-1.5 rounded-full bg-slate-950"></span>
                        {{ auth.isAdmin ? 'Quản trị viên' : auth.isOwner ? 'Chủ sân đối tác' : 'Thành viên PlayNEX' }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Danh sách Menu -->
                <div class="space-y-1">
                  <RouterLink
                    to="/profile"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-100 hover:translate-x-1"
                    :class="route.path === '/profile' ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:text-slate-950'"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-xs shrink-0 transition-colors"
                        :class="route.path === '/profile' ? 'bg-slate-950/10 text-slate-950' : 'bg-slate-100 text-slate-600 group-hover/item:bg-slate-200 group-hover/item:text-slate-950'"
                      >
                        <font-awesome-icon icon="fa-solid fa-circle-user" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-bold truncate leading-tight">Hồ sơ cá nhân</span>
                        <span class="text-[10px] truncate leading-tight" :class="route.path === '/profile' ? 'text-slate-800' : 'text-slate-400'">Thông tin &amp; đổi mật khẩu</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] transition-transform group-hover/item:translate-x-0.5" :class="route.path === '/profile' ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                  </RouterLink>

                  <RouterLink
                    v-if="!auth.isAdmin"
                    to="/my-bookings"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-100 hover:translate-x-1"
                    :class="route.path === '/my-bookings' ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:text-slate-950'"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-xs shrink-0 transition-colors"
                        :class="route.path === '/my-bookings' ? 'bg-slate-950/10 text-slate-950' : 'bg-slate-100 text-slate-600 group-hover/item:bg-slate-200 group-hover/item:text-slate-950'"
                      >
                        <font-awesome-icon icon="fa-solid fa-calendar-check" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-bold truncate leading-tight">Lịch đặt của tôi</span>
                        <span class="text-[10px] truncate leading-tight" :class="route.path === '/my-bookings' ? 'text-slate-800' : 'text-slate-400'">Vé &amp; trạng thái sân</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] transition-transform group-hover/item:translate-x-0.5" :class="route.path === '/my-bookings' ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                  </RouterLink>

                  <RouterLink
                    v-if="!auth.isAdmin && !auth.isOwner"
                    to="/owner/register"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-200/80 bg-slate-100 text-slate-900 border border-slate-200 hover:translate-x-1"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-[#BEEA4E] text-slate-950 font-bold shrink-0">
                        <font-awesome-icon icon="fa-solid fa-building-columns" class="text-xs" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-black truncate leading-tight">Đăng ký chủ sân</span>
                        <span class="text-[10px] text-slate-500 truncate leading-tight">Mở rộng kinh doanh</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] text-slate-600 transition-transform group-hover/item:translate-x-0.5" />
                  </RouterLink>

                  <RouterLink
                    v-if="auth.isOwner"
                    to="/owner/register"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-100 hover:translate-x-1"
                    :class="route.path === '/owner/register' ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:text-slate-950'"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-xs shrink-0 transition-colors"
                        :class="route.path === '/owner/register' ? 'bg-slate-950/10 text-slate-950' : 'bg-slate-100 text-slate-600 group-hover/item:bg-slate-200 group-hover/item:text-slate-950'"
                      >
                        <font-awesome-icon icon="fa-solid fa-city" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-bold truncate leading-tight">Đăng ký cơ sở sân</span>
                        <span class="text-[10px] truncate leading-tight" :class="route.path === '/owner/register' ? 'text-slate-800' : 'text-slate-400'">Hồ sơ &amp; cơ sở mới</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] transition-transform group-hover/item:translate-x-0.5" :class="route.path === '/owner/register' ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                  </RouterLink>

                  <RouterLink
                    v-if="auth.isOwner || auth.isAdmin"
                    to="/owner/dashboard"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-100 hover:translate-x-1"
                    :class="route.path.startsWith('/owner') && route.path !== '/owner/register' ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:text-slate-950'"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-xs shrink-0 transition-colors"
                        :class="route.path.startsWith('/owner') && route.path !== '/owner/register' ? 'bg-slate-950/10 text-slate-950' : 'bg-slate-100 text-slate-600 group-hover/item:bg-slate-200 group-hover/item:text-slate-950'"
                      >
                        <font-awesome-icon icon="fa-solid fa-gauge-high" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-bold truncate leading-tight">Quản lý sân bãi</span>
                        <span class="text-[10px] truncate leading-tight" :class="route.path.startsWith('/owner') && route.path !== '/owner/register' ? 'text-slate-800' : 'text-slate-400'">Bảng điều khiển chủ sân</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] transition-transform group-hover/item:translate-x-0.5" :class="route.path.startsWith('/owner') && route.path !== '/owner/register' ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                  </RouterLink>

                  <RouterLink
                    v-if="auth.isAdmin"
                    to="/admin"
                    class="flex items-center justify-between p-2 rounded-xl transition-all duration-150 group/item hover:bg-slate-100 hover:translate-x-1"
                    :class="route.path.startsWith('/admin') ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:text-slate-950'"
                    @click="closeAllMenus"
                  >
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span
                        class="flex h-7 w-7 items-center justify-center rounded-lg text-xs shrink-0 transition-colors"
                        :class="route.path.startsWith('/admin') ? 'bg-slate-950/10 text-slate-950' : 'bg-slate-100 text-slate-600 group-hover/item:bg-slate-200 group-hover/item:text-slate-950'"
                      >
                        <font-awesome-icon icon="fa-solid fa-sliders" />
                      </span>
                      <div class="flex flex-col min-w-0 text-left">
                        <span class="text-xs font-bold truncate leading-tight">Trang quản trị</span>
                        <span class="text-[10px] truncate leading-tight" :class="route.path === '/admin' ? 'text-slate-800' : 'text-slate-400'">Toàn quyền hệ thống</span>
                      </div>
                    </div>
                    <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-[9px] transition-transform group-hover/item:translate-x-0.5" :class="route.path === '/admin' ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                  </RouterLink>

                  <div class="my-1.5 border-t border-slate-200"></div>

                  <button
                    type="button"
                    class="w-full flex items-center justify-between p-2 rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-all duration-150 cursor-pointer group/logout font-bold"
                    @click="handleLogout"
                  >
                    <div class="flex items-center gap-2.5">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600 group-hover/logout:bg-rose-200 transition-colors shrink-0">
                        <font-awesome-icon icon="fa-solid fa-right-from-bracket" class="text-xs" />
                      </span>
                      <span class="text-xs">Đăng xuất tài khoản</span>
                    </div>
                  </button>
                </div>
              </div>
            </Transition>
          </div>
        </template>

        <!-- KẾ BÊN PHẢI: KHÁCH CHƯA ĐĂNG NHẬP (GUEST) -->
        <template v-else>
          <RouterLink
            to="/login"
            class="hidden sm:inline-flex items-center px-4 py-2 text-sm font-semibold text-slate-200 hover:text-white hover:bg-slate-900 rounded-full transition"
            @click="closeAllMenus"
          >
            Đăng nhập
          </RouterLink>

          <RouterLink
            to="/register"
            class="inline-flex items-center gap-1.5 rounded-full bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 py-2 text-sm font-bold text-slate-950 shadow-md shadow-[#BEEA4E]/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
            @click="closeAllMenus"
          >
            <span>Đăng ký</span>
          </RouterLink>
        </template>

        <!-- NÚT MENU TRÊN MOBILE -->
        <button
          type="button"
          class="md:hidden flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white transition cursor-pointer"
          :aria-expanded="menuOpen"
          aria-label="Mở menu"
          @click="toggleMobileMenu"
        >
          <font-awesome-icon :icon="menuOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars'" class="text-base" />
        </button>

      </div>

    </div>

    <!-- =================================================
         MENU MOBILE DRAWER
         ================================================== -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 -translate-y-2"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-2"
    >
      <div
        v-if="menuOpen"
        class="md:hidden border-t border-slate-800 bg-slate-950 px-4 py-5 shadow-2xl text-slate-100 space-y-4"
      >
        <!-- Liên kết điều hướng -->
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Điều hướng</p>
          <div class="space-y-1">
            <RouterLink
              to="/"
              class="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition"
              :class="activeIndex === 0 ? 'bg-[#BEEA4E] text-slate-950 font-bold' : 'text-slate-200 hover:bg-slate-900'"
              @click="closeMobileMenu"
            >
              <span class="flex items-center gap-2.5">
                <font-awesome-icon icon="fa-solid fa-house" class="text-xs" />
                <span>Trang chủ</span>
              </span>
              <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs" />
            </RouterLink>

            <RouterLink
              to="/search"
              class="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition"
              :class="activeIndex === 1 ? 'bg-[#BEEA4E] text-slate-950 font-bold' : 'text-slate-200 hover:bg-slate-900'"
              @click="closeMobileMenu"
            >
              <span class="flex items-center gap-2.5">
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-xs" />
                <span>Tìm sân thể thao</span>
              </span>
              <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs" />
            </RouterLink>

            <RouterLink
              to="/community"
              class="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition"
              :class="activeIndex === 2 ? 'bg-[#BEEA4E] text-slate-950 font-bold' : 'text-slate-200 hover:bg-slate-900'"
              @click="closeMobileMenu"
            >
              <span class="flex items-center gap-2.5">
                <font-awesome-icon icon="fa-solid fa-users" class="text-xs" />
                <span>Cộng đồng giao lưu</span>
              </span>
              <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs" />
            </RouterLink>
          </div>
        </div>

        <!-- Tài khoản trên Mobile -->
        <div v-if="auth.isAuthenticated" class="pt-2 border-t border-slate-800">
          <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Tài khoản</p>
          <div class="space-y-1">
            <RouterLink
              to="/profile"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-circle-user" class="text-xs text-slate-400" />
              <span>Hồ sơ cá nhân</span>
            </RouterLink>

            <RouterLink
              v-if="!auth.isAdmin"
              to="/my-bookings"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-xs text-slate-400" />
              <span>Lịch đặt của tôi</span>
            </RouterLink>

            <RouterLink
              v-if="!auth.isAdmin && !auth.isOwner"
              to="/owner/register"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#BEEA4E] hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-building-columns" class="text-xs" />
              <span>Đăng ký đối tác chủ sân</span>
            </RouterLink>

            <RouterLink
              v-if="auth.isOwner"
              to="/owner/register"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#BEEA4E] hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-building-circle-check" class="text-xs" />
              <span>Đăng ký cơ sở sân mới</span>
            </RouterLink>

            <RouterLink
              v-if="auth.isOwner || auth.isAdmin"
              to="/owner/dashboard"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-gauge-high" class="text-xs text-slate-400" />
              <span>Quản lý sân bãi</span>
            </RouterLink>

            <RouterLink
              v-if="auth.isAdmin"
              to="/admin"
              class="flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-900 transition"
              @click="closeMobileMenu"
            >
              <font-awesome-icon icon="fa-solid fa-sliders" class="text-xs text-slate-400" />
              <span>Trang quản trị</span>
            </RouterLink>

            <button
              type="button"
              class="w-full mt-2 flex items-center justify-center gap-2 rounded-xl bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 p-2.5 text-xs font-bold transition cursor-pointer"
              @click="handleLogout"
            >
              <font-awesome-icon icon="fa-solid fa-right-from-bracket" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        <!-- Khách trên Mobile -->
        <div v-else class="pt-2 border-t border-slate-800 flex gap-2">
          <RouterLink
            to="/login"
            class="flex-1 text-center py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
            @click="closeMobileMenu"
          >
            Đăng nhập
          </RouterLink>
          <RouterLink
            to="/register"
            class="flex-1 text-center py-2.5 rounded-xl bg-[#BEEA4E] text-slate-950 text-xs font-bold uppercase tracking-wider hover:bg-[#b0df3c] transition shadow-sm"
            @click="closeMobileMenu"
          >
            Đăng ký
          </RouterLink>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
/* =========================================================
   MODERN NAVBAR CAPSULE (Theo phong cách CSS trong ảnh mẫu)
   ========================================================= */
.modern-navbar-capsule {
  position: relative;
  padding: 4px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 60px;
  backdrop-filter: blur(15px);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  border: 0.5px solid rgba(255, 255, 255, 0.15);
}

.nav-tab-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 18px;
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  border-radius: 60px;
  transition: color 0.25s ease;
  white-space: nowrap;
  user-select: none;
}

/* =========================================================
   SLIDING GLOWING INDICATOR (Viên nang phát sáng trượt)
   ========================================================= */
.indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  background: linear-gradient(135deg, #cbf75e 0%, #BEEA4E 100%);
  border-radius: 60px;
  box-shadow:
    0 0 15px rgba(190, 234, 78, 0.75),
    0 0 30px rgba(190, 234, 78, 0.35);
  transition:
    left 0.35s cubic-bezier(0.34, 1.56, 0.64, 1),
    width 0.35s cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 0.2s ease;
  pointer-events: none;
  z-index: 1;
}

/* =========================================================
   CUSTOM SCROLLBAR
   ========================================================= */
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(190, 234, 78, 0.4);
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(190, 234, 78, 0.8);
}
</style>
