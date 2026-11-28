<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import api from '../services/api'
import AuthShell from '../components/auth/AuthShell.vue'

const router = useRouter()

// --- FLOW STEPS: 1 = Input/Method, 2 = Verify OTP, 3 = Reset Password, 4 = Success ---
const currentStep = ref(1)

// --- METHOD SELECTION ---
// 'email' (active), 'phone' (mockup UI / coming soon)
const selectedMethod = ref('email')
const showPhoneMockupNotice = ref(false)

// --- FORM DATA ---
const form = reactive({
  email: '',
  phone: '0988***999',
  otpDigits: ['', '', '', '', '', ''],
  newPassword: '',
  confirmPassword: '',
})

// --- STATE MANAGEMENT ---
const resetToken = ref('')
const loading = ref(false)
const errorMsg = ref('')
const successMsg = ref('')

// Password toggles
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)

// Countdown timer for OTP Resend
const resendCooldown = ref(0)
let timerInterval = null

// References to 6 OTP input elements
const otpInputs = ref([])

function startCooldown(seconds = 60) {
  resendCooldown.value = seconds
  if (timerInterval) clearInterval(timerInterval)
  timerInterval = setInterval(() => {
    if (resendCooldown.value > 0) {
      resendCooldown.value -= 1
    } else {
      clearInterval(timerInterval)
    }
  }, 1000)
}

onBeforeUnmount(() => {
  if (timerInterval) clearInterval(timerInterval)
})

// Masked email for display in step 2
const maskedEmail = computed(() => {
  const email = form.email.trim()
  if (!email || !email.includes('@')) return email
  const [name, domain] = email.split('@')
  if (name.length <= 2) return `${name}***@${domain}`
  return `${name.substring(0, 2)}***${name.substring(name.length - 1)}@${domain}`
})

// Select Method Handler
function selectMethod(method) {
  if (method === 'phone') {
    showPhoneMockupNotice.value = true
    return
  }
  selectedMethod.value = 'email'
  showPhoneMockupNotice.value = false
}

// ----------------------------------------------------
// STEP 1: REQUEST OTP VIA EMAIL
// ----------------------------------------------------
async function handleRequestOtp() {
  errorMsg.value = ''
  successMsg.value = ''

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
  if (!emailRegex.test(form.email.trim())) {
    errorMsg.value = 'Vui lòng nhập địa chỉ email hợp lệ.'
    return
  }

  loading.value = true
  try {
    const res = await api.post('/auth/forgot-password', {
      email: form.email.trim(),
    })

    successMsg.value = res.data?.message || 'Mã OTP đã được gửi đến email của bạn.'
    currentStep.value = 2
    startCooldown(60)

    // Focus vào ô OTP đầu tiên sau khi chuyển bước
    nextTick(() => {
      if (otpInputs.value && otpInputs.value[0]) {
        otpInputs.value[0].focus()
      }
    })
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      'Không thể gửi mã xác thực. Vui lòng kiểm tra lại email.'
  } finally {
    loading.value = false
  }
}

// ----------------------------------------------------
// STEP 2: OTP INPUT HANDLERS & VERIFY
// ----------------------------------------------------
function handleOtpInput(index, event) {
  const value = event.target.value

  // Chỉ cho phép chữ số
  if (!/^\d*$/.test(value)) {
    form.otpDigits[index] = ''
    return
  }

  // Nếu người dùng nhập 1 chữ số, chuyển focus sang ô tiếp theo
  if (value.length === 1 && index < 5) {
    nextTick(() => {
      otpInputs.value[index + 1]?.focus()
    })
  }

  // Nếu đủ 6 số, tự động trigger xác minh
  const fullOtp = form.otpDigits.join('')
  if (fullOtp.length === 6) {
    handleVerifyOtp()
  }
}

function handleOtpKeydown(index, event) {
  // Xử lý phím Backspace để quay lại ô trước
  if (event.key === 'Backspace' && !form.otpDigits[index] && index > 0) {
    otpInputs.value[index - 1]?.focus()
  }
}

function handleOtpPaste(event) {
  event.preventDefault()
  const pastedData = (event.clipboardData || window.clipboardData).getData('text').trim()
  if (/^\d{6}$/.test(pastedData)) {
    const digits = pastedData.split('')
    digits.forEach((d, idx) => {
      if (idx < 6) form.otpDigits[idx] = d
    })
    otpInputs.value[5]?.focus()
    handleVerifyOtp()
  }
}

async function handleResendOtp() {
  if (resendCooldown.value > 0 || loading.value) return
  await handleRequestOtp()
}

async function handleVerifyOtp() {
  errorMsg.value = ''
  const otpCode = form.otpDigits.join('')

  if (otpCode.length !== 6) {
    errorMsg.value = 'Vui lòng nhập đầy đủ 6 chữ số mã xác thực.'
    return
  }

  loading.value = true
  try {
    const res = await api.post('/auth/verify-otp', {
      email: form.email.trim(),
      otp: otpCode,
    })

    resetToken.value = res.data?.data?.resetToken || ''
    successMsg.value = 'Xác thực OTP thành công. Hãy nhập mật khẩu mới.'
    currentStep.value = 3
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      'Mã OTP không đúng hoặc đã hết hạn.'
  } finally {
    loading.value = false
  }
}

function goBackToStep1() {
  currentStep.value = 1
  errorMsg.value = ''
  successMsg.value = ''
  form.otpDigits = ['', '', '', '', '', '']
}

// ----------------------------------------------------
// STEP 3: SUBMIT NEW PASSWORD
// ----------------------------------------------------
async function handleResetPassword() {
  errorMsg.value = ''

  if (form.newPassword.length < 8) {
    errorMsg.value = 'Mật khẩu mới phải có ít nhất 8 ký tự.'
    return
  }

  if (form.newPassword !== form.confirmPassword) {
    errorMsg.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  loading.value = true
  try {
    await api.post('/auth/reset-password', {
      email: form.email.trim(),
      resetToken: resetToken.value,
      newPassword: form.newPassword,
    })

    currentStep.value = 4

    // Tự động chuyển về login sau 4 giây
    setTimeout(() => {
      router.push('/login')
    }, 4000)
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      'Không thể cập nhật mật khẩu. Vui lòng thử lại.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell>
    <div class="forgot-wrapper">
      <!-- Top Steps Indicator -->
      <div class="steps-progress-bar">
        <div class="step-badge" :class="{ 'step-badge--active': currentStep >= 1, 'step-badge--done': currentStep > 1 }">
          <span class="step-num">1</span>
          <span class="step-title">Xác thực</span>
        </div>
        <div class="step-connector" :class="{ 'step-connector--active': currentStep >= 2 }"></div>
        <div class="step-badge" :class="{ 'step-badge--active': currentStep >= 2, 'step-badge--done': currentStep > 2 }">
          <span class="step-num">2</span>
          <span class="step-title">Mã OTP</span>
        </div>
        <div class="step-connector" :class="{ 'step-connector--active': currentStep >= 3 }"></div>
        <div class="step-badge" :class="{ 'step-badge--active': currentStep >= 3, 'step-badge--done': currentStep >= 4 }">
          <span class="step-num">3</span>
          <span class="step-title">Mật khẩu</span>
        </div>
      </div>

      <!-- ========================================================
           BƯỚC 1: CHỌN PHƯƠNG THỨC & NHẬP EMAIL
      ========================================================= -->
      <div v-if="currentStep === 1" class="step-pane">
        <div class="form-header">
          <div class="form-badge">
            <span class="badge-dot"></span>
            <span>KHÔI PHỤC TÀI KHOẢN</span>
          </div>
          <h1 class="form-title">
            Quên mật khẩu <span class="brand-highlight">PlayNEX?</span>
          </h1>
          <p class="form-subtitle">
            Chọn phương thức xác minh danh tính để lấy lại quyền truy cập tài khoản thể thao của bạn.
          </p>
        </div>

        <!-- METHOD SELECTION CARDS (Email vs Phone Mockup) -->
        <div class="method-cards-grid">
          <!-- Option 1: Email (Functional) -->
          <div
            class="method-card"
            :class="{ 'method-card--active': selectedMethod === 'email' }"
            @click="selectMethod('email')"
          >
            <div class="method-card-header">
              <div class="method-icon-wrap">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </div>
              <span class="method-tag method-tag--rec">Khuyên dùng</span>
            </div>
            <div class="method-name">Xác nhận qua Email</div>
            <div class="method-desc">Gửi mã OTP 6 số bảo mật đến hộp thư Gmail/Email của bạn.</div>
          </div>

          <!-- Option 2: Phone (UI Mockup / Coming Soon) -->
          <div
            class="method-card method-card--mockup"
            :class="{ 'method-card--active': selectedMethod === 'phone' }"
            @click="selectMethod('phone')"
          >
            <div class="method-card-header">
              <div class="method-icon-wrap method-icon-wrap--phone">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-5 h-5">
                  <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 4V3z" />
                </svg>
              </div>
              <span class="method-tag method-tag--coming">Sắp ra mắt</span>
            </div>
            <div class="method-name">Xác nhận qua SMS (SĐT)</div>
            <div class="method-desc">Gửi mã tin nhắn OTP về số điện thoại đăng ký.</div>
          </div>
        </div>

        <!-- Friendly Notice if clicking Phone Mockup -->
        <div v-if="showPhoneMockupNotice" class="phone-notice-card">
          <span class="notice-icon">ℹ️</span>
          <div>
            <strong>Thông báo:</strong> Cổng xác thực SMS OTP qua Brandname đang trong quá trình bảo trì nâng cấp. Quý khách vui lòng chọn phương thức <strong>Xác nhận qua Email</strong> để nhận mã tức thì.
          </div>
        </div>

        <!-- Form Email Submit -->
        <form class="space-y-4 mt-5" @submit.prevent="handleRequestOtp">
          <div class="form-group">
            <label for="forgot-email" class="form-label">Địa chỉ Email tài khoản</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </span>
              <input
                id="forgot-email"
                v-model="form.email"
                type="email"
                required
                autocomplete="email"
                placeholder="tenban@email.com"
                class="form-input"
              />
            </div>
          </div>

          <div v-if="errorMsg" class="form-error-banner">
            <span class="error-icon">⚠️</span>
            <span>{{ errorMsg }}</span>
          </div>

          <button type="submit" class="submit-btn" :disabled="loading">
            <span v-if="loading" class="btn-spinner"></span>
            <span>{{ loading ? 'Đang gửi mã xác thực...' : 'Gửi mã xác thực OTP' }}</span>
            <svg v-if="!loading" class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </button>
        </form>

        <div class="form-bottom-hint">
          <span>Nhớ mật khẩu rồi?</span>
          <RouterLink to="/login" class="hint-link">
            Quay lại Đăng nhập
          </RouterLink>
        </div>
      </div>

      <!-- ========================================================
           BƯỚC 2: NHẬP MÃ XÁC THỰC OTP (6 SỐ)
      ========================================================= -->
      <div v-else-if="currentStep === 2" class="step-pane">
        <div class="form-header">
          <div class="form-badge">
            <span class="badge-dot"></span>
            <span>XÁC THỰC BẢO MẬT</span>
          </div>
          <h1 class="form-title">
            Nhập mã <span class="brand-highlight">OTP</span>
          </h1>
          <p class="form-subtitle">
            Chúng tôi đã gửi mã xác thực gồm 6 chữ số đến hộp thư
            <strong class="text-slate-800 font-semibold">{{ maskedEmail }}</strong>. Mã có hiệu lực trong 5 phút.
          </p>
        </div>

        <form class="space-y-5" @submit.prevent="handleVerifyOtp">
          <!-- 6 Ô NHẬP OTP -->
          <div class="otp-inputs-grid" @paste="handleOtpPaste">
            <input
              v-for="(_, index) in form.otpDigits"
              :key="index"
              :ref="(el) => (otpInputs[index] = el)"
              v-model="form.otpDigits[index]"
              type="text"
              inputmode="numeric"
              maxlength="1"
              class="otp-digit-box"
              :class="{ 'otp-digit-box--filled': form.otpDigits[index] }"
              @input="handleOtpInput(index, $event)"
              @keydown="handleOtpKeydown(index, $event)"
            />
          </div>

          <div v-if="errorMsg" class="form-error-banner">
            <span class="error-icon">⚠️</span>
            <span>{{ errorMsg }}</span>
          </div>

          <button type="submit" class="submit-btn" :disabled="loading">
            <span v-if="loading" class="btn-spinner"></span>
            <span>{{ loading ? 'Đang kiểm tra mã...' : 'Xác minh & Tiếp tục' }}</span>
            <svg v-if="!loading" class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </button>

          <!-- Resend Timer & Go back -->
          <div class="flex items-center justify-between text-xs text-slate-500 pt-2">
            <button
              type="button"
              class="back-action-btn"
              @click="goBackToStep1"
            >
              ← Đổi email khác
            </button>

            <button
              type="button"
              class="resend-action-btn"
              :disabled="resendCooldown > 0 || loading"
              @click="handleResendOtp"
            >
              {{ resendCooldown > 0 ? `Gửi lại mã (${resendCooldown}s)` : 'Gửi lại mã OTP' }}
            </button>
          </div>
        </form>
      </div>

      <!-- ========================================================
           BƯỚC 3: THIẾT LẬP MẬT KHẨU MỚI
      ========================================================= -->
      <div v-else-if="currentStep === 3" class="step-pane">
        <div class="form-header">
          <div class="form-badge">
            <span class="badge-dot"></span>
            <span>THIẾT LẬP MẬT KHẨU MỚI</span>
          </div>
          <h1 class="form-title">
            Tạo mật khẩu <span class="brand-highlight">mới</span>
          </h1>
          <p class="form-subtitle">
            Nhập mật khẩu mới an toàn cho tài khoản <strong>{{ form.email }}</strong>.
          </p>
        </div>

        <form class="space-y-4" @submit.prevent="handleResetPassword">
          <!-- Mật khẩu mới -->
          <div class="form-group">
            <label for="new-password" class="form-label">Mật khẩu mới</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd" />
                </svg>
              </span>
              <input
                id="new-password"
                v-model="form.newPassword"
                :type="showNewPassword ? 'text' : 'password'"
                required
                minlength="8"
                placeholder="Ít nhất 8 ký tự"
                class="form-input pr-10"
              />
              <button
                type="button"
                class="password-toggle-btn"
                :title="showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                @click="showNewPassword = !showNewPassword"
              >
                <svg v-if="!showNewPassword" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                  <path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd" />
                </svg>
                <svg v-else viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clip-rule="evenodd" />
                  <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Xác nhận mật khẩu mới -->
          <div class="form-group">
            <label for="confirm-password" class="form-label">Xác nhận mật khẩu mới</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </span>
              <input
                id="confirm-password"
                v-model="form.confirmPassword"
                :type="showConfirmPassword ? 'text' : 'password'"
                required
                minlength="8"
                placeholder="Nhập lại mật khẩu mới"
                class="form-input pr-10"
              />
              <button
                type="button"
                class="password-toggle-btn"
                :title="showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                @click="showConfirmPassword = !showConfirmPassword"
              >
                <svg v-if="!showConfirmPassword" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                  <path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd" />
                </svg>
                <svg v-else viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clip-rule="evenodd" />
                  <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                </svg>
              </button>
            </div>
          </div>

          <div v-if="errorMsg" class="form-error-banner">
            <span class="error-icon">⚠️</span>
            <span>{{ errorMsg }}</span>
          </div>

          <button type="submit" class="submit-btn" :disabled="loading">
            <span v-if="loading" class="btn-spinner"></span>
            <span>{{ loading ? 'Đang cập nhật...' : 'Cập nhật mật khẩu mới' }}</span>
            <svg v-if="!loading" class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </button>
        </form>
      </div>

      <!-- ========================================================
           BƯỚC 4: THÔNG BÁO THÀNH CÔNG
      ========================================================= -->
      <div v-else-if="currentStep === 4" class="step-pane text-center py-6">
        <div class="success-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" class="w-12 h-12 text-turf" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h2 class="success-title">Đổi mật khẩu thành công!</h2>
        <p class="success-desc">
          Mật khẩu của tài khoản <strong>{{ form.email }}</strong> đã được cập nhật an toàn. Bạn có thể sử dụng mật khẩu mới ngay bây giờ.
        </p>

        <div class="mt-8">
          <RouterLink to="/login" class="submit-btn !inline-flex !w-auto !px-8">
            <span>Đăng nhập ngay</span>
            <svg class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </RouterLink>
        </div>

        <p class="text-xs text-slate-400 mt-4">
          Tự động chuyển hướng về trang Đăng nhập sau vài giây...
        </p>
      </div>
    </div>
  </AuthShell>
</template>

<style scoped>
.forgot-wrapper {
  width: 100%;
}

/* =========================================================
   STEPS PROGRESS BAR
========================================================= */
.steps-progress-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2rem;
  padding: 0.5rem 0.75rem;
  background: #f8fafc;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
}

.step-badge {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #94a3b8;
  transition: all 200ms ease;
}

.step-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 50%;
  background: #e2e8f0;
  color: #64748b;
  font-size: 0.7rem;
}

.step-badge--active {
  color: #0f172a;
}

.step-badge--active .step-num {
  background: #7ca811;
  color: #ffffff;
}

.step-badge--done .step-num {
  background: #08242a;
  color: #bfec4b;
}

.step-connector {
  flex: 1;
  height: 2px;
  margin: 0 0.5rem;
  background: #e2e8f0;
  border-radius: 2px;
}

.step-connector--active {
  background: #7ca811;
}

/* =========================================================
   METHOD SELECTION CARDS
========================================================= */
.method-cards-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.85rem;
  margin-bottom: 1.25rem;
}

.method-card {
  border: 1.5px solid #e2e8f0;
  border-radius: 1rem;
  padding: 0.85rem 0.95rem;
  background: #f8fafc;
  cursor: pointer;
  transition: all 200ms ease;
  position: relative;
  text-align: left;
}

.method-card:hover {
  border-color: #cbd5e1;
  background: #ffffff;
}

.method-card--active {
  border-color: #7ca811;
  background: #ffffff;
  box-shadow: 0 4px 15px rgba(124, 168, 17, 0.12);
}

.method-card--mockup {
  opacity: 0.85;
  background: #f1f5f9;
}

.method-card--mockup:hover {
  border-color: #cbd5e1;
}

.method-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.6rem;
}

.method-icon-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.6rem;
  background: rgba(124, 168, 17, 0.15);
  color: #55770d;
}

.method-icon-wrap--phone {
  background: rgba(100, 116, 139, 0.15);
  color: #475569;
}

.method-tag {
  font-size: 0.62rem;
  font-weight: 800;
  padding: 0.15rem 0.45rem;
  border-radius: 9999px;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.method-tag--rec {
  background: rgba(191, 236, 75, 0.25);
  color: #435b0d;
}

.method-tag--coming {
  background: #e2e8f0;
  color: #64748b;
}

.method-name {
  font-size: 0.82rem;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.3;
}

.method-desc {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 0.25rem;
  line-height: 1.4;
}

.phone-notice-card {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 0.9rem;
  border-radius: 0.85rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
  font-size: 0.78rem;
  line-height: 1.45;
  margin-bottom: 1rem;
}

.notice-icon {
  font-size: 1rem;
}

/* =========================================================
   OTP DIGITS INPUTS
========================================================= */
.otp-inputs-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.5rem;
  margin: 1rem 0;
}

.otp-digit-box {
  width: 100%;
  height: 3.5rem;
  border-radius: 0.85rem;
  border: 2px solid #e2e8f0;
  background: #f8fafc;
  text-align: center;
  font-family: 'Oswald', 'Inter', monospace;
  font-size: 1.6rem;
  font-weight: 700;
  color: #08242a;
  outline: none;
  transition: all 180ms ease;
}

.otp-digit-box:focus {
  border-color: #7ca811;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(191, 236, 75, 0.35);
  transform: translateY(-2px);
}

.otp-digit-box--filled {
  border-color: #08242a;
  background: #ffffff;
}

.back-action-btn,
.resend-action-btn {
  background: none;
  border: none;
  padding: 0;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: color 150ms ease;
}

.back-action-btn {
  color: #64748b;
}

.back-action-btn:hover {
  color: #0f172a;
}

.resend-action-btn {
  color: #0f4c5c;
}

.resend-action-btn:hover:not(:disabled) {
  color: #7ca811;
  text-decoration: underline;
}

.resend-action-btn:disabled {
  color: #94a3b8;
  cursor: not-allowed;
}

/* =========================================================
   FORM ELEMENTS & SHARED STYLES
========================================================= */
.form-header {
  margin-bottom: 1.6rem;
}

.form-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.65rem;
  border-radius: 9999px;
  background: rgba(191, 236, 75, 0.18);
  border: 1px solid rgba(191, 236, 75, 0.45);
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: #435b0d;
  margin-bottom: 0.75rem;
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #7ca811;
}

.form-title {
  margin: 0;
  font-family: 'Oswald', sans-serif;
  font-size: 2.1rem;
  line-height: 1.15;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.02em;
}

.brand-highlight {
  color: #08242a;
  position: relative;
  display: inline-block;
}

.brand-highlight::after {
  content: '';
  position: absolute;
  bottom: 2px;
  left: 0;
  right: 0;
  height: 6px;
  background: rgba(191, 236, 75, 0.45);
  z-index: -1;
  border-radius: 2px;
}

.form-subtitle {
  margin-top: 0.45rem;
  font-size: 0.85rem;
  color: #64748b;
  line-height: 1.5;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #334155;
  margin-bottom: 0.4rem;
}

.input-container {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 0.95rem;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  pointer-events: none;
}

.form-input {
  width: 100%;
  padding: 0.75rem 1rem 0.75rem 2.5rem;
  border-radius: 0.95rem;
  border: 1.5px solid #e2e8f0;
  background: #f8fafc;
  font-size: 0.88rem;
  color: #0f172a;
  font-family: 'Inter', sans-serif;
  outline: none;
  transition: all 180ms ease;
}

.form-input:focus {
  border-color: #7ba813;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(191, 236, 75, 0.35);
}

.password-toggle-btn {
  position: absolute;
  right: 0.85rem;
  padding: 0.25rem;
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.4rem;
}

.password-toggle-btn:hover {
  color: #334155;
}

.form-error-banner {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  border-radius: 0.85rem;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 0.8rem;
  font-weight: 600;
}

.submit-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 0.85rem 1.5rem;
  border-radius: 9999px;
  background: linear-gradient(135deg, #09282d 0%, #0d3a3d 100%);
  border: 1px solid #09282d;
  color: #ffffff;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 8px 20px -4px rgba(7, 19, 22, 0.35);
  transition: all 220ms cubic-bezier(0.16, 1, 0.3, 1);
  text-decoration: none;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  background: linear-gradient(135deg, #071e22 0%, #0f4448 100%);
  box-shadow: 0 12px 25px -4px rgba(7, 19, 22, 0.45);
}

.submit-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
  transform: none;
}

.btn-arrow {
  width: 1.1rem;
  height: 1.1rem;
}

.btn-spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.form-bottom-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  margin-top: 1.5rem;
  font-size: 0.8rem;
  color: #64748b;
}

.hint-link {
  font-weight: 700;
  color: #0f4c5c;
  text-decoration: none;
}

.hint-link:hover {
  color: #7ca811;
  text-decoration: underline;
}

/* Success State */
.success-icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 50%;
  background: rgba(191, 236, 75, 0.25);
  border: 2px solid #7ca811;
  margin-bottom: 1.25rem;
}

.success-title {
  font-family: 'Oswald', sans-serif;
  font-size: 1.8rem;
  font-weight: 700;
  color: #0f172a;
}

.success-desc {
  font-size: 0.88rem;
  color: #64748b;
  max-width: 360px;
  margin: 0.6rem auto 0;
  line-height: 1.5;
}
</style>
