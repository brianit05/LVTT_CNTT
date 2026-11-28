<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { formatVND } from '../services/pricing'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  userId: { type: [String, Number, Object], default: null },
})

const emit = defineEmits(['update:modelValue', 'close'])

const router = useRouter()
const auth = useAuthStore()

const loading = ref(false)
const errorMsg = ref('')
const userData = ref(null)
const stats = ref({ posts: 0, bookings: 0, ratings: 0 })
const membershipTier = ref(null)
const venues = ref([])
const friendship = ref(null)
const isPrivate = ref(false)
const privateMessage = ref('')
const friendActionLoading = ref(false)
const friendMessage = ref('')

const resolvedUserId = computed(() => {
  if (!props.userId) return null
  if (typeof props.userId === 'object') {
    return props.userId._id || props.userId.id || null
  }
  return String(props.userId)
})

const isSelf = computed(() => {
  if (!auth.user || !resolvedUserId.value) return false
  return String(auth.user._id || auth.user.id) === String(resolvedUserId.value)
})

const roleLabel = computed(() => {
  const role = userData.value?.role
  if (role === 'admin') return 'Quản trị viên hệ thống'
  if (role === 'owner') return 'Chủ sân đối tác'
  return 'Thành viên PlayNEX'
})

const roleBadgeClass = computed(() => {
  const role = userData.value?.role
  if (role === 'admin') return 'bg-purple-100 text-purple-900 border-purple-200'
  if (role === 'owner') return 'bg-[#BEEA4E] text-slate-950 border-slate-900/10'
  return 'bg-slate-100 text-slate-700 border-slate-200'
})

function closeModal() {
  emit('update:modelValue', false)
  emit('close')
}

async function fetchUserProfile() {
  if (!resolvedUserId.value) return
  loading.value = true
  errorMsg.value = ''
  friendMessage.value = ''

  try {
    const { data } = await api.get(`/social/users/${resolvedUserId.value}`)
    const payload = data.data || {}
    userData.value = payload.user || null
    isPrivate.value = Boolean(payload.isPrivate)
    privateMessage.value = payload.message || ''
    stats.value = payload.stats || { posts: 0, bookings: 0, ratings: 0 }
    membershipTier.value = payload.membershipTier || null
    venues.value = payload.venues || []
    friendship.value = payload.friendship || null
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Không tải được thông tin người dùng.'
  } finally {
    loading.value = false
  }
}

async function sendFriendRequest() {
  if (!resolvedUserId.value || friendActionLoading.value) return
  friendActionLoading.value = true
  friendMessage.value = ''
  try {
    const { data } = await api.post(`/social/friends/${resolvedUserId.value}`)
    friendship.value = data.data.friendship
    friendMessage.value = 'Đã gửi lời mời kết bạn thành công.'
  } catch (err) {
    friendMessage.value = err.response?.data?.message || 'Không thể gửi lời mời kết bạn.'
  } finally {
    friendActionLoading.value = false
  }
}

function goToVenue(venueId) {
  closeModal()
  router.push({ name: 'venue-detail', params: { id: venueId } })
}

function goToMessages() {
  closeModal()
  router.push({ name: 'messages' })
}

watch(
  () => [props.modelValue, resolvedUserId.value],
  ([isOpen, uid]) => {
    if (isOpen && uid) {
      fetchUserProfile()
    } else if (!isOpen) {
      userData.value = null
      venues.value = []
      errorMsg.value = ''
    }
  },
  { immediate: true }
)
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="modelValue"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto"
        @click.self="closeModal"
      >
        <div class="relative w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200">
          
          <!-- Top Accent Bar -->
          <div class="h-2 bg-[#BEEA4E] shrink-0"></div>

          <!-- Close Button -->
          <button
            type="button"
            class="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100/90 hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition cursor-pointer shadow-sm"
            @click="closeModal"
            title="Đóng"
          >
            <font-awesome-icon icon="fa-solid fa-xmark" class="text-sm" />
          </button>

          <!-- Scrollable Content Area -->
          <div class="overflow-y-auto flex-1 overscroll-contain">
            <!-- Loading State -->
            <div v-if="loading" class="py-16 text-center">
              <div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#76933d] mb-3"></div>
              <p class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Đang tải hồ sơ người dùng...</p>
            </div>

            <!-- Error State -->
            <div v-else-if="errorMsg" class="p-8 text-center">
              <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 mb-3 text-xl">
                <font-awesome-icon icon="fa-solid fa-triangle-exclamation" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">Không thể tải thông tin</h3>
              <p class="mt-1 text-xs text-slate-600">{{ errorMsg }}</p>
              <button
                type="button"
                class="mt-4 rounded-xl bg-slate-900 text-[#BEEA4E] px-4 py-2 text-xs font-extrabold uppercase transition cursor-pointer"
                @click="fetchUserProfile"
              >
                Thử lại
              </button>
            </div>

            <!-- Content Body -->
            <div v-else-if="userData" class="p-6 sm:p-7 space-y-5">
              
              <!-- User Header (Avatar + Name + Role) -->
              <div class="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left sm:pr-8">
                <!-- Avatar tròn bên trái -->
                <div class="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-slate-900/15 bg-[#BEEA4E] text-2xl font-extrabold uppercase text-slate-950 overflow-hidden shadow-md">
                  <img v-if="userData.avatar" :src="userData.avatar" :alt="userData.name" class="h-full w-full object-cover" />
                  <template v-else>{{ userData.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
                </div>

                <!-- Name & Role bên phải -->
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                    <h3 class="font-display text-2xl font-extrabold text-slate-900 leading-tight">
                      {{ userData.name || 'Người dùng PlayNEX' }}
                    </h3>
                    <span v-if="isSelf" class="rounded-md bg-[#BEEA4E] px-2 py-0.5 text-[10px] font-extrabold text-slate-950 border border-slate-900/10">
                      Bạn
                    </span>
                  </div>

                  <div class="mt-1.5 flex items-center justify-center sm:justify-start gap-2">
                    <span
                      class="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold border"
                      :class="roleBadgeClass"
                    >
                      <font-awesome-icon
                        :icon="userData.role === 'admin' ? 'fa-solid fa-shield-halved' : userData.role === 'owner' ? 'fa-solid fa-building-columns' : 'fa-solid fa-user'"
                        class="text-[10px]"
                      />
                      <span>{{ roleLabel }}</span>
                    </span>
                  </div>
                </div>
              </div>

              <!-- ========================================================
                   TRƯỜNG HỢP 1: TÀI KHOẢN ADMIN (RIÊNG TƯ)
                   ======================================================== -->
              <div v-if="isPrivate || userData.role === 'admin'" class="rounded-2xl border-2 border-purple-200 bg-purple-50/70 p-5 text-center space-y-2.5">
                <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 text-xl shadow-sm border border-purple-200">
                  <font-awesome-icon icon="fa-solid fa-user-shield" />
                </div>
                <h4 class="font-display text-sm font-extrabold uppercase text-purple-950">
                  Tài khoản Quản trị viên riêng tư
                </h4>
                <p class="text-xs text-purple-900/80 leading-relaxed max-w-sm mx-auto font-medium">
                  {{ privateMessage || 'Tài khoản quản trị viên là tài khoản riêng tư của hệ thống PlayNEX. Thông tin chi tiết, lịch sử hoạt động và các chỉ số không được công khai.' }}
                </p>
              </div>

              <!-- ========================================================
                   TRƯỜNG HỢP 2 & 3: TÀI KHOẢN THÀNH VIÊN HOẶC CHỦ SÂN
                   ======================================================== -->
              <template v-else>
                
                <!-- 3 Thẻ Thống kê: Số bài đăng | Số lần đặt sân | Số đánh giá -->
                <div class="grid grid-cols-3 gap-2.5">
                  <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-center shadow-sm">
                    <div class="flex items-center justify-center gap-1 text-slate-500 mb-0.5">
                      <font-awesome-icon icon="fa-solid fa-newspaper" class="text-[11px]" />
                      <span class="text-[10px] uppercase font-bold">Bài đăng</span>
                    </div>
                    <strong class="font-display text-xl font-black text-slate-900 block">{{ stats.posts || 0 }}</strong>
                    <span class="text-[10px] text-slate-400 font-semibold">lời mời thi đấu</span>
                  </div>

                  <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-center shadow-sm">
                    <div class="flex items-center justify-center gap-1 text-emerald-700 mb-0.5">
                      <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-[11px]" />
                      <span class="text-[10px] uppercase font-bold">Đặt sân</span>
                    </div>
                    <strong class="font-display text-xl font-black text-emerald-700 block">{{ stats.bookings || 0 }}</strong>
                    <span class="text-[10px] text-slate-400 font-semibold">lượt đã đặt</span>
                  </div>

                  <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-center shadow-sm">
                    <div class="flex items-center justify-center gap-1 text-amber-600 mb-0.5">
                      <font-awesome-icon icon="fa-solid fa-star" class="text-[11px]" />
                      <span class="text-[10px] uppercase font-bold">Đánh giá</span>
                    </div>
                    <strong class="font-display text-xl font-black text-amber-600 block">{{ stats.ratings || 0 }}</strong>
                    <span class="text-[10px] text-slate-400 font-semibold">lượt nhận xét</span>
                  </div>
                </div>

                <!-- Hạng thành viên / Hạng chủ sân & Chỉ số Uy tín (Tính toán tự động) -->
                <div class="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#F3FCE0]/80 via-white to-slate-50 p-4 shadow-sm space-y-2.5">
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#BEEA4E] text-slate-950 text-xs shadow-sm border border-slate-900/10 shrink-0">
                        <font-awesome-icon :icon="userData.role === 'owner' ? 'fa-solid fa-trophy' : 'fa-solid fa-star'" />
                      </span>
                      <div class="min-w-0">
                        <span class="text-[11px] font-extrabold uppercase tracking-wide text-slate-900 block truncate">
                          {{ membershipTier?.name || 'Thành viên PlayNEX' }}
                        </span>
                        <p class="text-[10px] text-slate-600 font-medium mt-0.5 leading-snug">
                          {{ membershipTier?.description }}
                        </p>
                      </div>
                    </div>

                    <div class="text-right shrink-0 space-y-1">
                      <span
                        class="inline-block rounded-lg px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider border"
                        :class="[
                          ['diamond', 'platinum_partner'].includes(membershipTier?.code)
                            ? 'bg-cyan-100 text-cyan-900 border-cyan-300'
                            : ['gold', 'gold_partner'].includes(membershipTier?.code)
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : ['silver', 'verified_partner'].includes(membershipTier?.code)
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : 'bg-[#BEEA4E]/60 text-slate-900 border-slate-900/15'
                        ]"
                      >
                        {{ membershipTier?.badge || 'Tân binh' }}
                      </span>
                      <div v-if="membershipTier?.trustScore !== undefined" class="text-[10px] font-mono font-bold text-emerald-700">
                        Uy tín: {{ membershipTier.trustScore }}%
                      </div>
                    </div>
                  </div>

                  <!-- Thanh tiến trình thăng hạng -->
                  <div v-if="membershipTier?.progressPercent !== undefined" class="space-y-1">
                    <div class="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        class="h-full rounded-full bg-gradient-to-r from-[#76933d] to-[#BEEA4E] transition-all duration-500"
                        :style="{ width: `${membershipTier.progressPercent}%` }"
                      ></div>
                    </div>
                  </div>
                </div>

                <!-- DANH SÁCH SÂN CỦA CHỦ SÂN (Chỉ hiện khi tài khoản là Chủ sân) -->
                <div v-if="userData.role === 'owner'" class="space-y-3 pt-2 border-t border-slate-100">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <font-awesome-icon icon="fa-solid fa-landmark" class="text-slate-900 text-xs" />
                      <span class="font-display text-xs font-extrabold uppercase text-slate-900 tracking-wider">
                        Cơ sở sân trực thuộc ({{ venues.length }})
                      </span>
                    </div>
                    <span class="text-[10px] text-slate-400 font-medium">Bấm vào sân để xem chi tiết</span>
                  </div>

                  <div v-if="!venues.length" class="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    Chưa có cơ sở sân nào được phê duyệt công khai.
                  </div>

                  <div v-else class="space-y-2 max-h-48 overflow-y-auto pr-1">
                    <button
                      v-for="v in venues"
                      :key="v._id"
                      type="button"
                      class="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-[#BEEA4E] hover:bg-[#F3FCE0]/30 transition shadow-sm text-left cursor-pointer group"
                      @click="goToVenue(v.slug || v._id)"
                    >
                      <div class="flex items-center gap-3 min-w-0">
                        <img
                          :src="v.images?.[0] || 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=300&q=80'"
                          :alt="v.name"
                          class="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div class="min-w-0">
                          <strong class="font-display text-xs font-extrabold uppercase text-slate-900 group-hover:text-emerald-800 transition truncate block">
                            {{ v.name }}
                          </strong>
                          <p class="text-[11px] text-slate-500 truncate font-medium">
                            {{ v.province || v.detailed_address || 'Toàn quốc' }}
                          </p>
                        </div>
                      </div>

                      <div class="text-right shrink-0">
                        <div class="font-mono text-xs font-extrabold text-slate-900">
                          {{ formatVND(v.price_per_hour || 0) }}
                        </div>
                        <div class="text-[10px] font-bold text-amber-600 flex items-center justify-end gap-1 mt-0.5">
                          <font-awesome-icon icon="fa-solid fa-star" class="text-[9px]" />
                          <span>{{ v.rating?.toFixed(1) || '5.0' }}</span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <!-- Friendship Action Button (Nếu người xem đã đăng nhập và không phải chính mình) -->
                <div v-if="auth.isAuthenticated && !isSelf" class="pt-3 border-t border-slate-100">
                  <template v-if="!friendship">
                    <button
                      type="button"
                      class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
                      :disabled="friendActionLoading"
                      @click="sendFriendRequest"
                    >
                      <font-awesome-icon icon="fa-solid fa-user-plus" class="text-xs" />
                      <span>{{ friendActionLoading ? 'Đang gửi lời mời...' : 'Gửi lời mời kết bạn' }}</span>
                    </button>
                  </template>

                  <div v-else class="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 border border-slate-200 p-3">
                    <div class="flex items-center gap-2 text-xs font-bold">
                      <span v-if="friendship.status === 'accepted'" class="text-slate-950 flex items-center gap-1.5">
                        <font-awesome-icon icon="fa-solid fa-user-check" class="text-emerald-600" />
                        <span>Hai bạn đã là bạn bè trên PlayNEX</span>
                      </span>
                      <span v-else-if="friendship.status === 'pending'" class="text-amber-800 flex items-center gap-1.5">
                        <font-awesome-icon icon="fa-solid fa-clock" class="text-amber-600" />
                        <span>Lời mời kết bạn đang chờ phản hồi</span>
                      </span>
                      <span v-else class="text-slate-600">
                        Lời mời chưa được chấp nhận
                      </span>
                    </div>

                    <button
                      v-if="friendship.status === 'accepted'"
                      type="button"
                      class="rounded-xl bg-slate-900 text-[#BEEA4E] hover:bg-slate-800 px-3 py-1.5 text-xs font-extrabold transition cursor-pointer"
                      @click="goToMessages"
                    >
                      Nhắn tin
                    </button>
                  </div>

                  <p v-if="friendMessage" class="mt-2 text-center text-xs font-extrabold text-slate-900">
                    {{ friendMessage }}
                  </p>
                </div>

              </template>

            </div>
          </div>

          <!-- Modal Footer -->
          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end shrink-0">
            <button
              type="button"
              class="rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              @click="closeModal"
            >
              Đóng
            </button>
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

