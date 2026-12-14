<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { getPriceForTime, formatVND, formatShortVND } from '../services/pricing'
import { getSocket, initializeSocket } from '../services/notificationSocket'
import { redirectToRealVNPayGateway } from '../utils/vnpayRedirect'
import UserProfileModal from '../components/UserProfileModal.vue'
import VenueMapCard from '../components/venue/VenueMapCard.vue'
import StandaloneEquipmentRentalModal from '../components/venue/StandaloneEquipmentRentalModal.vue'

const props = defineProps({ id: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toastStore = useToastStore()

const formatDateGmt7 = (dateObj) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(dateObj)

const todayGmt7 = formatDateGmt7(new Date())
const tomorrowGmt7 = formatDateGmt7(new Date(Date.now() + 86400000))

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
const selectedCourtIds = ref([])
const multiCourtMode = ref(false)
const activeImageIndex = ref(0)
const isLightboxOpen = ref(false)

const queryDateParam = String(route.query?.date || '').trim()
const initialSelectedDate =
  /^\d{4}-\d{2}-\d{2}$/.test(queryDateParam) && queryDateParam >= todayGmt7
    ? queryDateParam
    : todayGmt7
const selectedDate = ref(initialSelectedDate)
const minDate = todayGmt7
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

// Payment, Deposit, Equipment Rental & Post-Booking Matchmaking state
const selectedPaymentMethod = ref('vnpay') // 'vnpay' | 'cash'
const depositRate = ref(0.3) // 0.3 | 0.5 | 1.0
const bookingNote = ref('')
const availableEquipment = ref([])
const loadingEquipment = ref(false)
const selectedEquipmentQty = ref({})
const selectedEquipmentSize = ref({})
const showStandaloneRentalModal = ref(false)
const lastBookedInfo = ref(null)

const replyDrafts = ref({})
const replyingRatingId = ref(null)

const sportLabels = {
  badminton: 'Cầu lông',
  football: 'Bóng đá',
  pickleball: 'Pickleball',
  tennis: 'Tennis',
  volleyball: 'Bóng chuyền',
  basketball: 'Bóng rổ',
  other: 'Đa năng',
}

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
    toastStore.show('Đã đăng phản hồi của Chủ sân.', 'success', 4000)
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể gửi phản hồi.', 'error', 4500)
  } finally {
    replyingRatingId.value = null
  }
}

const HOURS = computed(() => {
  const openH = Number(String(venue.value?.open_time || '06:00').split(':')[0]) || 6
  let closeH = Number(String(venue.value?.close_time || '22:00').split(':')[0]) || 22
  if (closeH <= openH) closeH = 22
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

const selectedCourts = computed(() =>
  orderedCourts.value.filter((c) => selectedCourtIds.value.includes(c._id))
)

const primaryCourt = computed(() => selectedCourts.value[0] || orderedCourts.value[0] || null)

const DEFAULT_VENUE_IMAGE =
  'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1400&q=85'

const venueImages = computed(() => {
  const list = (venue.value?.images || []).filter(Boolean)
  return list.length ? list : [DEFAULT_VENUE_IMAGE]
})

const activeHeroImage = computed(
  () => venueImages.value[activeImageIndex.value] || venueImages.value[0]
)

const secondaryImages = computed(() => {
  if (venueImages.value.length <= 1) return []
  return venueImages.value
    .map((url, idx) => ({ url, idx }))
    .filter((item) => item.idx !== activeImageIndex.value)
    .slice(0, 2)
})

function openLightbox(idx = activeImageIndex.value) {
  activeImageIndex.value = idx
  isLightboxOpen.value = true
}

function onGalleryImageError(event) {
  if (event?.target && event.target.src !== DEFAULT_VENUE_IMAGE) {
    event.target.src = DEFAULT_VENUE_IMAGE
  }
}

function prevImage() {
  if (venueImages.value.length <= 1) return
  activeImageIndex.value =
    (activeImageIndex.value - 1 + venueImages.value.length) % venueImages.value.length
}

function nextImage() {
  if (venueImages.value.length <= 1) return
  activeImageIndex.value = (activeImageIndex.value + 1) % venueImages.value.length
}

const fullVenueAddress = computed(() =>
  [venue.value?.detailed_address, venue.value?.province].filter(Boolean).join(', ') ||
  'Đang cập nhật địa chỉ'
)

const hasVenueRating = computed(() => Number(venue.value?.rating || 0) > 0)

const isVenueOwner = computed(() => {
  const ownerId = venue.value?.owner_id?._id || venue.value?.owner_id
  const userId = auth.user?._id || auth.user?.id
  return Boolean(ownerId && userId && String(ownerId) === String(userId))
})

const rangeStart = ref(null)
const rangeEnd = ref(null)

const bookingDuration = computed(() =>
  rangeStart.value !== null && rangeEnd.value !== null && rangeEnd.value > rangeStart.value
    ? rangeEnd.value - rangeStart.value
    : 0
)

const formattedDate = computed(() =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${selectedDate.value}T12:00:00+07:00`))
)

const hasCompleteSlot = computed(() => bookingDuration.value > 0 && selectedCourts.value.length > 0)

function slotDateTime(hour) {
  if (hour === 24) {
    const baseMs = new Date(`${selectedDate.value}T00:00:00+07:00`).getTime()
    return new Date(baseMs + 86400000)
  }
  return new Date(`${selectedDate.value}T${String(hour).padStart(2, '0')}:00:00+07:00`)
}

function slotMidPoint(hour) {
  return new Date(`${selectedDate.value}T${String(hour).padStart(2, '0')}:15:00+07:00`)
}

function isPast(hour) {
  return slotDateTime(hour).getTime() <= Date.now()
}

function isBooked(hour) {
  const slotStart = slotDateTime(hour).getTime()
  const slotEnd = slotStart + 3600000
  return bookedRanges.value.some((b) => {
    const bs = new Date(b.start_time).getTime()
    const be = new Date(b.end_time).getTime()
    return slotStart < be && bs < slotEnd
  })
}

function slotState(hour) {
  if (isPast(hour)) return 'past'
  if (isBooked(hour)) return 'booked'
  if (
    rangeStart.value !== null &&
    rangeEnd.value !== null &&
    hour >= rangeStart.value &&
    hour < rangeEnd.value
  ) {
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

  if (rangeStart.value === null || rangeEnd.value === null) {
    rangeStart.value = hour
    rangeEnd.value = hour + 1
    return
  }

  if (rangeStart.value === hour && rangeEnd.value === hour + 1) {
    clearSelection()
    return
  }

  if (hour >= rangeEnd.value && rangeIsClear(rangeStart.value, hour + 1)) {
    rangeEnd.value = hour + 1
    return
  }

  if (hour < rangeStart.value && rangeIsClear(hour, rangeEnd.value)) {
    rangeStart.value = hour
    return
  }

  rangeStart.value = hour
  rangeEnd.value = hour + 1
}

function clearSelection() {
  rangeStart.value = null
  rangeEnd.value = null
}

function handleCourtSelect(courtId) {
  if (!multiCourtMode.value) {
    selectedCourtIds.value = [courtId]
    return
  }
  const idx = selectedCourtIds.value.indexOf(courtId)
  if (idx > -1) {
    if (selectedCourtIds.value.length > 1) {
      selectedCourtIds.value.splice(idx, 1)
    }
  } else {
    selectedCourtIds.value.push(courtId)
  }
}

function toggleMultiCourtMode() {
  multiCourtMode.value = !multiCourtMode.value
  if (!multiCourtMode.value && selectedCourtIds.value.length > 1) {
    selectedCourtIds.value = [selectedCourtIds.value[0]]
  }
}

function getHourCellPrice(hour) {
  const targets = selectedCourts.value.length
    ? selectedCourts.value
    : primaryCourt.value
      ? [primaryCourt.value]
      : []
  if (!targets.length) return venue.value?.price_per_hour || 0
  const mid = slotMidPoint(hour)
  return targets.reduce((sum, c) => sum + getPriceForTime(c, mid), 0)
}

function isPeakHourSlot(hour) {
  const c = primaryCourt.value
  if (!c || !c.pricingRules?.length) return false
  const price = getPriceForTime(c, slotMidPoint(hour))
  return price > Number(c.defaultPricePerHour || 0)
}

const activeVenueEquipment = computed(() =>
  (venue.value?.equipment_catalog || []).filter(
    (item) => item.is_active !== false && Number(item.total_quantity || 0) > 0
  )
)

const displayEquipmentList = computed(() => {
  if (hasCompleteSlot.value && availableEquipment.value.length) {
    return availableEquipment.value
  }
  return activeVenueEquipment.value.map((item) => ({
    ...item,
    reserved_quantity: 0,
    available_quantity: Number(item.total_quantity || 0),
  }))
})

function getEquipmentQty(eqId) {
  return Number(selectedEquipmentQty.value[String(eqId)] || 0)
}

function adjustEquipmentQty(eq, delta) {
  const key = String(eq._id)
  const maxStock = Number(eq.available_quantity ?? eq.total_quantity ?? 0)
  const next = Math.max(0, Math.min(maxStock, getEquipmentQty(key) + delta))
  selectedEquipmentQty.value = {
    ...selectedEquipmentQty.value,
    [key]: next,
  }
  if (next > 0 && Array.isArray(eq.sizes) && eq.sizes.length && !selectedEquipmentSize.value[key]) {
    selectedEquipmentSize.value = {
      ...selectedEquipmentSize.value,
      [key]: eq.sizes[0],
    }
  }
}

function getEquipmentSize(eq) {
  const key = String(eq._id)
  return selectedEquipmentSize.value[key] || eq.sizes?.[0] || ''
}

function setEquipmentSize(eqId, sizeVal) {
  selectedEquipmentSize.value = {
    ...selectedEquipmentSize.value,
    [String(eqId)]: sizeVal,
  }
}

const equipmentTotal = computed(() =>
  displayEquipmentList.value.reduce((sum, eq) => {
    const qty = getEquipmentQty(eq._id)
    if (qty <= 0) return sum
    const unitPrice = Number(eq.price_per_unit || 0)
    const mult =
      eq.pricing_type === 'per_hour' && eq.item_type !== 'consumable'
        ? Math.max(1, Number(bookingDuration.value || 1))
        : 1
    return sum + Math.round(qty * unitPrice * mult)
  }, 0)
)

const selectedEquipmentPayload = computed(() =>
  displayEquipmentList.value
    .map((eq) => {
      const sizeVal = Array.isArray(eq.sizes) && eq.sizes.length ? getEquipmentSize(eq) : ''
      return {
        equipment_id: String(eq._id),
        quantity: getEquipmentQty(eq._id),
        ...(sizeVal ? { selected_size: sizeVal } : {}),
      }
    })
    .filter((item) => item.quantity > 0)
)

const courtSubtotal = computed(() => {
  if (!selectedCourts.value.length || rangeStart.value === null || rangeEnd.value === null) return 0
  let total = 0
  for (const court of selectedCourts.value) {
    for (let h = rangeStart.value; h < rangeEnd.value; h += 1) {
      total += getPriceForTime(court, slotMidPoint(h))
    }
  }
  return total
})

const estimatedTotal = computed(() => {
  if (!hasCompleteSlot.value) return 0
  return courtSubtotal.value + equipmentTotal.value
})

const depositAmount = computed(() => {
  if (selectedPaymentMethod.value !== 'vnpay') return 0
  return Math.round(estimatedTotal.value * Number(depositRate.value || 0.3))
})

const remainingAmount = computed(() => Math.max(0, estimatedTotal.value - depositAmount.value))

const selectedCourtsSummary = computed(() => {
  if (!selectedCourts.value.length) return 'Chưa chọn sân'
  return selectedCourts.value.map((c) => c.name).join(', ')
})

async function fetchVenue() {
  const { data } = await api.get(`/venues/${props.id}`)
  venue.value = data.data.venue
  activeImageIndex.value = 0
  if (venue.value?.slug && props.id !== venue.value.slug) {
    router.replace({ name: 'venue-detail', params: { id: venue.value.slug } })
  }
}

async function fetchCourts() {
  const targetId = venue.value?._id || props.id
  const { data } = await api.get(`/venues/${targetId}/courts`)
  courts.value = data.data.courts || []
  if (courts.value.length && !selectedCourtIds.value.length) {
    selectedCourtIds.value = [orderedCourts.value[0]._id]
  }
}

async function fetchAvailability() {
  if (!selectedCourtIds.value.length) return
  loadingAvailability.value = true
  clearSelection()
  try {
    const results = await Promise.all(
      selectedCourtIds.value.map((cid) =>
        api.get(`/courts/${cid}/availability`, { params: { date: selectedDate.value } })
      )
    )
    const mergedSlots = []
    results.forEach((res) => {
      const slots = res.data?.data?.bookedSlots || []
      mergedSlots.push(...slots)
    })
    bookedRanges.value = mergedSlots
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
  } catch {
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
        data?.data?.message ||
          'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi chơi và được chủ sân xác nhận đã chơi & thu tiền.',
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
    toastStore.show(
      err.response?.data?.message ||
        'Bạn chỉ có thể đánh giá sau khi hoàn thành buổi chơi và được chủ sân xác nhận.',
      'warning',
      6000
    )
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
    await api.post('/ratings', {
      venue_id: targetId,
      score: ratingForm.value.score,
      comment: ratingForm.value.comment,
    })
    await fetchRatings()
    showRatingModal.value = false
    toastStore.show('Đánh giá của bạn đã được gửi và đang chờ Ban quản trị duyệt.', 'success', 5000)
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Gửi đánh giá thất bại.', 'error', 5000)
  } finally {
    submittingRating.value = false
  }
}

async function fetchEquipmentAvailability() {
  if (!venue.value?._id || !activeVenueEquipment.value.length || !hasCompleteSlot.value) {
    availableEquipment.value = []
    return
  }
  loadingEquipment.value = true
  try {
    const { data } = await api.get(`/venues/${venue.value._id}/equipment-availability`, {
      params: {
        start_time: slotDateTime(rangeStart.value).toISOString(),
        end_time: slotDateTime(rangeEnd.value).toISOString(),
      },
    })
    const items = data?.data?.items || []
    availableEquipment.value = items

    // Clamp selected quantities to real-time remaining stock
    const nextQty = { ...selectedEquipmentQty.value }
    for (const eq of items) {
      const key = String(eq._id)
      const maxAvail = Number(eq.available_quantity ?? 0)
      if ((nextQty[key] || 0) > maxAvail) {
        nextQty[key] = maxAvail
      }
    }
    selectedEquipmentQty.value = nextQty
  } catch {
    availableEquipment.value = []
  } finally {
    loadingEquipment.value = false
  }
}

async function handleBooking() {
  errorMsg.value = ''
  successMsg.value = ''
  lastBookedInfo.value = null

  if (!auth.isAuthenticated) {
    router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    return
  }
  if (isVenueOwner.value) {
    errorMsg.value = 'Chủ sân vui lòng khóa lịch hoặc tạo đơn vãng lai trong Trung tâm điều hành.'
    return
  }
  if (!selectedCourts.value.length) {
    errorMsg.value = 'Vui lòng chọn ít nhất 1 sân con để đặt lịch.'
    return
  }
  if (rangeStart.value === null || rangeEnd.value === null) {
    errorMsg.value = 'Vui lòng bấm chọn ít nhất 1 khung giờ trống trên bảng lịch.'
    return
  }

  submitting.value = true
  try {
    const payload = {
      court_id: selectedCourtIds.value[0],
      court_ids: selectedCourtIds.value,
      count: selectedCourtIds.value.length,
      start_time: slotDateTime(rangeStart.value).toISOString(),
      end_time: slotDateTime(rangeEnd.value).toISOString(),
      payment_method: selectedPaymentMethod.value,
      deposit_rate: selectedPaymentMethod.value === 'vnpay' ? Number(depositRate.value || 0.3) : 0,
      note: bookingNote.value.trim() || undefined,
      equipment_items: selectedEquipmentPayload.value.length
        ? selectedEquipmentPayload.value
        : undefined,
    }

    const { data } = await api.post('/bookings', payload)
    const createdBooking = data.data?.booking

    if (selectedPaymentMethod.value === 'vnpay') {
      toastStore.show('Đang chuyển hướng tới Cổng Thanh Toán VNPay...', 'success', 3000)
      const targetBookingId = String(createdBooking?._id || '')
      const depAmt =
        createdBooking?.total_deposit_amount ||
        createdBooking?.deposit_amount ||
        depositAmount.value
      const orderInfoStr = `Coc tien san PlayNEX Don ${targetBookingId ? targetBookingId.slice(-6).toUpperCase() : ''}`

      if (createdBooking?.paymentUrl) {
        redirectToRealVNPayGateway({
          paymentUrl: createdBooking.paymentUrl,
          txnRef: createdBooking.txnRef || '',
          createDate: createdBooking.vnpayCreateDate || '',
          bookingId: targetBookingId,
          amount: depAmt,
          orderInfo: orderInfoStr,
        })
        return
      }

      router.push({
        name: 'vnpay-checkout',
        params: { id: targetBookingId },
      })
      return
    }

    successMsg.value = 'Đặt sân thành công! Đơn đặt sân đang chờ Chủ sân xác nhận.'
    lastBookedInfo.value = {
      bookingId: createdBooking?._id,
      code: createdBooking?._id ? String(createdBooking._id).slice(-6).toUpperCase() : '',
    }
    toastStore.show('Đặt sân thành công! Bạn có thể đăng bài tìm đồng đội ngay bên dưới.', 'success', 5000)
                    bookingNote.value = ''
    selectedEquipmentQty.value = {}
    selectedEquipmentSize.value = {}
    clearSelection()
    await fetchAvailability()
  } catch (err) {
    errorMsg.value =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      'Đặt sân thất bại. Khung giờ hoặc dụng cụ có thể vừa hết số lượng.'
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
  const targetVenueId = payload.venueId || payload.venue_id
  if (String(targetVenueId) === String(venue.value._id)) {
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
      selectedCourtIds.value = []
      loadAllData()
    }
  }
)

watch([() => selectedCourtIds.value.join(','), selectedDate], () => {
  if (selectedCourtIds.value.length) {
    fetchAvailability()
  }
})

watch([() => venue.value?._id, selectedDate, rangeStart, rangeEnd], () => {
  fetchEquipmentAvailability()
})
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] text-slate-900 font-body antialiased selection:bg-[#BEEA4E] selection:text-slate-950">
    <!-- Skeleton Loading State -->
    <div v-if="loading" class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div class="h-20 rounded-2xl bg-slate-200/60 animate-pulse"></div>
      <div class="h-80 rounded-3xl bg-slate-200/60 animate-pulse"></div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-7 h-96 rounded-3xl bg-slate-200/60 animate-pulse"></div>
        <div class="lg:col-span-5 h-96 rounded-3xl bg-slate-200/60 animate-pulse"></div>
      </div>
    </div>

    <!-- Error State -->
    <div v-else-if="!venue" class="mx-auto max-w-2xl px-4 py-24 text-center">
      <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 mb-4">
        <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-xl" />
      </div>
      <h2 class="font-body text-2xl font-bold tracking-tight text-slate-900">Không tìm thấy cơ sở sân</h2>
      <p class="mt-2 text-sm text-slate-500">
        {{ errorMsg || 'Cơ sở thể thao này không tồn tại hoặc đang chờ Ban quản trị phê duyệt.' }}
      </p>
      <RouterLink
        to="/search"
        class="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 px-6 py-2.5 text-xs font-semibold text-white transition"
      >
        <font-awesome-icon icon="fa-solid fa-arrow-left" />
        <span>Quay lại tìm sân</span>
      </RouterLink>
    </div>

    <!-- Main Venue Detail Content -->
    <div v-else class="pb-20">
      <!-- =========================================================================
           CLEAN EDITORIAL HEADER & BENTO GALLERY (NO MUDDY GRADIENT, NO BADGE SOUP)
           ========================================================================= -->
      <header class="bg-white border-b border-slate-200/80">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-8 space-y-6">
          <!-- Row 1: Subtle Breadcrumb & Verified Status -->
          <div class="flex items-center justify-between gap-4 text-xs">
            <div class="flex items-center gap-2 text-slate-500 font-medium min-w-0">
              <RouterLink
                to="/search"
                class="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-950 font-semibold transition shrink-0"
              >
                <font-awesome-icon icon="fa-solid fa-arrow-left" class="text-[10px]" />
                <span>Danh sách sân</span>
              </RouterLink>
              <span class="text-slate-300">/</span>
              <span class="shrink-0">{{ venue.province || 'Toàn quốc' }}</span>
              <span class="text-slate-300 hidden sm:inline">/</span>
              <span class="text-slate-800 font-semibold truncate hidden sm:inline">{{ venue.name }}</span>
            </div>

            <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 shrink-0">
              <font-awesome-icon icon="fa-solid fa-circle-check" class="text-emerald-600 text-[11px]" />
              <span>Đối tác xác thực PlayNEX</span>
            </span>
          </div>

          <!-- Row 2: Clean Venue Title + Single-Line Metadata + Cohesive Metrics Strip -->
          <div class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <!-- Left: Title & Calm Inline Metadata -->
            <div class="space-y-2.5 min-w-0">
              <h1 class="font-body text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-950 leading-snug">
                {{ venue.name }}
              </h1>

              <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-slate-600">
                <!-- Rating -->
                <span class="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                  <font-awesome-icon icon="fa-solid fa-star" class="text-amber-500 text-xs" />
                  <template v-if="hasVenueRating">
                    <span>{{ Number(venue.rating).toFixed(1) }}</span>
                    <span class="text-slate-400 font-normal">({{ ratings.length }} đánh giá)</span>
                  </template>
                  <span v-else>Mới</span>
                </span>

                <span class="text-slate-300">·</span>

                <!-- Sport Category -->
                <span class="font-medium text-slate-700">
                  {{ (venue.sports || ['Thể thao']).join(', ') }}
                </span>

                <span class="text-slate-300">·</span>

                <!-- Address -->
                <span class="inline-flex items-center gap-1.5 text-slate-600">
                  <font-awesome-icon icon="fa-solid fa-location-dot" class="text-slate-400 text-xs" />
                  <span>{{ fullVenueAddress }}</span>
                </span>
              </div>
            </div>

            <!-- Right: Unified Metrics Strip (1 Font Family, Tabular Figures, Zero Clashing Colors) -->
            <div class="inline-flex items-center divide-x divide-slate-200/90 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-2 py-2.5 self-start lg:self-auto shrink-0">
              <div class="px-3.5 sm:px-4">
                <span class="block text-[11px] font-medium text-slate-500">Giờ mở cửa</span>
                <strong class="mt-0.5 block text-sm font-semibold text-slate-900 tabular-nums">
                  {{ venue.open_time || '06:00' }} – {{ venue.close_time || '22:00' }}
                </strong>
              </div>

              <div class="px-3.5 sm:px-4">
                <span class="block text-[11px] font-medium text-slate-500">Quy mô</span>
                <strong class="mt-0.5 block text-sm font-semibold text-slate-900 tabular-nums">
                  {{ courts.length || venue.court_count || 1 }} sân
                </strong>
              </div>

              <div class="px-3.5 sm:px-4">
                <span class="block text-[11px] font-medium text-slate-500">Giá thuê từ</span>
                <strong class="mt-0.5 block text-sm sm:text-base font-bold text-slate-950 tabular-nums">
                  {{ formatVND(venue.price_per_hour || 0) }}<span class="text-xs font-normal text-slate-500">/h</span>
                </strong>
              </div>
            </div>
          </div>

          <!-- Row 3: Bento Photo Showcase (Balanced Proportions & Lightbox) -->
          <div class="rounded-[1.75rem] bg-white p-2 shadow-[0_8px_30px_rgb(15,23,42,0.05)] ring-1 ring-slate-200/80">
            <!-- Multi-Image Asymmetric Bento -->
            <div
              v-if="secondaryImages.length > 0"
              class="grid grid-cols-1 md:grid-cols-12 gap-2.5 h-[280px] sm:h-[380px] lg:h-[460px] rounded-[1.35rem] overflow-hidden"
            >
              <!-- Main Showcase Image -->
              <div class="md:col-span-8 relative h-full bg-slate-200 overflow-hidden group">
                <img
                  :src="activeHeroImage"
                  :alt="venue.name"
                  class="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.02] cursor-zoom-in"
                  @click="openLightbox(activeImageIndex)"
                  @error="onGalleryImageError"
                />
                <div class="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/50 via-slate-950/15 to-transparent"></div>
                <button
                  type="button"
                  aria-label="Ảnh trước"
                  class="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/95 hover:bg-white text-slate-900 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  @click.stop="prevImage"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-left" class="text-xs" />
                </button>
                <button
                  type="button"
                  aria-label="Ảnh tiếp theo"
                  class="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/95 hover:bg-white text-slate-900 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                  @click.stop="nextImage"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" />
                </button>
                <div class="absolute bottom-3.5 right-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-sm transition cursor-pointer"
                    @click.stop="openLightbox(activeImageIndex)"
                  >
                    <font-awesome-icon icon="fa-solid fa-expand" class="text-[11px]" />
                    <span>Xem ảnh lớn</span>
                  </button>
                  <span class="rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-white tabular-nums backdrop-blur-sm">
                    {{ activeImageIndex + 1 }} / {{ venueImages.length }}
                  </span>
                </div>
              </div>

              <!-- Side Stacked Photos -->
              <div
                class="hidden md:grid md:col-span-4 gap-2.5 h-full"
                :class="secondaryImages.length > 1 ? 'grid-rows-2' : 'grid-rows-1'"
              >
                <button
                  v-for="(sec, sIdx) in secondaryImages"
                  :key="sec.idx"
                  type="button"
                  class="relative h-full w-full overflow-hidden bg-slate-200 group cursor-pointer"
                  @click="activeImageIndex = sec.idx"
                >
                  <img
                    :src="sec.url"
                    :alt="`${venue.name} ảnh ${sec.idx + 1}`"
                    class="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
                    @error="onGalleryImageError"
                  />
                  <div class="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/15 transition"></div>
                  <div
                    v-if="sIdx === secondaryImages.length - 1 && venueImages.length > 3"
                    class="absolute inset-0 bg-slate-950/45 flex items-center justify-center text-white text-sm font-bold tracking-tight"
                    @click.stop="openLightbox(sec.idx)"
                  >
                    +{{ venueImages.length - 3 }} ảnh khác
                  </div>
                </button>
              </div>
            </div>

            <!-- Single Image Wide Frame -->
            <div
              v-else
              class="relative h-[280px] sm:h-[380px] lg:h-[440px] w-full overflow-hidden rounded-[1.35rem] bg-slate-200 group"
            >
              <img
                :src="activeHeroImage"
                :alt="venue.name"
                class="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.01] cursor-zoom-in"
                @click="openLightbox(0)"
                @error="onGalleryImageError"
              />
              <div class="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/40 to-transparent"></div>
              <button
                type="button"
                class="absolute bottom-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur-sm transition cursor-pointer"
                @click.stop="openLightbox(0)"
              >
                <font-awesome-icon icon="fa-solid fa-expand" class="text-[11px]" />
                <span>Xem ảnh đầy đủ</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <!-- =========================================================================
           MAIN TWO-COLUMN WORKSPACE (LEFT: DETAILS & MAP, RIGHT: STICKY BOOKING)
           ========================================================================= -->
      <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <!-- LEFT COLUMN: Venue Info, Google Maps & Reviews -->
          <div class="lg:col-span-7 space-y-6">
            <!-- Description & Amenities -->
            <section class="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-[0_8px_30px_rgb(15,23,42,0.03)]">
              <h2 class="font-body text-lg font-bold tracking-tight text-slate-900">
                Giới thiệu cơ sở &amp; Tiện ích
              </h2>

              <p class="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {{
                  venue.description ||
                  'Không gian thể thao tiêu chuẩn thi đấu, hệ thống chiếu sáng LED chống chói hiện đại, thoáng mát và tiện nghi đầy đủ cho luyện tập cũng như giao hữu.'
                }}
              </p>

              <!-- Promotions / Quick Updates integrated cleanly -->
              <div
                v-if="venue.quick_updates?.length"
                class="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4 space-y-2"
              >
                <span class="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <font-awesome-icon icon="fa-solid fa-tag" class="text-emerald-600 text-xs" />
                  Thông báo &amp; Ưu đãi từ chủ sân
                </span>
                <ul class="space-y-1.5">
                  <li
                    v-for="(item, index) in venue.quick_updates"
                    :key="index"
                    class="text-xs sm:text-sm text-slate-600 flex items-start gap-2"
                  >
                    <span class="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                    <span>{{ item }}</span>
                  </li>
                </ul>
              </div>

              <!-- Amenities -->
              <div class="mt-6 pt-5 border-t border-slate-100">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Tiện ích đi kèm
                </h3>

                <div v-if="venue.amenities?.length" class="flex flex-wrap gap-2">
                  <span
                    v-for="(amenity, index) in venue.amenities"
                    :key="`${amenity}-${index}`"
                    class="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700"
                  >
                    <font-awesome-icon icon="fa-solid fa-check" class="text-emerald-600 text-[10px]" />
                    <span>{{ amenity }}</span>
                  </span>
                </div>
                <div v-else class="flex flex-wrap gap-2">
                  <span class="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-wifi" class="text-slate-400 text-xs" />
                    <span>Wi-Fi miễn phí</span>
                  </span>
                  <span class="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-square-parking" class="text-slate-400 text-xs" />
                    <span>Bãi đỗ xe</span>
                  </span>
                  <span class="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-bottle-water" class="text-slate-400 text-xs" />
                    <span>Nước giải khát</span>
                  </span>
                  <span class="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2 text-xs font-medium text-slate-700">
                    <font-awesome-icon icon="fa-solid fa-shower" class="text-slate-400 text-xs" />
                    <span>Phòng thay đồ</span>
                  </span>
                </div>
              </div>

              <!-- Equipment Rental Showcase -->
              <div
                v-if="activeVenueEquipment.length"
                class="mt-6 pt-5 border-t border-slate-100"
              >
                <div class="flex items-center justify-between gap-3 mb-3.5 flex-wrap">
                  <div>
                    <h3 class="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <font-awesome-icon icon="fa-solid fa-bag-shopping" class="text-emerald-600 text-xs" />
                      <span>Kho dụng cụ &amp; Thiết bị cho thuê tại sân</span>
                    </h3>
                    <p class="text-[11px] text-slate-500 mt-0.5">
                      Có thể thuê kèm khi đặt sân hoặc đặt giữ riêng dụng cụ theo khung giờ khi đi giao lưu.
                    </p>
                  </div>
                  <button
                    v-if="!isVenueOwner"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-[#BEEA4E] px-3.5 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
                    @click="showStandaloneRentalModal = true"
                  >
                    <font-awesome-icon icon="fa-solid fa-bag-shopping" class="text-[11px]" />
                    <span>Đặt thuê dụng cụ riêng</span>
                  </button>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-body tabular-nums">
                  <div
                    v-for="eq in activeVenueEquipment"
                    :key="eq._id"
                    class="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 flex items-start justify-between gap-3"
                  >
                    <div class="min-w-0 space-y-1">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span
                          v-if="eq.code"
                          class="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700"
                        >
                          {{ eq.code }}
                        </span>
                        <span
                          class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                          :class="
                            eq.item_type === 'consumable'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-900'
                          "
                        >
                          {{ eq.item_type === 'consumable' ? 'Tiêu hao' : 'Hoàn trả' }}
                        </span>
                      </div>
                      <strong class="block text-xs font-bold text-slate-900 truncate">{{ eq.name }}</strong>
                      <span class="block text-[11px] text-slate-500 truncate">
                        {{
                          eq.note ||
                          `Khả dụng ${Math.max(0, Number(eq.total_quantity || 0) - Number(eq.maintenance_quantity || 0))} ${eq.unit || 'cái'} tại quầy`
                        }}
                      </span>
                      <div
                        v-if="(Array.isArray(eq.sizes) && eq.sizes.length) || Number(eq.security_deposit || 0) > 0"
                        class="flex items-center gap-2 flex-wrap text-[10px] text-slate-500 pt-0.5"
                      >
                        <span v-if="Array.isArray(eq.sizes) && eq.sizes.length" class="font-medium text-slate-700">
                          Size: {{ eq.sizes.join(', ') }}
                        </span>
                        <span v-if="Number(eq.security_deposit || 0) > 0 && eq.item_type !== 'consumable'">
                          · Thế chân {{ formatVND(eq.security_deposit) }} hoặc CCCD
                        </span>
                      </div>
                    </div>
                    <div class="text-right shrink-0">
                      <strong class="block text-xs font-bold text-emerald-700">{{ formatVND(eq.price_per_unit || 0) }}</strong>
                      <span class="text-[10px] text-slate-400">
                        /{{ eq.unit || 'cái' }}{{ eq.pricing_type === 'per_hour' && eq.item_type !== 'consumable' ? '/giờ' : '/ca' }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- Google Maps Card -->
            <VenueMapCard :venue="venue" />

            <!-- Verified Reviews Card -->
            <section class="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-[0_8px_30px_rgb(15,23,42,0.03)]">
              <div class="flex items-center justify-between pb-4 border-b border-slate-100 flex-wrap gap-3">
                <div>
                  <h2 class="font-body text-lg font-bold tracking-tight text-slate-900">
                    Đánh giá từ người chơi
                  </h2>
                  <p class="text-xs text-slate-500 mt-0.5">
                    {{ ratings.length ? `${ratings.length} nhận xét xác thực sau buổi chơi` : 'Chưa có lượt đánh giá nào' }}
                  </p>
                </div>

                <div>
                  <button
                    v-if="auth.isAuthenticated && !isVenueOwner"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                    @click="openRatingModal"
                  >
                    <font-awesome-icon icon="fa-solid fa-star" class="text-[10px] text-[#BEEA4E]" />
                    <span>Viết đánh giá</span>
                  </button>

                  <button
                    v-else-if="!auth.isAuthenticated"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer"
                    @click="openRatingModal"
                  >
                    <span>Đăng nhập để đánh giá</span>
                  </button>
                </div>
              </div>

              <div v-if="loadingRatings" class="py-8 text-center text-xs text-slate-400 font-medium">
                Đang tải danh sách đánh giá...
              </div>

              <div v-else-if="ratings.length" class="mt-4 space-y-4">
                <div
                  v-for="r in ratings"
                  :key="r._id"
                  class="rounded-2xl border border-slate-100 bg-slate-50/50 p-4"
                >
                  <div class="flex items-center justify-between">
                    <button
                      type="button"
                      class="flex items-center gap-2.5 text-left cursor-pointer hover:opacity-80 transition"
                      @click="openUser(r.user_id)"
                    >
                      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-[#BEEA4E] overflow-hidden">
                        <img v-if="r.user_id?.avatar" :src="r.user_id.avatar" alt="Avatar" class="h-full w-full object-cover" />
                        <template v-else>{{ (r.user_id?.name || 'U').charAt(0).toUpperCase() }}</template>
                      </div>
                      <div>
                        <span class="block text-xs font-bold text-slate-900">
                          {{ r.user_id?.name || 'Thành viên PlayNEX' }}
                        </span>
                        <span class="block text-[11px] text-slate-400 tabular-nums">
                          {{ new Date(r.createdAt).toLocaleDateString('vi-VN') }}
                        </span>
                      </div>
                    </button>

                    <div class="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-800 tabular-nums">
                      <font-awesome-icon icon="fa-solid fa-star" class="text-[10px] text-amber-500" />
                      <span>{{ r.score }}.0</span>
                    </div>
                  </div>

                  <p v-if="r.comment" class="mt-3 text-sm text-slate-700 leading-relaxed">
                    {{ r.comment }}
                  </p>

                  <div
                    v-if="r.owner_reply"
                    class="mt-3 rounded-xl border-l-2 border-slate-900 bg-white p-3.5"
                  >
                    <div class="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                      <span>Phản hồi từ Chủ sân</span>
                      <span v-if="r.owner_replied_at" class="text-[11px] font-normal text-slate-400 tabular-nums">
                        {{ new Date(r.owner_replied_at).toLocaleDateString('vi-VN') }}
                      </span>
                    </div>
                    <p class="mt-1 text-xs text-slate-600 leading-relaxed">
                      {{ r.owner_reply }}
                    </p>
                  </div>

                  <div v-else-if="isVenueOwner" class="mt-3 pt-3 border-t border-slate-200/60 flex gap-2">
                    <input
                      v-model="replyDrafts[r._id]"
                      type="text"
                      placeholder="Phản hồi nhận xét của khách hàng..."
                      class="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      class="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer shrink-0"
                      :disabled="replyingRatingId === r._id"
                      @click="submitOwnerReply(r)"
                    >
                      {{ replyingRatingId === r._id ? 'Đang gửi...' : 'Gửi' }}
                    </button>
                  </div>
                </div>
              </div>

              <div v-else class="py-10 text-center text-sm text-slate-400">
                Hãy là người đầu tiên trải nghiệm sân và để lại nhận xét cho cộng đồng.
              </div>
            </section>
          </div>

          <!-- RIGHT COLUMN: Sticky Booking Card -->
          <div class="lg:col-span-5">
            <aside class="sticky top-20 rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_12px_40px_rgb(15,23,42,0.06)]">
              <!-- Card Header -->
              <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 class="font-body text-lg font-bold tracking-tight text-slate-900">
                    Đặt lịch trực tuyến
                  </h3>
                  <p class="text-xs text-slate-500 mt-0.5">
                    Bấm 1 ô để đặt 1 giờ · Bấm thêm ô liền kề để nối giờ
                  </p>
                </div>
                <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                  {{ courts.length }} sân
                </span>
              </div>

              <div class="mt-5 space-y-5">
                <!-- STEP 1: COURT SELECTOR -->
                <div v-if="orderedCourts.length">
                  <div class="flex items-center justify-between mb-2">
                    <label class="text-xs font-semibold text-slate-700">
                      Chọn sân con
                    </label>
                    <button
                      v-if="orderedCourts.length > 1"
                      type="button"
                      class="text-xs font-semibold transition cursor-pointer px-2.5 py-1 rounded-lg"
                      :class="
                        multiCourtMode
                          ? 'bg-slate-900 text-[#BEEA4E]'
                          : 'text-slate-600 hover:bg-slate-100'
                      "
                      @click="toggleMultiCourtMode"
                    >
                      {{ multiCourtMode ? '✓ Đang chọn nhiều sân' : '+ Chọn nhiều sân' }}
                    </button>
                  </div>

                  <div class="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                    <button
                      v-for="court in orderedCourts"
                      :key="court._id"
                      type="button"
                      class="rounded-xl border p-3 text-left transition cursor-pointer flex flex-col justify-between"
                      :class="
                        selectedCourtIds.includes(court._id)
                          ? 'border-slate-950 bg-[#F3FCE0]/60 ring-1 ring-slate-950'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      "
                      @click="handleCourtSelect(court._id)"
                    >
                      <div class="flex items-start justify-between gap-1">
                        <strong class="text-xs font-bold text-slate-900 line-clamp-1">
                          {{ court.name }}
                        </strong>
                        <font-awesome-icon
                          v-if="selectedCourtIds.includes(court._id)"
                          icon="fa-solid fa-circle-check"
                          class="text-xs text-slate-900 shrink-0 mt-0.5"
                        />
                      </div>
                      <div class="mt-1 flex items-center justify-between text-[11px] tabular-nums">
                        <span class="text-slate-500">
                          {{ sportLabels[court.sport_type] || court.sport_type }}
                        </span>
                        <span class="font-semibold text-slate-800">
                          {{ formatShortVND(court.defaultPricePerHour || 0) }}/h
                        </span>
                      </div>
                    </button>
                  </div>

                  <!-- Peak Pricing Info -->
                  <div
                    v-if="primaryCourt?.pricingRules?.length"
                    class="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 tabular-nums"
                  >
                    <span class="font-semibold text-slate-800">Khung giá {{ primaryCourt.name }}:</span>
                    <span class="ml-1">Cơ bản {{ formatVND(primaryCourt.defaultPricePerHour || 0) }}/h</span>
                    <span
                      v-for="(r, idx) in primaryCourt.pricingRules"
                      :key="idx"
                      class="ml-1 text-slate-800 font-medium"
                    >
                      · {{ r.dayType === 'weekend' ? 'T7–CN' : 'T2–T6' }} ({{ r.startTime }}–{{ r.endTime }}) {{ formatVND(r.pricePerHour) }}/h
                    </span>
                  </div>
                </div>

                <!-- STEP 2: DATE -->
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <label class="text-xs font-semibold text-slate-700">
                      Ngày chơi
                    </label>
                    <div class="flex items-center gap-1">
                      <button
                        type="button"
                        class="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer"
                        :class="
                          selectedDate === todayGmt7
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        "
                        @click="selectedDate = todayGmt7"
                      >
                        Hôm nay
                      </button>
                      <button
                        type="button"
                        class="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer"
                        :class="
                          selectedDate === tomorrowGmt7
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        "
                        @click="selectedDate = tomorrowGmt7"
                      >
                        Ngày mai
                      </button>
                    </div>
                  </div>

                  <input
                    v-model="selectedDate"
                    :min="minDate"
                    type="date"
                    class="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-900 tabular-nums focus:border-slate-900 focus:bg-white focus:outline-none transition cursor-pointer"
                  />
                  <p class="mt-1 text-[11px] text-slate-500 capitalize">
                    {{ formattedDate }}
                  </p>
                </div>

                <!-- STEP 3: TIME SLOT MATRIX -->
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <label class="text-xs font-semibold text-slate-700">
                      Khung giờ trống
                    </label>
                    <button
                      v-if="rangeStart !== null"
                      type="button"
                      class="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      @click="clearSelection"
                    >
                      Bỏ chọn
                    </button>
                  </div>

                  <div
                    v-if="loadingAvailability"
                    class="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200/80"
                  >
                    Đang tải lịch trống...
                  </div>

                  <div
                    v-else
                    class="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-64 overflow-y-auto p-1.5 bg-slate-50/80 rounded-2xl border border-slate-200/80"
                  >
                    <button
                      v-for="hour in HOURS"
                      :key="hour"
                      type="button"
                      class="px-1.5 py-2.5 rounded-xl transition border text-center flex flex-col items-center justify-center gap-0.5 tabular-nums cursor-pointer"
                      :class="{
                        'bg-white border-slate-200/90 text-slate-900 hover:border-slate-900':
                          slotState(hour) === 'free',
                        'bg-[#BEEA4E] text-slate-950 border-slate-950 shadow-xs':
                          slotState(hour) === 'selected',
                        'bg-slate-100 border-transparent text-slate-300 cursor-not-allowed line-through':
                          slotState(hour) === 'booked',
                        'bg-slate-100/60 border-transparent text-slate-300 cursor-not-allowed':
                          slotState(hour) === 'past',
                      }"
                      :disabled="slotState(hour) === 'booked' || slotState(hour) === 'past'"
                      @click="handleSlotClick(hour)"
                    >
                      <span class="text-[11px] font-bold leading-none">
                        {{ String(hour).padStart(2, '0') }}:00
                      </span>
                      <span
                        class="text-[10px] leading-none mt-1"
                        :class="{
                          'text-slate-900 font-bold': slotState(hour) === 'selected',
                          'text-amber-700 font-semibold': slotState(hour) === 'free' && isPeakHourSlot(hour),
                          'text-slate-500 font-medium': slotState(hour) === 'free' && !isPeakHourSlot(hour),
                          'text-slate-300': slotState(hour) === 'booked' || slotState(hour) === 'past',
                        }"
                      >
                        <template v-if="slotState(hour) === 'booked'">Đã đặt</template>
                        <template v-else-if="slotState(hour) === 'past'">Đã qua</template>
                        <template v-else>{{ formatShortVND(getHourCellPrice(hour)) }}</template>
                      </span>
                    </button>
                  </div>
                </div>

                <!-- STEP 4: EQUIPMENT RENTAL AT VENUE (OPTIONAL) -->
                <div v-if="activeVenueEquipment.length" class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <label class="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                      <font-awesome-icon icon="fa-solid fa-bag-shopping" class="text-emerald-600 text-[11px]" />
                      <span>Thuê dụng cụ tại sân</span>
                    </label>
                    <div class="flex items-center gap-2">
                      <span class="text-[11px] text-slate-400">
                        {{ loadingEquipment ? 'Đang kiểm kho...' : hasCompleteSlot ? 'Tồn kho theo giờ chọn' : 'Tùy chọn đi kèm' }}
                      </span>
                      <button
                        v-if="!isVenueOwner"
                        type="button"
                        class="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                        @click="showStandaloneRentalModal = true"
                      >
                        Chỉ thuê dụng cụ?
                      </button>
                    </div>
                  </div>

                  <div class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5 tabular-nums">
                    <div
                      v-for="eq in displayEquipmentList"
                      :key="eq._id"
                      class="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition"
                      :class="
                        getEquipmentQty(eq._id) > 0
                          ? 'border-slate-900 bg-[#F3FCE0]/50'
                          : 'border-slate-200 bg-white'
                      "
                    >
                      <div class="min-w-0 flex-1">
                        <strong class="block text-xs font-semibold text-slate-900 truncate">
                          {{ eq.name }}
                        </strong>
                        <div class="flex items-center gap-2 text-[11px]">
                          <span class="font-semibold text-emerald-700">
                            {{ formatVND(eq.price_per_unit || 0) }}/{{ eq.unit || 'cái' }}{{ eq.pricing_type === 'per_hour' && eq.item_type !== 'consumable' ? '/giờ' : '' }}
                          </span>
                          <span
                            :class="
                              Number(eq.available_quantity ?? eq.total_quantity) > 0
                                ? 'text-slate-400'
                                : 'text-rose-600 font-semibold'
                            "
                          >
                            ·
                            {{
                              Number(eq.available_quantity ?? eq.total_quantity) > 0
                                ? `Còn ${eq.available_quantity ?? eq.total_quantity} ${eq.unit || ''}`
                                : 'Hết kho ca này'
                            }}
                          </span>
                        </div>
                        <div
                          v-if="getEquipmentQty(eq._id) > 0 && Array.isArray(eq.sizes) && eq.sizes.length"
                          class="mt-1.5 flex items-center gap-1.5 flex-wrap"
                        >
                          <span class="text-[10px] font-semibold text-slate-600">Chọn cỡ:</span>
                          <button
                            v-for="sz in eq.sizes"
                            :key="sz"
                            type="button"
                            class="rounded-md px-1.5 py-0.5 text-[10px] font-bold border transition cursor-pointer"
                            :class="
                              getEquipmentSize(eq) === sz
                                ? 'border-slate-900 bg-slate-900 text-[#BEEA4E]'
                                : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                            "
                            @click="setEquipmentSize(eq._id, sz)"
                          >
                            {{ sz }}
                          </button>
                        </div>
                      </div>

                      <div class="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          class="h-7 w-7 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center text-[10px] cursor-pointer disabled:opacity-35"
                          :disabled="getEquipmentQty(eq._id) <= 0"
                          @click="adjustEquipmentQty(eq, -1)"
                        >
                          <font-awesome-icon icon="fa-solid fa-minus" />
                        </button>
                        <span class="w-5 text-center text-xs font-bold text-slate-900">
                          {{ getEquipmentQty(eq._id) }}
                        </span>
                        <button
                          type="button"
                          class="h-7 w-7 rounded-lg border border-slate-900 bg-slate-900 hover:bg-slate-800 text-[#BEEA4E] flex items-center justify-center text-[10px] cursor-pointer disabled:opacity-35"
                          :disabled="getEquipmentQty(eq._id) >= Number(eq.available_quantity ?? eq.total_quantity ?? 0)"
                          @click="adjustEquipmentQty(eq, 1)"
                        >
                          <font-awesome-icon icon="fa-solid fa-plus" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- STEP 5: OPTIONAL NOTE -->
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ghi chú đặt sân <span class="font-normal text-slate-400">(không bắt buộc)</span>
                  </label>
                  <input
                    v-model="bookingNote"
                    type="text"
                    maxlength="300"
                    placeholder="VD: Chuẩn bị thêm đá lạnh, mượn bảng điểm..."
                    class="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none transition"
                  />
                </div>

                <!-- STEP 6: PAYMENT METHOD -->
                <div class="space-y-2.5">
                  <span class="block text-xs font-semibold text-slate-700">
                    Phương thức thanh toán
                  </span>

                  <div class="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      class="p-3 rounded-xl border text-left transition cursor-pointer"
                      :class="
                        selectedPaymentMethod === 'vnpay'
                          ? 'border-slate-950 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                      "
                      @click="selectedPaymentMethod = 'vnpay'"
                    >
                      <div class="flex items-center justify-between mb-0.5">
                        <span class="text-xs font-bold inline-flex items-center gap-1.5">
                          <font-awesome-icon
                            icon="fa-solid fa-credit-card"
                            :class="selectedPaymentMethod === 'vnpay' ? 'text-[#BEEA4E]' : 'text-slate-500'"
                          />
                          <span>Cọc VNPay</span>
                        </span>
                      </div>
                      <span
                        class="text-[11px] block"
                        :class="selectedPaymentMethod === 'vnpay' ? 'text-slate-300' : 'text-slate-500'"
                      >
                        Giữ sân qua QR / Thẻ
                      </span>
                    </button>

                    <button
                      type="button"
                      class="p-3 rounded-xl border text-left transition cursor-pointer"
                      :class="
                        selectedPaymentMethod === 'cash'
                          ? 'border-slate-950 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                      "
                      @click="selectedPaymentMethod = 'cash'"
                    >
                      <div class="flex items-center justify-between mb-0.5">
                        <span class="text-xs font-bold inline-flex items-center gap-1.5">
                          <font-awesome-icon
                            icon="fa-solid fa-money-bill"
                            :class="selectedPaymentMethod === 'cash' ? 'text-[#BEEA4E]' : 'text-slate-500'"
                          />
                          <span>Tại sân</span>
                        </span>
                      </div>
                      <span
                        class="text-[11px] block"
                        :class="selectedPaymentMethod === 'cash' ? 'text-slate-300' : 'text-slate-500'"
                      >
                        Thanh toán khi nhận sân
                      </span>
                    </button>
                  </div>

                  <!-- Deposit Rate Pills -->
                  <div v-if="selectedPaymentMethod === 'vnpay'" class="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      v-for="rateOpt in [
                        { val: 0.3, label: 'Cọc 30%' },
                        { val: 0.5, label: 'Cọc 50%' },
                        { val: 1.0, label: 'Trả đủ 100%' },
                      ]"
                      :key="rateOpt.val"
                      type="button"
                      class="py-1.5 px-2 rounded-lg text-xs font-semibold transition text-center cursor-pointer border tabular-nums"
                      :class="
                        depositRate === rateOpt.val
                          ? 'bg-[#BEEA4E] text-slate-950 border-slate-950 font-bold'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      "
                      @click="depositRate = rateOpt.val"
                    >
                      {{ rateOpt.label }}
                    </button>
                  </div>
                </div>

                <!-- ORDER SUMMARY -->
                <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2 tabular-nums">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-slate-500">Sân chọn</span>
                    <strong class="text-slate-900 font-semibold text-right truncate max-w-[210px]">
                      {{ selectedCourtsSummary }}
                    </strong>
                  </div>

                  <div class="flex items-center justify-between text-xs">
                    <span class="text-slate-500">Khung giờ</span>
                    <span v-if="hasCompleteSlot" class="font-semibold text-slate-900">
                      {{ String(rangeStart).padStart(2, '0') }}:00 – {{ String(rangeEnd).padStart(2, '0') }}:00 ({{ bookingDuration }} giờ)
                    </span>
                    <span v-else class="text-slate-400">Chưa chọn giờ</span>
                  </div>

                  <div v-if="equipmentTotal > 0" class="flex items-center justify-between text-xs">
                    <span class="text-slate-500">Tiền sân</span>
                    <span class="font-semibold text-slate-800">{{ formatVND(courtSubtotal) }}</span>
                  </div>

                  <div v-if="equipmentTotal > 0" class="flex items-center justify-between text-xs">
                    <span class="text-slate-500">Dụng cụ thuê kèm</span>
                    <span class="font-semibold text-emerald-700">+ {{ formatVND(equipmentTotal) }}</span>
                  </div>

                  <div class="pt-2.5 border-t border-slate-200/80 flex items-center justify-between">
                    <span class="text-xs font-semibold text-slate-700">Tổng cộng</span>
                    <strong class="text-lg font-bold text-slate-950">
                      {{ formatVND(estimatedTotal) }}
                    </strong>
                  </div>

                  <div
                    v-if="selectedPaymentMethod === 'vnpay' && hasCompleteSlot"
                    class="pt-2 border-t border-slate-200/70 space-y-1 text-xs"
                  >
                    <div class="flex items-center justify-between">
                      <span class="text-slate-600">Thanh toán cọc ngay ({{ Math.round(depositRate * 100) }}%)</span>
                      <strong class="text-sm font-bold text-emerald-700">{{ formatVND(depositAmount) }}</strong>
                    </div>
                    <div v-if="remainingAmount > 0" class="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Còn lại trả tại sân</span>
                      <span class="font-semibold text-slate-700">{{ formatVND(remainingAmount) }}</span>
                    </div>
                  </div>
                </div>

                <!-- Feedback Messages -->
                <div
                  v-if="errorMsg"
                  class="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 flex items-start gap-2"
                >
                  <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-rose-600 mt-0.5 shrink-0" />
                  <span>{{ errorMsg }}</span>
                </div>

                <div
                  v-if="successMsg"
                  class="rounded-2xl border border-emerald-300 bg-emerald-50/90 p-3.5 text-xs text-emerald-950 space-y-2.5"
                >
                  <div class="flex items-start gap-2 font-semibold">
                    <font-awesome-icon icon="fa-solid fa-circle-check" class="text-emerald-600 mt-0.5 shrink-0" />
                    <span>{{ successMsg }}</span>
                  </div>
                  <div v-if="lastBookedInfo?.bookingId" class="flex flex-wrap gap-2 pt-1">
                    <RouterLink
                      :to="{ path: '/community', query: { 'from-booking': lastBookedInfo.bookingId } }"
                      class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-[#BEEA4E] px-3 py-2 text-[11px] font-bold transition"
                    >
                      <font-awesome-icon icon="fa-solid fa-user-plus" />
                      <span>Tìm đồng đội ngay (1-Chạm)</span>
                    </RouterLink>
                    <RouterLink
                      to="/my-bookings"
                      class="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/50 text-emerald-900 px-3 py-2 text-[11px] font-semibold transition"
                    >
                      <span>Xem lịch đã đặt</span>
                    </RouterLink>
                  </div>
                </div>

                <!-- Primary CTA -->
                <button
                  type="button"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b5e242] active:scale-[0.99] py-3.5 px-5 text-sm font-bold text-slate-950 shadow-xs border border-slate-950/10 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed tabular-nums"
                  :disabled="submitting || !courts.length || isVenueOwner"
                  @click="handleBooking"
                >
                  <span v-if="submitting">Đang giữ lịch sân...</span>
                  <span v-else-if="isVenueOwner">Bạn là Chủ cơ sở sân này</span>
                  <span v-else-if="!auth.isAuthenticated">Đăng nhập để đặt sân</span>
                  <span v-else-if="selectedPaymentMethod === 'vnpay' && hasCompleteSlot">
                    Đặt sân &amp; Cọc {{ formatVND(depositAmount) }}
                  </span>
                  <span v-else>Xác nhận đặt sân</span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>

    <!-- Rating Modal -->
    <Teleport to="body">
      <div
        v-if="showRatingModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        @click.self="closeRatingModal"
      >
        <div class="w-full max-w-md max-h-[90dvh] flex flex-col rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden font-body">
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
            <h3 class="font-body text-base font-bold text-slate-900">
              Đánh giá trải nghiệm tại sân
            </h3>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-900 text-sm cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="closeRatingModal"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="overflow-y-auto flex-1 p-6 space-y-4">
            <p class="text-xs text-slate-500 leading-relaxed">
              Chia sẻ nhận xét thực tế của bạn tại <strong class="text-slate-800">{{ venue?.name }}</strong>.
            </p>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">
                Mức độ hài lòng
              </label>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button
                  v-for="star in 5"
                  :key="star"
                  type="button"
                  class="p-1 text-2xl transition cursor-pointer hover:scale-110"
                  :class="star <= ratingForm.score ? 'text-amber-500' : 'text-slate-200 hover:text-amber-300'"
                  @click="ratingForm.score = star"
                >
                  <font-awesome-icon icon="fa-solid fa-star" />
                </button>
                <span class="text-xs font-semibold text-slate-700 ml-2">
                  {{
                    ratingForm.score === 5
                      ? 'Rất tuyệt vời'
                      : ratingForm.score === 4
                        ? 'Hài lòng'
                        : ratingForm.score === 3
                          ? 'Bình thường'
                          : ratingForm.score === 2
                            ? 'Chưa tốt'
                            : 'Cần cải thiện'
                  }}
                </span>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1.5">
                Nhận xét chi tiết
              </label>
              <textarea
                v-model="ratingForm.comment"
                rows="3"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none transition"
                placeholder="Mặt sân, ánh sáng, thái độ phục vụ tại cơ sở..."
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              :disabled="submittingRating"
              @click="closeRatingModal"
            >
              Hủy
            </button>
            <button
              type="button"
              class="rounded-xl bg-slate-900 hover:bg-slate-800 px-5 py-2 text-xs font-semibold text-white transition cursor-pointer"
              :disabled="submittingRating"
              @click="submitRating"
            >
              {{ submittingRating ? 'Đang gửi...' : 'Gửi đánh giá' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <UserProfileModal v-model="showProfileModal" :user-id="activeProfileUserId" />
    <StandaloneEquipmentRentalModal
      v-model="showStandaloneRentalModal"
      :venue="venue"
      :courts="orderedCourts"
      @created="fetchEquipmentAvailability"
    />

    <!-- Fullscreen Image Lightbox (Uncropped Clear View) -->
    <Teleport to="body">
      <div
        v-if="isLightboxOpen"
        class="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-sm p-4 sm:p-6"
        @click.self="isLightboxOpen = false"
      >
        <div class="flex items-center justify-between text-white pb-3">
          <div class="text-sm font-semibold truncate pr-4">
            {{ venue?.name }} — Ảnh {{ activeImageIndex + 1 }} / {{ venueImages.length }}
          </div>
          <button
            type="button"
            class="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
            @click="isLightboxOpen = false"
          >
            <font-awesome-icon icon="fa-solid fa-xmark" />
          </button>
        </div>

        <div class="relative flex-1 flex items-center justify-center min-h-0">
          <button
            v-if="venueImages.length > 1"
            type="button"
            class="absolute left-2 sm:left-4 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
            @click="prevImage"
          >
            <font-awesome-icon icon="fa-solid fa-chevron-left" />
          </button>

          <img
            :src="activeHeroImage"
            :alt="`${venue?.name} ảnh ${activeImageIndex + 1}`"
            class="max-h-[76vh] max-w-full rounded-xl object-contain shadow-2xl"
            @error="onGalleryImageError"
          />

          <button
            v-if="venueImages.length > 1"
            type="button"
            class="absolute right-2 sm:right-4 h-11 w-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
            @click="nextImage"
          >
            <font-awesome-icon icon="fa-solid fa-chevron-right" />
          </button>
        </div>

        <div
          v-if="venueImages.length > 1"
          class="flex items-center justify-center gap-2 pt-4 overflow-x-auto"
        >
          <button
            v-for="(url, idx) in venueImages"
            :key="idx"
            type="button"
            class="h-14 w-20 shrink-0 rounded-lg overflow-hidden border-2 transition cursor-pointer"
            :class="idx === activeImageIndex ? 'border-emerald-400 opacity-100' : 'border-transparent opacity-55 hover:opacity-90'"
            @click="activeImageIndex = idx"
          >
            <img :src="url" class="h-full w-full object-cover" @error="onGalleryImageError" />
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
