<script setup>
import { reactive, ref } from 'vue'
import { useRouter, useRoute, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import AuthShell from '../components/auth/AuthShell.vue'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const form = reactive({
  email: '',
  password: '',
  rememberLogin: false,
})

const errorMsg = ref('')
const loading = ref(false)

async function handleSubmit() {
  errorMsg.value = ''
  loading.value = true

  try {
    await auth.login(form.email, form.password, form.rememberLogin)

    router.push(
      route.query.redirect || {
        name: 'home',
      },
    )
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      'Đăng nhập thất bại. Kiểm tra lại email/mật khẩu.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthShell>
    <div class="mx-auto max-w-md px-4 py-10 sm:px-6">
      <div class="section-heading">
        <span class="hero-badge">WELCOME BACK</span>
        <h1 class="auth-title">
          Chào mừng<br />
          <strong>trở lại.</strong>
        </h1>
        <p class="auth-subtitle">
          Đăng nhập để tiếp tục hành trình cùng cộng đồng PlayNEX.
        </p>
      </div>

      <form class="grid gap-5" @submit.prevent="handleSubmit">
        <div class="space-y-3">
          <label for="login-email" class="block text-sm font-medium text-slate-700">Email</label>
          <input
            id="login-email"
            v-model="form.email"
            type="email"
            required
            autocomplete="email"
            placeholder="ban@email.com"
            class="input-field"
          />
        </div>

        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <label for="login-password" class="block text-sm font-medium text-slate-700">Mật khẩu</label>
            <RouterLink to="/forgot-password" class="text-sm font-semibold text-turf hover:text-flood">
              Quên mật khẩu?
            </RouterLink>
          </div>
          <input
            id="login-password"
            v-model="form.password"
            type="password"
            required
            autocomplete="current-password"
            placeholder="Nhập mật khẩu"
            class="input-field"
          />
        </div>

        <label class="flex cursor-pointer items-center gap-3 text-sm text-slate-600">
          <input
            v-model="form.rememberLogin"
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-turf focus:ring-turf"
          />
          Ghi nhớ đăng nhập
        </label>

        <p v-if="errorMsg" class="text-sm text-whistle">{{ errorMsg }}</p>

        <button type="submit" class="btn-primary w-full" :disabled="loading">
          {{ loading ? 'Đang đăng nhập...' : 'Đăng nhập' }}
        </button>
      </form>

      <p class="mt-6 text-sm text-slate-500">
        Chưa có tài khoản?
        <RouterLink to="/register" class="font-semibold text-turf hover:text-flood">
          Đăng ký ngay
        </RouterLink>
      </p>
    </div>
  </AuthShell>
</template>
