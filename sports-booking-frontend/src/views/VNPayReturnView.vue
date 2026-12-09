<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import { loadLastVNPaySession } from '../utils/vnpayRedirect'

const route = useRoute()
const auth = useAuthStore()
const toastStore = useToastStore()

const loading = ref(true)
const result = ref(null)
const apiSuccess = ref(false)
const errorMsg = ref('')

// Trạng thái đối soát Server-to-Server QueryDR với VNPay
const queryingDr = ref(false)
const drReport = ref(null)

async function verifyPayment() {
  loading.value = true
  errorMsg.value = ''
  try {
    const queryParams = route.query
    const { data } = await api.get('/payment/vnpay-return', { params: queryParams })
    result.value = data.data
    apiSuccess.value = Boolean(data.success && data.data?.isSuccess && !data.data?.lateConflictRefund)
    if (apiSuccess.value) {
      const msg = data.data?.isCommissionSettlement
        ? 'Quyết toán hoa hồng sàn qua VNPay thành công!'
        : data.data?.isEquipmentRental
          ? 'Thanh toán phiếu thuê dụng cụ qua VNPay thành công!'
          : 'Thanh toán tiền cọc qua cổng VNPay thành công!'
      toastStore.show(msg, 'success', 5000)
    } else {
      errorMsg.value = data.message || 'Giao dịch không thành công hoặc đã bị hủy.'
      toastStore.show(errorMsg.value, 'warning', 6000)
    }
  } catch (err) {
    apiSuccess.value = false
    errorMsg.value =
      err.response?.data?.message || 'Không thể xác thực chữ ký giao dịch từ VNPay. Vui lòng thử đối soát lại.'
    toastStore.show(errorMsg.value, 'error', 6000)
  } finally {
    loading.value = false
  }
}

async function handleQueryDR() {
  if (queryingDr.value) return
  const saved = loadLastVNPaySession()
  const txnRef = String(route.query.vnp_TxnRef || result.value?.txnRef || saved?.txnRef || '').trim()
  const transDate = String(
    route.query.vnp_PayDate || result.value?.payDate || saved?.createDate || ''
  ).trim()

  if (!txnRef || !/^\d{14}$/.test(transDate)) {
    toastStore.show(
      'Chưa đủ tham số vnp_TxnRef hoặc thời gian giao dịch 14 chữ số để truy vấn QueryDR.',
      'warning',
      4500
    )
    return
  }

  queryingDr.value = true
  try {
    const { data } = await api.post('/payment/query-dr', {
      txnRef,
      transDate,
      orderInfo: result.value?.orderInfo || saved?.orderInfo || undefined,
    })
    drReport.value = data?.data || null
    toastStore.show(
      data?.message || 'Đã nhận phản hồi đối soát trực tiếp từ máy chủ VNPay!',
      data?.data?.isSuccess ? 'success' : 'info',
      5000
    )
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể truy vấn đối soát QueryDR lúc này.',
      'error',
      5000
    )
  } finally {
    queryingDr.value = false
  }
}

onMounted(() => {
  verifyPayment()
})

const isSuccess = computed(() => Boolean(apiSuccess.value))
const isCommissionSettlement = computed(() => Boolean(result.value?.isCommissionSettlement))
const isEquipmentRental = computed(() => Boolean(result.value?.isEquipmentRental))
const booking = computed(() => result.value?.booking)
const rental = computed(() => result.value?.rental)
const depositAmount = computed(
  () => result.value?.amount || booking.value?.deposit_amount || rental.value?.rental_fee_total || 0
)
const remainingAmount = computed(() => {
  if (!booking.value?.total_price) return 0
  return Math.max(0, booking.value.total_price - depositAmount.value)
})

const displayOrderCode = computed(() => {
  if (isEquipmentRental.value && rental.value?.rental_code) {
    return rental.value.rental_code
  }
  const raw = String(result.value?.bookingId || '')
  return raw ? `#${raw.slice(-6).toUpperCase()}` : '---'
})

function formatVNPayDate(dateStr) {
  if (!dateStr || dateStr.length < 14) return 'N/A'
  const y = dateStr.slice(0, 4)
  const m = dateStr.slice(4, 6)
  const d = dateStr.slice(6, 8)
  const h = dateStr.slice(8, 10)
  const min = dateStr.slice(10, 12)
  const s = dateStr.slice(12, 14)
  return `${h}:${min}:${s} - ${d}/${m}/${y}`
}
</script>

<template>
  <div class="min-h-screen bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center font-body">
    <div class="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 relative overflow-hidden">
      <div
        :class="[
          'absolute -top-24 -right-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none',
          isSuccess ? 'bg-emerald-500' : 'bg-rose-500'
        ]"
      ></div>

      <!-- Loading state -->
      <div v-if="loading" class="py-16 text-center space-y-4">
        <div class="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mx-auto"></div>
        <h2 class="text-xl font-bold text-white">Đang xác thực chữ ký HMAC-SHA512 từ VNPay...</h2>
        <p class="text-sm text-slate-400">Vui lòng không tắt hoặc tải lại trang này.</p>
      </div>

      <!-- Result -->
      <div v-else class="space-y-6">
        <div class="text-center space-y-3">
          <div
            :class="[
              'w-20 h-20 rounded-full flex items-center justify-center mx-auto text-3xl shadow-lg',
              isSuccess
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
            ]"
          >
            <font-awesome-icon :icon="isSuccess ? 'fa-solid fa-check' : 'fa-solid fa-xmark'" />
          </div>

          <div v-if="result?.isValid" class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 text-[11px] font-bold text-emerald-300">
            <font-awesome-icon icon="fa-solid fa-shield-halved" />
            <span>Chữ ký số VNPay HMAC-SHA512 Hợp Lệ</span>
          </div>

          <h1 class="text-2xl font-black tracking-tight text-white">
            <template v-if="isCommissionSettlement">
              {{ isSuccess ? 'Quyết Toán Hoa Hồng Sàn Thành Công!' : 'Quyết Toán Hoa Hồng Chưa Hoàn Tất' }}
            </template>
            <template v-else-if="isEquipmentRental">
              {{ isSuccess ? 'Thanh Toán Phiếu Thuê Dụng Cụ Thành Công!' : 'Thanh Toán Phiếu Thuê Chưa Hoàn Tất' }}
            </template>
            <template v-else-if="result?.lateConflictRefund">
              Đã Ghi Nhận Biên Lai — Chờ Hoàn Cọc Tự Động
            </template>
            <template v-else>
              {{ isSuccess ? 'Thanh Toán Cọc VNPay Thành Công!' : 'Thanh Toán Chưa Hoàn Tất' }}
            </template>
          </h1>

          <p class="text-sm text-slate-400 max-w-md mx-auto">
            <template v-if="isSuccess && isCommissionSettlement">
              {{ result?.settlement?.message || 'Khoản phí hoa hồng của các đơn đặt sân đã được đối soát và tất toán thành công qua cổng VNPay.' }}
            </template>
            <template v-else-if="isSuccess && isEquipmentRental">
              Phiếu thuê dụng cụ <strong>{{ rental?.rental_code }}</strong> của bạn đã được thanh toán trực tuyến qua cổng VNPay.
            </template>
            <template v-else-if="isSuccess">
              Đơn đặt sân của bạn đã được xác nhận và thanh toán tiền cọc trực tiếp qua cổng thanh toán VNPay.
            </template>
            <template v-else>
              {{ errorMsg || 'Giao dịch của bạn đã bị hủy hoặc xảy ra lỗi trong quá trình xử lý trên cổng VNPay.' }}
            </template>
          </p>
        </div>

        <!-- Details Box -->
        <div v-if="result" class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-5 space-y-3.5 text-sm">
          <div class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">
              {{ isCommissionSettlement ? 'Mã hồ sơ đối soát:' : isEquipmentRental ? 'Mã phiếu thuê dụng cụ:' : 'Mã đơn đặt sân:' }}
            </span>
            <span class="tabular-nums font-bold text-emerald-400">{{ displayOrderCode }}</span>
          </div>

          <div class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">{{ isCommissionSettlement ? 'Số tiền hoa hồng đã nộp:' : 'Số tiền giao dịch qua VNPay:' }}</span>
            <span class="font-extrabold text-base text-emerald-400 tabular-nums">{{ formatVND(depositAmount) }}</span>
          </div>

          <div v-if="booking?.equipment_items?.length" class="flex justify-between items-start gap-3 pb-3 border-b border-slate-800">
            <span class="text-slate-400 shrink-0">Dụng cụ thuê kèm:</span>
            <span class="font-semibold text-emerald-300 text-right">
              {{ booking.equipment_items.map((eq) => `${eq.quantity} ${eq.unit || ''} ${eq.name}`).join(', ') }}
            </span>
          </div>

          <div v-if="rental?.items?.length" class="flex justify-between items-start gap-3 pb-3 border-b border-slate-800">
            <span class="text-slate-400 shrink-0">Dụng cụ đã đặt thuê:</span>
            <span class="font-semibold text-emerald-300 text-right">
              {{ rental.items.map((eq) => `${eq.quantity} ${eq.unit || ''} ${eq.name}`).join(', ') }}
            </span>
          </div>

          <div v-if="booking?.total_price" class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">Tổng giá trị đơn:</span>
            <span class="font-bold text-white tabular-nums">{{ formatVND(booking.total_price) }}</span>
          </div>

          <div v-if="isSuccess && remainingAmount > 0" class="flex justify-between items-center pb-3 border-b border-slate-800 bg-amber-500/10 -mx-5 px-5 py-2.5">
            <span class="text-amber-300 font-medium">Số tiền còn lại thanh toán tại sân:</span>
            <span class="font-extrabold text-amber-300 tabular-nums">{{ formatVND(remainingAmount) }}</span>
          </div>

          <div v-if="result.transactionNo" class="flex justify-between items-center">
            <span class="text-slate-400">Mã giao dịch VNPay (`vnp_TransactionNo`):</span>
            <span class="tabular-nums font-bold text-slate-200">{{ result.transactionNo }}</span>
          </div>

          <div v-if="result.bankCode" class="flex justify-between items-center">
            <span class="text-slate-400">Ngân hàng / Phương thức:</span>
            <span class="font-semibold text-slate-200">
              {{ result.bankCode }}<template v-if="result.cardType"> ({{ result.cardType }})</template>
            </span>
          </div>

          <div v-if="result.payDate" class="flex justify-between items-center">
            <span class="text-slate-400">Thời gian thanh toán:</span>
            <span class="tabular-nums text-slate-300">{{ formatVNPayDate(result.payDate) }}</span>
          </div>

          <!-- Server-to-Server QueryDR Live Reconciliation -->
          <div v-if="auth.isAuthenticated && (result.txnRef || route.query.vnp_TxnRef)" class="pt-3 border-t border-slate-800 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-slate-400">Đối soát độc lập Server-to-Server:</span>
              <button
                type="button"
                :disabled="queryingDr"
                class="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-[#BEEA4E] transition inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                @click="handleQueryDR"
              >
                <font-awesome-icon :icon="queryingDr ? 'fa-solid fa-spinner' : 'fa-solid fa-rotate'" :class="{ 'animate-spin': queryingDr }" />
                <span>{{ queryingDr ? 'Đang gọi VNPay API...' : 'Kiểm tra QueryDR trực tiếp' }}</span>
              </button>
            </div>

            <div
              v-if="drReport"
              class="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3 text-xs space-y-1 text-emerald-200 tabular-nums"
            >
              <div class="font-bold flex items-center justify-between">
                <span>Phản hồi trực tiếp từ VNPay Merchant API:</span>
                <span>RspCode: {{ drReport.responseCode }} / Status: {{ drReport.transactionStatus }}</span>
              </div>
              <p class="text-[11px] text-emerald-300/90">
                Thông điệp: {{ drReport.message || 'Success' }} · Mã GD: {{ drReport.transactionNo || 'N/A' }}
              </p>
            </div>
          </div>
        </div>

        <!-- Next Steps Instruction -->
        <div v-if="isSuccess && !isCommissionSettlement && !isEquipmentRental" class="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-300/90 flex gap-3 items-start">
          <font-awesome-icon icon="fa-solid fa-circle-info" class="text-base text-emerald-400 mt-0.5" />
          <div>
            <p class="font-semibold mb-1">Hướng dẫn khi đến sân:</p>
            <p>Vui lòng đến đúng giờ đã đặt và xuất trình vé QR hoặc mã đơn <strong class="tabular-nums">{{ displayOrderCode }}</strong> cho chủ sân để check-in nhận sân.</p>
          </div>
        </div>

        <!-- 1-Click Post-Booking Matchmaking CTA -->
        <div
          v-if="isSuccess && !isCommissionSettlement && !isEquipmentRental && result?.bookingId"
          class="rounded-2xl border border-[#BEEA4E]/60 bg-[#BEEA4E]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div class="space-y-0.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#BEEA4E] block">
              Ghép kèo thông minh 1-chạm
            </span>
            <p class="text-xs text-slate-200 leading-relaxed">
              Thiếu người chơi cùng ca sân này? Đăng bài tuyển đồng đội kèm thông tin sân &amp; chia tiền VietQR tự động.
            </p>
          </div>
          <RouterLink
            :to="{ path: '/community', query: { 'from-booking': result.bookingId } }"
            class="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 py-2.5 text-xs font-extrabold uppercase text-slate-950 transition shadow-md"
          >
            <font-awesome-icon icon="fa-solid fa-user-plus" />
            <span>Tìm đồng đội ngay</span>
          </RouterLink>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-col sm:flex-row gap-3 pt-2">
          <RouterLink
            :to="
              isCommissionSettlement
                ? '/owner/finance'
                : isEquipmentRental
                  ? { path: '/my-bookings', query: { tab: 'equipment' } }
                  : '/my-bookings'
            "
            class="flex-1 text-center py-3 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 transition flex items-center justify-center gap-2"
          >
            <font-awesome-icon icon="fa-solid fa-calendar-check" />
            {{
              isCommissionSettlement
                ? 'Quay lại Bảng quản lý Chủ sân'
                : isEquipmentRental
                  ? 'Xem phiếu thuê dụng cụ của tôi'
                  : 'Xem lịch đặt sân của tôi'
            }}
          </RouterLink>

          <RouterLink
            to="/"
            class="flex-1 text-center py-3 px-4 rounded-xl font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center justify-center gap-2"
          >
            <font-awesome-icon icon="fa-solid fa-house" />
            Về trang chủ
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
