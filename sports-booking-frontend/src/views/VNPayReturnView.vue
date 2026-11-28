<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

const loading = ref(true)
const result = ref(null)
const errorMsg = ref('')

async function verifyPayment() {
  loading.value = true
  errorMsg.value = ''
  try {
    const queryParams = route.query
    const { data } = await api.get('/payment/vnpay-return', { params: queryParams })
    result.value = data.data
    if (data.success && data.data?.isSuccess) {
      toastStore.show('Thanh toán tiền cọc qua VNPay thành công!', 'success', 5000)
    } else {
      toastStore.show(data.message || 'Giao dịch không thành công hoặc bị hủy.', 'warning', 5000)
    }
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message || 'Không thể xác thực giao dịch thanh toán từ VNPay. Vui lòng liên hệ hỗ trợ.'
    toastStore.show(errorMsg.value, 'error', 6000)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  verifyPayment()
})

const isSuccess = computed(() => Boolean(result.value?.isSuccess))
const isCommissionSettlement = computed(() => Boolean(result.value?.isCommissionSettlement))
const booking = computed(() => result.value?.booking)
const depositAmount = computed(() => result.value?.amount || booking.value?.deposit_amount || 0)
const remainingAmount = computed(() => {
  if (!booking.value?.total_price) return 0
  return Math.max(0, booking.value.total_price - depositAmount.value)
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
  <div class="min-h-screen bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
    <!-- Card Container -->
    <div class="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 relative overflow-hidden">
      <!-- Glow background effect -->
      <div
        :class="[
          'absolute -top-24 -right-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none',
          isSuccess ? 'bg-emerald-500' : 'bg-rose-500'
        ]"
      ></div>

      <!-- Loading state -->
      <div v-if="loading" class="py-16 text-center space-y-4">
        <div class="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mx-auto"></div>
        <h2 class="text-xl font-bold text-white">Đang xác thực giao dịch VNPay...</h2>
        <p class="text-sm text-slate-400">Vui lòng không tắt hoặc tải lại trang này.</p>
      </div>

      <!-- Error / Failed / Success Result -->
      <div v-else class="space-y-6">
        <!-- Status Icon & Title -->
        <div class="text-center space-y-3">
          <div
            :class="[
              'w-20 h-20 rounded-full flex items-center justify-center mx-auto text-3xl shadow-lg',
              isSuccess
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
            ]"
          >
            <i :class="isSuccess ? 'fa-solid fa-check' : 'fa-solid fa-xmark'"></i>
          </div>

          <h1 class="text-2xl font-black tracking-tight text-white">
            <template v-if="isCommissionSettlement">
              {{ isSuccess ? 'Quyết Toán Hoa Hồng Sàn Thành Công!' : 'Quyết Toán Hoa Hồng Chưa Hoàn Tất' }}
            </template>
            <template v-else>
              {{ isSuccess ? 'Thanh Toán Cọc Thành Công!' : 'Thanh Toán Chưa Hoàn Tất' }}
            </template>
          </h1>

          <p class="text-sm text-slate-400 max-w-md mx-auto">
            <template v-if="isSuccess && isCommissionSettlement">
              {{ result?.settlement?.message || 'Khoản phí hoa hồng của các đơn đặt sân đã được đối soát và tất toán thành công qua cổng VNPay.' }}
            </template>
            <template v-else-if="isSuccess">
              Đơn đặt sân của bạn đã được xác nhận và cọc tiền thành công qua cổng thanh toán VNPay Sandbox.
            </template>
            <template v-else>
              {{ errorMsg || 'Giao dịch của bạn đã bị hủy hoặc xảy ra lỗi trong quá trình xử lý trên cổng VNPay.' }}
            </template>
          </p>
        </div>

        <!-- Details Box -->
        <div v-if="result" class="bg-slate-950/70 border border-slate-800/80 rounded-xl p-5 space-y-3.5 text-sm">
          <div class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">{{ isCommissionSettlement ? 'Mã hồ sơ đối soát:' : 'Mã đơn đặt sân:' }}</span>
            <span class="font-mono font-bold text-emerald-400">#{{ result.bookingId ? result.bookingId.slice(-6).toUpperCase() : '---' }}</span>
          </div>

          <div class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">{{ isCommissionSettlement ? 'Số tiền hoa hồng đã nộp:' : 'Số tiền đã cọc qua VNPay:' }}</span>
            <span class="font-extrabold text-base text-emerald-400">{{ formatVND(depositAmount) }}</span>
          </div>

          <div v-if="booking?.total_price" class="flex justify-between items-center pb-3 border-b border-slate-800">
            <span class="text-slate-400">Tổng giá trị đơn:</span>
            <span class="font-bold text-white">{{ formatVND(booking.total_price) }}</span>
          </div>

          <div v-if="isSuccess && remainingAmount > 0" class="flex justify-between items-center pb-3 border-b border-slate-800 bg-amber-500/10 -mx-5 px-5 py-2.5">
            <span class="text-amber-300 font-medium">Số tiền còn lại thanh toán tại sân:</span>
            <span class="font-extrabold text-amber-300">{{ formatVND(remainingAmount) }}</span>
          </div>

          <div v-if="result.transactionNo" class="flex justify-between items-center">
            <span class="text-slate-400">Mã giao dịch VNPay:</span>
            <span class="font-mono text-slate-300">{{ result.transactionNo }}</span>
          </div>

          <div v-if="result.bankCode" class="flex justify-between items-center">
            <span class="text-slate-400">Ngân hàng thanh toán:</span>
            <span class="font-semibold text-slate-200">{{ result.bankCode }}</span>
          </div>

          <div v-if="result.payDate" class="flex justify-between items-center">
            <span class="text-slate-400">Thời gian giao dịch:</span>
            <span class="text-slate-300">{{ formatVNPayDate(result.payDate) }}</span>
          </div>
        </div>

        <!-- Next Steps Instruction -->
        <div v-if="isSuccess" class="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-xs text-emerald-300/90 flex gap-3 items-start">
          <i class="fa-solid fa-circle-info text-base text-emerald-400 mt-0.5"></i>
          <div>
            <p class="font-semibold mb-1">Hướng dẫn khi đến sân:</p>
            <p>Vui lòng đến đúng giờ đã đặt và đưa mã đơn <strong>#{{ result.bookingId ? result.bookingId.slice(-6).toUpperCase() : '' }}</strong> cho chủ sân để nhận sân và thanh toán phần tiền còn lại.</p>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-col sm:flex-row gap-3 pt-2">
          <RouterLink
            :to="isCommissionSettlement ? '/dashboard' : '/my-bookings'"
            class="flex-1 text-center py-3 px-4 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 transition flex items-center justify-center gap-2"
          >
            <i class="fa-solid fa-calendar-check"></i>
            {{ isCommissionSettlement ? 'Quay lại Bảng quản lý Chủ sân' : 'Xem lịch đặt sân của tôi' }}
          </RouterLink>

          <RouterLink
            to="/"
            class="flex-1 text-center py-3 px-4 rounded-xl font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center justify-center gap-2"
          >
            <i class="fa-solid fa-house"></i>
            Về trang chủ
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>
