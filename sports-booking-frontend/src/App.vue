<script setup>
import { ref, watch, onBeforeUnmount, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DefaultLayout from './layouts/DefaultLayout.vue'
import AdminLayout from './layouts/AdminLayout.vue'
import AuthLayout from './layouts/AuthLayout.vue'
import AdminNotificationBanner from './components/AdminNotificationBanner.vue'
import { useAuthStore } from './stores/auth'
import { useAdminNotificationStore } from './stores/adminNotification'
import { useToastStore } from './stores/toast'
import { useChatStore } from './stores/chat'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const notificationStore = useAdminNotificationStore()
const chatStore = useChatStore()
const toastStore = useToastStore()

const toastMessage = ref('')
let toastTimer

const isGuestAuthPage = computed(
  () => ['login', 'register', 'forgot-password'].includes(route.name) || Boolean(route.meta?.hideHeaderFooter)
)
const isAdminPage = computed(() => String(route.path || '').startsWith('/admin'))

const activeLayout = computed(() => {
  if (route.meta?.layout === 'admin' || isAdminPage.value) return AdminLayout
  if (route.meta?.layout === 'auth' || isGuestAuthPage.value) return AuthLayout
  return DefaultLayout
})

watch(
  () => route.query.notification,
  (notification) => {
    if (!notification) return
    toastMessage.value = String(notification)
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      toastMessage.value = ''
    }, 5000)
    const { notification: _notification, ...query } = route.query
    router.replace({ query })
  },
  { immediate: true }
)

// Quản lý vòng đời kết nối Realtime Socket.IO & đồng bộ dữ liệu theo phiên đăng nhập (không gọi đúp)
watch(
  () => auth.user?._id || auth.user?.id || null,
  (userId) => {
    if (userId && auth.user) {
      notificationStore.initialize(auth.user)
      chatStore.initializeRealtime()
      chatStore.startPolling(30000)
    } else {
      chatStore.stopPolling()
      notificationStore.reset()
    }
  },
  { immediate: true }
)

onMounted(async () => {
  if (auth.isAuthenticated) {
    try {
      await auth.refreshUser()
    } catch (e) {
      console.error('Failed to refresh user on mount:', e)
    }
  }
})

onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  chatStore.stopPolling()
  notificationStore.cleanupSocket()
})
</script>

<template>
  <component :is="activeLayout">
    <AdminNotificationBanner v-if="auth.isAuthenticated && !isGuestAuthPage" />
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="-translate-y-full opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-300 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="-translate-y-full opacity-0"
    >
      <div
        v-if="toastMessage || toastStore.message"
        class="fixed left-0 right-0 top-20 z-[10050] flex justify-center px-4 pointer-events-none"
      >
        <div
          class="pointer-events-auto flex max-w-xl items-center gap-3.5 rounded-2xl p-4 text-xs shadow-2xl backdrop-blur-2xl transition-all duration-300 transform scale-100"
          :class="[
            toastStore.type === 'success'
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-2 border-emerald-300 shadow-emerald-500/30'
              : toastStore.type === 'error'
                ? 'bg-gradient-to-r from-rose-600 to-red-700 text-white border-2 border-rose-300 shadow-rose-600/30'
                : toastStore.type === 'info'
                  ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white border-2 border-sky-300 shadow-sky-500/30'
                  : 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-semibold border-2 border-amber-200 shadow-amber-500/40'
          ]"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold shadow-md"
            :class="[
              toastStore.type === 'success' || toastStore.type === 'error' || toastStore.type === 'info'
                ? 'bg-white/20 text-white border border-white/30'
                : 'bg-slate-950/20 text-slate-950 border border-slate-950/30'
            ]"
          >
            {{ toastStore.type === 'success' ? '✓' : toastStore.type === 'error' ? '✕' : toastStore.type === 'info' ? 'ℹ' : '⏳' }}
          </span>

          <div class="flex-1 min-w-0">
            <p
              class="font-black tracking-wide uppercase text-[11px]"
              :class="toastStore.type === 'warning' || (!toastStore.type && toastMessage) ? 'text-slate-950' : 'text-white'"
            >
              {{
                toastStore.type === 'success'
                  ? 'Thành công'
                  : toastStore.type === 'error'
                    ? 'Từ chối / Lỗi'
                    : toastStore.type === 'info'
                      ? 'Thông báo hệ thống'
                      : 'Lưu ý'
              }}
            </p>
            <p class="mt-0.5 text-xs font-medium leading-snug">
              {{ toastMessage || toastStore.message }}
            </p>
          </div>

          <button
            type="button"
            class="rounded-lg p-1.5 transition hover:bg-black/10 text-current font-bold"
            @click="toastMessage = ''; toastStore.hide()"
            title="Đóng"
          >
            ✕
          </button>
        </div>
      </div>
    </Transition>
    <RouterView />
  </component>
</template>
