<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter, useRoute, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import AuthShell from '../components/auth/AuthShell.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const isRegister = computed(() => route.name === 'register')

// --- PASSWORD VISIBILITY TOGGLES ---
const showLoginPassword = ref(false)
const showRegisterPassword = ref(false)
const showRegisterConfirmPassword = ref(false)

// --- LOGIN STATE ---
const loginForm = reactive({
  email: '',
  password: '',
  rememberLogin: true,
})
const loginErrorMsg = ref('')
const loginLoading = ref(false)
const isAdminSplitting = ref(false)

async function handleLogin() {
  loginErrorMsg.value = ''
  loginLoading.value = true

  try {
    await auth.login(loginForm.email, loginForm.password, loginForm.rememberLogin)

    // Nếu là Admin: Kích hoạt hiệu ứng Cánh cửa Tách đôi (Split-Door) và chuyển thẳng vào /admin
    if (auth.isAdmin) {
      isAdminSplitting.value = true
      setTimeout(() => {
        router.push('/admin')
      }, 620)
      return
    }

    // Người dùng thông thường: Chuyển hướng về trang đích hoặc Trang chủ
    router.push(route.query.redirect || { name: 'home' })
  } catch (err) {
    loginErrorMsg.value =
      err.response?.data?.message ||
      'Đăng nhập thất bại. Kiểm tra lại email/mật khẩu.'
  } finally {
    if (!isAdminSplitting.value) {
      loginLoading.value = false
    }
  }
}

// --- REGISTER STATE ---
const registerForm = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  acceptedTerms: false,
})
const registerErrorMsg = ref('')
const registerLoading = ref(false)
const activeModal = ref(null)

function closeModal() {
  activeModal.value = null
}

function handleKeydown(event) {
  if (event.key === 'Escape') closeModal()
}

function openPolicyModal(type) {
  activeModal.value = type
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

// Xoá thông báo lỗi khi chuyển tab
watch(isRegister, () => {
  loginErrorMsg.value = ''
  registerErrorMsg.value = ''
})

async function handleRegister() {
  registerErrorMsg.value = ''

  // 1. Kiểm tra Email
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
  const emailVal = registerForm.email.trim()
  if (!emailRegex.test(emailVal)) {
    registerErrorMsg.value = 'Địa chỉ email không đúng định dạng (không có dấu, có @ và tên miền như .com, .vn,...).'
    return
  }

  // 2. Kiểm tra Số điện thoại (Bắt đầu bằng 0, có đúng 10 chữ số)
  const phoneRegex = /^0\d{9}$/
  const phoneVal = registerForm.phone.trim()
  if (!phoneRegex.test(phoneVal)) {
    registerErrorMsg.value = 'Số điện thoại không hợp lệ (phải bắt đầu bằng số 0 và có đúng 10 chữ số).'
    return
  }

  // 3. Kiểm tra Mật khẩu (Từ 8 ký tự trở lên)
  if (registerForm.password.length < 8) {
    registerErrorMsg.value = 'Mật khẩu phải có độ dài từ 8 ký tự trở lên.'
    return
  }

  if (registerForm.password !== registerForm.confirmPassword) {
    registerErrorMsg.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  if (!registerForm.acceptedTerms) {
    registerErrorMsg.value = 'Vui lòng đồng ý với Điều khoản và Quyền lợi để tiếp tục.'
    return
  }

  registerLoading.value = true

  try {
    const { confirmPassword, acceptedTerms, ...registrationData } = registerForm
    registrationData.email = emailVal
    registrationData.phone = phoneVal
    await auth.register(registrationData)
    router.push({ name: 'home' })
  } catch (err) {
    registerErrorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      'Đăng ký thất bại.'
  } finally {
    registerLoading.value = false
  }
}
</script>

<template>
  <AuthShell :is-admin-splitting="isAdminSplitting">
    <!-- =======================================================
         1. LOGIN FORM
    ======================================================== -->
    <div v-if="!isRegister" key="login-form" class="auth-form-body">
      <div class="form-header">
        <div class="form-badge">
          <span class="badge-dot"></span>
          <span>CHÀO MỪNG TRỞ LẠI</span>
        </div>
        <h1 class="form-title">
          Đăng nhập vào <span class="brand-highlight">PlayNEX</span>
        </h1>
        <p class="form-subtitle">
          Nhập thông tin tài khoản để tiếp tục đặt sân và kết nối cộng đồng.
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="handleLogin">
        <!-- Input Email -->
        <div class="form-group">
          <label for="login-email" class="form-label">Email</label>
          <div class="input-container">
            <span class="input-icon">
              <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
              </svg>
            </span>
            <input
              id="login-email"
              v-model="loginForm.email"
              type="email"
              required
              autocomplete="email"
              placeholder="tenban@email.com"
              class="form-input"
            />
          </div>
        </div>

        <!-- Input Password -->
        <div class="form-group">
          <div class="flex items-center justify-between mb-1.5">
            <label for="login-password" class="form-label !mb-0">Mật khẩu</label>
            <RouterLink to="/forgot-password" class="forgot-link">
              Quên mật khẩu?
            </RouterLink>
          </div>
          <div class="input-container">
            <span class="input-icon">
              <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd" />
              </svg>
            </span>
            <input
              id="login-password"
              v-model="loginForm.password"
              :type="showLoginPassword ? 'text' : 'password'"
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="form-input pr-10"
            />
            <button
              type="button"
              class="password-toggle-btn"
              :title="showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
              @click="showLoginPassword = !showLoginPassword"
            >
              <svg v-if="!showLoginPassword" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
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

        <!-- Remember Me Checkbox -->
        <label class="remember-label">
          <input
            v-model="loginForm.rememberLogin"
            type="checkbox"
            class="custom-checkbox"
          />
          <span>Duy trì đăng nhập trên thiết bị này</span>
        </label>

        <!-- Error Message -->
        <div v-if="loginErrorMsg" class="form-error-banner">
          <span class="error-icon">⚠️</span>
          <span>{{ loginErrorMsg }}</span>
        </div>

        <!-- Submit Button -->
        <button type="submit" class="submit-btn" :disabled="loginLoading">
          <span v-if="loginLoading" class="btn-spinner"></span>
          <span>{{ loginLoading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống' }}</span>
          <svg v-if="!loginLoading" class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
          </svg>
        </button>
      </form>

      <!-- Bottom Hint -->
      <div class="form-bottom-hint">
        <span>Chưa là thành viên?</span>
        <RouterLink to="/register" class="hint-link">
          Đăng ký tài khoản mới
        </RouterLink>
      </div>
    </div>

    <!-- =======================================================
         2. REGISTER FORM
    ======================================================== -->
    <div v-else key="register-form" class="auth-form-body">
      <div class="form-header">
        <div class="form-badge">
          <span class="badge-dot"></span>
          <span>TẠO TÀI KHOẢN MỚI</span>
        </div>
        <h1 class="form-title">
          Tham gia cùng <span class="brand-highlight">PlayNEX</span>
        </h1>
        <p class="form-subtitle">
          Chỉ mất 30 giây để bắt đầu đặt sân và giao lưu thể thao.
        </p>
      </div>

      <form class="space-y-3.5" @submit.prevent="handleRegister">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <!-- Họ tên -->
          <div class="form-group">
            <label for="register-name" class="form-label">Họ và tên</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd" />
                </svg>
              </span>
              <input
                id="register-name"
                v-model="registerForm.name"
                type="text"
                required
                autocomplete="name"
                placeholder="Nguyễn Văn A"
                class="form-input"
              />
            </div>
          </div>

          <!-- Email -->
          <div class="form-group">
            <label for="register-email" class="form-label">Địa chỉ Email</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
                  <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
                </svg>
              </span>
              <input
                id="register-email"
                v-model="registerForm.email"
                type="email"
                required
                autocomplete="email"
                placeholder="tenban@email.com"
                class="form-input"
              />
            </div>
          </div>
        </div>

        <!-- Phone -->
        <div class="form-group">
          <label for="register-phone" class="form-label">Số điện thoại</label>
          <div class="input-container">
            <span class="input-icon">
              <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 4V3z" />
              </svg>
            </span>
            <input
              id="register-phone"
              v-model="registerForm.phone"
              type="tel"
              required
              maxlength="10"
              pattern="0[0-9]{9}"
              autocomplete="tel"
              placeholder="09xxxxxxxx (Đúng 10 số)"
              class="form-input"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <!-- Password -->
          <div class="form-group">
            <label for="register-password" class="form-label">Mật khẩu</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd" />
                </svg>
              </span>
              <input
                id="register-password"
                v-model="registerForm.password"
                :type="showRegisterPassword ? 'text' : 'password'"
                required
                minlength="8"
                autocomplete="new-password"
                placeholder="Ít nhất 8 ký tự"
                class="form-input pr-9"
              />
              <button
                type="button"
                class="password-toggle-btn"
                :title="showRegisterPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                @click="showRegisterPassword = !showRegisterPassword"
              >
                <svg v-if="!showRegisterPassword" viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5">
                  <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                  <path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd" />
                </svg>
                <svg v-else viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5">
                  <path fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clip-rule="evenodd" />
                  <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Confirm Password -->
          <div class="form-group">
            <label for="register-confirm-password" class="form-label">Xác nhận mật khẩu</label>
            <div class="input-container">
              <span class="input-icon">
                <svg viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                  <path fill-rule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
              </span>
              <input
                id="register-confirm-password"
                v-model="registerForm.confirmPassword"
                :type="showRegisterConfirmPassword ? 'text' : 'password'"
                required
                minlength="8"
                autocomplete="new-password"
                placeholder="Nhập lại mật khẩu (ít nhất 8 ký tự)"
                class="form-input pr-9"
              />
              <button
                type="button"
                class="password-toggle-btn"
                :title="showRegisterConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                @click="showRegisterConfirmPassword = !showRegisterConfirmPassword"
              >
                <svg v-if="!showRegisterConfirmPassword" viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5">
                  <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                  <path fill-rule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clip-rule="evenodd" />
                </svg>
                <svg v-else viewBox="0 0 20 20" fill="currentColor" class="w-3.5 h-3.5">
                  <path fill-rule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clip-rule="evenodd" />
                  <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Terms agreement -->
        <label class="remember-label items-start !gap-2.5 pt-1">
          <input
            v-model="registerForm.acceptedTerms"
            type="checkbox"
            required
            class="custom-checkbox mt-0.5"
          />
          <span class="text-xs text-slate-600 leading-snug">
            Tôi đồng ý với
            <button type="button" class="inline-policy-btn" @click.prevent="openPolicyModal('terms')">Điều khoản sử dụng</button>
            và
            <button type="button" class="inline-policy-btn" @click.prevent="openPolicyModal('benefits')">Quyền lợi thành viên</button>
            PlayNEX.
          </span>
        </label>

        <!-- Error Message -->
        <div v-if="registerErrorMsg" class="form-error-banner">
          <span class="error-icon">⚠️</span>
          <span>{{ registerErrorMsg }}</span>
        </div>

        <!-- Submit Button -->
        <button type="submit" class="submit-btn" :disabled="registerLoading">
          <span v-if="registerLoading" class="btn-spinner"></span>
          <span>{{ registerLoading ? 'Đang khởi tạo tài khoản...' : 'Tạo tài khoản PlayNEX' }}</span>
          <svg v-if="!registerLoading" class="btn-arrow" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
          </svg>
        </button>
      </form>

      <!-- Bottom Hint -->
      <div class="form-bottom-hint">
        <span>Đã có tài khoản?</span>
        <RouterLink to="/login" class="hint-link">
          Đăng nhập ngay
        </RouterLink>
      </div>
    </div>

    <!-- =======================================================
         POLICIES TELEPORT MODAL (ĐIỀU KHOẢN & QUYỀN LỢI)
    ======================================================== -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div v-if="activeModal" class="policy-modal-overlay" @click.self="closeModal">
          <div class="policy-modal-card" role="dialog" aria-modal="true">
            <div class="policy-modal-top">
              <div class="flex items-center gap-2">
                <span class="policy-top-icon">{{ activeModal === 'terms' ? '📜' : '✨' }}</span>
                <h3 class="policy-modal-title">
                  {{ activeModal === 'terms' ? 'Điều khoản dịch vụ PlayNEX' : 'Quyền lợi hội viên PlayNEX' }}
                </h3>
              </div>
              <button type="button" class="policy-close-btn" aria-label="Đóng" @click="closeModal">✕</button>
            </div>

            <div v-if="activeModal === 'terms'" class="policy-modal-body">
              <div class="policy-section">
                <h4>1. Cam kết thông tin</h4>
                <p>Người dùng cam kết cung cấp thông tin chính xác khi tạo tài khoản và chịu trách nhiệm bảo mật thông tin đăng nhập cá nhân.</p>
              </div>
              <div class="policy-section">
                <h4>2. Quy định đặt sân & hủy lịch</h4>
                <p>Mọi lượt đặt sân được xác nhận tức thì trên hệ thống. Việc đổi giờ hoặc hủy đặt cần tuân thủ chính sách hoàn/hủy của từng cụm sân.</p>
              </div>
              <div class="policy-section">
                <h4>3. Văn hóa cộng đồng thể thao</h4>
                <p>Tôn trọng đồng đội, đối thủ và nội quy của sân bãi. Nghiêm cấm các hành vi gian lận hoặc làm ảnh hưởng đến trải nghiệm của người chơi khác.</p>
              </div>
            </div>

            <div v-else class="policy-modal-body">
              <div class="policy-section">
                <h4>1. Giữ chỗ tức thì 24/7</h4>
                <p>Tra cứu tình trạng sân theo thời gian thực và đặt sân bất kỳ lúc nào mà không cần gọi điện thủ công.</p>
              </div>
              <div class="policy-section">
                <h4>2. Ưu đãi giờ vàng & Tích điểm</h4>
                <p>Nhận các voucher giảm giá độc quyền từ các đối tác sân bãi của PlayNEX và tích lũy điểm thưởng sau mỗi trận đấu.</p>
              </div>
              <div class="policy-section">
                <h4>3. Tìm kèo & Ghép đội tự động</h4>
                <p>Dễ dàng tạo bài viết tìm đối thủ hoặc tham gia các trận đấu thể thao cộng đồng cùng trình độ quanh khu vực.</p>
              </div>
            </div>

            <div class="policy-modal-footer">
              <button type="button" class="policy-confirm-btn" @click="closeModal">
                Đã hiểu và Đồng ý
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </AuthShell>
</template>

<style scoped>
/* =========================================================
   TOP SEGMENT SWITCHER
========================================================= */
.auth-segment-nav {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem;
  margin-bottom: 2rem;
  background: #f1f5f9;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
}

.segment-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.55rem 1rem;
  border-radius: 9999px;
  font-size: 0.82rem;
  font-weight: 700;
  color: #64748b;
  text-decoration: none;
  transition: all 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.segment-item:hover {
  color: #0f172a;
}

.segment-item--active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
}

/* =========================================================
   FORM HEADER
========================================================= */
.auth-form-body {
  width: 100%;
}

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

/* =========================================================
   INPUT CONTROLS & ICONS
========================================================= */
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

.form-input:hover {
  border-color: #cbd5e1;
  background: #ffffff;
}

.form-input:focus {
  border-color: #7ba813;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(191, 236, 75, 0.35);
}

.form-input::placeholder {
  color: #94a3b8;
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
  transition: color 150ms ease;
}

.password-toggle-btn:hover {
  color: #334155;
}

/* =========================================================
   CHECKBOX & MISC
========================================================= */
.remember-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.8rem;
  color: #475569;
  cursor: pointer;
  user-select: none;
}

.custom-checkbox {
  width: 1.05rem;
  height: 1.05rem;
  border-radius: 0.35rem;
  border: 1.5px solid #cbd5e1;
  accent-color: #7ca811;
  cursor: pointer;
}

.forgot-link {
  font-size: 0.75rem;
  font-weight: 700;
  color: #0f4c5c;
  text-decoration: none;
  transition: color 150ms ease;
}

.forgot-link:hover {
  color: #7ca811;
  text-decoration: underline;
}

.inline-policy-btn {
  background: none;
  border: none;
  padding: 0;
  font-size: inherit;
  font-weight: 700;
  color: #0f4c5c;
  cursor: pointer;
  text-decoration: underline;
}

.inline-policy-btn:hover {
  color: #7ca811;
}

/* =========================================================
   ERROR BANNER
========================================================= */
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

.error-icon {
  font-size: 0.95rem;
}

/* =========================================================
   SUBMIT BUTTON
========================================================= */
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
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  background: linear-gradient(135deg, #071e22 0%, #0f4448 100%);
  box-shadow: 0 12px 25px -4px rgba(7, 19, 22, 0.45);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-arrow {
  width: 1.1rem;
  height: 1.1rem;
  color: #bfec4b;
  transition: transform 180ms ease;
}

.submit-btn:hover:not(:disabled) .btn-arrow {
  transform: translateX(3px);
}

.btn-spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: #bfec4b;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* =========================================================
   BOTTOM HINT
========================================================= */
.form-bottom-hint {
  margin-top: 1.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  font-size: 0.82rem;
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

/* =========================================================
   POLICY MODAL OVERLAY & CARD
========================================================= */
.policy-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  background: rgba(4, 12, 14, 0.75);
  backdrop-filter: blur(8px);
}

.policy-modal-card {
  width: min(520px, 100%);
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  border-radius: 1.5rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.4);
  overflow: hidden;
}

.policy-modal-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  background: #f8fafc;
}

.policy-top-icon {
  font-size: 1.25rem;
}

.policy-modal-title {
  margin: 0;
  font-family: 'Oswald', sans-serif;
  font-size: 1.15rem;
  font-weight: 700;
  color: #0f172a;
}

.policy-close-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 150ms ease;
}

.policy-close-btn:hover {
  background: #fee2e2;
  color: #dc2626;
  border-color: #fca5a5;
}

.policy-modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.policy-section h4 {
  margin: 0 0 0.35rem 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: #0f172a;
}

.policy-section p {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.6;
  color: #64748b;
}

.policy-modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #f1f5f9;
  background: #f8fafc;
}

.policy-confirm-btn {
  width: 100%;
  padding: 0.75rem;
  border-radius: 9999px;
  background: #09282d;
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 700;
  border: none;
  cursor: pointer;
  transition: background 150ms ease;
}

.policy-confirm-btn:hover {
  background: #0f4448;
}
</style>
