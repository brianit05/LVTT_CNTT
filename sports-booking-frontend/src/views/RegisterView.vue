<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import AuthShell from '../components/auth/AuthShell.vue'

const auth = useAuthStore()
const router = useRouter()

const form = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  acceptedTerms: false,
})

const errorMsg = ref('')
const loading = ref(false)
const activeModal = ref(null)

function closeModal() {
  activeModal.value = null
}

function handleKeydown(event) {
  if (event.key === 'Escape') closeModal()
}

function openPolicyModal(event) {
  const link = event.target.closest('a')
  if (!link) return

  event.preventDefault()
  activeModal.value = link === event.currentTarget.querySelector('a') ? 'terms' : 'benefits'
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

async function handleSubmit() {
  errorMsg.value = ''

  // 1. Kiểm tra Email
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
  const emailVal = form.email.trim()
  if (!emailRegex.test(emailVal)) {
    errorMsg.value = 'Địa chỉ email không đúng định dạng (không có dấu, có @ và tên miền như .com, .vn,...).'
    return
  }

  // 2. Kiểm tra Số điện thoại (Bắt đầu bằng 0, có đúng 10 chữ số)
  const phoneRegex = /^0\d{9}$/
  const phoneVal = form.phone.trim()
  if (!phoneRegex.test(phoneVal)) {
    errorMsg.value = 'Số điện thoại không hợp lệ (phải bắt đầu bằng số 0 và có đúng 10 chữ số).'
    return
  }

  // 3. Kiểm tra Mật khẩu (Từ 8 ký tự trở lên)
  if (form.password.length < 8) {
    errorMsg.value = 'Mật khẩu phải có độ dài từ 8 ký tự trở lên.'
    return
  }

  if (form.password !== form.confirmPassword) {
    errorMsg.value = 'Mật khẩu xác nhận không khớp.'
    return
  }

  if (!form.acceptedTerms) {
    errorMsg.value = 'Vui lòng đồng ý với Điều khoản và Quyền lợi để tiếp tục.'
    return
  }

  loading.value = true

  try {
    const { confirmPassword, acceptedTerms, ...registrationData } = form
    registrationData.email = emailVal
    registrationData.phone = phoneVal
    await auth.register(registrationData)

    router.push({
      name: 'home',
    })
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      err.response?.data?.errors?.[0]?.msg ||
      'Đăng ký thất bại.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell>
    <div class="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div class="section-heading">
        <span class="hero-badge">JOIN PLAYNEX</span>
        <h1 class="auth-title">
          Tạo tài khoản<br />
          <strong>ngay hôm nay.</strong>
        </h1>
        <p class="auth-subtitle">
          Tham gia cộng đồng thể thao và bắt đầu hành trình của bạn cùng PlayNEX.
        </p>
      </div>

      <form class="grid gap-5" @submit.prevent="handleSubmit">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="register-name" class="block text-sm font-medium text-slate-700">Họ tên</label>
            <input
              id="register-name"
              v-model="form.name"
              type="text"
              required
              autocomplete="name"
              placeholder="Nguyễn Văn A"
              class="input-field"
            />
          </div>

          <div>
            <label for="register-email" class="block text-sm font-medium text-slate-700">Email</label>
            <input
              id="register-email"
              v-model="form.email"
              type="email"
              required
              autocomplete="email"
              placeholder="ban@email.com"
              class="input-field"
            />
          </div>

          <div>
            <label for="register-phone" class="block text-sm font-medium text-slate-700">Số điện thoại</label>
            <input
              id="register-phone"
              v-model="form.phone"
              type="tel"
              required
              maxlength="10"
              pattern="0[0-9]{9}"
              autocomplete="tel"
              placeholder="09xxxxxxxx (10 chữ số)"
              class="input-field"
            />
          </div>

          <div>
            <label for="register-password" class="block text-sm font-medium text-slate-700">Mật khẩu</label>
            <input
              id="register-password"
              v-model="form.password"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Ít nhất 8 ký tự"
              class="input-field"
            />
          </div>

          <div>
            <label for="register-confirm-password" class="block text-sm font-medium text-slate-700">Xác nhận mật khẩu</label>
            <input
              id="register-confirm-password"
              v-model="form.confirmPassword"
              type="password"
              required
              minlength="8"
              autocomplete="new-password"
              placeholder="Nhập lại mật khẩu (ít nhất 8 ký tự)"
              class="input-field"
            />
          </div>
        </div>

        <label class="flex cursor-pointer items-start gap-3 text-sm text-slate-600" @click="openPolicyModal">
          <input
            v-model="form.acceptedTerms"
            type="checkbox"
            required
            class="mt-0.5 h-4 w-4 rounded border-slate-300 text-turf focus:ring-turf"
          />
          <span>Tôi đồng ý với <a href="#" class="font-semibold text-turf hover:text-flood">Điều khoản</a> và <a href="#" class="font-semibold text-turf hover:text-flood">Quyền lợi</a> của PlayNEX.</span>
        </label>

        <p v-if="errorMsg" class="text-sm text-whistle">{{ errorMsg }}</p>

        <button type="submit" class="btn-primary w-full" :disabled="loading">
          {{ loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản' }}
        </button>
      </form>

      <p class="mt-6 text-sm text-slate-500">
        Đã có tài khoản?
        <RouterLink to="/login" class="font-semibold text-turf hover:text-flood">
          Đăng nhập
        </RouterLink>
      </p>
    </div>

    <Teleport to="body">
      <div v-if="activeModal" class="policy-modal-backdrop" @click.self="closeModal">
        <section class="policy-modal" role="dialog" aria-modal="true" :aria-labelledby="`${activeModal}-modal-title`">
          <div class="policy-modal-header">
            <h2 :id="`${activeModal}-modal-title`">
              {{ activeModal === 'terms' ? 'Điều khoản sử dụng' : 'Quyền lợi thành viên' }}
            </h2>
            <button type="button" class="policy-modal-close" aria-label="Đóng popup" @click="closeModal">×</button>
          </div>

          <div v-if="activeModal === 'terms'" class="policy-modal-content">
            <p>Khi tạo tài khoản, bạn cam kết cung cấp thông tin chính xác và tự bảo mật thông tin đăng nhập của mình.</p>
            <p>Bạn sử dụng PlayNEX để đặt sân và kết nối cộng đồng thể thao một cách văn minh, tuân thủ pháp luật và quy định của các sân.</p>
            <p>PlayNEX có thể cập nhật các điều khoản để cải thiện chất lượng dịch vụ; các thay đổi sẽ được thông báo trên nền tảng.</p>
          </div>

          <div v-else class="policy-modal-content">
            <p>Thành viên PlayNEX có thể tìm kiếm sân, đặt lịch trực tuyến và quản lý các lượt đặt sân của mình.</p>
            <p>Bạn được tiếp cận ưu đãi, thông tin sân bãi và các hoạt động của cộng đồng thể thao trên nền tảng.</p>
            <p>Chúng tôi luôn hỗ trợ bạn trong quá trình đặt sân và tiếp nhận phản hồi để cải thiện trải nghiệm.</p>
          </div>

          <button type="button" class="btn-primary w-full" @click="closeModal">Đã hiểu</button>
        </section>
      </div>
    </Teleport>
  </AuthShell>
</template>

