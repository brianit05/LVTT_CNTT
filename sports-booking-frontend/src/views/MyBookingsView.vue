<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import api from '../services/api'
import { useToastStore } from '../stores/toast'
import BookingTicketModal from '../components/booking/BookingTicketModal.vue'
import SmartSplitBillModal from '../components/booking/SmartSplitBillModal.vue'
import MyBookingsTimetableSection from '../components/booking/MyBookingsTimetableSection.vue'
import MyBookingsListSection from '../components/booking/MyBookingsListSection.vue'
import MyEquipmentRentalsSection from '../components/booking/MyEquipmentRentalsSection.vue'
import { redirectToRealVNPayGateway } from '../utils/vnpayRedirect'

const toastStore = useToastStore()
const route = useRoute()
const router = useRouter()

const bookings = ref([])
const loading = ref(true)
const errorMsg = ref('')

const nowMs = ref(Date.now())
let clockIntervalId = null

function resolveInitialViewMode(tabQuery) {
  if (tabQuery === 'equipment') return 'equipment'
  if (tabQuery === 'list') return 'list'
  return 'timetable'
}

const viewMode = ref(resolveInitialViewMode(route.query.tab))
const currentWeekOffset = ref(0)
const searchQuery = ref('')
const selectedTab = ref('all')

// Equipment Rentals state
const equipmentRentals = ref([])
const loadingEquipmentRentals = ref(false)
const equipmentStatusFilter = ref('all')
const cancellingRentalId = ref('')
const payingRentalId = ref('')

// Modals state
const showCancelModal = ref(false)
const cancelModalMode = ref('booking') // 'booking' | 'rental'
const cancelTarget = ref(null)
const cancelReason = ref('')
const cancelSubmitting = ref(false)

const payingDepositId = ref(null)
const showTicketModal = ref(false)
const activeTicketBookingId = ref('')
const showSplitBillModal = ref(false)
const activeSplitBookingId = ref('')

const showDisputeModal = ref(false)
const disputeTarget = ref(null)
const disputeReason = ref('')
const disputeSubmitting = ref(false)

watch(
  () => route.query.tab,
  (tabVal) => {
    if (tabVal === 'equipment' || tabVal === 'list' || tabVal === 'timetable') {
      viewMode.value = tabVal
    }
  }
)

function switchViewMode(mode) {
  viewMode.value = mode
  const nextQuery = { ...route.query }
  if (mode === 'timetable') {
    delete nextQuery.tab
  } else {
    nextQuery.tab = mode
  }
  router.replace({ path: '/my-bookings', query: nextQuery })
}

// =========================================================
// STATS COMPUTATIONS
// =========================================================
const upcomingBookings = computed(() =>
  bookings.value.filter(
    (b) => new Date(b.start_time).getTime() > nowMs.value && b.status !== 'cancelled'
  )
)

const pendingCount = computed(() => bookings.value.filter((b) => b.status === 'pending').length)
const completedCount = computed(() => bookings.value.filter((b) => b.status === 'completed').length)

// =========================================================
// API FETCHERS
// =========================================================
async function fetchBookings() {
  loading.value = true
  errorMsg.value = ''
  try {
    const { data } = await api.get('/bookings/me')
    bookings.value = data.data?.bookings || []
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Không tải được danh sách đặt sân của bạn.'
  } finally {
    loading.value = false
  }
}

async function fetchMyEquipmentRentals() {
  loadingEquipmentRentals.value = true
  try {
    const { data } = await api.get('/equipment-rentals/me')
    equipmentRentals.value = data?.data?.rentals || []
  } catch {
    equipmentRentals.value = []
  } finally {
    loadingEquipmentRentals.value = false
  }
}

// =========================================================
// PAYMENTS (BOOKING DEPOSIT & STANDALONE EQUIPMENT RENTAL)
// =========================================================
async function payDepositVNPay(b) {
  const bookingId = b.bookings?.[0]?._id || b._id
  if (!bookingId || payingDepositId.value) return

  payingDepositId.value = bookingId
  try {
    const { data } = await api.post('/payment/create-vnpay-url', {
      booking_id: bookingId,
      deposit_rate: b.deposit_rate || 0.3,
    })
    if (data.success && data.data?.paymentUrl) {
      toastStore.show('Đang chuyển hướng sang cổng thanh toán VNPay...', 'success', 3000)
      redirectToRealVNPayGateway({
        paymentUrl: data.data.paymentUrl,
        txnRef: data.data.txnRef || '',
        createDate: data.data.createDate || '',
        bookingId: String(bookingId),
        amount: data.data.deposit_amount,
        orderInfo: `Coc tien san PlayNEX Don ${String(bookingId).slice(-6).toUpperCase()}`,
      })
    }
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể tạo liên kết thanh toán VNPay', 'error', 5000)
  } finally {
    payingDepositId.value = null
  }
}

async function payRentalVNPay(rental) {
  if (!rental?._id || payingRentalId.value) return
  payingRentalId.value = String(rental._id)
  try {
    const { data } = await api.post('/payment/create-rental-vnpay-url', {
      rental_id: rental._id,
    })
    if (data?.success && data?.data?.paymentUrl) {
      toastStore.show('Đang chuyển hướng sang cổng thanh toán VNPay...', 'success', 3000)
      redirectToRealVNPayGateway({
        paymentUrl: data.data.paymentUrl,
        txnRef: data.data.txnRef || '',
        createDate: data.data.createDate || '',
        bookingId: `RENT-${rental._id}`,
        amount: data.data.amount,
        orderInfo: data.data.orderInfo || `Thanh toan thue dung cu PlayNEX ${rental.rental_code}`,
      })
    }
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể khởi tạo liên kết thanh toán VNPay cho phiếu thuê.',
      'error',
      5000
    )
  } finally {
    payingRentalId.value = ''
  }
}

// =========================================================
// CANCELLATION (SINGLE ATOMIC CALL FOR GROUP BOOKINGS + RENTAL CONFIRM)
// =========================================================
function openCancelBookingModal(item) {
  cancelModalMode.value = 'booking'
  cancelTarget.value = item
  cancelReason.value = ''
  showCancelModal.value = true
}

function openCancelRentalModal(rental) {
  cancelModalMode.value = 'rental'
  cancelTarget.value = rental
  cancelReason.value = ''
  showCancelModal.value = true
}

async function submitCancel() {
  if (!cancelTarget.value || cancelSubmitting.value) return
  cancelSubmitting.value = true

  if (cancelModalMode.value === 'rental') {
    const rental = cancelTarget.value
    cancellingRentalId.value = String(rental._id)
    try {
      const { data } = await api.patch(`/equipment-rentals/${rental._id}/cancel`, {
        reason: cancelReason.value.trim() || 'Người chơi chủ động hủy phiếu thuê dụng cụ',
      })
      showCancelModal.value = false
      toastStore.show(
        data?.message || 'Đã hủy phiếu thuê dụng cụ và hoàn trả tồn kho thành công.',
        'info',
        4000
      )
      await fetchMyEquipmentRentals()
    } catch (err) {
      toastStore.show(
        err.response?.data?.message || 'Không thể hủy phiếu thuê dụng cụ này.',
        'error',
        5000
      )
    } finally {
      cancellingRentalId.value = ''
      cancelSubmitting.value = false
    }
    return
  }

  // Booking cancellation: Backend cancelBookingByUser atomically cancels the entire group_id in one call
  try {
    const item = cancelTarget.value
    const primaryBookingId = item.bookings?.[0]?._id || item._id
    await api.patch(`/bookings/${primaryBookingId}/cancel`, {
      reason: cancelReason.value.trim(),
    })
    showCancelModal.value = false
    await Promise.all([fetchBookings(), fetchMyEquipmentRentals()])
    toastStore.show(
      item.deposit_paid
        ? 'Đã hủy đơn đặt sân đúng hạn và chuyển yêu cầu hoàn tiền cọc VNPay tới Ban quản trị!'
        : 'Đã hủy đơn đặt sân thành công.',
      'info',
      4500
    )
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể hủy đơn đặt sân này.',
      'error',
      5500
    )
  } finally {
    cancelSubmitting.value = false
  }
}

// =========================================================
// DISPUTE / REFUND REQUEST
// =========================================================
function handleReportDispute(b) {
  const targetId = b.bookings?.[0]?._id || b._id
  if (!targetId) return
  disputeTarget.value = b
  disputeReason.value = ''
  showDisputeModal.value = true
}

async function submitDispute() {
  if (!disputeTarget.value || disputeSubmitting.value) return
  const targetId = disputeTarget.value.bookings?.[0]?._id || disputeTarget.value._id
  const reason = disputeReason.value.trim()
  if (reason.length < 10) {
    toastStore.show('Vui lòng mô tả lý do khiếu nại tối thiểu 10 ký tự.', 'warning', 4000)
    return
  }
  disputeSubmitting.value = true
  try {
    const { data } = await api.post(`/bookings/${targetId}/dispute`, { reason })
    showDisputeModal.value = false
    toastStore.show(
      data?.message || 'Đã gửi khiếu nại tới Ban quản trị thành công!',
      'success',
      5000
    )
    await fetchBookings()
  } catch (err) {
    toastStore.show(
      err.response?.data?.errors?.[0]?.msg ||
        err.response?.data?.message ||
        'Không thể gửi khiếu nại.',
      'error',
      5000
    )
  } finally {
    disputeSubmitting.value = false
  }
}

// =========================================================
// MODALS & NAVIGATION HELPERS
// =========================================================
function openTicketModal(b) {
  const targetId = b.bookings?.[0]?._id || b._id
  if (!targetId) return
  activeTicketBookingId.value = String(targetId)
  showTicketModal.value = true
}

function openSplitBillModal(b) {
  const targetId = b.bookings?.[0]?._id || b._id
  if (!targetId) return
  activeSplitBookingId.value = String(targetId)
  showSplitBillModal.value = true
}

function goMatchmakingFromBooking(b) {
  if (b.linked_post?._id) {
    router.push({ path: '/community', query: { post: String(b.linked_post._id) } })
    return
  }
  const targetId = b.bookings?.[0]?._id || b._id
  if (!targetId) return
  router.push({ path: '/community', query: { 'from-booking': String(targetId) } })
}

function goToVenue(b) {
  if (b.venue?._id) {
    router.push({ name: 'venue-detail', params: { id: b.venue.slug || b.venue._id } })
  }
}

function goToRateVenue(b) {
  if (b.venue?._id) {
    router.push({
      name: 'venue-detail',
      params: { id: b.venue.slug || b.venue._id },
      hash: '#reviews',
    })
  }
}

onMounted(() => {
  fetchBookings()
  fetchMyEquipmentRentals()
  clockIntervalId = setInterval(() => {
    nowMs.value = Date.now()
  }, 60000)
})

onUnmounted(() => {
  if (clockIntervalId) clearInterval(clockIntervalId)
})
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20">
    <!-- Hero Header Banner -->
    <header class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-8 pb-10 px-4 sm:px-6 lg:px-8">
      <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-emerald-200/30 blur-3xl"></div>

      <div class="mx-auto max-w-7xl relative">
        <!-- Top Badge & Quick Actions Bar -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-xs" />
            <span>Lịch sử thi đấu &amp; Phiếu thuê dụng cụ</span>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <RouterLink
              to="/search"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-[#BEEA4E] shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
              <span>Tìm &amp; Đặt sân mới</span>
            </RouterLink>

            <RouterLink
              to="/profile"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-user-gear" />
              <span>Hồ sơ của tôi</span>
            </RouterLink>
          </div>
        </div>

        <!-- Title & View Mode Switcher -->
        <div class="mt-2 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div class="space-y-4 max-w-3xl mt-2 text-left">
            <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-black leading-tight drop-shadow-md">
              Theo dõi dễ dàng.<br />
              <span class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1">
                Lịch đặt sân của tôi.
              </span>
            </h1>

            <p class="max-w-2xl text-sm sm:text-base text-slate-700 font-medium leading-relaxed">
              Theo dõi thời khóa biểu thi đấu tuần, nhận vé điện tử QR, chia tiền VietQR cùng đồng đội và kiểm tra trạng thái phiếu thuê dụng cụ tại từng cơ sở.
            </p>
          </div>

          <!-- View Mode Switcher Pills -->
          <div class="inline-flex flex-wrap rounded-2xl border-2 border-slate-900/10 bg-white p-1.5 shadow-sm shrink-0 gap-1">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              :class="
                viewMode === 'timetable'
                  ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              "
              @click="switchViewMode('timetable')"
            >
              <font-awesome-icon icon="fa-solid fa-calendar-days" />
              <span>Thời khóa biểu</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              :class="
                viewMode === 'list'
                  ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              "
              @click="switchViewMode('list')"
            >
              <font-awesome-icon icon="fa-solid fa-list-check" />
              <span>Danh sách chi tiết</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer font-body tabular-nums"
              :class="
                viewMode === 'equipment'
                  ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              "
              @click="switchViewMode('equipment')"
            >
              <font-awesome-icon icon="fa-solid fa-bag-shopping" />
              <span>Phiếu thuê dụng cụ ({{ equipmentRentals.length }})</span>
            </button>
          </div>
        </div>

        <!-- Global Stats Matrix Cards -->
        <div class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div
            class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
            :class="selectedTab === 'all' && viewMode === 'list' ? 'border-[#96c421] ring-1 ring-[#96c421]' : 'border-slate-200'"
            @click="selectedTab = 'all'; switchViewMode('list')"
          >
            <font-awesome-icon icon="fa-solid fa-receipt" class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-blue-600/10" />
            <div class="relative z-10">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[10px] uppercase font-bold text-slate-500">Tất cả đơn đặt</span>
                <font-awesome-icon icon="fa-solid fa-receipt" class="text-xs text-blue-600" />
              </div>
              <strong class="block font-display text-2xl font-black text-slate-900">{{ bookings.length }}</strong>
              <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">Tổng số giao dịch</span>
            </div>
          </div>

          <div
            class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
            :class="selectedTab === 'upcoming' && viewMode === 'list' ? 'border-[#96c421] ring-1 ring-[#96c421]' : 'border-slate-200'"
            @click="selectedTab = 'upcoming'; switchViewMode('list')"
          >
            <font-awesome-icon icon="fa-solid fa-clock" class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-emerald-600/10" />
            <div class="relative z-10">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[10px] uppercase font-bold text-slate-500">Sắp diễn ra</span>
                <font-awesome-icon icon="fa-solid fa-clock" class="text-xs text-emerald-600" />
              </div>
              <strong class="block font-display text-2xl font-black text-emerald-700">{{ upcomingBookings.length }}</strong>
              <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">Trận đấu sắp tới</span>
            </div>
          </div>

          <div
            class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
            :class="selectedTab === 'pending' && viewMode === 'list' ? 'border-[#96c421] ring-1 ring-[#96c421]' : 'border-slate-200'"
            @click="selectedTab = 'pending'; switchViewMode('list')"
          >
            <font-awesome-icon icon="fa-solid fa-hourglass-start" class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-orange-500/10" />
            <div class="relative z-10">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[10px] uppercase font-bold text-slate-500">Chờ xác nhận</span>
                <font-awesome-icon icon="fa-solid fa-hourglass-half" class="text-xs text-orange-500" />
              </div>
              <strong class="block font-display text-2xl font-black text-amber-600">{{ pendingCount }}</strong>
              <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">Chờ chủ sân duyệt</span>
            </div>
          </div>

          <div
            class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
            :class="selectedTab === 'completed' && viewMode === 'list' ? 'border-[#96c421] ring-1 ring-[#96c421]' : 'border-slate-200'"
            @click="selectedTab = 'completed'; switchViewMode('list')"
          >
            <font-awesome-icon icon="fa-solid fa-circle-check" class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-slate-600/10" />
            <div class="relative z-10">
              <div class="flex items-center gap-1.5 mb-1">
                <span class="text-[10px] uppercase font-bold text-slate-500">Đã hoàn thành</span>
                <font-awesome-icon icon="fa-solid fa-circle-check" class="text-xs text-slate-600" />
              </div>
              <strong class="block font-display text-2xl font-black text-slate-900">{{ completedCount }}</strong>
              <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">Đã hoàn tất thi đấu</span>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Content Section -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
      <MyBookingsTimetableSection
        v-if="viewMode === 'timetable'"
        :bookings="bookings"
        :week-offset="currentWeekOffset"
        @prev-week="currentWeekOffset--"
        @next-week="currentWeekOffset++"
        @reset-week="currentWeekOffset = 0"
        @go-venue="goToVenue"
        @go-matchmaking="goMatchmakingFromBooking"
        @open-split-bill="openSplitBillModal"
      />

      <MyBookingsListSection
        v-else-if="viewMode === 'list'"
        v-model:selected-tab="selectedTab"
        v-model:search-query="searchQuery"
        :bookings="bookings"
        :loading="loading"
        :error-msg="errorMsg"
        :paying-deposit-id="payingDepositId"
        :now-ms="nowMs"
        @retry="fetchBookings"
        @go-venue="goToVenue"
        @go-rate="goToRateVenue"
        @go-matchmaking="goMatchmakingFromBooking"
        @open-ticket="openTicketModal"
        @open-split-bill="openSplitBillModal"
        @pay-deposit="payDepositVNPay"
        @open-cancel="openCancelBookingModal"
        @open-dispute="handleReportDispute"
      />

      <MyEquipmentRentalsSection
        v-else-if="viewMode === 'equipment'"
        v-model:status-filter="equipmentStatusFilter"
        v-model:search-query="searchQuery"
        :rentals="equipmentRentals"
        :loading="loadingEquipmentRentals"
        :paying-rental-id="payingRentalId"
        :cancelling-rental-id="cancellingRentalId"
        :now-ms="nowMs"
        @pay-rental="payRentalVNPay"
        @prompt-cancel-rental="openCancelRentalModal"
      />
    </main>

    <!-- Modal Hủy đặt sân / Hủy phiếu thuê dụng cụ -->
    <Teleport to="body">
      <div
        v-if="showCancelModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showCancelModal = false"
      >
        <div class="w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden">
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
            <div class="flex items-center gap-2">
              <div class="h-8 w-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <font-awesome-icon icon="fa-solid fa-triangle-exclamation" class="text-xs" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                {{ cancelModalMode === 'rental' ? 'Xác nhận hủy phiếu thuê dụng cụ' : 'Xác nhận hủy đặt sân' }}
              </h3>
            </div>

            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="showCancelModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="overflow-y-auto flex-1 p-6 space-y-3">
            <p v-if="cancelModalMode === 'rental'" class="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn hủy phiếu giữ dụng cụ
              <strong>{{ cancelTarget?.rental_code }}</strong> tại
              <strong>{{ cancelTarget?.venue_id?.name || 'cơ sở sân' }}</strong>? Số lượng dụng cụ đang giữ kho sẽ được giải phóng ngay.
            </p>
            <p v-else class="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn hủy đơn đặt tại
              <strong>{{ cancelTarget?.venue?.name || 'cơ sở sân này' }}</strong>?
              Lưu ý: Đơn đã xác nhận hoặc đã đặt cọc chỉ được tự hủy trực tuyến trước giờ thi đấu tối thiểu theo quy định của hệ thống.
            </p>

            <div>
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                Lý do hủy
              </label>
              <textarea
                v-model="cancelReason"
                rows="3"
                placeholder="Ví dụ: Bận việc đột xuất, đổi thời gian thi đấu, thời tiết..."
                class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              :disabled="cancelSubmitting"
              @click="showCancelModal = false"
            >
              Giữ lại
            </button>

            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-extrabold uppercase text-white shadow-sm transition cursor-pointer disabled:opacity-50"
              :disabled="cancelSubmitting"
              @click="submitCancel"
            >
              {{ cancelSubmitting ? 'Đang xử lý...' : 'Xác nhận hủy' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Khiếu nại / Hoàn cọc -->
    <Teleport to="body">
      <div
        v-if="showDisputeModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showDisputeModal = false"
      >
        <div class="w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden">
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
            <div class="flex items-center gap-2">
              <div class="h-8 w-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <font-awesome-icon icon="fa-solid fa-flag" class="text-xs" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                Gửi khiếu nại / Yêu cầu hoàn cọc
              </h3>
            </div>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="showDisputeModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="overflow-y-auto flex-1 p-6 space-y-3">
            <p class="text-xs text-slate-600 font-medium leading-relaxed">
              Gửi yêu cầu đối soát hoàn tiền cọc tới Ban quản trị PlayNEX đối với đơn đặt tại
              <strong>{{ disputeTarget?.venue?.name || 'cơ sở sân' }}</strong>.
            </p>
            <div>
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                Lý do khiếu nại chi tiết (tối thiểu 10 ký tự)
              </label>
              <textarea
                v-model="disputeReason"
                rows="4"
                placeholder="VD: Sân đóng cửa không thông báo trước, trùng sân tại quầy, mưa ngập không thể thi đấu..."
                class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              :disabled="disputeSubmitting"
              @click="showDisputeModal = false"
            >
              Đóng
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-extrabold uppercase text-white shadow-sm transition cursor-pointer disabled:opacity-50"
              :disabled="disputeSubmitting"
              @click="submitDispute"
            >
              {{ disputeSubmitting ? 'Đang gửi...' : 'Gửi khiếu nại' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Vé Điện Tử QR Check-in & Xuất Hóa Đơn PDF -->
    <BookingTicketModal v-model="showTicketModal" :booking-id="activeTicketBookingId" />

    <!-- Modal Chia Tiền Quỹ Kèo Tự Động & VietQR -->
    <SmartSplitBillModal
      v-model="showSplitBillModal"
      :booking-id="activeSplitBookingId"
      @updated="fetchBookings"
    />
  </div>
</template>
