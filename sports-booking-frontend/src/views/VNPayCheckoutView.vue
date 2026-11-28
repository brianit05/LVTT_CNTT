<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

const bookingId = ref(route.query.booking_id || route.query.bookingId || '')
const amount = ref(Number(route.query.amount) || 0)
const orderInfo = ref(route.query.orderInfo || route.query.order_info || `Thanh toan tien coc san PlayNEX - Don #${bookingId.value.slice(-6)}`)
const txnRef = ref(route.query.txnRef || `${bookingId.value}_${Date.now()}`)
const sandboxPaymentUrl = ref(route.query.paymentUrl || '')

const booking = ref(null)
const loading = ref(true)
const activeTab = ref('qr') // 'qr' | 'atm' | 'visa'
const selectedBank = ref('NCB')
const cardNumber = ref('9704198526191432198')
const cardHolder = ref('NGUYEN VAN A')
const issueDate = ref('07/15')
const otpCode = ref('123456')
const step = ref('form') // 'form' | 'otp' | 'processing'
const processing = ref(false)

// Countdown timer 15 minutes
const timeLeft = ref(15 * 60)
let timerInterval = null

const formattedTime = computed(() => {
  const m = Math.floor(timeLeft.value / 60)
  const s = timeLeft.value % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

const qrUrl = computed(() => {
  const amt = amount.value || 100000
  const memo = encodeURIComponent(`PlayNEX ${bookingId.value.slice(-6)}`)
  return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=https://sandbox.vnpayment.vn/pay?txnRef=${txnRef.value}%26amount=${amt}%26desc=${memo}`
})

const banks = [
  { id: 'NCB', name: 'Ngân hàng NCB', logo: '🏦' },
  { id: 'VCB', name: 'Vietcombank', logo: '💳' },
  { id: 'TCB', name: 'Techcombank', logo: '🔴' },
  { id: 'MB', name: 'MBBank', logo: '⭐' },
  { id: 'BIDV', name: 'BIDV', logo: '🔷' },
  { id: 'VPB', name: 'VPBank', logo: '🟢' },
  { id: 'ACB', name: 'ACB', logo: '🔵' },
  { id: 'TPB', name: 'TPBank', logo: '🟣' },
]

async function loadBooking() {
  if (!bookingId.value) return
  try {
    const { data } = await api.get(`/bookings/me`)
    const list = data.data?.bookings || []
    const found = list.find((b) => b._id === bookingId.value)
    if (found) {
      booking.value = found
      if (!amount.value) {
        amount.value = found.deposit_amount || Math.round(found.total_price * 0.3)
      }
    }
  } catch (err) {
    console.error('Fetch booking error:', err)
  } finally {
    loading.value = false
  }
}

function startTimer() {
  timerInterval = setInterval(() => {
    if (timeLeft.value > 0) {
      timeLeft.value -= 1
    } else {
      clearInterval(timerInterval)
      toastStore.show('Giao dịch đã hết thời gian chờ thanh toán (15 phút).', 'warning')
      router.push({ name: 'my-bookings' })
    }
  }, 1000)
}

function handleContinueATM() {
  if (!cardNumber.value || !cardHolder.value) {
    toastStore.show('Vui lòng điền đầy đủ thông tin thẻ.', 'warning')
    return
  }
  step.value = 'otp'
}

async function handleCompletePayment(isQR = false) {
  if (!isQR && step.value === 'otp' && otpCode.value.trim() !== '123456') {
    toastStore.show('Mã xác thực OTP thử nghiệm không chính xác (mã mặc định: 123456).', 'error')
    return
  }

  processing.value = true
  step.value = 'processing'

  try {
    const now = new Date()
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    const parts = formatter.formatToParts(now)
    const partMap = {}
    for (const { type, value } of parts) partMap[type] = value
    let hour = partMap.hour === '24' ? '00' : partMap.hour
    const payDate = `${partMap.year}${partMap.month}${partMap.day}${hour}${partMap.minute}${partMap.second}`
    const transactionNo = `${Math.floor(10000000 + Math.random() * 90000000)}`

    // Call backend return URL handler with simulated verified payload
    const queryParams = {
      vnp_Amount: String(amount.value * 100),
      vnp_BankCode: isQR ? 'VNPAYQR' : selectedBank.value,
      vnp_CardType: isQR ? 'QR' : 'ATM',
      vnp_OrderInfo: orderInfo.value,
      vnp_PayDate: payDate,
      vnp_ResponseCode: '00',
      vnp_TmnCode: 'VNPAYDEMO',
      vnp_TransactionNo: transactionNo,
      vnp_TransactionStatus: '00',
      vnp_TxnRef: txnRef.value,
      isMock: 'true',
    }

    // Direct redirect to return page which verifies and updates DB
    setTimeout(() => {
      router.push({
        path: '/payment/vnpay-return',
        query: queryParams,
      })
    }, 1200)
  } catch (err) {
    toastStore.show('Có lỗi xảy ra khi xác thực thanh toán.', 'error')
    processing.value = false
    step.value = 'form'
  }
}

function cancelPayment() {
  if (confirm('Bạn có chắc muốn hủy giao dịch thanh toán này không?')) {
    router.push({ name: 'my-bookings' })
  }
}

onMounted(() => {
  loadBooking()
  startTimer()
})

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval)
})
</script>

<template>
  <div class="min-h-screen bg-slate-100 text-slate-800 flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
    <!-- VNPay Header Container -->
    <div class="max-w-3xl w-full bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
      <!-- Top Brand Banner -->
      <div class="bg-gradient-to-r from-blue-700 via-blue-600 to-red-600 p-4 sm:px-8 text-white flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="bg-white p-1.5 rounded-lg shadow-sm">
            <span class="font-black text-blue-700 text-lg tracking-tighter">VN<span class="text-red-600">PAY</span></span>
          </div>
          <div>
            <h1 class="text-sm sm:text-base font-bold tracking-tight">CỔNG THANH TOÁN VNPAY-QR</h1>
            <p class="text-xs text-blue-100">Hệ thống thanh toán cọc trực tuyến PlayNEX</p>
          </div>
        </div>

        <div class="text-right">
          <div class="text-xs text-blue-200">Thời gian còn lại</div>
          <div class="font-mono font-bold text-lg text-amber-300">{{ formattedTime }}</div>
        </div>
      </div>

      <!-- Order Summary Strip -->
      <div class="bg-blue-50/80 px-6 py-3.5 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3 text-sm">
        <div>
          <span class="text-slate-500">Đơn hàng:</span>
          <span class="font-bold text-slate-800 ml-1">#{{ bookingId ? bookingId.slice(-6).toUpperCase() : 'PLAYNEX' }}</span>
          <span class="mx-2 text-slate-300">|</span>
          <span class="text-slate-500">Nội dung:</span>
          <span class="text-slate-700 ml-1">{{ orderInfo }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="text-slate-500">Số tiền cọc:</span>
          <span class="text-lg font-black text-red-600">{{ formatVND(amount) }}</span>
        </div>
      </div>

      <!-- Main Gateway Body -->
      <div class="p-6 sm:p-8">
        <!-- Step: Processing Loader -->
        <div v-if="step === 'processing'" class="py-16 text-center space-y-4">
          <div class="w-16 h-16 border-4 border-blue-600/30 border-t-blue-600 rounded-full animate-spin mx-auto"></div>
          <h2 class="text-xl font-bold text-slate-800">Đang xử lý giao dịch qua VNPay...</h2>
          <p class="text-sm text-slate-500">Vui lòng không tắt hoặc tải lại trình duyệt.</p>
        </div>

        <!-- Step: OTP Verification -->
        <div v-else-if="step === 'otp'" class="max-w-md mx-auto space-y-6 py-4">
          <div class="text-center space-y-2">
            <div class="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xl mx-auto font-bold">
              <i class="fa-solid fa-shield-halved"></i>
            </div>
            <h2 class="text-lg font-bold text-slate-800">Xác thực OTP Ngân Hàng {{ selectedBank }}</h2>
            <p class="text-xs text-slate-500">Mã OTP thử nghiệm đã được điền sẵn (Mặc định: <strong class="text-blue-600 font-mono">123456</strong>)</p>
          </div>

          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-sm">
            <div class="flex justify-between text-slate-600">
              <span>Chủ thẻ:</span>
              <span class="font-bold text-slate-800">{{ cardHolder }}</span>
            </div>
            <div class="flex justify-between text-slate-600">
              <span>Số thẻ:</span>
              <span class="font-mono text-slate-800">{{ cardNumber.replace(/(\d{4})/g, '$1 ').trim() }}</span>
            </div>
            <div class="flex justify-between text-slate-600">
              <span>Số tiền thanh toán:</span>
              <span class="font-bold text-red-600">{{ formatVND(amount) }}</span>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Nhập mã xác thực OTP</label>
            <input
              v-model="otpCode"
              type="text"
              maxlength="6"
              class="w-full text-center tracking-widest text-2xl font-mono font-bold py-2.5 px-4 rounded-xl border-2 border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-white"
            />
          </div>

          <div class="flex gap-3">
            <button
              type="button"
              class="flex-1 py-3 px-4 rounded-xl border border-slate-300 font-semibold text-slate-600 hover:bg-slate-100 transition"
              @click="step = 'form'"
            >
              Quay lại
            </button>
            <button
              type="button"
              class="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2"
              @click="handleCompletePayment(false)"
            >
              <i class="fa-solid fa-check"></i>
              Xác nhận thanh toán
            </button>
          </div>
        </div>

        <!-- Step: Payment Method Selection Form -->
        <div v-else class="space-y-6">
          <!-- Method Tabs -->
          <div class="flex border-b border-slate-200 gap-2">
            <button
              type="button"
              :class="[
                'flex items-center gap-2 py-3 px-4 font-bold text-sm border-b-2 transition relative',
                activeTab === 'qr'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              ]"
              @click="activeTab = 'qr'"
            >
              <i class="fa-solid fa-qrcode text-base"></i>
              <span>Ứng dụng VNPAY-QR</span>
              <span class="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-bold ml-1">Ưu tiên</span>
            </button>

            <button
              type="button"
              :class="[
                'flex items-center gap-2 py-3 px-4 font-bold text-sm border-b-2 transition relative',
                activeTab === 'atm'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              ]"
              @click="activeTab = 'atm'"
            >
              <i class="fa-solid fa-credit-card text-base"></i>
              <span>Thẻ ATM / Tài khoản nội địa</span>
            </button>

            <button
              type="button"
              :class="[
                'flex items-center gap-2 py-3 px-4 font-bold text-sm border-b-2 transition relative',
                activeTab === 'visa'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              ]"
              @click="activeTab = 'visa'"
            >
              <i class="fa-brands fa-cc-visa text-base"></i>
              <span>Thẻ Quốc tế (Visa / Master)</span>
            </button>
          </div>

          <!-- Tab 1: QR CODE VIEW -->
          <div v-if="activeTab === 'qr'" class="grid grid-cols-1 md:grid-cols-12 gap-8 items-center py-2">
            <div class="md:col-span-5 text-center flex flex-col items-center">
              <div class="p-3 bg-white border-2 border-blue-600 rounded-2xl shadow-lg relative group">
                <img :src="qrUrl" alt="VNPay QR" class="w-56 h-56 object-contain rounded-lg" />
                <div class="absolute inset-0 bg-blue-900/10 opacity-0 group-hover:opacity-100 transition rounded-xl flex items-center justify-center">
                  <span class="bg-blue-600 text-white text-xs font-bold py-1 px-3 rounded-full shadow">Quét bằng App Ngân Hàng</span>
                </div>
              </div>
              <p class="text-xs text-slate-500 mt-2 flex items-center gap-1 font-medium">
                <i class="fa-solid fa-rotate text-blue-600"></i> Mã QR có hiệu lực trong 15 phút
              </p>
            </div>

            <div class="md:col-span-7 space-y-4">
              <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm space-y-2">
                <h3 class="font-bold text-slate-800 flex items-center gap-2">
                  <i class="fa-solid fa-mobile-screen-button text-blue-600"></i>
                  Hướng dẫn quét mã VNPAY-QR:
                </h3>
                <ol class="list-decimal list-inside text-xs text-slate-600 space-y-1.5 pl-1 leading-relaxed">
                  <li>Mở ứng dụng Mobile Banking (Vietcombank, MB, Techcombank, BIDV, Agribank, MoMo, VNPay...).</li>
                  <li>Chọn tính năng <strong>Quét mã QR (QR Pay)</strong>.</li>
                  <li>Quét mã QR bên cạnh và xác nhận số tiền <strong>{{ formatVND(amount) }}</strong>.</li>
                </ol>
              </div>

              <!-- Simulator Button for Thesis Defense -->
              <div class="pt-2">
                <button
                  type="button"
                  class="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2"
                  @click="handleCompletePayment(true)"
                >
                  <i class="fa-solid fa-circle-check text-lg"></i>
                  Mô phỏng Quét mã & Thanh toán Thành công ngay
                </button>
                <p class="text-[11px] text-center text-slate-400 mt-1.5">
                  (Chế độ mô phỏng cổng thanh toán phục vụ môi trường kiểm thử / demo luận văn)
                </p>
                <a
                  v-if="sandboxPaymentUrl"
                  :href="sandboxPaymentUrl"
                  class="mt-2 block text-center text-xs font-semibold text-blue-600 hover:underline"
                >
                  Hoặc mở URL chữ ký HMAC-SHA512 trên VNPay Sandbox ↗
                </a>
              </div>
            </div>
          </div>

          <!-- Tab 2: ATM / BANK SELECTION -->
          <div v-else-if="activeTab === 'atm'" class="space-y-6">
            <!-- Bank list pills -->
            <div>
              <label class="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">Chọn ngân hàng thanh toán:</label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  v-for="bank in banks"
                  :key="bank.id"
                  type="button"
                  :class="[
                    'py-2.5 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-start gap-2',
                    selectedBank === bank.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  ]"
                  @click="selectedBank = bank.id"
                >
                  <span class="text-base">{{ bank.logo }}</span>
                  <span class="truncate">{{ bank.id }} - {{ bank.name }}</span>
                </button>
              </div>
            </div>

            <!-- Card Info Inputs -->
            <div class="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-700 uppercase tracking-wider">Thông tin thẻ thử nghiệm (Sandbox)</span>
                <span class="text-[11px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full">Đã nạp sẵn thẻ test</span>
              </div>

              <div>
                <label class="block text-xs font-semibold text-slate-600 mb-1">Số thẻ ATM</label>
                <input
                  v-model="cardNumber"
                  type="text"
                  class="w-full font-mono text-sm py-2 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-blue-600 bg-white"
                  placeholder="9704..."
                />
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">Tên chủ thẻ (không dấu)</label>
                  <input
                    v-model="cardHolder"
                    type="text"
                    class="w-full text-sm uppercase py-2 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-blue-600 bg-white"
                    placeholder="NGUYEN VAN A"
                  />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-600 mb-1">Ngày phát hành (MM/YY)</label>
                  <input
                    v-model="issueDate"
                    type="text"
                    class="w-full text-sm py-2 px-3 rounded-lg border border-slate-300 focus:outline-none focus:border-blue-600 bg-white"
                    placeholder="07/15"
                  />
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-2">
              <button
                type="button"
                class="py-3 px-5 rounded-xl border border-slate-300 font-semibold text-slate-600 hover:bg-slate-100 transition text-sm"
                @click="cancelPayment"
              >
                Hủy giao dịch
              </button>
              <button
                type="button"
                class="py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-lg shadow-blue-600/30 transition text-sm flex items-center gap-2"
                @click="handleContinueATM"
              >
                <span>Tiếp tục xác thực OTP</span>
                <i class="fa-solid fa-arrow-right"></i>
              </button>
            </div>
          </div>

          <!-- Tab 3: VISA / MASTER -->
          <div v-else class="space-y-4 text-center py-6">
            <div class="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-2xl mx-auto">
              <i class="fa-brands fa-cc-visa"></i>
            </div>
            <h3 class="text-base font-bold text-slate-800">Thanh toán bằng Thẻ Quốc Tế</h3>
            <p class="text-xs text-slate-500 max-w-sm mx-auto">
              Hỗ trợ tất cả các loại thẻ tín dụng / ghi nợ quốc tế Visa, MasterCard, JCB, UnionPay phát hành tại Việt Nam.
            </p>
            <button
              type="button"
              class="py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition inline-flex items-center gap-2"
              @click="handleCompletePayment(false)"
            >
              <i class="fa-solid fa-shield-halved"></i>
              Xác nhận thanh toán Thẻ Quốc Tế
            </button>
          </div>
        </div>

        <!-- Cancel Link -->
        <div class="mt-6 pt-4 border-t border-slate-100 text-center">
          <button
            type="button"
            class="text-xs font-semibold text-slate-400 hover:text-red-600 transition inline-flex items-center gap-1.5"
            @click="cancelPayment"
          >
            <i class="fa-solid fa-arrow-left"></i>
            Hủy và quay về trang Quản lý đơn đặt sân
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
