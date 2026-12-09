<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'
import { redirectToRealVNPayGateway } from '../utils/vnpayRedirect'

const props = defineProps({
  id: {
    type: String,
    default: '',
  },
})

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

const checkoutTargetId = computed(
  () => props.id || String(route.params.id || route.query.booking_id || route.query.bookingId || '')
)
const isCommissionCheckout = computed(
  () =>
    checkoutTargetId.value === 'commission' ||
    checkoutTargetId.value.startsWith('commission-') ||
    checkoutTargetId.value.startsWith('COMM-') ||
    checkoutTargetId.value.startsWith('COMM_')
)
const isRentalCheckout = computed(() => checkoutTargetId.value.startsWith('RENT-'))

const loading = ref(true)
const errorMsg = ref('')
const paymentUrl = ref('')
const txnRef = ref('')
const createDate = ref('')
const amount = ref(0)
const orderInfo = ref('')
const copiedField = ref('')

async function copyText(label, val) {
  try {
    await navigator.clipboard.writeText(val)
    copiedField.value = label
    setTimeout(() => {
      if (copiedField.value === label) copiedField.value = ''
    }, 1800)
  } catch {
    // ignore
  }
}

async function initGatewayRedirect() {
  const targetId = checkoutTargetId.value
  if (!targetId) {
    router.replace({ name: 'my-bookings' })
    return
  }

  loading.value = true
  errorMsg.value = ''

  try {
    if (isCommissionCheckout.value) {
      const venueId = targetId.startsWith('commission-') ? targetId.slice('commission-'.length) : undefined
      const { data } = await api.post('/payment/create-commission-vnpay-url', venueId ? { venueId } : {})
      if (data?.success && data?.data?.paymentUrl) {
        paymentUrl.value = data.data.paymentUrl
        txnRef.value = data.data.txnRef || ''
        createDate.value = data.data.createDate || ''
        amount.value = Number(data.data.amount || 0)
        orderInfo.value = data.data.orderInfo || 'Quyet toan hoa hong PlayNEX'
      }
    } else if (isRentalCheckout.value) {
      const rentalId = targetId.slice(5)
      const { data } = await api.post('/payment/create-rental-vnpay-url', { rental_id: rentalId })
      if (data?.success && data?.data?.paymentUrl) {
        paymentUrl.value = data.data.paymentUrl
        txnRef.value = data.data.txnRef || ''
        createDate.value = data.data.createDate || ''
        amount.value = Number(data.data.amount || 0)
        orderInfo.value = data.data.orderInfo || 'Thanh toan thue dung cu PlayNEX'
      }
    } else {
      const { data } = await api.post('/payment/create-vnpay-url', { booking_id: targetId })
      if (data?.success && data?.data?.paymentUrl) {
        paymentUrl.value = data.data.paymentUrl
        txnRef.value = data.data.txnRef || ''
        createDate.value = data.data.createDate || ''
        amount.value = Number(data.data.deposit_amount || 0)
        orderInfo.value = `Coc tien san PlayNEX Don ${targetId.slice(-6).toUpperCase()}`
      }
    }

    if (paymentUrl.value) {
      setTimeout(() => {
        redirectToRealVNPayGateway({
          paymentUrl: paymentUrl.value,
          txnRef: txnRef.value,
          createDate: createDate.value,
          bookingId: targetId,
          amount: amount.value,
          orderInfo: orderInfo.value,
        })
      }, 900)
    } else {
      errorMsg.value = 'Không thể khởi tạo phiên giao dịch trên cổng VNPay.'
    }
  } catch (err) {
    errorMsg.value = err.response?.data?.message || 'Không thể kết nối tới cổng thanh toán VNPay.'
    toastStore.show(errorMsg.value, 'error', 5000)
  } finally {
    loading.value = false
  }
}

function goNow() {
  if (!paymentUrl.value) return
  redirectToRealVNPayGateway({
    paymentUrl: paymentUrl.value,
    txnRef: txnRef.value,
    createDate: createDate.value,
    bookingId: checkoutTargetId.value,
    amount: amount.value,
    orderInfo: orderInfo.value,
  })
}

onMounted(() => {
  initGatewayRedirect()
})
</script>

<template>
  <div class="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 sm:p-6 font-body tabular-nums">
    <div class="max-w-lg w-full rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl space-y-6">
      <!-- Header -->
      <div class="flex items-center gap-3.5 pb-4 border-b border-slate-800">
        <div class="rounded-xl bg-white px-2.5 py-1.5 shadow-sm shrink-0">
          <span class="font-black text-blue-700 text-lg tracking-tighter">
            VN<span class="text-red-600">PAY</span>
          </span>
        </div>
        <div>
          <h1 class="text-base sm:text-lg font-extrabold text-white">
            Kết nối Cổng Thanh Toán VNPay Thực Tế
          </h1>
          <p class="text-xs text-slate-400">Chữ ký số chuẩn v2.1.0 HMAC-SHA512 · sandbox.vnpaytest.vn</p>
        </div>
      </div>

      <!-- Error State -->
      <div v-if="errorMsg" class="space-y-4 text-center py-4">
        <div class="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto text-xl">
          <font-awesome-icon icon="fa-solid fa-circle-exclamation" />
        </div>
        <p class="text-sm text-rose-300 font-medium">{{ errorMsg }}</p>
        <button
          type="button"
          class="rounded-xl bg-slate-800 hover:bg-slate-700 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
          @click="router.push(isCommissionCheckout ? '/owner/finance' : '/my-bookings')"
        >
          Quay lại trang quản lý
        </button>
      </div>

      <!-- Redirecting State -->
      <div v-else class="space-y-5">
        <div class="text-center space-y-3 py-2">
          <div class="w-14 h-14 border-4 border-[#BEEA4E]/25 border-t-[#BEEA4E] rounded-full animate-spin mx-auto"></div>
          <h2 class="text-base font-bold text-white">
            Đang chuyển hướng tới máy chủ VNPay...
          </h2>
          <p v-if="amount > 0" class="text-xs text-slate-400">
            Số tiền giao dịch: <strong class="text-[#BEEA4E] text-sm">{{ formatVND(amount) }}</strong>
          </p>
        </div>

        <!-- Sandbox Test Card Helper -->
        <div class="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 space-y-2.5 text-xs">
          <div class="flex items-center justify-between">
            <span class="font-bold text-slate-300 uppercase tracking-wider text-[10px]">
              Thẻ ATM Test chính thức của VNPay (Ngân hàng NCB)
            </span>
            <span class="rounded bg-emerald-500/15 text-emerald-400 px-2 py-0.5 text-[10px] font-bold">
              Sandbox
            </span>
          </div>
          <div class="flex items-center justify-between text-slate-400">
            <span>Số thẻ NCB:</span>
            <button
              type="button"
              class="font-bold text-white hover:text-[#BEEA4E] inline-flex items-center gap-1.5 cursor-pointer"
              @click="copyText('card', '9704198526191432198')"
            >
              <span>9704198526191432198</span>
              <font-awesome-icon :icon="copiedField === 'card' ? 'fa-solid fa-check' : 'fa-solid fa-copy'" class="text-[11px]" />
            </button>
          </div>
          <div class="flex items-center justify-between text-slate-400">
            <span>Chủ thẻ / Ngày phát hành:</span>
            <strong class="text-slate-200">NGUYEN VAN A · 07/15</strong>
          </div>
          <div class="flex items-center justify-between text-slate-400">
            <span>Mật khẩu OTP:</span>
            <strong class="text-[#BEEA4E]">123456</strong>
          </div>
        </div>

        <button
          v-if="paymentUrl"
          type="button"
          class="w-full rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3 px-4 text-xs font-extrabold uppercase text-slate-950 transition flex items-center justify-center gap-2 cursor-pointer"
          @click="goNow"
        >
          <font-awesome-icon icon="fa-solid fa-shield-halved" />
          <span>Mở cổng VNPay ngay nếu trình duyệt chưa tự chuyển</span>
        </button>
      </div>
    </div>
  </div>
</template>
