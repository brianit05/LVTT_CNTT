<script setup>
import { ref, watch, onBeforeUnmount, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Navbar from './components/Navbar.vue'
import AdminNotificationBanner from './components/AdminNotificationBanner.vue'
import FloatingChatButton from './components/FloatingChatButton.vue'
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

const isAdmin = computed(() => auth.user && auth.user.role === 'admin')
const isGuestAuthPage = computed(() => ['login', 'register', 'forgot-password'].includes(route.name) || Boolean(route.meta?.hideHeaderFooter))
const isAdminPage = computed(() => String(route.path || '').startsWith('/admin'))
const isAuthPage = computed(() => isGuestAuthPage.value || isAdminPage.value)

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

// Initialize notification & chat systems for authenticated users
watch(
  () => auth.user,
  (user) => {
    if (user) {
      notificationStore.initialize(user)
      chatStore.startPolling(3500)
    } else {
      chatStore.stopPolling()
    }
  },
  { immediate: true, deep: true }
)

onMounted(async () => {
  if (auth.isAuthenticated) {
    try {
      await auth.refreshUser()
    } catch (e) {
      console.error('Failed to refresh user on mount:', e)
    }
  }
  if (auth.user) {
    notificationStore.initialize(auth.user)
    chatStore.startPolling(3500)
  }
})

onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  chatStore.stopPolling()
  if (auth.user) {
    notificationStore.cleanupSocket()
  }
})
</script>

<template>
  <div class="flex min-h-screen flex-col bg-pitch text-slate-100">
    <Navbar v-if="!isAuthPage" />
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
        class="fixed left-0 right-0 top-20 z-50 flex justify-center px-4 pointer-events-none"
      >
        <div
          class="pointer-events-auto flex max-w-xl items-center gap-3.5 rounded-2xl p-4 text-xs shadow-2xl backdrop-blur-2xl transition-all duration-300 transform scale-100"
          :class="[
            toastStore.type === 'success'
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-2 border-emerald-300 shadow-emerald-500/30'
              : toastStore.type === 'error'
                ? 'bg-gradient-to-r from-rose-600 to-red-700 text-white border-2 border-rose-300 shadow-rose-600/30'
                : 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 font-semibold border-2 border-amber-200 shadow-amber-500/40'
          ]"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold shadow-md"
            :class="[
              toastStore.type === 'success'
                ? 'bg-white/20 text-white border border-white/30'
                : toastStore.type === 'error'
                  ? 'bg-white/20 text-white border border-white/30'
                  : 'bg-slate-950/20 text-slate-950 border border-slate-950/30'
            ]"
          >
            {{ toastStore.type === 'success' ? '✓' : toastStore.type === 'error' ? '✕' : '⏳' }}
          </span>

          <div class="flex-1 min-w-0">
            <p
              class="font-black tracking-wide uppercase text-[11px]"
              :class="toastStore.type === 'warning' || !toastStore.type ? 'text-slate-950' : 'text-white'"
            >
              {{ toastStore.type === 'success' ? 'Thành công' : toastStore.type === 'error' ? 'Từ chối / Lỗi' : 'Thông báo chờ xác nhận' }}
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
    <main class="flex-1">
      <RouterView />
    </main>
    <FloatingChatButton v-if="!isAuthPage && route.name !== 'messages'" />
    <footer
      v-if="!isAuthPage && route.name !== 'messages'"
      class="bg-[#071a1d] px-5 py-14 text-white sm:px-8 lg:px-10"
    >
  <div class="mx-auto max-w-[1200px]">

    <!-- Footer main -->
    <div
      class="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12"
    >

      <!-- BRAND -->
      <div>
        <RouterLink
          to="/"
          class="inline-flex items-center transition hover:opacity-90"
        >
          <img
            src="./assets/logo.png"
            alt="PlayNEX"
class="w-[250px] h-auto object-contain"          />
        </RouterLink>

        <p class="mt-5 max-w-[380px] text-sm leading-7 text-white/45">
          PlayNEX giúp bạn đặt sân dễ dàng, tìm đồng đội nhanh chóng và
          kết nối cộng đồng thể thao theo cách tiện lợi, hiện đại hơn.
        </p>
      </div>


      <!-- QUICK LINKS -->
      <div>
        <p
          class="text-xs font-bold uppercase tracking-[0.2em] text-[#c7f36b]"
        >
          Truy cập nhanh
        </p>

        <div class="mt-5 space-y-3 text-sm">
          <RouterLink
            to="/"
            class="block text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            Trang chủ
          </RouterLink>

          <RouterLink
            to="/search"
            class="block text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            Tìm sân
          </RouterLink>

          <RouterLink
            to="/community"
            class="block text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            Cộng đồng
          </RouterLink>

          <RouterLink
            to="/owner-registration"
            class="block text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            Trở thành đối tác
          </RouterLink>
        </div>
      </div>


      <!-- CONTACT -->
      <div>
        <p
          class="text-xs font-bold uppercase tracking-[0.2em] text-[#c7f36b]"
        >
          Liên hệ với chúng tôi
        </p>

        <div class="mt-5 space-y-3 text-sm">

          <a
            href="#"
            class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            <span
              class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-xs font-bold"
            >
              f
            </span>
            Facebook
          </a>

          <a
            href="#"
            class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            <span
              class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[10px] font-bold"
            >
              Z
            </span>
            Zalo
          </a>

          <a
            href="#"
            class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            <span
              class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[10px] font-bold"
            >
              IG
            </span>
            Instagram
          </a>

          <a
            href="tel:19001234"
            class="block pt-2 text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            ☎ 079 286 2523
          </a>

          <a
            href="mailto:support@playnex.vn"
            class="block text-white/60 transition duration-300 hover:text-[#c7f36b]"
          >
            ✉ support@playnex.vn
          </a>

        </div>
      </div>

    </div>


    <!-- Bottom -->
    <div class="mt-12 border-t border-white/10 pt-6">
      <div
        class="flex flex-col justify-between gap-3 text-xs text-white/30 sm:flex-row"
      >
        <p>
          © {{ new Date().getFullYear() }} PLAYNEX. All rights reserved.
        </p>

        <p class="text-white/40">
          Built with passion for sports.
        </p>
      </div>
    </div>

  </div>
</footer>
  </div>
</template>
