<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import api from '../services/api'

const auth = useAuthStore()
const toastStore = useToastStore()

const MAX_AVATAR_BYTES = 10 * 1024 * 1024
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const maxBirthYear = new Date().getFullYear() - 5

const loading = ref(true)
const saving = ref(false)
const errorMsg = ref('')
const successMsg = ref('')
const avatarFile = ref(null)
const avatarPreview = ref('')

const form = reactive({
  name: '',
  birth_year: '',
  gender: 'prefer_not_to_say',
  phone: '',
  address: '',
  interests: [],
  avatar: '',
})

const availableSports = [
  { id: 'Cầu lông', label: 'Cầu lông', icon: 'fa-solid fa-table-tennis-paddle-ball' },
  { id: 'Bóng đá', label: 'Bóng đá', icon: 'fa-solid fa-futbol' },
  { id: 'Pickleball', label: 'Pickleball', icon: 'fa-solid fa-table-tennis-paddle-ball' },
  { id: 'Tennis', label: 'Tennis', icon: 'fa-solid fa-table-tennis-paddle-ball' },
  { id: 'Bóng rổ', label: 'Bóng rổ', icon: 'fa-solid fa-basketball' },
  { id: 'Bóng chuyền', label: 'Bóng chuyền', icon: 'fa-solid fa-volleyball' },
]

const displayName = computed(() => auth.user?.name || 'Thành viên PlayNEX')
const initials = computed(() => {
  const name = displayName.value || 'P'
  return name.charAt(0).toUpperCase()
})

const roleLabel = computed(() => {
  if (auth.user?.role === 'owner') return 'Chủ sân đối tác'
  if (auth.user?.role === 'admin') return 'Quản trị viên hệ thống'
  return 'Người chơi thể thao'
})

const membershipTier = computed(() => auth.user?.membershipTier || null)
const activityStats = computed(() => auth.user?.activityStats || { posts: 0, bookings: 0, completedBookings: 0, ratings: 0 })

const allBookings = ref([])
const upcomingBookings = ref([])
const upcomingTotalCount = ref(0)
const upcomingLoading = ref(true)

const activeBookingsCount = computed(() =>
  allBookings.value.filter((b) => b.status !== 'cancelled').length
)
const completedBookingsCount = computed(() =>
  allBookings.value.filter((b) => b.status === 'completed').length
)

function revokeAvatarBlobIfAny() {
  if (avatarPreview.value && avatarPreview.value.startsWith('blob:')) {
    URL.revokeObjectURL(avatarPreview.value)
  }
}

function toggleSport(sportId) {
  const index = form.interests.indexOf(sportId)
  if (index > -1) {
    form.interests.splice(index, 1)
  } else {
    form.interests.push(sportId)
  }
}

const sportCodeToLabelMap = {
  badminton: 'Cầu lông',
  football: 'Bóng đá',
  pickleball: 'Pickleball',
  tennis: 'Tennis',
  basketball: 'Bóng rổ',
  volleyball: 'Bóng chuyền',
}

function normalizeInterestList(rawInterests = []) {
  const mapped = (rawInterests || [])
    .map((item) => sportCodeToLabelMap[String(item).toLowerCase().trim()] || String(item).trim())
    .filter(Boolean)
  return [...new Set(mapped)]
}

async function loadProfile() {
  loading.value = true
  errorMsg.value = ''
  successMsg.value = ''

  try {
    const user = await auth.refreshUser()
    revokeAvatarBlobIfAny()
    form.name = user?.name || ''
    form.birth_year = user?.profile?.birth_year ?? ''
    form.gender = user?.profile?.gender || 'prefer_not_to_say'
    form.phone = user?.profile?.phone || user?.phone || ''
    form.address = user?.profile?.address || ''
    form.interests = normalizeInterestList(user?.profile?.interests || [])
    form.avatar = user?.profile?.avatar || user?.avatar || ''
    avatarPreview.value = form.avatar || ''
    avatarFile.value = null
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Không tải được thông tin hồ sơ.'
  } finally {
    loading.value = false
  }
}

async function fetchMyBookings() {
  upcomingLoading.value = true
  try {
    const { data } = await api.get('/bookings/me')
    const list = data.data?.bookings || []
    allBookings.value = list
    const now = Date.now()
    const upcoming = list
      .filter((b) => new Date(b.start_time).getTime() > now && b.status !== 'cancelled')
      .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    upcomingTotalCount.value = upcoming.length
    upcomingBookings.value = upcoming.slice(0, 3)
  } catch {
    allBookings.value = []
    upcomingBookings.value = []
    upcomingTotalCount.value = 0
  } finally {
    upcomingLoading.value = false
  }
}

function handleAvatarChange(event) {
  const target = event.target
  if (!(target instanceof HTMLInputElement) || !target.files?.length) {
    return
  }

  const file = target.files[0]
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    toastStore.show('Chỉ hỗ trợ ảnh đại diện định dạng JPG, PNG hoặc WEBP.', 'warning', 4000)
    target.value = ''
    return
  }
  if (file.size > MAX_AVATAR_BYTES) {
    toastStore.show('Dung lượng ảnh đại diện tối đa là 10MB. Vui lòng chọn ảnh nhẹ hơn.', 'warning', 4000)
    target.value = ''
    return
  }

  avatarFile.value = file
  revokeAvatarBlobIfAny()
  avatarPreview.value = URL.createObjectURL(file)
}

function removeAvatar() {
  revokeAvatarBlobIfAny()
  avatarFile.value = null
  avatarPreview.value = ''
  form.avatar = ''
}

async function handleSubmit() {
  errorMsg.value = ''
  successMsg.value = ''

  const cleanPhone = String(form.phone || '').replace(/[\s.-]/g, '').trim()
  if (cleanPhone && !/^0\d{9}$/.test(cleanPhone)) {
    errorMsg.value = 'Số điện thoại phải bắt đầu bằng số 0 và có đúng 10 chữ số.'
    toastStore.show(errorMsg.value, 'warning', 4000)
    return
  }

  const hasBirthYear = form.birth_year !== '' && form.birth_year !== null && form.birth_year !== undefined
  if (hasBirthYear) {
    const by = Number(form.birth_year)
    if (!Number.isInteger(by) || by < 1940 || by > maxBirthYear) {
      errorMsg.value = `Năm sinh phải nằm trong khoảng 1940 – ${maxBirthYear}.`
      toastStore.show(errorMsg.value, 'warning', 4000)
      return
    }
  }

  saving.value = true
  try {
    let avatarUrl = form.avatar

    if (avatarFile.value) {
      const formData = new FormData()
      formData.append('files', avatarFile.value)
      const uploadRes = await api.post('/uploads?prefix=avatar', formData)
      const uploadedUrl = uploadRes.data?.data?.files?.[0]
      if (!uploadedUrl) {
        throw new Error('Tải ảnh đại diện thất bại. Vui lòng thử lại.')
      }
      avatarUrl = uploadedUrl
    }

    await auth.updateProfile({
      name: form.name.trim(),
      birth_year: hasBirthYear ? Number(form.birth_year) : null,
      gender: form.gender,
      phone: cleanPhone,
      address: form.address.trim(),
      interests: form.interests,
      avatar: avatarUrl,
    })

    revokeAvatarBlobIfAny()
    form.avatar = auth.user?.profile?.avatar || auth.user?.avatar || avatarUrl
    form.birth_year = auth.user?.profile?.birth_year ?? ''
    form.phone = auth.user?.profile?.phone || auth.user?.phone || ''
    avatarPreview.value = form.avatar
    avatarFile.value = null

    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show('Hồ sơ cá nhân của bạn đã được cập nhật thành công!', 'success', 5000)
    successMsg.value = 'Hồ sơ đã được lưu thành công.'
  } catch (err) {
    errorMsg.value =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      err.message ||
      'Không thể cập nhật hồ sơ.'
    toastStore.show(errorMsg.value, 'error', 5000)
  } finally {
    saving.value = false
  }
}

// Password Change Form State
const pwForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})
const showCurrentPw = ref(false)
const showNewPw = ref(false)
const showConfirmPw = ref(false)
const pwSaving = ref(false)
const pwErrorMsg = ref('')
const pwSuccessMsg = ref('')

function resetPwForm() {
  pwForm.currentPassword = ''
  pwForm.newPassword = ''
  pwForm.confirmPassword = ''
  pwErrorMsg.value = ''
  pwSuccessMsg.value = ''
}

async function handlePasswordChange() {
  pwErrorMsg.value = ''
  pwSuccessMsg.value = ''

  if (!pwForm.currentPassword) {
    pwErrorMsg.value = 'Vui lòng nhập mật khẩu hiện tại.'
    return
  }
  if (!pwForm.newPassword) {
    pwErrorMsg.value = 'Vui lòng nhập mật khẩu mới.'
    return
  }
  if (pwForm.newPassword.length < 8) {
    pwErrorMsg.value = 'Mật khẩu mới phải có ít nhất 8 ký tự.'
    return
  }
  if (pwForm.newPassword === pwForm.currentPassword) {
    pwErrorMsg.value = 'Mật khẩu mới không được trùng với mật khẩu hiện tại.'
    return
  }
  if (pwForm.newPassword !== pwForm.confirmPassword) {
    pwErrorMsg.value = 'Xác nhận mật khẩu mới không khớp.'
    return
  }

  pwSaving.value = true
  try {
    const res = await auth.changePassword({
      currentPassword: pwForm.currentPassword,
      newPassword: pwForm.newPassword,
    })
    pwSuccessMsg.value = res?.message || 'Đổi mật khẩu thành công!'
    toastStore.show(pwSuccessMsg.value, 'success', 5000)
    pwForm.currentPassword = ''
    pwForm.newPassword = ''
    pwForm.confirmPassword = ''
  } catch (err) {
    pwErrorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      err.message ||
      'Không thể đổi mật khẩu. Vui lòng kiểm tra lại.'
    toastStore.show(pwErrorMsg.value, 'error', 5000)
  } finally {
    pwSaving.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadProfile(), fetchMyBookings()])
})

onUnmounted(() => {
  revokeAvatarBlobIfAny()
})
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20">
    <!-- Hero Header Banner -->
    <header class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-8 pb-10 px-4 sm:px-6 lg:px-8">
      <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"></div>

      <div class="mx-auto max-w-7xl relative">
        <!-- Top Badge & Quick Actions Bar -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-id-card" class="text-xs" />
            <span>Hồ sơ tài khoản cá nhân</span>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <RouterLink
              to="/my-bookings"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-[#BEEA4E] shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-calendar-check" />
              <span>Lịch đặt của tôi</span>
            </RouterLink>

            <RouterLink
              v-if="auth.user?.role === 'owner'"
              to="/owner/dashboard"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-gauge-high" />
              <span>Bảng quản lý sân</span>
            </RouterLink>

            <RouterLink
              v-else-if="auth.user?.role === 'admin'"
              to="/admin"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-shield-halved" />
              <span>Trang quản trị</span>
            </RouterLink>

            <RouterLink
              v-else
              to="/owner/register"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-handshake-angle" />
              <span>Đăng ký làm chủ sân</span>
            </RouterLink>
          </div>
        </div>

        <!-- User Identity Spotlight in Hero -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-5 mt-4">
          <div class="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-full border-4 border-white shadow-lg overflow-hidden bg-slate-900 text-white flex items-center justify-center">
            <img
              v-if="avatarPreview"
              :src="avatarPreview"
              :alt="displayName"
              class="h-full w-full object-cover"
            />
            <span v-else class="font-display text-3xl font-black text-[#BEEA4E]">
              {{ initials }}
            </span>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2.5 flex-wrap">
              <h1 class="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-slate-900">
                {{ displayName }}
              </h1>
              <span
                class="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider"
                :class="
                  auth.user?.role === 'owner'
                    ? 'bg-[#BEEA4E] text-slate-950 border border-slate-900/10'
                    : auth.user?.role === 'admin'
                      ? 'bg-purple-100 text-purple-900 border border-purple-200'
                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                "
              >
                <font-awesome-icon
                  :icon="
                    auth.user?.role === 'owner'
                      ? 'fa-solid fa-building-columns'
                      : auth.user?.role === 'admin'
                        ? 'fa-solid fa-shield-halved'
                        : 'fa-solid fa-user'
                  "
                  class="text-[10px]"
                />
                <span>{{ roleLabel }}</span>
              </span>
              <span
                v-if="membershipTier?.badge"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800"
              >
                <font-awesome-icon icon="fa-solid fa-trophy" class="text-[10px] text-amber-500" />
                <span>{{ membershipTier.badge }}</span>
              </span>
            </div>

            <p class="mt-1 text-xs sm:text-sm text-slate-600 font-medium flex items-center gap-4 flex-wrap">
              <span class="flex items-center gap-1.5">
                <font-awesome-icon icon="fa-solid fa-envelope" class="text-slate-400 text-xs" />
                {{ auth.user?.email || 'Chưa cập nhật email' }}
              </span>
              <span v-if="auth.user?.phone || form.phone" class="flex items-center gap-1.5 font-mono">
                <font-awesome-icon icon="fa-solid fa-phone" class="text-slate-400 text-xs" />
                {{ form.phone || auth.user?.phone }}
              </span>
            </p>
          </div>
        </div>

        <!-- Global Stats Matrix -->
        <div class="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between text-slate-400 mb-1">
              <span class="text-[10px] uppercase font-bold text-slate-500">Đơn đặt sân hợp lệ</span>
              <font-awesome-icon icon="fa-solid fa-receipt" class="text-xs text-blue-600" />
            </div>
            <strong class="font-display text-2xl font-black text-slate-900">{{ activeBookingsCount }}</strong>
            <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
              Đã hoàn tất {{ completedBookingsCount }} buổi chơi
            </span>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between text-slate-400 mb-1">
              <span class="text-[10px] uppercase font-bold text-slate-500">Lịch đặt sắp tới</span>
              <font-awesome-icon icon="fa-solid fa-calendar-days" class="text-xs text-emerald-600" />
            </div>
            <strong class="font-display text-2xl font-black text-emerald-700">{{ upcomingTotalCount }}</strong>
            <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">Trận đấu chuẩn bị diễn ra</span>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="flex items-center justify-between text-slate-400 mb-1">
              <span class="text-[10px] uppercase font-bold text-slate-500">Chỉ số uy tín &amp; Hạng</span>
              <font-awesome-icon icon="fa-solid fa-shield-halved" class="text-xs text-emerald-600" />
            </div>
            <div class="flex items-baseline gap-2">
              <strong class="font-display text-2xl font-black text-emerald-700">
                {{ membershipTier?.trustScore ?? 100 }}%
              </strong>
              <span class="text-xs font-extrabold uppercase text-slate-800">
                · {{ membershipTier?.badge || 'Tân binh' }}
              </span>
            </div>
            <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
              {{ membershipTier?.activityPoints || 0 }} XP hoạt động trên PlayNEX
            </span>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Container (2-Column Grid) -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
      <!-- Notifications -->
      <div v-if="errorMsg" class="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800 flex items-center justify-between shadow-sm">
        <div class="flex items-center gap-2">
          <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-rose-600 text-sm" />
          <span>{{ errorMsg }}</span>
        </div>
        <button type="button" class="text-rose-500 hover:text-rose-800 cursor-pointer" @click="errorMsg = ''">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <div v-if="successMsg" class="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-800 flex items-center justify-between shadow-sm">
        <div class="flex items-center gap-2">
          <font-awesome-icon icon="fa-solid fa-check" class="text-emerald-600 text-sm" />
          <span>{{ successMsg }}</span>
        </div>
        <button type="button" class="text-emerald-500 hover:text-emerald-800 cursor-pointer" @click="successMsg = ''">
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="py-20 text-center">
        <div class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#76933d]"></div>
        <p class="mt-2 text-xs font-extrabold uppercase text-slate-500">Đang tải thông tin hồ sơ...</p>
      </div>

      <!-- 2-Column Grid -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <!-- Left Column: Reputation, Summary & Upcoming Bookings (5 cols) -->
        <aside class="lg:col-span-5 space-y-6">
          <!-- Card 0: Membership & Reputation Progress -->
          <section
            v-if="membershipTier"
            class="rounded-3xl border-2 border-[#BEEA4E] bg-gradient-to-br from-[#F3FCE0]/80 via-white to-slate-50 p-6 shadow-md space-y-4"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-[#BEEA4E] shadow-sm shrink-0">
                  <font-awesome-icon :icon="auth.user?.role === 'owner' ? 'fa-solid fa-trophy' : 'fa-solid fa-star'" />
                </span>
                <div class="min-w-0">
                  <span class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                    Hạng thành viên &amp; Hồ sơ công khai
                  </span>
                  <h2 class="font-display text-base font-extrabold uppercase text-slate-900 truncate">
                    {{ membershipTier.name }}
                  </h2>
                </div>
              </div>
              <span
                class="shrink-0 rounded-xl px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider border"
                :class="[
                  ['diamond', 'platinum_partner'].includes(membershipTier.code)
                    ? 'bg-cyan-100 text-cyan-900 border-cyan-300'
                    : ['gold', 'gold_partner'].includes(membershipTier.code)
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : ['silver', 'verified_partner'].includes(membershipTier.code)
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : 'bg-[#BEEA4E] text-slate-950 border-slate-900/15',
                ]"
              >
                {{ membershipTier.badge }}
              </span>
            </div>

            <p class="text-xs text-slate-600 font-medium leading-relaxed">
              {{ membershipTier.description }}
            </p>

            <div v-if="membershipTier.progressPercent !== undefined" class="space-y-1.5">
              <div class="flex items-center justify-between text-[11px] font-bold tabular-nums">
                <span class="text-slate-600">Tiến trình thăng hạng</span>
                <span class="text-emerald-800">{{ membershipTier.progressPercent }}%</span>
              </div>
              <div class="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-[#76933d] to-[#BEEA4E] transition-all duration-500"
                  :style="{ width: `${membershipTier.progressPercent}%` }"
                ></div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 pt-1 tabular-nums">
              <div class="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                <strong class="block font-display text-base font-black text-slate-900">{{ activityStats.posts || 0 }}</strong>
                <span class="text-[10px] font-bold text-slate-500">Bài cộng đồng</span>
              </div>
              <div class="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                <strong class="block font-display text-base font-black text-emerald-700">{{ activityStats.completedBookings || 0 }}</strong>
                <span class="text-[10px] font-bold text-slate-500">Trận hoàn tất</span>
              </div>
              <div class="rounded-xl bg-white border border-slate-200 p-2.5 text-center">
                <strong class="block font-display text-base font-black text-amber-600">{{ activityStats.ratings || 0 }}</strong>
                <span class="text-[10px] font-bold text-slate-500">Đánh giá sân</span>
              </div>
            </div>
          </section>

          <!-- Card 1: Account Overview -->
          <section class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/80 relative overflow-hidden">
            <div class="absolute inset-x-0 top-0 h-2 bg-slate-950"></div>

            <div class="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <span class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block">Tổng quan tài khoản</span>
                <h2 class="font-display text-lg font-extrabold uppercase text-slate-900">
                  Thông tin thành viên
                </h2>
              </div>
              <span class="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-mono">
                ID: {{ (auth.user?._id || '').slice(-6) }}
              </span>
            </div>

            <div class="mt-4 space-y-3 text-xs">
              <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-500">Họ và tên:</span>
                <strong class="font-extrabold text-slate-900">{{ displayName }}</strong>
              </div>

              <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-500">Email:</span>
                <strong class="text-slate-800 font-medium">{{ auth.user?.email || '—' }}</strong>
              </div>

              <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-500">Số điện thoại:</span>
                <strong class="text-slate-900 font-mono font-bold">{{ form.phone || auth.user?.phone || 'Chưa cập nhật' }}</strong>
              </div>

              <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-500">Năm sinh:</span>
                <strong class="text-slate-800 font-medium">{{ form.birth_year || 'Chưa cập nhật' }}</strong>
              </div>

              <div class="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span class="font-bold text-slate-500">Giới tính:</span>
                <strong class="text-slate-800 font-medium">
                  {{ form.gender === 'male' ? 'Nam' : form.gender === 'female' ? 'Nữ' : form.gender === 'other' ? 'Khác' : 'Không tiết lộ' }}
                </strong>
              </div>

              <div class="flex items-start justify-between py-1.5 border-b border-slate-100 gap-4">
                <span class="font-bold text-slate-500 shrink-0">Địa chỉ:</span>
                <span class="text-slate-800 font-medium text-right break-words">{{ form.address || 'Chưa cập nhật' }}</span>
              </div>
            </div>

            <!-- Sport Tags Display -->
            <div class="mt-5 pt-3 border-t border-slate-100">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 block mb-2">
                Môn thể thao quan tâm ({{ form.interests.length }})
              </span>
              <div v-if="form.interests.length" class="flex flex-wrap gap-1.5">
                <span
                  v-for="sport in form.interests"
                  :key="sport"
                  class="inline-flex items-center gap-1.5 rounded-full bg-[#F3FCE0] border border-slate-900/10 px-3 py-1 text-[11px] font-extrabold text-slate-950"
                >
                  <font-awesome-icon icon="fa-solid fa-medal" class="text-[10px] text-[#76933d]" />
                  <span>{{ sport }}</span>
                </span>
              </div>
              <p v-else class="text-xs text-slate-400 italic">Chưa chọn môn thể thao yêu thích nào.</p>
            </div>
          </section>

          <!-- Card 2: Upcoming Bookings Widget -->
          <section class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/80">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div class="flex items-center gap-2">
                <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-slate-900 text-sm" />
                <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                  Lịch đặt sắp tới ({{ upcomingTotalCount }})
                </h3>
              </div>
              <RouterLink
                to="/my-bookings"
                class="text-xs font-extrabold uppercase tracking-wider text-[#76933d] hover:text-slate-950 transition"
              >
                Xem tất cả &rarr;
              </RouterLink>
            </div>

            <div v-if="upcomingLoading" class="py-6 text-center text-xs text-slate-400 font-bold">
              Đang tải lịch đặt...
            </div>

            <div v-else-if="!upcomingBookings.length" class="py-8 text-center">
              <font-awesome-icon icon="fa-solid fa-calendar-xmark" class="text-3xl text-slate-300 mb-2 block mx-auto" />
              <p class="text-xs text-slate-500 font-medium">Bạn chưa có lịch đặt sân sắp tới nào.</p>
              <RouterLink
                to="/search"
                class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 py-2 text-xs font-extrabold uppercase text-slate-950 shadow-sm border border-slate-900/10 transition"
              >
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-[10px]" />
                <span>Tìm sân ngay</span>
              </RouterLink>
            </div>

            <div v-else class="space-y-3">
              <div
                v-for="b in upcomingBookings"
                :key="b._id"
                class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 hover:border-[#BEEA4E] transition"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <h4 class="font-display text-xs font-extrabold uppercase text-slate-900 truncate">
                      {{ b.venue?.name || b.venue_id?.name || 'Sân thể thao' }}
                    </h4>
                    <span class="text-[11px] text-slate-500 font-semibold block truncate">
                      {{
                        (Array.isArray(b.courts) && b.courts.length
                          ? b.courts.map((c) => c.name).filter(Boolean).join(', ')
                          : '') ||
                        b.court?.name ||
                        b.court_id?.name ||
                        'Sân tiêu chuẩn'
                      }}
                    </span>
                  </div>

                  <span
                    v-if="b.status === 'confirmed'"
                    class="inline-flex items-center gap-1 rounded-full bg-[#BEEA4E] text-slate-950 px-2 py-0.5 text-[9px] font-black uppercase border border-slate-900/10 shrink-0"
                  >
                    Đã duyệt
                  </span>
                  <span
                    v-else-if="b.status === 'pending'"
                    class="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 text-[9px] font-black uppercase shrink-0"
                  >
                    Chờ duyệt
                  </span>
                </div>

                <div class="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between text-[11px] tabular-nums">
                  <span class="font-bold text-slate-700">
                    {{ new Date(b.start_time).toLocaleDateString('vi-VN') }}
                  </span>
                  <span class="font-mono text-slate-600 font-semibold">
                    {{ new Date(b.start_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) }}
                    →
                    {{ new Date(b.end_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) }}
                  </span>
                </div>
              </div>

              <p v-if="upcomingTotalCount > 3" class="text-center text-[11px] font-semibold text-slate-500 pt-1">
                Và {{ upcomingTotalCount - 3 }} trận đấu khác trong mục
                <RouterLink to="/my-bookings" class="text-slate-900 underline font-bold">Lịch đặt của tôi</RouterLink>.
              </p>
            </div>
          </section>
        </aside>

        <!-- Right Column: Edit Profile & Change Password Forms (7 cols) -->
        <section class="lg:col-span-7 space-y-6">
          <!-- Card 1: Edit Profile Details -->
          <div class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80 relative overflow-hidden">
            <div class="absolute inset-x-0 top-0 h-2 bg-[#BEEA4E]"></div>

            <div class="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <div>
                <span class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block">Cập nhật tài khoản</span>
                <h2 class="font-display text-xl font-extrabold uppercase text-slate-900">
                  Chỉnh sửa hồ sơ cá nhân
                </h2>
              </div>
              <span class="text-xs font-semibold text-slate-500">Thông tin được bảo mật</span>
            </div>

            <form class="space-y-6" @submit.prevent="handleSubmit">
              <!-- Section 1: Avatar Upload -->
              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-2">Ảnh đại diện</label>
                <div class="flex items-center gap-4">
                  <div class="relative h-16 w-16 rounded-full overflow-hidden border-2 border-slate-300 bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <img v-if="avatarPreview" :src="avatarPreview" alt="Avatar" class="h-full w-full object-cover" />
                    <span v-else class="font-display text-xl font-black text-[#BEEA4E]">{{ initials }}</span>
                  </div>

                  <div class="space-y-1.5">
                    <div class="flex items-center gap-2 flex-wrap">
                      <label class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-extrabold uppercase text-slate-700 shadow-sm transition cursor-pointer flex items-center gap-1.5">
                        <font-awesome-icon icon="fa-solid fa-camera" class="text-xs text-slate-500" />
                        <span>Chọn ảnh mới</span>
                        <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" class="hidden" @change="handleAvatarChange" />
                      </label>

                      <button
                        v-if="avatarPreview || form.avatar"
                        type="button"
                        class="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700 transition cursor-pointer"
                        @click="removeAvatar"
                      >
                        Gỡ ảnh
                      </button>
                    </div>
                    <p class="text-[11px] text-slate-400">Hỗ trợ JPG, PNG, WEBP (tối đa 10MB).</p>
                  </div>
                </div>
                <p v-if="avatarFile" class="mt-2 text-[11px] font-bold text-emerald-700">
                  Đã chọn: {{ avatarFile.name }}
                </p>
              </div>

              <!-- Section 2: Basic Info Grid -->
              <div class="grid gap-4 sm:grid-cols-2 pt-4 border-t border-slate-100">
                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Họ và tên <span class="text-rose-500">*</span>
                  </label>
                  <input
                    v-model="form.name"
                    type="text"
                    required
                    maxlength="80"
                    placeholder="Ví dụ: Nguyễn Văn A"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    v-model="form.phone"
                    type="tel"
                    maxlength="15"
                    placeholder="0912 345 678"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition tabular-nums"
                  />
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">Năm sinh</label>
                  <input
                    v-model="form.birth_year"
                    type="number"
                    min="1940"
                    :max="maxBirthYear"
                    placeholder="Ví dụ: 1998 (để trống nếu muốn ẩn)"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition tabular-nums"
                  />
                </div>

                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">Giới tính</label>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      class="rounded-xl border py-2 px-3 text-xs font-bold transition cursor-pointer text-center"
                      :class="form.gender === 'male' ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/10 shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
                      @click="form.gender = 'male'"
                    >
                      Nam
                    </button>
                    <button
                      type="button"
                      class="rounded-xl border py-2 px-3 text-xs font-bold transition cursor-pointer text-center"
                      :class="form.gender === 'female' ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/10 shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
                      @click="form.gender = 'female'"
                    >
                      Nữ
                    </button>
                    <button
                      type="button"
                      class="rounded-xl border py-2 px-3 text-xs font-bold transition cursor-pointer text-center"
                      :class="form.gender === 'other' ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/10 shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
                      @click="form.gender = 'other'"
                    >
                      Khác
                    </button>
                    <button
                      type="button"
                      class="rounded-xl border py-2 px-3 text-xs font-bold transition cursor-pointer text-center"
                      :class="form.gender === 'prefer_not_to_say' ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/10 shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
                      @click="form.gender = 'prefer_not_to_say'"
                    >
                      Không tiết lộ
                    </button>
                  </div>
                </div>

                <div class="sm:col-span-2">
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">Địa chỉ thường trú / Tỉnh thành</label>
                  <input
                    v-model="form.address"
                    type="text"
                    maxlength="200"
                    placeholder="Số nhà, tên đường, quận/huyện, tỉnh/thành..."
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <!-- Section 3: Sports Preferences Grid -->
              <div class="pt-4 border-t border-slate-100">
                <div class="flex items-center justify-between mb-2">
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                    Môn thể thao yêu thích
                  </label>
                  <span class="text-[11px] font-bold text-[#76933d]">
                    Đã chọn {{ form.interests.length }} môn
                  </span>
                </div>
                <p class="text-xs text-slate-500 font-medium mb-3">
                  Chọn các môn bạn quan tâm để thuật toán Smart Matchmaking gợi ý sân và bài ghép kèo chuẩn xác hơn.
                </p>

                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    v-for="sport in availableSports"
                    :key="sport.id"
                    type="button"
                    class="inline-flex items-center gap-2 rounded-xl border p-2.5 text-xs font-extrabold transition cursor-pointer text-left"
                    :class="form.interests.includes(sport.id) ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/10 shadow-sm ring-1 ring-[#96c421]' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'"
                    @click="toggleSport(sport.id)"
                  >
                    <font-awesome-icon :icon="sport.icon" class="text-xs" :class="form.interests.includes(sport.id) ? 'text-slate-950' : 'text-slate-500'" />
                    <span>{{ sport.label }}</span>
                  </button>
                </div>
              </div>

              <!-- Action Buttons -->
              <div class="flex items-center justify-end gap-3 pt-6 border-t border-slate-100">
                <button
                  type="button"
                  class="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  @click="loadProfile"
                >
                  Hoàn tác
                </button>

                <button
                  type="submit"
                  class="inline-flex items-center gap-2 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer disabled:opacity-50"
                  :disabled="saving"
                >
                  <font-awesome-icon icon="fa-solid fa-floppy-disk" class="text-xs" />
                  <span>{{ saving ? 'Đang lưu...' : 'Lưu thay đổi hồ sơ' }}</span>
                </button>
              </div>
            </form>
          </div>

          <!-- Card 2: Change Password -->
          <div class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80 relative overflow-hidden">
            <div class="absolute inset-x-0 top-0 h-2 bg-slate-950"></div>

            <div class="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <div>
                <span class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block">Bảo mật tài khoản</span>
                <h2 class="font-display text-xl font-extrabold uppercase text-slate-900 flex items-center gap-2">
                  <font-awesome-icon icon="fa-solid fa-lock" class="text-sm text-slate-700" />
                  <span>Đổi mật khẩu</span>
                </h2>
              </div>
              <span class="text-xs font-semibold text-slate-500">Bảo vệ tài khoản của bạn</span>
            </div>

            <div v-if="pwErrorMsg" class="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800 flex items-center justify-between shadow-sm">
              <div class="flex items-center gap-2">
                <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-rose-600 text-sm" />
                <span>{{ pwErrorMsg }}</span>
              </div>
              <button type="button" class="text-rose-500 hover:text-rose-800 cursor-pointer" @click="pwErrorMsg = ''">
                <font-awesome-icon icon="fa-solid fa-xmark" />
              </button>
            </div>

            <div v-if="pwSuccessMsg" class="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800 flex items-center justify-between shadow-sm">
              <div class="flex items-center gap-2">
                <font-awesome-icon icon="fa-solid fa-check" class="text-emerald-600 text-sm" />
                <span>{{ pwSuccessMsg }}</span>
              </div>
              <button type="button" class="text-emerald-500 hover:text-emerald-800 cursor-pointer" @click="pwSuccessMsg = ''">
                <font-awesome-icon icon="fa-solid fa-xmark" />
              </button>
            </div>

            <form class="space-y-4" @submit.prevent="handlePasswordChange">
              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Mật khẩu hiện tại <span class="text-rose-500">*</span>
                </label>
                <div class="relative">
                  <input
                    v-model="pwForm.currentPassword"
                    :type="showCurrentPw ? 'text' : 'password'"
                    required
                    placeholder="Nhập mật khẩu hiện tại"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-10 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="button"
                    class="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Hiện/Ẩn mật khẩu"
                    @click="showCurrentPw = !showCurrentPw"
                  >
                    <font-awesome-icon :icon="showCurrentPw ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'" class="text-xs" />
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Mật khẩu mới <span class="text-rose-500">*</span>
                </label>
                <div class="relative">
                  <input
                    v-model="pwForm.newPassword"
                    :type="showNewPw ? 'text' : 'password'"
                    required
                    placeholder="Tối thiểu 8 ký tự"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-10 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="button"
                    class="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Hiện/Ẩn mật khẩu"
                    @click="showNewPw = !showNewPw"
                  >
                    <font-awesome-icon :icon="showNewPw ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'" class="text-xs" />
                  </button>
                </div>
                <p class="mt-1 text-[10px] text-slate-500">Mật khẩu mới phải có ít nhất 8 ký tự và khác mật khẩu hiện tại.</p>
              </div>

              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Xác nhận mật khẩu mới <span class="text-rose-500">*</span>
                </label>
                <div class="relative">
                  <input
                    v-model="pwForm.confirmPassword"
                    :type="showConfirmPw ? 'text' : 'password'"
                    required
                    placeholder="Nhập lại mật khẩu mới"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-10 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="button"
                    class="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Hiện/Ẩn mật khẩu"
                    @click="showConfirmPw = !showConfirmPw"
                  >
                    <font-awesome-icon :icon="showConfirmPw ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye'" class="text-xs" />
                  </button>
                </div>
              </div>

              <div class="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  class="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  @click="resetPwForm"
                >
                  Xóa trắng
                </button>

                <button
                  type="submit"
                  class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#BEEA4E] shadow-md border border-slate-900/10 transition cursor-pointer disabled:opacity-50"
                  :disabled="pwSaving"
                >
                  <font-awesome-icon icon="fa-solid fa-key" class="text-xs" />
                  <span>{{ pwSaving ? 'Đang đổi mật khẩu...' : 'Cập nhật mật khẩu' }}</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
