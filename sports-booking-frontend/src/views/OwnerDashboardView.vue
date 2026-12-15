<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'
import { redirectToRealVNPayGateway } from '../utils/vnpayRedirect'

import BookingTicketModal from '../components/booking/BookingTicketModal.vue'
import OwnerQrCheckinModal from '../components/owner/OwnerQrCheckinModal.vue'
import OwnerCourtPricingModal from '../components/owner/OwnerCourtPricingModal.vue'
import OwnerEquipmentModal from '../components/owner/OwnerEquipmentModal.vue'
import OwnerWalkInModal from '../components/owner/OwnerWalkInModal.vue'
import OwnerVenueFormModal from '../components/owner/OwnerVenueFormModal.vue'
import OwnerScheduleBookingsTab from '../components/owner/OwnerScheduleBookingsTab.vue'
import OwnerVenuesCourtsTab from '../components/owner/OwnerVenuesCourtsTab.vue'
import OwnerEquipmentManagementTab from '../components/owner/OwnerEquipmentManagementTab.vue'
import OwnerFinanceCommissionTab from '../components/owner/OwnerFinanceCommissionTab.vue'
import OwnerReviewsTab from '../components/owner/OwnerReviewsTab.vue'
import ReasonPicker from '../components/common/ReasonPicker.vue'

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

const activeTab = ref('schedule')
const loading = ref(true)

const venues = ref([])
const selectedVenueId = ref('')
const courts = ref([])
const bookings = ref([])
const venuePendingCounts = ref({})
const unansweredReviewsCount = ref(0)
const activeEquipmentSlipsCount = ref(0)

const revenueReport = ref({
  venuesReport: [],
  totals: {
    grossRevenue: 0,
    totalBookings: 0,
    completedBookings: 0,
    unsettledCommission: 0,
    settledCommission: 0,
    netRevenue: 0,
  },
})

const showVenueFormModal = ref(false)
const activeEditingVenue = ref(null)

const showCourtPricingModal = ref(false)
const activeEditingCourt = ref(null)
const showEquipmentModal = ref(false)

const showWalkInModal = ref(false)
const walkInPrefill = reactive({
  courtId: '',
  date: '',
  startHour: null,
})

const showQrCheckinModal = ref(false)
const showOwnerInvoiceModal = ref(false)
const activeOwnerInvoiceBookingId = ref('')

const showCustomerModal = ref(false)
const activeCustomer = ref(null)

const showCancelModal = ref(false)
const activeCancelBookingIds = ref([])
const cancelReason = ref('')
const cancellingBooking = ref(false)

const showDisputeResponseModal = ref(false)
const activeDisputeBooking = ref(null)
const disputeResponseText = ref('')
const submittingDisputeResponse = ref(false)

const confirmingBookingId = ref(null)
const settlingCommission = ref(false)
const highlightedBookingId = ref('')
const lastHandledDeepLinkKey = ref('')

const selectedVenue = computed(
  () => venues.value.find((v) => v._id === selectedVenueId.value) || null
)

const totalPendingCount = computed(() =>
  Object.values(venuePendingCounts.value).reduce((sum, n) => sum + Number(n || 0), 0)
)

const selectedVenueStats = computed(() => {
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const todayEndMs = new Date(`${todayStr}T23:59:59.999+07:00`).getTime()
  const sevenDaysStartMs = new Date(`${todayStr}T00:00:00.000+07:00`).getTime() - 6 * 86400000
  let todayBookings = 0
  let weekRevenue = 0
  const seenTodayGroups = new Set()

  for (const b of bookings.value || []) {
    if (b.status === 'cancelled' || b.dispute_status === 'refunded') continue
    const startDate = new Date(b.start_time)
    const startMs = startDate.getTime()
    const bDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
      startDate
    )
    if (bDateStr === todayStr) {
      if (b.group_id) {
        const gid = String(b.group_id)
        if (!seenTodayGroups.has(gid)) {
          seenTodayGroups.add(gid)
          todayBookings += 1
        }
      } else {
        todayBookings += 1
      }
    }
    const isRevenueRecognized = b.status === 'confirmed' || b.status === 'completed'
    if (isRevenueRecognized && startMs >= sevenDaysStartMs && startMs <= todayEndMs) {
      weekRevenue += Number(b.total_price || 0)
    }
  }
  return {
    pending: venuePendingCounts.value[selectedVenueId.value] || 0,
    todayBookings,
    weekRevenue,
  }
})

async function fetchVenues() {
  const { data } = await api.get('/venues/mine')
  venues.value = data?.data?.venues || []
  const queryVenueId = String(route.query?.venueId || '').trim()
  if (queryVenueId && venues.value.some((v) => String(v._id) === queryVenueId)) {
    selectedVenueId.value = queryVenueId
  } else if (venues.value.length && !venues.value.some((v) => v._id === selectedVenueId.value)) {
    const firstApproved = venues.value.find((v) => v.status === 'approved')
    selectedVenueId.value = (firstApproved || venues.value[0])._id
  }
}

async function fetchCourts() {
  if (!selectedVenueId.value) {
    courts.value = []
    return
  }
  const { data } = await api.get(`/venues/${selectedVenueId.value}/courts`, {
    params: { includeInactive: 'true' },
  })
  courts.value = data?.data?.courts || []
}

async function fetchBookings() {
  if (!selectedVenueId.value) {
    bookings.value = []
    return
  }
  const { data } = await api.get(`/bookings/venue/${selectedVenueId.value}`)
  bookings.value = data?.data?.bookings || []
}

async function fetchUnansweredReviewsBadge() {
  if (!selectedVenueId.value) {
    unansweredReviewsCount.value = 0
    return
  }
  try {
    const { data } = await api.get(`/ratings/venue/${selectedVenueId.value}`)
    const list = data?.data?.ratings || []
    unansweredReviewsCount.value = list.filter((r) => !r.owner_reply).length
  } catch {
    unansweredReviewsCount.value = 0
  }
}

async function fetchRevenueReport(params = { period: 'this_month', comparisonMode: 'same_pace' }) {
  try {
    const { data } = await api.get('/bookings/owner/revenue-report', { params })
    if (data?.data) revenueReport.value = data.data
  } catch (err) {
    console.error('Lỗi tải báo cáo doanh thu:', err)
  }
}

async function fetchPendingCountsForAllVenues() {
  if (!venues.value.length) return
  const counts = {}
  await Promise.allSettled(
    venues.value.map(async (v) => {
      try {
        const { data } = await api.get(`/bookings/venue/${v._id}`, {
          params: { status: 'pending' },
        })
        const list = data?.data?.bookings || []
        const seen = new Set()
        let count = 0
        for (const b of list) {
          if (b.status !== 'pending') continue
          if (b.group_id) {
            const gid = String(b.group_id)
            if (seen.has(gid)) continue
            seen.add(gid)
          }
          count += 1
        }
        counts[v._id] = count
      } catch {
        counts[v._id] = 0
      }
    })
  )
  venuePendingCounts.value = counts
}

async function fetchActiveEquipmentBadge() {
  if (!selectedVenueId.value) {
    activeEquipmentSlipsCount.value = 0
    return
  }
  try {
    const { data } = await api.get('/equipment-rentals/owner/workspace', {
      params: { venueId: selectedVenueId.value },
    })
    const st = data?.data?.stats || {}
    activeEquipmentSlipsCount.value = Number(st.reservedCount || 0) + Number(st.handedOverCount || 0)
  } catch {
    activeEquipmentSlipsCount.value = 0
  }
}

async function refreshVenueData() {
  await Promise.all([
    fetchCourts(),
    fetchBookings(),
    fetchPendingCountsForAllVenues(),
    fetchRevenueReport(),
    fetchUnansweredReviewsBadge(),
    fetchActiveEquipmentBadge(),
  ])
}

const OWNER_TABS = ['schedule', 'venues', 'equipment', 'finance', 'reviews']

function resolveOwnerTabFromRoute() {
  const paramTab = String(route.params?.tab || '').trim()
  if (OWNER_TABS.includes(paramTab)) return paramTab
  const queryTab = String(route.query?.tab || '').trim()
  if (OWNER_TABS.includes(queryTab)) return queryTab
  return 'schedule'
}

function switchOwnerTab(tabId) {
  if (!OWNER_TABS.includes(tabId)) return
  activeTab.value = tabId
  const targetPath = tabId === 'schedule' ? '/owner/dashboard' : `/owner/${tabId}`
  if (route.path !== targetPath) {
    router.push(targetPath)
  }
}

watch(
  () => [route.params?.tab, route.query?.tab],
  () => {
    activeTab.value = resolveOwnerTabFromRoute()
  },
  { immediate: true }
)

// Tự động định vị đúng đơn đặt sân & mở modal giải trình nếu đi từ thông báo deep-link
function applyDeepLinkBookingAction() {
  const queryBookingId = String(route.query?.bookingId || '').trim()
  const queryAction = String(route.query?.action || '').trim()
  if (!queryBookingId) return

  const key = `${selectedVenueId.value}:${queryBookingId}:${queryAction}`
  if (lastHandledDeepLinkKey.value === key) return

  const matched = (bookings.value || []).find(
    (b) => String(b._id) === queryBookingId || (b.group_id && String(b.group_id) === queryBookingId)
  )
  if (!matched) return

  lastHandledDeepLinkKey.value = key
  highlightedBookingId.value = String(matched._id)

  if (queryAction === 'dispute' && matched.dispute_status === 'reported') {
    openDisputeResponseModal({ type: 'single', booking: matched })
  }

  setTimeout(() => {
    if (highlightedBookingId.value === String(matched._id)) {
      highlightedBookingId.value = ''
    }
  }, 6000)
}

watch(
  () => [route.query?.venueId, route.query?.bookingId, route.query?.action],
  async ([qVenueId, qBookingId]) => {
    const targetVenue = String(qVenueId || '').trim()
    if (targetVenue && venues.value.some((v) => String(v._id) === targetVenue)) {
      if (String(selectedVenueId.value) !== targetVenue) {
        selectedVenueId.value = targetVenue
        return
      }
    }
    if (qBookingId && bookings.value.length) {
      applyDeepLinkBookingAction()
    }
  }
)

onMounted(async () => {
  activeTab.value = resolveOwnerTabFromRoute()
  try {
    await fetchVenues()
    await refreshVenueData()
    applyDeepLinkBookingAction()
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể tải dữ liệu trung tâm chủ sân.',
      'error',
      5000
    )
  } finally {
    loading.value = false
  }
})

watch(selectedVenueId, async (newId) => {
  if (!newId) return
  await Promise.all([
    fetchCourts(),
    fetchBookings(),
    fetchUnansweredReviewsBadge(),
    fetchActiveEquipmentBadge(),
  ])
  applyDeepLinkBookingAction()
})

function openCreateVenueModal() {
  activeEditingVenue.value = null
  showVenueFormModal.value = true
}

function openEditVenueModal(venue) {
  activeEditingVenue.value = venue || selectedVenue.value
  showVenueFormModal.value = true
}

async function onVenueSaved(savedVenue) {
  await fetchVenues()
  if (savedVenue?._id) {
    selectedVenueId.value = savedVenue._id
  }
  await refreshVenueData()
}

function openCourtModal(court = null) {
  activeEditingCourt.value = court
  showCourtPricingModal.value = true
}

async function toggleCourtStatus(court) {
  try {
    const { data } = await api.patch(`/courts/${court._id}/toggle-status`)
    const idx = courts.value.findIndex((c) => c._id === court._id)
    if (idx !== -1) courts.value[idx] = data.data.court
    toastStore.show('Đã cập nhật trạng thái hoạt động của sân con.', 'success', 3500)
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể thay đổi trạng thái sân con.',
      'error',
      4500
    )
  }
}

// Walk-in POS & Booking Handlers
function openWalkInModal(prefill = null) {
  walkInPrefill.courtId = prefill?.courtId || ''
  walkInPrefill.date = prefill?.date || ''
  walkInPrefill.startHour = typeof prefill?.startHour === 'number' ? prefill.startHour : null
  showWalkInModal.value = true
}

async function updateBookingStatus(bookingId, updates) {
  await api.patch(`/bookings/${bookingId}/status`, updates)
}

async function handleConfirmRow(row) {
  try {
    const targets = row.type === 'group' ? row.bookings : [row.booking]
    const pendingTargets = targets.filter((b) => b.status === 'pending')
    for (const b of pendingTargets) {
      await updateBookingStatus(b._id, { status: 'confirmed' })
    }
    toastStore.show('Đã xác nhận lịch đặt sân cho khách hàng.', 'success', 3500)
    await refreshVenueData()
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể duyệt đơn đặt sân.', 'error', 4500)
  }
}

async function handleConfirmPlayed(bookingId) {
  confirmingBookingId.value = bookingId
  try {
    const { data } = await api.patch(`/bookings/${bookingId}/owner-confirm-play`)
    toastStore.show(
      data?.message || 'Đã xác nhận hoàn thành ca chơi và ghi nhận thu tiền.',
      'success',
      4500
    )
    await refreshVenueData()
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể xác nhận hoàn thành ca chơi.', 'error', 4500)
  } finally {
    confirmingBookingId.value = null
  }
}

function openInvoiceModal(row) {
  const id = row.type === 'group' ? row.bookings[0]?._id : row.booking?._id
  if (!id) return
  activeOwnerInvoiceBookingId.value = String(id)
  showOwnerInvoiceModal.value = true
}

function openCustomerModal(user) {
  activeCustomer.value = user
  showCustomerModal.value = true
}

function openCancelModal(row) {
  cancelReason.value = ''
  if (row?.type === 'group') {
    activeCancelBookingIds.value = row.bookings.map((b) => b._id)
  } else if (row?.type === 'single' && row.booking?._id) {
    activeCancelBookingIds.value = [row.booking._id]
  } else {
    activeCancelBookingIds.value = []
  }
  showCancelModal.value = true
}

function openDisputeResponseModal(row) {
  const primary = row?.type === 'group' ? row.bookings?.[0] : row?.booking
  if (!primary?._id) return
  activeDisputeBooking.value = primary
  disputeResponseText.value = primary.owner_dispute_response || ''
  showDisputeResponseModal.value = true
}

async function submitDisputeResponse() {
  if (!activeDisputeBooking.value?._id || submittingDisputeResponse.value) return
  const clean = disputeResponseText.value.trim()
  if (clean.length < 5) {
    toastStore.show('Vui lòng nhập nội dung giải trình ít nhất 5 ký tự.', 'warning', 4000)
    return
  }
  submittingDisputeResponse.value = true
  try {
    const { data } = await api.patch(`/bookings/${activeDisputeBooking.value._id}/dispute-response`, {
      response: clean,
    })
    showDisputeResponseModal.value = false
    toastStore.show(
      data?.message || 'Đã gửi nội dung giải trình của Chủ sân tới Ban quản trị!',
      'success',
      4500
    )
    await refreshVenueData()
  } catch (err) {
    toastStore.show(
      err.response?.data?.errors?.[0]?.msg ||
        err.response?.data?.message ||
        'Không thể gửi giải trình khiếu nại.',
      'error',
      5000
    )
  } finally {
    submittingDisputeResponse.value = false
  }
}

async function submitCancel() {
  if (!activeCancelBookingIds.value.length) return
  cancellingBooking.value = true
  try {
    for (const id of activeCancelBookingIds.value) {
      await updateBookingStatus(id, {
        status: 'cancelled',
        reason: cancelReason.value.trim(),
      })
    }
    showCancelModal.value = false
    activeCancelBookingIds.value = []
    cancelReason.value = ''
    toastStore.show('Đã hủy lịch đặt sân và gửi thông báo tới khách hàng.', 'success', 4000)
    await refreshVenueData()
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể hủy đơn đặt sân.', 'error', 5000)
  } finally {
    cancellingBooking.value = false
  }
}

// VNPay Commission Settlement
async function handleSettleCommission(venueId = undefined) {
  settlingCommission.value = true
  try {
    const { data } = await api.post(
      '/payment/create-commission-vnpay-url',
      venueId ? { venueId } : {}
    )
    if (data?.success && data?.data?.paymentUrl) {
      toastStore.show('Đang chuyển sang Cổng Thanh Toán VNPay thực tế...', 'success', 3000)
      redirectToRealVNPayGateway({
        paymentUrl: data.data.paymentUrl,
        txnRef: data.data.txnRef || '',
        createDate: data.data.createDate || '',
        bookingId: `COMM_${Date.now().toString().slice(-6)}`,
        amount: data.data.amount,
        orderInfo: data.data.orderInfo || 'Quyet toan hoa hong PlayNEX',
      })
    }
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể khởi tạo giao dịch quyết toán VNPay.',
      'error',
      5000
    )
  } finally {
    settlingCommission.value = false
  }
}

function jumpToVenueSchedule(venueId) {
  selectedVenueId.value = venueId
  switchOwnerTab('schedule')
}
</script>

<template>
  <div class="min-h-screen bg-[#F8FAFC] text-slate-900 font-body antialiased pb-16">
    <header class="border-b border-slate-200/80 bg-white">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-0 space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div class="min-w-0">
            <div class="flex items-center gap-2.5 flex-wrap">
              <h1 class="font-body text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
                Quản lý cơ sở &amp; Vận hành sân
              </h1>
              <span
                v-if="totalPendingCount > 0"
                class="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700 tabular-nums"
              >
                <span class="h-1.5 w-1.5 rounded-full bg-rose-600"></span>
                {{ totalPendingCount }} đơn chờ duyệt
              </span>
            </div>
            <p class="text-xs text-slate-500 mt-1">
              Điều phối lịch sân, nhận khách vãng lai, quản lý kho dụng cụ và đối soát hoa hồng với PlayNEX.
            </p>
          </div>

          <div class="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer"
              @click="showQrCheckinModal = true"
            >
              <font-awesome-icon icon="fa-solid fa-qrcode" class="text-slate-500" />
              <span>Soát vé QR</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition cursor-pointer"
              @click="openCreateVenueModal"
            >
              <font-awesome-icon icon="fa-solid fa-plus" class="text-slate-500" />
              <span>Thêm cơ sở</span>
            </button>

            <button
              v-if="selectedVenue"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer shadow-xs"
              @click="openWalkInModal(null)"
            >
              <font-awesome-icon icon="fa-solid fa-calendar-plus" class="text-[#BEEA4E]" />
              <span>Đặt tại quầy / Khóa lịch</span>
            </button>
          </div>
        </div>

        <div
          v-if="venues.length"
          class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-3 border-t border-slate-100"
        >
          <div class="flex items-center gap-2.5 flex-wrap">
            <label for="owner-venue-select" class="text-xs font-medium text-slate-500">
              Cơ sở:
            </label>
            <select
              id="owner-venue-select"
              v-model="selectedVenueId"
              class="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none max-w-xs sm:max-w-md"
            >
              <option v-for="v in venues" :key="v._id" :value="v._id">
                {{ v.name }}
                {{
                  v.status === 'pending'
                    ? '(Chờ duyệt)'
                    : v.status === 'locked'
                      ? '(Đang khóa)'
                      : v.status === 'rejected'
                        ? '(Cần sửa hồ sơ)'
                        : v.isArchived
                          ? '(Tạm ngưng)'
                          : ''
                }}
                {{ venuePendingCounts[v._id] ? `· ${venuePendingCounts[v._id]} chờ duyệt` : '' }}
              </option>
            </select>
          </div>

          <div class="flex items-center gap-2 flex-wrap text-xs tabular-nums">
            <div class="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/80 px-2.5 py-1.5 text-slate-600">
              <span>Ca hôm nay:</span>
              <strong class="font-bold text-slate-900">{{ selectedVenueStats.todayBookings }}</strong>
            </div>
            <div class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50/80 border border-emerald-200/60 px-2.5 py-1.5 text-emerald-800">
              <span>7 ngày:</span>
              <strong class="font-bold text-emerald-950">{{ formatVND(selectedVenueStats.weekRevenue) }}</strong>
            </div>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition cursor-pointer"
              :class="
                revenueReport.totals.unsettledCommission > 0
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              "
              @click="switchOwnerTab('finance')"
            >
              <span>Phí sàn chưa nộp:</span>
              <strong class="font-bold">{{ formatVND(revenueReport.totals.unsettledCommission) }}</strong>
              <span
                v-if="revenueReport.totals.unsettledCommission > 0"
                class="ml-0.5 rounded bg-rose-600 px-1.5 py-0.2 text-[10px] font-bold text-white"
              >
                Nộp ngay
              </span>
            </button>
          </div>
        </div>

        <nav v-if="venues.length" class="flex items-center gap-1 overflow-x-auto pt-1">
          <button
            v-for="tab in [
              {
                id: 'schedule',
                label: 'Lịch sân & Đơn đặt',
                icon: 'fa-solid fa-calendar-days',
                badge: selectedVenueStats.pending,
                badgeCls: 'bg-rose-600 text-white',
              },
              {
                id: 'venues',
                label: 'Cơ sở & Sân con',
                icon: 'fa-solid fa-layer-group',
                badge: venues.length,
                badgeCls: 'bg-slate-200/80 text-slate-700',
              },
              {
                id: 'equipment',
                label: 'Kho & Dụng cụ',
                icon: 'fa-solid fa-bag-shopping',
                badge: activeEquipmentSlipsCount,
                badgeCls: 'bg-emerald-600 text-white',
              },
              {
                id: 'finance',
                label: 'Doanh thu & Thanh toán sàn',
                icon: 'fa-solid fa-chart-column',
                badge: revenueReport.totals.unsettledCommission > 0 ? '!' : 0,
                badgeCls: 'bg-rose-600 text-white',
              },
              {
                id: 'reviews',
                label: 'Đánh giá',
                icon: 'fa-solid fa-star',
                badge: unansweredReviewsCount,
                badgeCls: 'bg-amber-400 text-slate-950',
              },
            ]"
            :key="tab.id"
            type="button"
            class="inline-flex items-center gap-2 border-b-2 px-3.5 py-3 text-xs font-semibold whitespace-nowrap transition cursor-pointer"
            :class="
              activeTab === tab.id
                ? 'border-slate-900 text-slate-950'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            "
            @click="switchOwnerTab(tab.id)"
          >
            <font-awesome-icon :icon="tab.icon" class="text-[11px]" :class="activeTab === tab.id ? 'text-slate-900' : 'text-slate-400'" />
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.badge"
              class="rounded-full px-1.5 py-0.2 text-[10px] tabular-nums font-bold"
              :class="tab.badgeCls"
            >
              {{ tab.badge }}
            </span>
          </button>
        </nav>
      </div>
    </header>

    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-6">
      <div v-if="loading" class="space-y-4">
        <div class="h-36 rounded-3xl bg-slate-200/70 animate-pulse"></div>
        <div class="h-80 rounded-3xl bg-slate-200/70 animate-pulse"></div>
      </div>

      <section
        v-else-if="!venues.length"
        class="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 text-center max-w-2xl mx-auto shadow-sm mt-8"
      >
        <div class="mx-auto h-14 w-14 rounded-2xl bg-[#F3FCE0] border border-[#BEEA4E] flex items-center justify-center text-slate-900 mb-4">
          <font-awesome-icon icon="fa-solid fa-building-columns" class="text-xl" />
        </div>
        <h2 class="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
          Khởi tạo cơ sở sân thể thao đầu tiên của bạn
        </h2>
        <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
          Tài khoản Đối tác Chủ sân của bạn đã sẵn sàng. Hãy đăng ký thông tin cơ sở sân kèm giấy phép kinh doanh để Ban quản trị PlayNEX phê duyệt và mở lịch đặt trực tuyến.
        </p>
        <button
          type="button"
          class="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm border border-slate-900/15 cursor-pointer"
          @click="openCreateVenueModal"
        >
          <font-awesome-icon icon="fa-solid fa-plus" />
          <span>Đăng ký cơ sở sân ngay</span>
        </button>
      </section>

      <template v-else>
        <OwnerScheduleBookingsTab
          v-if="activeTab === 'schedule'"
          :venue="selectedVenue"
          :courts="courts"
          :bookings="bookings"
          :confirming-booking-id="confirmingBookingId"
          :highlighted-booking-id="highlightedBookingId"
          @open-walk-in="openWalkInModal"
          @confirm-row="handleConfirmRow"
          @confirm-played="handleConfirmPlayed"
          @open-invoice="openInvoiceModal"
          @open-cancel="openCancelModal"
          @open-dispute-response="openDisputeResponseModal"
          @open-customer="openCustomerModal"
          @switch-to-venues="activeTab = 'venues'"
        />

        <OwnerVenuesCourtsTab
          v-else-if="activeTab === 'venues'"
          :venues="venues"
          :selected-venue-id="selectedVenueId"
          :courts="courts"
          :venue-pending-counts="venuePendingCounts"
          @select-venue="selectedVenueId = $event"
          @open-create-venue="openCreateVenueModal"
          @open-edit-venue="openEditVenueModal"
          @open-court-modal="openCourtModal"
          @toggle-court-status="toggleCourtStatus"
          @open-equipment-modal="showEquipmentModal = true"
        />

        <OwnerEquipmentManagementTab
          v-else-if="activeTab === 'equipment'"
          :venue="selectedVenue"
          :courts="courts"
          @open-equipment-catalog="showEquipmentModal = true"
          @updated="onVenueSaved"
        />

        <OwnerFinanceCommissionTab
          v-else-if="activeTab === 'finance'"
          :revenue-report="revenueReport"
          :venues="venues"
          :settling-commission="settlingCommission"
          @settle-commission="handleSettleCommission"
          @select-venue-schedule="jumpToVenueSchedule"
          @report-updated="revenueReport = $event"
        />

        <OwnerReviewsTab
          v-else-if="activeTab === 'reviews'"
          :venue="selectedVenue"
          @unanswered-count-change="unansweredReviewsCount = $event"
        />
      </template>
    </main>

    <OwnerVenueFormModal
      v-model="showVenueFormModal"
      :venue="activeEditingVenue"
      @saved="onVenueSaved"
    />

    <OwnerCourtPricingModal
      v-model="showCourtPricingModal"
      :venue-id="selectedVenueId"
      :court="activeEditingCourt"
      @saved="fetchCourts"
    />

    <OwnerEquipmentModal
      v-model="showEquipmentModal"
      :venue="selectedVenue"
      @saved="onVenueSaved"
    />

    <OwnerWalkInModal
      v-model="showWalkInModal"
      :venue="selectedVenue"
      :courts="courts"
      :initial-court-id="walkInPrefill.courtId"
      :initial-date="walkInPrefill.date"
      :initial-start-hour="walkInPrefill.startHour"
      @created="refreshVenueData"
    />

    <OwnerQrCheckinModal
      v-model="showQrCheckinModal"
      @checked-in="fetchBookings"
    />

    <BookingTicketModal
      v-model="showOwnerInvoiceModal"
      :booking-id="activeOwnerInvoiceBookingId"
    />

    <Teleport to="body">
      <div
        v-if="showCustomerModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showCustomerModal = false"
      >
        <div class="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 class="font-display text-base font-extrabold text-slate-900">
              Thông tin người đặt sân
            </h3>
            <button
              type="button"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              @click="showCustomerModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="space-y-2.5 text-xs">
            <div class="flex justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-500 font-semibold">Họ và tên:</span>
              <strong class="text-slate-900">{{ activeCustomer?.name || '—' }}</strong>
            </div>
            <div class="flex justify-between py-1.5 border-b border-slate-100">
              <span class="text-slate-500 font-semibold">Số điện thoại:</span>
              <strong class="text-slate-900 font-mono">{{ activeCustomer?.phone || '—' }}</strong>
            </div>
            <div class="flex justify-between py-1.5">
              <span class="text-slate-500 font-semibold">Email:</span>
              <strong class="text-slate-900">{{ activeCustomer?.email || '—' }}</strong>
            </div>
          </div>

          <button
            type="button"
            class="mt-5 w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#BEEA4E] cursor-pointer"
            @click="showCustomerModal = false"
          >
            Đóng
          </button>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="showCancelModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showCancelModal = false"
      >
        <div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 class="font-display text-base font-extrabold text-slate-900">
              Xác nhận hủy lịch đặt sân
            </h3>
            <button
              type="button"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              @click="showCancelModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <p class="text-xs text-slate-600 mb-3">
            Nhập lý do hủy ca chơi để hệ thống gửi thông báo rõ ràng đến khách hàng:
          </p>

          <ReasonPicker
            v-model="cancelReason"
            :options="[
              'Sân đang bảo trì hệ thống điện / mặt sân đột xuất',
              'Thời tiết xấu (mưa lớn / ngập sân) không đảm bảo an toàn',
              'Trùng lịch đặt trực tiếp tại quầy lễ tân',
              'Hủy hộ theo yêu cầu trực tiếp từ khách hàng',
            ]"
            label="Chọn lý do hủy đơn gửi tới khách hàng"
            placeholder="Nhập lý do hủy cụ thể gửi tới khách hàng..."
          />

          <div class="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
              @click="showCancelModal = false"
            >
              Quay lại
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold uppercase text-white cursor-pointer disabled:opacity-50"
              :disabled="cancellingBooking"
              @click="submitCancel"
            >
              {{ cancellingBooking ? 'Đang hủy...' : 'Xác nhận hủy đơn' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div
        v-if="showDisputeResponseModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showDisputeResponseModal = false"
      >
        <div class="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <h3 class="font-display text-base font-extrabold text-slate-900">
              Giải trình đối chứng khiếu nại đơn #{{ String(activeDisputeBooking?._id || '').slice(-6).toUpperCase() }}
            </h3>
            <button
              type="button"
              class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              @click="showDisputeResponseModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-950 mb-4">
            <strong class="block font-extrabold uppercase tracking-wider text-[10px] text-rose-700 mb-1">
              Nội dung khách hàng khiếu nại:
            </strong>
            <p class="leading-relaxed">
              {{ activeDisputeBooking?.dispute_reason || 'Không có mô tả chi tiết.' }}
            </p>
          </div>

          <label class="block text-xs font-bold text-slate-800 mb-1.5">
            Nội dung giải trình từ phía cơ sở sân gửi Ban quản trị PlayNEX:
          </label>
          <textarea
            v-model="disputeResponseText"
            rows="4"
            maxlength="1000"
            placeholder="VD: Sân vẫn mở cửa sáng đèn bình thường từ 18h-20h theo trích xuất camera quầy lễ tân, khách hàng không đến nhận sân..."
            class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none"
          ></textarea>

          <div class="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
              @click="showDisputeResponseModal = false"
            >
              Đóng
            </button>
            <button
              type="button"
              class="rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-extrabold uppercase text-[#BEEA4E] cursor-pointer disabled:opacity-50"
              :disabled="submittingDisputeResponse"
              @click="submitDisputeResponse"
            >
              {{ submittingDisputeResponse ? 'Đang gửi...' : 'Gửi giải trình cho Admin' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
