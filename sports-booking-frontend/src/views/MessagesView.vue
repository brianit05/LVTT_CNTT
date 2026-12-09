<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useChatStore } from '../stores/chat'
import { useToastStore } from '../stores/toast'
import { useSocket } from '../composables/useSocket'
import UserProfileModal from '../components/UserProfileModal.vue'

const auth = useAuthStore()
const chatStore = useChatStore()
const toastStore = useToastStore()
const { connect: connectSocket, joinChatRoom } = useSocket()

// =========================================================
// STATE
// =========================================================
const friends = ref([])
const requests = ref([])
const active = ref(null)
const messages = ref([])
const draft = ref('')
const error = ref('')
const uploading = ref(false)
const listEl = ref(null)
const fileEl = ref(null)
const imagePreview = ref('')
const searchFriendQuery = ref('')

const selectedUserId = ref(null)
const showProfileModal = ref(false)

function openUserProfile(userId) {
  if (!userId) return
  selectedUserId.value = userId
  showProfileModal.value = true
}

let refreshTimer = null
let clockTimer = null

// =========================================================
// COMPUTED & HELPERS
// =========================================================
const isMine = (message) => String(message.sender_id) === String(auth.user?._id)

const formatTime = (value) => {
  if (!value) return ''
  return new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

const formatDay = (value) => {
  if (!value) return ''
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(value))
}

const isNewDay = (message, index) => {
  if (index === 0) return true
  return formatDay(message.createdAt) !== formatDay(messages.value[index - 1]?.createdAt)
}

const filteredFriends = computed(() => {
  const query = (searchFriendQuery.value || '').toLowerCase().trim()
  if (!query) return friends.value
  return friends.value.filter((f) => f.user?.name?.toLowerCase().includes(query))
})

const totalUnread = computed(() => {
  return friends.value.reduce((sum, f) => sum + (f.unread_count || 0), 0)
})

// =========================================================
// ACTIONS
// =========================================================
async function loadFriends() {
  try {
    const { data } = await api.get('/social/friends')
    friends.value = data.data.friends || []
    requests.value = data.data.requests || []
    // Đồng bộ vào chatStore
    chatStore.friends = friends.value
    chatStore.requests = requests.value
  } catch (e) {
    error.value = 'Không tải được danh sách bạn bè.'
  }
}

async function select(friend) {
  active.value = friend
  if (friend?.user?._id) {
    chatStore.setActiveFriend(friend.user._id)
    chatStore.markFriendRead(friend.user._id)
    joinChatRoom(friend.user._id)
  } else {
    chatStore.setActiveFriend(null)
  }
  await loadMessages(true)
}

async function loadMessages(scroll = false) {
  if (!active.value) return
  try {
    const { data } = await api.get(`/social/messages/${active.value.user._id}`)
    const incoming = data.data.messages || []
    const changed = incoming.length !== messages.value.length
    messages.value = incoming
    active.value.unread_count = 0
    chatStore.markFriendRead(active.value.user._id)
    if (scroll || changed) await scrollBottom()
  } catch (e) {
    error.value = e.response?.data?.message || 'Không tải được tin nhắn.'
  }
}

async function scrollBottom() {
  await nextTick()
  if (listEl.value) {
    listEl.value.scrollTop = listEl.value.scrollHeight
  }
}

async function send(imageUrl = '') {
  if ((!draft.value.trim() && !imageUrl) || !active.value || uploading.value) return
  const content = draft.value.trim()
  draft.value = ''
  try {
    const { data } = await api.post(`/social/messages/${active.value.user._id}`, { content, image_url: imageUrl })
    messages.value.push(data.data.message)
    await scrollBottom()
  } catch (e) {
    draft.value = content
    error.value = e.response?.data?.message || 'Không gửi được tin nhắn.'
  }
}

async function uploadImage(event) {
  const file = event.target.files?.[0]
  if (!file) return
  if (file.size > 8 * 1024 * 1024) {
    error.value = 'Ảnh tối đa 8 MB.'
    event.target.value = ''
    return
  }
  imagePreview.value = URL.createObjectURL(file)
  uploading.value = true
  try {
    const fd = new FormData()
    fd.append('files', file)
    const { data } = await api.post('/uploads?prefix=chat', fd)
    const imageUrl = data.data.files?.[0]
    imagePreview.value = ''
    uploading.value = false
    if (imageUrl) await send(imageUrl)
  } catch (e) {
    error.value = 'Không tải được ảnh lên. Vui lòng thử lại.'
  } finally {
    uploading.value = false
    event.target.value = ''
    imagePreview.value = ''
  }
}

async function review(row, status) {
  try {
    await api.patch(`/social/friends/${row._id}`, { status })
    toastStore.show(status === 'accepted' ? 'Đã đồng ý kết bạn!' : 'Đã từ chối lời mời', 'success')
    await loadFriends()
  } catch (e) {
    toastStore.show('Không thể cập nhật lời mời.', 'error')
  }
}

const handleIncomingRealtimeMessage = async (msg) => {
  if (!msg || !msg._id) return
  const activePartnerId = String(active.value?.user?._id || '')
  const isCurrentConversation =
    activePartnerId &&
    (String(msg.sender_id) === activePartnerId || String(msg.recipient_id) === activePartnerId)

  if (isCurrentConversation) {
    const exists = messages.value.some((m) => String(m._id) === String(msg._id))
    if (!exists) {
      messages.value.push(msg)
      await scrollBottom()
    }
    chatStore.markFriendRead(activePartnerId)
  } else {
    await loadFriends()
  }
}

onMounted(async () => {
  await loadFriends()
  const sock = connectSocket()
  if (sock) {
    sock.off('receive_message', handleIncomingRealtimeMessage)
    sock.on('receive_message', handleIncomingRealtimeMessage)
  }

  // Đồng bộ dự phòng nhẹ mỗi 30s (tin nhắn chính đã truyền tức thì qua Socket.IO)
  refreshTimer = setInterval(async () => {
    await loadFriends()
  }, 30000)
  clockTimer = setInterval(() => {
    messages.value = [...messages.value]
  }, 30000)
})

onBeforeUnmount(() => {
  chatStore.setActiveFriend(null)
  const sock = connectSocket()
  if (sock) {
    sock.off('receive_message', handleIncomingRealtimeMessage)
  }
  if (refreshTimer) clearInterval(refreshTimer)
  if (clockTimer) clearInterval(clockTimer)
})
</script>

<template>
  <main class="h-[calc(100dvh-64px)] sm:h-[calc(100dvh-96px)] min-h-0 bg-slate-50 text-slate-900 flex overflow-hidden">
    
    <!-- =======================================================
         LEFT SIDEBAR: CONTACTS & FRIEND REQUESTS (LIGHT + NEON THEME)
         ======================================================= -->
    <aside
      class="w-full md:w-80 lg:w-96 flex-shrink-0 flex flex-col border-r border-slate-200 bg-white overflow-hidden transition-all duration-300 shadow-sm"
      :class="{ 'hidden md:flex': active !== null }"
    >
      <!-- Sidebar Header -->
      <div class="p-4 sm:p-5 border-b border-slate-100 bg-gradient-to-b from-[#F3FCE0] to-white">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="h-2 w-2 rounded-full bg-[#BEEA4E] animate-ping border border-slate-900/40"></span>
            <p class="text-[11px] font-extrabold uppercase tracking-wider text-slate-950">PlayNEX Chat</p>
          </div>
        </div>

        <h1 class="font-display text-2xl font-extrabold uppercase tracking-tight text-slate-900 mt-1">
          Hộp thư trò chuyện
        </h1>

        <!-- Contact Search Box -->
        <div class="mt-3 relative">
          <input
            v-model="searchFriendQuery"
            type="text"
            placeholder="Tìm bạn bè hoặc đội..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition shadow-sm"
          />
          <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4 text-slate-400 absolute left-3 top-2.5">
            <path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd" />
          </svg>
        </div>
      </div>

      <!-- Friend Requests Section (if any) -->
      <div v-if="requests.length" class="p-3 border-b border-slate-100 bg-[#F3FCE0]/70">
        <div class="flex items-center justify-between px-2 mb-2">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">Lời mời kết bạn ({{ requests.length }})</span>
        </div>

        <div class="space-y-2 max-h-36 overflow-y-auto pr-1">
          <div
            v-for="row in requests"
            :key="row._id"
            class="flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-white p-2.5 shadow-sm hover:border-[#BEEA4E] transition"
          >
            <!-- Bấm vào Avatar hoặc Tên để xem hồ sơ cá nhân của người gửi -->
            <div
              class="flex items-center gap-2 min-w-0 flex-1 cursor-pointer group"
              title="Bấm để xem thông tin cá nhân của người gửi"
              @click="openUserProfile(row.requester_id?._id || row.requester_id)"
            >
              <div class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#BEEA4E] text-xs font-extrabold text-slate-950 border border-slate-900/10 group-hover:scale-105 transition shadow-sm overflow-hidden">
                <img v-if="row.requester_id?.avatar" :src="row.requester_id.avatar" alt="" class="h-full w-full object-cover" />
                <template v-else>{{ row.requester_id?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
              </div>
              <div class="min-w-0 flex-1">
                <span class="text-xs font-bold text-slate-900 group-hover:text-emerald-700 group-hover:underline truncate block">
                  {{ row.requester_id?.name }}
                </span>
                <span class="text-[10px] font-semibold text-slate-500 block">
                  Xem thông tin
                </span>
              </div>
            </div>

            <div class="flex items-center gap-1 shrink-0">
              <button
                type="button"
                class="rounded-lg bg-[#BEEA4E] hover:bg-[#b0df3c] px-2.5 py-1 text-[11px] font-extrabold text-slate-950 transition cursor-pointer shadow-sm border border-slate-900/10"
                @click.stop="review(row, 'accepted')"
              >
                Đồng ý
              </button>
              <button
                type="button"
                class="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-slate-200 transition cursor-pointer"
                @click.stop="review(row, 'rejected')"
                title="Từ chối"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Contacts List -->
      <div class="flex-1 overflow-y-auto p-2 space-y-1 divide-y divide-slate-100">
        <div class="px-2 py-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <span>Danh sách bạn bè ({{ filteredFriends.length }})</span>
        </div>

        <p v-if="!friends.length" class="text-xs text-slate-500 text-center py-10 px-4">
          Chưa có bạn bè nào để trò chuyện.<br />
          <RouterLink to="/community" class="text-slate-950 font-extrabold underline mt-1 inline-block">
            Vào Cộng đồng để kết bạn
          </RouterLink>
        </p>

        <p v-else-if="!filteredFriends.length" class="text-xs text-slate-500 text-center py-6">
          Không tìm thấy bạn bè phù hợp.
        </p>

        <!-- Danh sách từng bạn bè trong danh bạ -->
        <button
          v-for="friend in filteredFriends"
          :key="friend.friendship_id"
          type="button"
          class="w-full flex items-center gap-3 rounded-2xl p-3 text-left transition duration-150 cursor-pointer group relative"
          :class="[
            active?.friendship_id === friend.friendship_id
              ? 'bg-[#F3FCE0] border-2 border-[#BEEA4E] text-slate-950 shadow-sm'
              : friend.unread_count
                ? 'bg-rose-50/70 hover:bg-rose-100/70 text-slate-900 border border-rose-200/80 shadow-sm'
                : 'hover:bg-slate-50 text-slate-700 border border-transparent'
          ]"
          @click="select(friend)"
        >
          <!-- Avatar -->
          <div class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-xs font-extrabold uppercase text-slate-950 overflow-hidden shadow-sm">
            <img v-if="friend.user?.avatar" :src="friend.user.avatar" alt="Avatar" class="h-full w-full object-cover" />
            <template v-else>{{ friend.user?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
          </div>

          <!-- Name & Subtext & Unread Indicator Pill -->
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <strong 
                class="text-xs sm:text-sm font-extrabold truncate"
                :class="[
                  active?.friendship_id === friend.friendship_id 
                    ? 'text-slate-950' 
                    : friend.unread_count 
                      ? 'text-rose-950 font-black' 
                      : 'text-slate-900'
                ]"
              >
                {{ friend.user?.name || 'Bạn bè PlayNEX' }}
              </strong>

              <!-- Nút đỏ nhấp nháy bên phải hiển thị số lượng tin nhắn được gửi từ người này -->
              <span 
                v-if="friend.unread_count" 
                class="contact-side-badge"
              >
                <span class="contact-side-dot"></span>
                <span>{{ friend.unread_count }} tin mới</span>
              </span>
            </div>

            <p 
              class="text-[11px] truncate mt-0.5 font-medium"
              :class="friend.unread_count ? 'text-rose-600 font-bold' : 'text-slate-500'"
            >
              {{ friend.unread_count ? `Đã gửi ${friend.unread_count} tin nhắn cho bạn` : 'Thành viên PlayNEX' }}
            </p>
          </div>
        </button>
      </div>
    </aside>

    <!-- =======================================================
         RIGHT AREA: ACTIVE CONVERSATION OR EMPTY HERO (LIGHT + NEON)
         ======================================================= -->
    <section class="flex-1 flex flex-col min-w-0 bg-slate-100/60 relative">
      
      <!-- When a chat is active -->
      <template v-if="active">
        <!-- Conversation Header -->
        <header class="h-16 px-4 sm:px-6 border-b border-slate-200 bg-white flex items-center justify-between shadow-sm shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <!-- Mobile Back Button -->
            <button
              type="button"
              class="md:hidden flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
              @click="active = null; chatStore.setActiveFriend(null)"
              title="Quay lại danh sách chat"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
                <path fill-rule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clip-rule="evenodd" />
              </svg>
            </button>

            <!-- User Avatar & Status (Bấm để xem hồ sơ) -->
            <div
              class="flex items-center gap-3 min-w-0 cursor-pointer group"
              title="Bấm để xem thông tin cá nhân"
              @click="openUserProfile(active.user?._id || active.user?.id)"
            >
              <div class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-xs font-extrabold uppercase text-slate-950 overflow-hidden shadow-sm group-hover:scale-105 transition">
                <img v-if="active.user?.avatar" :src="active.user.avatar" alt="" class="h-full w-full object-cover" />
                <template v-else>{{ active.user?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
              </div>

              <div class="min-w-0">
                <h2 class="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-emerald-700 group-hover:underline truncate leading-tight flex items-center gap-1.5">
                  <span>{{ active.user?.name }}</span>
                  <svg viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" /></svg>
                </h2>
                <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Đang trực tuyến · Xem hồ sơ
                </span>
              </div>
            </div>
          </div>

          <!-- Header Right Utilities -->
          <div class="flex items-center gap-2">
            <RouterLink
              to="/community"
              class="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-900 hover:text-slate-950 hover:bg-white transition shadow-sm"
            >
              <span>🏟️</span> Cộng đồng
            </RouterLink>
          </div>
        </header>

        <!-- Message List Stream -->
        <div ref="listEl" class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <template v-for="(message, index) in messages" :key="message._id">
            <!-- Day Divider Badge -->
            <div v-if="isNewDay(message, index)" class="flex items-center justify-center my-4">
              <span class="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 shadow-sm">
                {{ formatDay(message.createdAt) }}
              </span>
            </div>

            <!-- Single Message Row -->
            <div
              class="flex flex-col"
              :class="isMine(message) ? 'items-end' : 'items-start'"
            >
              <div
                class="max-w-[85%] sm:max-w-[70%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed shadow-sm transition"
                :class="[
                  isMine(message)
                    ? 'bg-[#BEEA4E] text-slate-950 font-semibold rounded-tr-sm shadow-md border border-slate-900/10'
                    : 'bg-white border border-slate-200/90 text-slate-900 font-medium rounded-tl-sm'
                ]"
              >
                <!-- Attached image -->
                <div v-if="message.image_url" class="mb-2 overflow-hidden rounded-xl">
                  <a :href="message.image_url" target="_blank" rel="noopener noreferrer" class="block">
                    <img
                      :src="message.image_url"
                      alt="Ảnh trong tin nhắn"
                      class="max-h-64 sm:max-h-80 w-auto rounded-xl object-cover hover:scale-105 transition duration-200 cursor-pointer"
                    />
                  </a>
                </div>

                <!-- Text Content -->
                <p v-if="message.content" class="whitespace-pre-line break-words font-body">
                  {{ message.content }}
                </p>
              </div>

              <!-- Timestamp -->
              <span
                class="text-[10px] text-slate-400 mt-1 px-1 font-medium"
                :class="isMine(message) ? 'text-right' : 'text-left'"
              >
                {{ formatTime(message.createdAt) }}
              </span>
            </div>
          </template>

          <!-- Empty message state -->
          <div v-if="!messages.length" class="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <div class="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-900/10 bg-[#BEEA4E] text-2xl text-slate-950 shadow-sm">
              💬
            </div>
            <h4 class="font-display text-base font-extrabold uppercase text-slate-900">Chưa có tin nhắn nào</h4>
            <p class="text-xs text-slate-500 max-w-sm">
              Hãy gửi lời chào đầu tiên tới <strong class="text-slate-950 font-bold">{{ active.user?.name }}</strong> để bắt đầu lên lịch hẹn sân và thi đấu!
            </p>
          </div>
        </div>

        <!-- Image Upload Preview Banner (during upload) -->
        <div v-if="imagePreview" class="px-6 py-2 bg-[#F3FCE0] border-t border-[#BEEA4E] flex items-center gap-3">
          <img :src="imagePreview" alt="Preview" class="h-12 w-12 rounded-lg object-cover border border-slate-900/20 shadow-sm" />
          <span class="text-xs font-extrabold text-slate-950 animate-pulse">Đang tải ảnh lên...</span>
        </div>

        <!-- Error notification banner -->
        <div v-if="error" class="px-6 py-2 bg-rose-50 border-t border-rose-200 text-xs text-rose-700 flex items-center justify-between">
          <span>{{ error }}</span>
          <button class="text-xs text-slate-400 hover:text-slate-700" @click="error = ''">✕</button>
        </div>

        <!-- Chat Composer Bar -->
        <form
          class="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-2 sm:gap-3 shadow-sm"
          @submit.prevent="send()"
        >
          <!-- Hidden File Input for Image Upload -->
          <input
            ref="fileEl"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            @change="uploadImage"
          />

          <!-- Image Attachment Button -->
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-600 hover:border-[#96c421] hover:text-slate-950 hover:bg-white transition cursor-pointer disabled:opacity-50"
            :disabled="uploading"
            title="Đính kèm ảnh"
            @click="fileEl?.click()"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-5 h-5">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
          </button>

          <!-- Text Input -->
          <input
            v-model="draft"
            :disabled="uploading"
            placeholder="Nhập tin nhắn..."
            class="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition shadow-sm"
            @keydown.enter.exact.prevent="send()"
          />

          <!-- Send Button -->
          <button
            type="submit"
            class="flex h-11 items-center gap-2 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 sm:px-5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            :disabled="(!draft.trim() && !uploading) || uploading"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
            <span class="hidden sm:inline">Gửi</span>
          </button>
        </form>
      </template>

      <!-- Empty State (No conversation selected) -->
      <div v-else class="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <!-- Glow ambient -->
        <div class="pointer-events-none absolute h-72 w-72 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>

        <div class="relative z-10 max-w-md space-y-4">
          <div class="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-slate-900/10 bg-[#BEEA4E] text-4xl shadow-xl shadow-slate-200/60">
            💬
          </div>

          <div class="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950">
            PlayNEX Messenger
          </div>

          <h2 class="font-display text-2xl sm:text-3xl font-extrabold uppercase text-slate-900 tracking-wide">
            Chọn một cuộc trò chuyện
          </h2>

          <p class="text-xs sm:text-sm text-slate-600 leading-relaxed font-body font-medium">
            Nhắn tin trao đổi, lên lịch đặt sân hoặc chia sẻ hình ảnh với bạn bè và đồng đội trong cộng đồng PlayNEX.
          </p>

          <div class="pt-2">
            <RouterLink
              to="/community"
              class="inline-flex items-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 font-display text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-lg border border-slate-900/10 transition"
            >
              <span>Khám phá cộng đồng</span>
            </RouterLink>
          </div>
        </div>
      </div>

    </section>

    <!-- User Profile Modal Popup -->
    <UserProfileModal
      v-model="showProfileModal"
      :user-id="selectedUserId"
      @close="showProfileModal = false"
    />
  </main>
</template>

<style scoped>
/* Nút đỏ nhấp nháy bên cạnh tên bạn bè có số tin nhắn được gửi */
.contact-side-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  color: #ffffff;
  font-size: 0.65rem;
  font-weight: 800;
  padding: 0.15rem 0.5rem;
  border-radius: 9999px;
  box-shadow: 0 2px 6px rgba(220, 38, 38, 0.35);
  animation: sideBadgePulse 1.6s ease-in-out infinite;
  flex-shrink: 0;
}

.contact-side-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background-color: #ffffff;
  animation: sideDotBlink 0.8s ease-in-out infinite alternate;
}

/* KEYFRAMES */
@keyframes sideBadgePulse {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.06);
    opacity: 0.92;
  }
}

@keyframes sideDotBlink {
  0% {
    opacity: 0.4;
    transform: scale(0.8);
  }
  100% {
    opacity: 1;
    transform: scale(1.2);
  }
}
</style>
