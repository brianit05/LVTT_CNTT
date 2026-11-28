<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { getPriceForTime, formatVND } from '../services/pricing'
import { getSocket, initializeSocket } from '../services/notificationSocket'
import UserProfileModal from '../components/UserProfileModal.vue'
import VenueMapCard from '../components/venue/VenueMapCard.vue'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const auth = useAuthStore()
const toastStore = useToastStore()

const showProfileModal = ref(false)
const activeProfileUserId = ref(null)

function openUser(userOrId) {
  const uid = userOrId?._id || userOrId?.id || (typeof userOrId === 'string' ? userOrId : null)
  if (!uid) return
  activeProfileUserId.value = uid
  showProfileModal.value = true
}

const venue = ref(null)
const courts = ref([])
const selectedCourtId = ref('')
const bookingCount = ref(1)
const showCourtPicker = ref(false)
const selectedDate = ref(new Date().toISOString().slice(0, 10))
const bookedRanges = ref([])
const loading = ref(true)
const loadingAvailability = ref(false)
const submitting = ref(false)
const errorMsg = ref('')
const successMsg = ref('')
const ratings = ref([])
const loadingRatings = ref(false)
const showRatingModal = ref(false)
const ratingForm = ref({ score: 5, comment: '' })
const submittingRating = ref(false)

// Payment & Deposit state
const selectedPaymentMethod = ref('vnpay') // 'vnpay' | 'cash'
const depositRate = ref(0.3) // 0.3 (30%) | 0.5 (50%) | 1.0 (100%)
const replyDrafts = ref({})
const replyingRatingId = ref(null)

async function submitOwnerReply(rating) {
  const draft = String(replyDrafts.value[rating._id] || '').trim()
  if (!draft) {
    toastStore.show('Vui lòng nhập nội dung phản hồi cho khách hàng.', 'warning', 3500)
    return
  }
  replyingRatingId.value = rating._id
  try {
    const { data } = await api.patch(`/ratings/${rating._id}/reply`, { reply: draft })
    rating.owner_reply = data?.data?.rating?.owner_reply || draft
    rating.owner_replied_at = data?.data?.rating?.owner_replied_at || new Date().toISOString()
    replyDrafts.value[rating._id] = ''
    toastStore.show('Đã gửi phản hồi của Chủ sân thành công!', 'success', 4000)
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể gửi phản hồi.', 'error', 4500)
  } finally {
    replyingRatingId.value = null
  }
}

const HOURS = computed(() => {
  const openH = Number(String(venue.value?.open_time || '06:00').split(':')[0]) || 6
  let closeH = Number(String(venue.value?.close_time || '23:00').split(':')[0]) || 24
  if (closeH <= openH) closeH = 24
  return Array.from({ length: closeH - openH }, (_, i) => i + openH)
})

const orderedCourts = computed(() => {
  const list = [...courts.value]
  return list.sort((a, b) => {
    const aNum = Number(String(a.name).match(/\d+/)?.[0] || 0)
    const bNum = Number(String(b.name).match(/\d+/)?.[0] || 0)
    return aNum - bNum || String(a.name).localeCompare(String(b.name))
  })
})
const selectedCourt = computed(() => courts.value.find((c) => c._id === selectedCourtId.value) || null)
const venueImages = computed(() => venue.value?.images || [])
const courtPickerGroups = computed(() => {
  const rows = []
  for (let i = 0; i < orderedCourts.value.length; i += 4) {
    rows.push({ key: `court-row-${i}`, items: orderedCourts.value.slice(i, i + 4) })
  }
  return rows
})
const isVenueOwner = computed(() => {
  const ownerId = venue.value?.owner_id?._id || venue.value?.owner_id
  const userId = auth.user?._id || auth.user?.id
  return Boolean(ownerId && userId && String(ownerId) === String(userId))
})
const primaryImage = computed(
  () => venueImages.value[0] || 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80'
)

const rangeStart = ref(null)
const rangeEnd = ref(null)
const minDate = new Date().toISOString().slice(0, 10)

const bookingDuration = computed(() =>
  rangeStart.value !== null && rangeEnd.value !== null ? rangeEnd.value - rangeStart.value : 0,
)
const formattedDate = computed(() =>
  new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(new Date(`${selectedDate.value}T00:00:00`)),
)
const hasCompleteSlot = computed(() => bookingDuration.value > 0)

function slotDateTime(hour) {
  return new Date(`${selectedDate.value}T${String(hour).padStart(2, '0')}:00:00`)
}

function isPast(hour) {
  return slotDateTime(hour).getTime() < Date.now()
}

function isBooked(hour) {
  const slotStart = slotDateTime(hour).getTime()
  const slotEnd = slotStart + 60 * 60 * 1000
  return bookedRanges.value.some((b) => {
    const bs = new Date(b.start_time).getTime()
    const be = new Date(b.end_time).getTime()
    return slotStart < be && bs < slotEnd
  })
}

function slotState(hour) {
  if (isPast(hour)) return 'past'
  if (isBooked(hour)) return 'booked'
  if (rangeStart.value !== null && rangeEnd.value !== null && hour >= rangeStart.value && hour < rangeEnd.value) {
    return 'selected'
  }
  if (rangeStart.value !== null && rangeEnd.value === null && hour === rangeStart.value) {
    return 'selected'
  }
  return 'free'
}

function rangeIsClear(from, to) {
  for (let h = from; h < to; h += 1) {
    if (isBooked(h) || isPast(h)) return false
  }
  return true
}

function handleSlotClick(hour) {
  errorMsg.value = ''
  if (isPast(hour) || isBooked(hour)) return

  if (rangeStart.value === null) {
    rangeStart.value = hour
    rangeEnd.value = null
    return
  }

  if (rangeEnd.value === null) {
    if (hour === rangeStart.value) {
      rangeStart.value = null
      return
    }
    if (hour > rangeStart.value && rangeIsClear(rangeStart.value, hour + 1)) {
      rangeEnd.value = hour + 1
      return
    }
    rangeStart.value = hour
    rangeEnd.value = null
    return
  }

  rangeStart.value = hour
  rangeEnd.value = null
}

function clearSelection() {
  rangeStart.value = null
  rangeEnd.value = null
}

const selectedCourtRange = computed(() => {
  if (!selectedCourtId.value || !orderedCourts.value.length) return []
  const startIndex = orderedCourts.value.findIndex((court) => court._id === selectedCourtId.value)
  if (startIndex === -1) return []
  const count = Math.max(1, Number(bookingCount.value) || 1)
  return orderedCourts.value.slice(startIndex, Math.min(startIndex + count, orderedCourts.value.length))
})

function getCourtDisplayLabel(court) {
  if (!court) return 'Chưa chọn'
  const match = String(court.name).match(/\d+/)
  const number = match ? match[0] : ''
  return number ? `Sân ${number}` : String(court.name)
}

const selectedCourtRangeLabel = computed(() => {
  const range = selectedCourtRange.value
  if (!range.length) return 'Chưa chọn sân bắt đầu'
  if (range.length === 1) return getCourtDisplayLabel(range[0])
  return `${getCourtDisplayLabel(range[0])} → ${getCourtDisplayLabel(range[range.length - 1])}`
})

const singleCourtTotal = computed(() => {
  if (!selectedCourt.value || rangeStart.value === null || rangeEnd.value === null) return 0
  let total = 0
  for (let h = rangeStart.value; h < rangeEnd.value; h += 1) {
    total += getPriceForTime(selectedCourt.value, slotDateTime(h))
  }
  return total
})

const estimatedTotal = computed(() => {
  if (!selectedCourtRange.value.length || rangeStart.value === null || rangeEnd.value === null) return 0
  const count = Math.max(1, Number(bookingCount.value) || 1)
  if (selectedCourtRange.value.length >= count) {
    let total = 0
    for (const court of selectedCourtRange.value) {
      for (let h = rangeStart.value; h < rangeEnd.value; h += 1) {
        total += getPriceForTime(court, slotDateTime(h))
      }
    }
    return total
  }
  return singleCourtTotal.value * count
})

const depositAmount = computed(() => {
  if (selectedPaymentMethod.value !== 'vnpay') return 0
  return Math.round(estimatedTotal.value * Number(depositRate.value || 0.3))
})

const remainingAmount = computed(() => {
  return Math.max(0, estimatedTotal.value - depositAmount.value)
})

function isCourtInSelectedRange(courtId) {
  return selectedCourtRange.value.some((court) => court._id === courtId)
}

async function fetchVenue() {
  const { data } = await api.get(`/venues/${props.id}`)
  venue.value = data.data.venue
  // Tự động chuyển URL trên address bar sang slug sạch nếu người dùng đang truy cập bằng ID
  if (venue.value?.slug && props.id !== venue.value.slug) {
    router.replace({ name: 'venue-detail', params: { id: venue.value.slug } })
  }
}

async function fetchCourts() {
  const targetId = venue.value?._id || props.id
  const { data } = await api.get(`/venues/${targetId}/courts`)
  courts.value = data.data.courts
  if (courts.value.length && !selectedCourtId.value) {
    selectedCourtId.value = courts.value[0]._id
  }
  if (courts.value.length) {
    bookingCount.value = Math.min(Number(bookingCount.value) || 1, courts.value.length)
  } else {
    bookingCount.value = 1
  }
}

async function fetchAvailability() {
  if (!selectedCourtId.value) return
  loadingAvailability.value = true
  clearSelection()
  try {
    const range = selectedCourtRange.value
    if (range && range.length > 1) {
      // Khi chọn nhiều sân, tải lịch bận của tất cả các sân trong dải để đảm bảo không bị trùng
      const results = await Promise.all(
        range.map((c) => api.get(`/courts/${c._id}/availability`, { params: { date: selectedDate.value } }))
      )
      const mergedSlots = []
      results.forEach((res) => {
        const slots = res.data?.data?.bookedSlots || []
        mergedSlots.push(...slots)
      })
      bookedRanges.value = mergedSlots
    } else {
      const { data } = await api.get(`/courts/${selectedCourtId.value}/availability`, {
        params: { date: selectedDate.value },
      })
      bookedRanges.value = data.data.bookedSlots || []
    }
  } catch (err) {
    bookedRanges.value = []
    errorMsg.value = err.response?.data?.message || 'Không thể tải lịch trống. Vui lòng thử lại.'
  } finally {
    loadingAvailability.value = false
  }
}

async function fetchRatings() {
  loadingRatings.value = true
  try {
    const targetId = venue.value?._id || props.id
    const { data } = await api.get(`/ratings/venue/${targetId}`)
    ratings.value = data.data.ratings || []
  } catch (err) {
    ratings.value = []
  } finally {
    loadingRatings.value = false
  }
}

async function openRatingModal() {
  if (!auth.isAuthenticated) {
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    return
  }
  if (isVenueOwner.value) {
    toastStore.show('Chủ sân không thể tự đánh giá cơ sở sân của chính mình.', 'warning', 5000)
    return
  }

  try {
    const targetId = venue.value?._id || props.id
    const { data } = await api.get(`/ratings/venue/${targetId}/eligibility`)
    if (!data?.data?.canRate) {
      toastStore.show(
        data?.data?.message || 'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi chơi và được chủ sân xác nhận đã chơi & thu tiền.',
        'warning',
        6000
      )
      return
    }

    if (data.data.myRating) {
      ratingForm.value.score = data.data.myRating.score || 5
      ratingForm.value.comment = data.data.myRating.comment || ''
    } else {
      ratingForm.value.score = 5
      ratingForm.value.comment = ''
    }
    showRatingModal.value = true
  } catch (err) {
    const errMsg =
      err.response?.data?.message ||
      'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi chơi và được chủ sân xác nhận đã chơi & thu tiền.'
    toastStore.show(errMsg, 'warning', 6000)
  }
}

function closeRatingModal() {
  showRatingModal.value = false
}

async function submitRating() {
  if (submittingRating.value) return
  submittingRating.value = true
  try {
    const targetId = venue.value?._id || props.id
    await api.post('/ratings', { venue_id: targetId, score: ratingForm.value.score, comment: ratingForm.value.comment })
    await fetchRatings()
    showRatingModal.value = false
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show('Đánh giá của bạn đã được gửi thành công và đang chờ Admin duyệt.', 'warning', 5000)
  } catch (err) {
    const errMsg = err.response?.data?.message || 'Gửi đánh giá thất bại.'
    toastStore.show(errMsg, 'error', 5000)
  } finally {
    submittingRating.value = false
  }
}

async function handleBooking() {
  errorMsg.value = ''
  successMsg.value = ''

  if (!auth.isAuthenticated) {
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    return
  }
  if (isVenueOwner.value) {
    errorMsg.value = 'Chủ sân không thể đặt sân thuộc cơ sở của chính mình.'
    return
  }
  if (rangeStart.value === null || rangeEnd.value === null) {
    errorMsg.value = 'Vui lòng chọn khung giờ muốn đặt (bấm giờ bắt đầu, rồi bấm giờ kết thúc).'
    return
  }

  submitting.value = true
  try {
    const payload = {
      court_id: selectedCourtId.value,
      count: Number(bookingCount.value) || 1,
      start_time: slotDateTime(rangeStart.value).toISOString(),
      end_time: slotDateTime(rangeEnd.value).toISOString(),
      payment_method: selectedPaymentMethod.value,
      deposit_rate: selectedPaymentMethod.value === 'vnpay' ? Number(depositRate.value || 0.3) : 0,
    }

    const { data } = await api.post('/bookings', payload)

    // Nếu chọn thanh toán cọc VNPay
    if (selectedPaymentMethod.value === 'vnpay') {
      const b = data.data?.booking
      toastStore.show('Đang chuyển hướng sang cổng thanh toán VNPAY-QR...', 'success', 3000)
      router.push({
        name: 'vnpay-checkout',
        query: {
          booking_id: b?._id,
          amount: b?.total_deposit_amount || b?.deposit_amount || depositAmount.value,
          orderInfo: `Coc tien san PlayNEX - Don #${b?._id ? b._id.slice(-6).toUpperCase() : ''}`,
          txnRef: b?.txnRef || `${b?._id}_${Date.now()}`,
          paymentUrl: b?.paymentUrl || '',
        },
      })
      return
    }

    successMsg.value = 'Đặt sân thành công! Đơn của bạn đang chờ chủ sân xác nhận.'
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show('Đặt sân thành công! Đơn đặt sân của bạn đang ở trạng thái chờ chủ sân xác nhận.', 'success', 5000)
    rangeStart.value = null
    rangeEnd.value = null
    await fetchAvailability()
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Đặt sân thất bại. Khung giờ có thể vừa được người khác đặt.'
    await fetchAvailability()
  } finally {
    submitting.value = false
  }
}

async function loadAllData() {
  loading.value = true
  errorMsg.value = ''
  try {
    await fetchVenue()
    await Promise.all([fetchCourts(), fetchRatings()])
    await fetchAvailability()
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Không tải được thông tin sân.'
  } finally {
    loading.value = false
  }
}

function handleSlotReleased(payload) {
  if (!payload || !venue.value) return
  if (String(payload.venue_id) === String(venue.value._id)) {
    fetchAvailability()
  }
}

onMounted(() => {
  loadAllData()
  const sock = getSocket() || (auth.user ? initializeSocket(auth.user) : null)
  if (sock) {
    sock.on('slot_released', handleSlotReleased)
  }
})

onUnmounted(() => {
  const sock = getSocket()
  if (sock) {
    sock.off('slot_released', handleSlotReleased)
  }
})

watch(
  () => props.id,
  (newId) => {
    if (newId && venue.value && venue.value.slug !== newId && venue.value._id !== newId) {
      loadAllData()
    }
  },
)

watch([selectedCourtId, selectedDate, bookingCount], fetchAvailability)
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950">
    
    <!-- Loading State -->
    <div v-if="loading" class="py-24 text-center">
      <div class="inline-block h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#76933d]"></div>
      <p class="mt-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">Đang tải thông tin sân...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="!venue" class="mx-auto max-w-3xl px-4 py-20 text-center">
      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 border border-rose-200 mb-4">
        <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-2xl" />
      </div>
      <h2 class="font-display text-2xl font-extrabold uppercase text-slate-900">Không tìm thấy sân</h2>
      <p class="mt-2 text-sm text-slate-600">{{ errorMsg || 'Sân thể thao này không tồn tại hoặc chưa được quản trị viên duyệt.' }}</p>
      <RouterLink
        to="/search"
        class="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm border border-slate-900/10 transition"
      >
        <font-awesome-icon icon="fa-solid fa-arrow-left" />
        <span>Quay lại tìm kiếm</span>
      </RouterLink>
    </div>

    <!-- Main Venue Detail Content -->
    <div v-else class="pb-20">
      
      <!-- Top Breadcrumb & Back Navigation -->
      <div class="border-b border-slate-200 bg-white">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <RouterLink
            to="/search"
            class="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-slate-950 transition"
          >
            <font-awesome-icon icon="fa-solid fa-arrow-left" class="text-[10px]" />
            <span>Quay lại danh sách sân</span>
          </RouterLink>

          <div class="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span>Tìm sân</span>
            <span>/</span>
            <span>{{ venue.province || 'Toàn quốc' }}</span>
            <span>/</span>
            <span class="font-bold text-slate-900 truncate max-w-[200px] sm:max-w-xs">{{ venue.name }}</span>
          </div>
        </div>
      </div>

      <!-- Hero Summary Banner (Light + Soft Neon Ambient) -->
      <section class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-8 pb-10 px-4 sm:px-6 lg:px-8">
        <!-- Ambient Glow -->
        <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"></div>

        <div class="mx-auto max-w-7xl relative">
          
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            <!-- Left Info Block -->
            <div class="lg:col-span-7 space-y-4">
              
              <!-- Badges Row -->
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center gap-1.5 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
                  <font-awesome-icon icon="fa-solid fa-shield-halved" class="text-[10px]" />
                  <span>Cơ sở đối tác PlayNEX</span>
                </span>

                <span
                  v-for="sport in (venue.sports || [])"
                  :key="sport"
                  class="rounded-full bg-slate-900 text-white px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-sm"
                >
                  {{ sport }}
                </span>

                <span v-if="venue.province" class="rounded-full bg-white border border-slate-300 text-slate-700 px-3 py-1 text-xs font-bold shadow-sm">
                  <font-awesome-icon icon="fa-solid fa-location-dot" class="text-rose-500 mr-1" />
                  {{ venue.province }}
                </span>
              </div>

              <!-- Venue Main Headline -->
              <h1 class="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-tight text-slate-900 leading-tight">
                {{ venue.name }}
              </h1>

              <!-- Location Address -->
              <p class="text-xs sm:text-sm text-slate-600 font-medium flex items-start gap-2">
                <font-awesome-icon icon="fa-solid fa-location-dot" class="text-rose-500 text-sm mt-0.5 shrink-0" />
                <span>{{ venue.detailed_address || venue.province || 'Địa chỉ đang cập nhật' }}</span>
              </p>

              <!-- Quick Highlights Grid -->
              <div class="grid grid-cols-3 gap-3 pt-2 max-w-lg">
                <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-center">
                  <span class="text-[10px] uppercase font-bold text-slate-500 block">Đánh giá</span>
                  <div class="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-slate-900">
                    <font-awesome-icon icon="fa-solid fa-star" class="text-amber-500 text-xs" />
                    <span>{{ venue.rating?.toFixed(1) || '5.0' }}</span>
                  </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-center">
                  <span class="text-[10px] uppercase font-bold text-slate-500 block">Giá từ</span>
                  <div class="mt-0.5 text-base font-extrabold text-emerald-700 font-display">
                    {{ formatVND(venue.price_per_hour || 0) }}
                  </div>
                </div>

                <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm text-center">
                  <span class="text-[10px] uppercase font-bold text-slate-500 block">Quy mô</span>
                  <div class="mt-0.5 text-base font-extrabold text-blue-700">
                    {{ venue.court_count || courts.length || 1 }} Sân
                  </div>
                </div>
              </div>

            </div>

            <!-- Right Gallery Showcase -->
            <div class="lg:col-span-5 space-y-3">
              <div class="relative aspect-video w-full overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-slate-100 shadow-lg">
                <img
                  :src="primaryImage"
                  :alt="venue.name"
                  class="h-full w-full object-cover"
                />
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"></div>
                
                <div class="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                  <span class="text-xs font-bold uppercase tracking-wider bg-slate-950/80 px-2.5 py-1 rounded-full backdrop-blur">
                    {{ courts.length }} sân sẵn sàng
                  </span>
                  <span class="text-xs font-bold text-[#BEEA4E]">
                    {{ venue.sports?.[0] || 'Thể thao' }}
                  </span>
                </div>
              </div>

              <!-- Thumbnails -->
              <div v-if="venueImages.length > 1" class="flex gap-2 overflow-x-auto pb-1">
                <img
                  v-for="(img, idx) in venueImages"
                  :key="`${img}-${idx}`"
                  :src="img"
                  :alt="`${venue.name} ảnh ${idx + 1}`"
                  class="h-16 w-24 shrink-0 rounded-xl border border-slate-200 object-cover shadow-sm hover:border-[#BEEA4E] transition"
                />
              </div>
            </div>

          </div>

        </div>
      </section>

      <!-- Main Content Grid (Details on Left + Booking Sticky Panel on Right) -->
      <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          <!-- LEFT COLUMN: Venue Info & Reviews -->
          <div class="lg:col-span-7 space-y-6">
            
            <!-- Description & Facilities Card -->
            <section class="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm">
              <div class="flex items-center gap-2 pb-3 border-b border-slate-100">
                <font-awesome-icon icon="fa-solid fa-circle-info" class="text-slate-900 text-sm" />
                <h2 class="font-display text-lg font-extrabold uppercase text-slate-900">
                  Thông tin &amp; Giới thiệu sân
                </h2>
              </div>

              <p class="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                {{ venue.description || 'Không gian thể thao chất lượng cao, trang bị mặt sân đạt chuẩn thi đấu, hệ thống chiếu sáng LED hiện đại, thoáng mát và tiện nghi đầy đủ cho các trận đấu luyện tập cũng như giao hữu.' }}
              </p>

              <!-- Amenities / Facilities -->
              <div class="mt-6 pt-5 border-t border-slate-100">
                <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-3">
                  Tiện ích &amp; Dịch vụ tại cơ sở
                </h3>

                <div v-if="venue.amenities?.length" class="flex flex-wrap gap-2">
                  <span
                    v-for="(amenity, index) in venue.amenities"
                    :key="`${amenity}-${index}`"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-[#F3FCE0] border border-slate-900/10 px-3 py-1.5 text-xs font-bold text-slate-900"
                  >
                    <font-awesome-icon icon="fa-solid fa-check" class="text-emerald-700 text-[10px]" />
                    <span>{{ amenity }}</span>
                  </span>
                </div>
                <div v-else class="flex flex-wrap gap-2">
                  <span class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-wifi" class="text-xs" />
                    <span>Wifi miễn phí</span>
                  </span>
                  <span class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-square-parking" class="text-xs" />
                    <span>Bãi đỗ xe</span>
                  </span>
                  <span class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-bottle-water" class="text-xs" />
                    <span>Nước uống giải khát</span>
                  </span>
                  <span class="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-shower" class="text-xs" />
                    <span>Phòng thay đồ &amp; Tắm</span>
                  </span>
                </div>
              </div>
            </section>

            <!-- Interactive OpenStreetMap & Haversine Distance Card -->
            <VenueMapCard :venue="venue" />

            <!-- Quick Updates / Promotions (if any) -->
            <section v-if="venue.quick_updates?.length" class="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm">
              <div class="flex items-center gap-2 pb-3 border-b border-emerald-200/60">
                <font-awesome-icon icon="fa-solid fa-tag" class="text-emerald-800 text-sm" />
                <h2 class="font-display text-base font-extrabold uppercase text-emerald-900">
                  Chương trình ưu đãi &amp; Tin nhanh
                </h2>
              </div>
              <ul class="mt-3 space-y-2">
                <li
                  v-for="(item, index) in venue.quick_updates"
                  :key="index"
                  class="flex items-start gap-2 text-xs sm:text-sm font-semibold text-emerald-950"
                >
                  <font-awesome-icon icon="fa-solid fa-fire" class="text-amber-600 mt-0.5 text-xs shrink-0" />
                  <span>{{ item }}</span>
                </li>
              </ul>
            </section>

            <!-- Verified Ratings & Reviews Card -->
            <section class="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm">
              <div class="flex items-center justify-between pb-4 border-b border-slate-100 flex-wrap gap-3">
                <div class="flex items-center gap-2">
                  <font-awesome-icon icon="fa-solid fa-comments" class="text-slate-900 text-sm" />
                  <h2 class="font-display text-lg font-extrabold uppercase text-slate-900">
                    Đánh giá từ người chơi ({{ ratings.length }})
                  </h2>
                </div>

                <div class="flex items-center gap-2">
                  <!-- Authenticated non-owner user can review directly without prior booking -->
                  <button
                    v-if="auth.isAuthenticated && !isVenueOwner"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-3.5 py-1.5 text-xs font-extrabold uppercase text-slate-950 shadow-sm border border-slate-900/10 transition cursor-pointer"
                    @click="openRatingModal"
                  >
                    <font-awesome-icon icon="fa-solid fa-star" class="text-[10px]" />
                    <span>Viết đánh giá</span>
                  </button>

                  <!-- Guest prompt to login -->
                  <button
                    v-else-if="!auth.isAuthenticated"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition cursor-pointer"
                    @click="openRatingModal"
                  >
                    <font-awesome-icon icon="fa-solid fa-right-to-bracket" class="text-[10px]" />
                    <span>Đăng nhập để đánh giá</span>
                  </button>
                </div>
              </div>

              <!-- Ratings List -->
              <div v-if="loadingRatings" class="py-8 text-center text-xs text-slate-400 font-bold">
                Đang tải danh sách đánh giá...
              </div>

              <div v-else-if="ratings.length" class="mt-4 space-y-3">
                <div
                  v-for="r in ratings"
                  :key="r._id"
                  class="rounded-2xl border border-slate-100 bg-slate-50/60 p-4 transition"
                >
                  <div class="flex items-center justify-between">
                    <!-- Avatar tròn bên trái + Tên bên phải (Bấm vào xem thông tin người dùng) -->
                    <button
                      type="button"
                      class="flex items-center gap-2.5 text-left cursor-pointer hover:opacity-80 transition group"
                      @click="openUser(r.user_id)"
                    >
                      <div class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-xs font-extrabold uppercase text-slate-950 overflow-hidden shadow-xs">
                        <img v-if="r.user_id?.avatar" :src="r.user_id.avatar" alt="Avatar" class="h-full w-full object-cover" />
                        <template v-else>{{ (r.user_id?.name || 'U').charAt(0).toUpperCase() }}</template>
                      </div>
                      <span class="text-xs font-extrabold text-slate-900 group-hover:text-emerald-800 transition">{{ r.user_id?.name || 'Thành viên PlayNEX' }}</span>
                    </button>

                    <div class="inline-flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      <font-awesome-icon icon="fa-solid fa-star" class="text-[10px]" />
                      <span>{{ r.score }} / 5</span>
                    </div>
                  </div>


                  <p v-if="r.comment" class="mt-2 text-xs sm:text-sm text-slate-700 font-medium">
                    {{ r.comment }}
                  </p>

                  <div class="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between">
                    <span>{{ new Date(r.createdAt).toLocaleString('vi-VN') }}</span>
                  </div>

                  <!-- Phản hồi chính thức từ Chủ sân -->
                  <div
                    v-if="r.owner_reply"
                    class="mt-3 rounded-xl border-l-4 border-[#96c421] bg-white p-3 shadow-2xs"
                  >
                    <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold text-emerald-800">
                      <span>Phản hồi từ Chủ cơ sở sân</span>
                      <span v-if="r.owner_replied_at" class="text-[10px] font-medium text-slate-400">
                        {{ new Date(r.owner_replied_at).toLocaleDateString('vi-VN') }}
                      </span>
                    </div>
                    <p class="mt-1 text-xs text-slate-700 font-medium leading-relaxed">
                      {{ r.owner_reply }}
                    </p>
                  </div>

                  <!-- Form dành riêng cho Chủ sân sở hữu cơ sở này để trả lời đánh giá -->
                  <div v-else-if="isVenueOwner" class="mt-3 pt-2.5 border-t border-slate-200/70 flex gap-2">
                    <input
                      v-model="replyDrafts[r._id]"
                      type="text"
                      placeholder="Nhập phản hồi công khai của Chủ sân tới khách hàng..."
                      class="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:outline-none"
                    />
                    <button
                      type="button"
                      class="rounded-xl bg-slate-950 hover:bg-[#BEEA4E] text-[#BEEA4E] hover:text-slate-950 px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer shrink-0"
                      :disabled="replyingRatingId === r._id"
                      @click="submitOwnerReply(r)"
                    >
                      {{ replyingRatingId === r._id ? 'Đang gửi...' : 'Phản hồi' }}
                    </button>
                  </div>
                </div>
              </div>

              <div v-else class="py-8 text-center text-xs text-slate-500 font-medium">
                Chưa có đánh giá nào cho sân này. Hãy là người đầu tiên trải nghiệm và chia sẻ nhận xét!
              </div>
            </section>

          </div>

          <!-- RIGHT COLUMN: Sticky Interactive Booking Panel -->
          <div class="lg:col-span-5">
            <aside class="sticky top-20 rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/80 relative overflow-hidden">
              
              <!-- Neon Top Accent Bar -->
              <div class="absolute inset-x-0 top-0 h-2 bg-[#BEEA4E]"></div>

              <!-- Header -->
              <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                    Đặt sân trực tuyến
                  </h3>
                  <p class="text-[11px] font-medium text-slate-500">Giữ chỗ tức thì theo thời gian thực</p>
                </div>
                <span class="rounded-full bg-[#F3FCE0] border border-slate-900/10 px-2.5 py-1 text-[11px] font-extrabold text-slate-900">
                  {{ courts.length }} sân khả dụng
                </span>
              </div>

              <!-- Step 1: Court Selection & Count -->
              <div class="mt-5 space-y-4">
                <div v-if="courts.length" class="grid grid-cols-2 gap-3">
                  <!-- Booking Count -->
                  <div>
                    <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                      Số lượng sân
                    </label>
                    <select
                      v-model.number="bookingCount"
                      class="w-full rounded-xl border border-slate-300 bg-slate-50/80 px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                    >
                      <option v-for="n in Math.max(1, courts.length)" :key="n" :value="n">
                        {{ n }} sân
                      </option>
                    </select>
                  </div>

                  <!-- Starting Court Selector -->
                  <div>
                    <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                      Sân bắt đầu
                    </label>
                    <select
                      v-model="selectedCourtId"
                      class="w-full rounded-xl border border-slate-300 bg-slate-50/80 px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                    >
                      <option v-for="court in orderedCourts" :key="court._id" :value="court._id">
                        {{ getCourtDisplayLabel(court) }}
                      </option>
                    </select>
                  </div>
                </div>

                <p v-if="courts.length" class="text-[11px] font-bold text-emerald-800 bg-[#F3FCE0]/70 p-2 rounded-xl border border-slate-900/10">
                  Đã chọn: <strong>{{ selectedCourtRangeLabel }}</strong>
                </p>

                <!-- Step 2: Date Selector -->
                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Chọn ngày chơi
                  </label>
                  <input
                    v-model="selectedDate"
                    :min="minDate"
                    type="date"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50/80 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition cursor-pointer"
                  />
                  <p class="mt-1 text-[11px] font-medium text-slate-500 capitalize">
                    {{ formattedDate }}
                  </p>
                </div>

                <!-- Step 3: Time Slot Grid -->
                <div>
                  <div class="flex items-center justify-between mb-1.5">
                    <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                      Chọn khung giờ
                    </label>
                    <button
                      v-if="rangeStart !== null"
                      type="button"
                      class="text-[10px] font-extrabold uppercase text-rose-600 hover:underline cursor-pointer"
                      @click="clearSelection"
                    >
                      Xóa chọn
                    </button>
                  </div>

                  <p class="text-[11px] text-slate-500 mb-2.5">
                    Bấm giờ bắt đầu, sau đó bấm giờ kết thúc (tối thiểu 1h).
                  </p>

                  <!-- Hours Matrix -->
                  <div class="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-56 overflow-y-auto p-1 bg-slate-50 rounded-2xl border border-slate-200">
                    <button
                      v-for="hour in HOURS"
                      :key="hour"
                      type="button"
                      class="py-2 text-[11px] font-extrabold rounded-xl transition border text-center cursor-pointer"
                      :class="{
                        'bg-white border-slate-200 text-slate-800 hover:border-[#BEEA4E] hover:bg-[#F3FCE0] shadow-sm': slotState(hour) === 'free',
                        'bg-[#BEEA4E] text-slate-950 font-black border-slate-900 shadow-md ring-2 ring-[#BEEA4E]/50': slotState(hour) === 'selected',
                        'bg-slate-200 border-slate-200 text-slate-400 cursor-not-allowed line-through': slotState(hour) === 'booked',
                        'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed': slotState(hour) === 'past',
                      }"
                      :disabled="slotState(hour) === 'booked' || slotState(hour) === 'past'"
                      @click="handleSlotClick(hour)"
                    >
                      {{ String(hour).padStart(2, '0') }}:00
                    </button>
                  </div>

                  <!-- Slot Legend -->
                  <div class="mt-2.5 flex flex-wrap items-center gap-3 text-[10px] font-bold text-slate-500">
                    <span class="flex items-center gap-1">
                      <span class="h-2.5 w-2.5 rounded-sm bg-white border border-slate-300"></span>
                      <span>Còn trống</span>
                    </span>
                    <span class="flex items-center gap-1">
                      <span class="h-2.5 w-2.5 rounded-sm bg-[#BEEA4E] border border-slate-900"></span>
                      <span>Đang chọn</span>
                    </span>
                    <span class="flex items-center gap-1">
                      <span class="h-2.5 w-2.5 rounded-sm bg-slate-200"></span>
                      <span>Đã đặt / Đã qua</span>
                    </span>
                  </div>
                </div>

                <!-- Payment Method & Deposit Selection -->
                <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-extrabold uppercase text-slate-800">Hình thức thanh toán:</span>
                    <span class="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">VNPay Sandbox</span>
                  </div>

                  <!-- Radio Options -->
                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      :class="[
                        'p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer',
                        selectedPaymentMethod === 'vnpay'
                          ? 'border-emerald-500 bg-emerald-50/50 shadow-sm ring-2 ring-emerald-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      ]"
                      @click="selectedPaymentMethod = 'vnpay'"
                    >
                      <div class="flex items-center justify-between w-full mb-1">
                        <span class="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                          <i class="fa-solid fa-credit-card text-emerald-600"></i> Cọc VNPay
                        </span>
                        <span v-if="selectedPaymentMethod === 'vnpay'" class="h-2 w-2 rounded-full bg-emerald-500"></span>
                      </div>
                      <span class="text-[10px] text-slate-500 font-medium">Giữ chỗ tức thì qua thẻ/QR</span>
                    </button>

                    <button
                      type="button"
                      :class="[
                        'p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer',
                        selectedPaymentMethod === 'cash'
                          ? 'border-slate-900 bg-slate-100 shadow-sm ring-2 ring-slate-900/10'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      ]"
                      @click="selectedPaymentMethod = 'cash'"
                    >
                      <div class="flex items-center justify-between w-full mb-1">
                        <span class="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                          <i class="fa-solid fa-money-bill text-slate-600"></i> Tiền mặt
                        </span>
                        <span v-if="selectedPaymentMethod === 'cash'" class="h-2 w-2 rounded-full bg-slate-900"></span>
                      </div>
                      <span class="text-[10px] text-slate-500 font-medium">Thanh toán 100% tại sân</span>
                    </button>
                  </div>

                  <!-- Deposit Rate Selection (when VNPay is chosen) -->
                  <div v-if="selectedPaymentMethod === 'vnpay'" class="pt-2 border-t border-slate-200 space-y-2">
                    <span class="text-[11px] font-bold text-slate-700 block">Chọn mức cọc trước:</span>
                    <div class="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        :class="[
                          'py-1.5 px-2 rounded-lg text-xs font-bold transition text-center cursor-pointer border',
                          depositRate === 0.3
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        ]"
                        @click="depositRate = 0.3"
                      >
                        Cọc 30%
                      </button>
                      <button
                        type="button"
                        :class="[
                          'py-1.5 px-2 rounded-lg text-xs font-bold transition text-center cursor-pointer border',
                          depositRate === 0.5
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        ]"
                        @click="depositRate = 0.5"
                      >
                        Cọc 50%
                      </button>
                      <button
                        type="button"
                        :class="[
                          'py-1.5 px-2 rounded-lg text-xs font-bold transition text-center cursor-pointer border',
                          depositRate === 1.0
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        ]"
                        @click="depositRate = 1.0"
                      >
                        Cọc 100%
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Price & Summary Row -->
                <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div class="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Khung giờ:</span>
                    <span v-if="hasCompleteSlot" class="font-extrabold text-slate-900 font-mono">
                      {{ String(rangeStart).padStart(2, '0') }}:00 → {{ String(rangeEnd).padStart(2, '0') }}:00 ({{ bookingDuration }}h)
                    </span>
                    <span v-else class="text-slate-400">Chưa chọn đủ</span>
                  </div>

                  <div class="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Số lượng sân:</span>
                    <span class="font-bold text-slate-900">{{ bookingCount }} sân ({{ selectedCourtRangeLabel }})</span>
                  </div>

                  <div v-if="bookingCount > 1" class="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Đơn giá 1 sân ({{ bookingDuration }}h):</span>
                    <span class="font-bold text-slate-700">{{ formatVND(singleCourtTotal) }} / sân</span>
                  </div>

                  <div class="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <div>
                      <span class="text-xs font-extrabold uppercase text-slate-700 block">Tổng tiền sân:</span>
                      <span v-if="hasCompleteSlot && bookingCount > 1" class="text-[10px] text-slate-500 font-medium">
                        ({{ bookingCount }} sân × {{ formatVND(singleCourtTotal) }})
                      </span>
                    </div>
                    <strong class="font-display text-base font-black text-slate-900">
                      {{ formatVND(estimatedTotal) }}
                    </strong>
                  </div>

                  <!-- VNPay Deposit Breakdown -->
                  <div v-if="selectedPaymentMethod === 'vnpay' && hasCompleteSlot" class="pt-2 border-t border-slate-200 space-y-1.5 bg-emerald-500/5 -mx-4 px-4 py-2 rounded-xl">
                    <div class="flex items-center justify-between text-xs">
                      <span class="font-bold text-emerald-800">Cọc online VNPay ({{ Math.round(depositRate * 100) }}%):</span>
                      <span class="font-extrabold text-sm text-emerald-700">{{ formatVND(depositAmount) }}</span>
                    </div>
                    <div v-if="remainingAmount > 0" class="flex items-center justify-between text-[11px] text-slate-600">
                      <span>Còn lại thanh toán tại sân:</span>
                      <span class="font-bold text-slate-800">{{ formatVND(remainingAmount) }}</span>
                    </div>
                  </div>
                </div>

                <!-- Feedback Notifications -->
                <div v-if="errorMsg" class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800 flex items-center gap-2">
                  <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-rose-600" />
                  <span>{{ errorMsg }}</span>
                </div>

                <div v-if="successMsg" class="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800 flex items-center gap-2">
                  <font-awesome-icon icon="fa-solid fa-check" class="text-emerald-600" />
                  <span>{{ successMsg }}</span>
                </div>

                <!-- Submit Button -->
                <button
                  type="button"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 px-5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  :disabled="submitting || !courts.length || isVenueOwner"
                  @click="handleBooking"
                >
                  <span v-if="submitting">Đang xử lý đặt sân...</span>
                  <span v-else-if="isVenueOwner">Bạn là chủ của cơ sở này</span>
                  <span v-else-if="!auth.isAuthenticated">Đăng nhập để đặt sân ngay →</span>
                  <span v-else-if="selectedPaymentMethod === 'vnpay' && hasCompleteSlot">
                    Thanh toán cọc {{ formatVND(depositAmount) }} qua VNPay →
                  </span>
                  <span v-else>Xác nhận đặt sân ngay →</span>
                </button>

                <p v-if="!hasCompleteSlot && !isVenueOwner" class="text-center text-[11px] text-slate-400 font-medium">
                  Vui lòng chọn khung giờ trống ở bảng trên để hoàn tất đặt sân.
                </p>

              </div>
            </aside>
          </div>

        </div>
      </main>

    </div>

    <!-- Rating Modal -->
    <Teleport to="body">
      <div v-if="showRatingModal" class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4" @click.self="closeRatingModal">
        <div class="w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden">
          
          <!-- Fixed Modal Header -->
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
            <div class="flex items-center gap-2">
              <div class="h-8 w-8 rounded-xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 flex items-center justify-center">
                <font-awesome-icon icon="fa-solid fa-star" class="text-xs text-amber-500" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                Đánh giá cơ sở sân
              </h3>
            </div>
            <button type="button" class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition" @click="closeRatingModal">
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <!-- Scrollable Modal Body -->
          <div class="overflow-y-auto flex-1 p-6 space-y-4">
            <p class="text-xs text-slate-600 font-medium leading-relaxed">
              Chia sẻ trải nghiệm thực tế của bạn tại <strong>{{ venue?.name }}</strong> để giúp cộng đồng người chơi thể thao có thêm thông tin tham khảo.
            </p>

            <!-- Star rating selector with labels -->
            <div>
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
                Mức độ hài lòng của bạn
              </label>
              <div class="flex items-center gap-1.5">
                <button
                  v-for="star in 5"
                  :key="star"
                  type="button"
                  class="p-1.5 text-2xl transition cursor-pointer hover:scale-110"
                  :class="star <= ratingForm.score ? 'text-amber-500' : 'text-slate-200 hover:text-amber-300'"
                  @click="ratingForm.score = star"
                >
                  <font-awesome-icon icon="fa-solid fa-star" />
                </button>
                <span class="text-xs font-bold text-slate-800 ml-2 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  {{ ratingForm.score === 5 ? '5 sao - Rất tuyệt vời' : ratingForm.score === 4 ? '4 sao - Hài lòng / Tốt' : ratingForm.score === 3 ? '3 sao - Bình thường' : ratingForm.score === 2 ? '2 sao - Chưa hài lòng' : '1 sao - Rất tệ' }}
                </span>
              </div>
            </div>

            <!-- Comment textarea -->
            <div>
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                Nhận xét chi tiết (tùy chọn)
              </label>
              <textarea
                v-model="ratingForm.comment"
                rows="3"
                class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                placeholder="Mặt sân chất lượng ra sao? Hệ thống chiếu sáng, dịch vụ và nhân viên thế nào?..."
              ></textarea>
            </div>
          </div>

          <!-- Fixed Modal Footer -->
          <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              :disabled="submittingRating"
              @click="closeRatingModal"
            >
              Hủy
            </button>
            <button
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              :disabled="submittingRating"
              @click="submitRating"
            >
              {{ submittingRating ? 'Đang gửi...' : 'Gửi đánh giá' }}
            </button>
          </div>

        </div>
      </div>
    </Teleport>

    <!-- Modal xem thông tin người dùng / người đánh giá -->
    <UserProfileModal
      v-model="showProfileModal"
      :user-id="activeProfileUserId"
    />

  </div>
</template>



