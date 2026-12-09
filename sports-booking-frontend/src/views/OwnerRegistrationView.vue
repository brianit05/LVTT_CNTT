<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import OwnerVenueFormModal from '../components/owner/OwnerVenueFormModal.vue'

const auth = useAuthStore()
const toastStore = useToastStore()
const router = useRouter()

const loading = ref(true)
const submittingOwner = ref(false)
const isOwnerFromApi = ref(false)
const myRequests = ref([])
const showVenueModal = ref(false)

// Chỉ tài khoản có vai trò 'owner' mới được phép đăng ký cơ sở sân mới
const isOwner = computed(() => auth.user?.role === 'owner' || isOwnerFromApi.value)
const isAdminAccount = computed(() => auth.user?.role === 'admin')

const pendingBecomeOwnerRequest = computed(
  () => myRequests.value.find((r) => r.type === 'become_owner' && r.status === 'pending') || null
)

const latestRejectedBecomeOwnerRequest = computed(
  () => myRequests.value.find((r) => r.type === 'become_owner' && r.status === 'rejected') || null
)

const requestForm = reactive({
  title: 'Đăng ký làm chủ sân đối tác',
  description: '',
})

function openVenueModal() {
  if (!isOwner.value) {
    toastStore.show(
      isAdminAccount.value
        ? 'Tài khoản Quản trị viên chỉ dùng để xét duyệt hồ sơ, không trực tiếp đăng ký cơ sở sân.'
        : 'Bạn phải hoàn thành Bước 01 (được duyệt trở thành Chủ sân) trước khi đăng ký cơ sở sân mới.',
      'warning',
      5000
    )
    document.getElementById('register-section')?.scrollIntoView({ behavior: 'smooth' })
    return
  }
  showVenueModal.value = true
}

async function fetchMyOwnerRequests() {
  try {
    const { data } = await api.get('/owner-requests/mine')
    myRequests.value = data?.data?.requests || []
  } catch {
    myRequests.value = []
  }
}

async function checkOwnerStatus() {
  loading.value = true
  try {
    const [user] = await Promise.all([auth.refreshUser(), fetchMyOwnerRequests()])
    isOwnerFromApi.value = user?.role === 'owner'
  } catch (err) {
    console.error(err)
  } finally {
    loading.value = false
  }
}

async function submitOwnerRequest() {
  if (isOwner.value || isAdminAccount.value) {
    toastStore.show('Tài khoản của bạn không cần gửi lại yêu cầu làm Chủ sân.', 'warning', 4000)
    return
  }
  submittingOwner.value = true
  try {
    await api.post('/owner-requests', {
      type: 'become_owner',
      title: requestForm.title || 'Đăng ký làm chủ sân đối tác',
      description: requestForm.description,
    })
    await fetchMyOwnerRequests()
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show(
      'Yêu cầu làm Chủ sân đã được gửi. Ban quản trị PlayNEX sẽ xét duyệt trong vòng 24 giờ.',
      'success',
      6000
    )
    requestForm.description = ''
  } catch (err) {
    const errMsg =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      'Không thể gửi yêu cầu.'
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show(errMsg, 'error', 5000)
  } finally {
    submittingOwner.value = false
  }
}

async function handleVenueCreated() {
  await router.push('/owner/venues')
}

onMounted(checkOwnerStatus)
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20">
    <!-- Hero Header Banner -->
    <header class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-10 pb-12 px-4 sm:px-6 lg:px-8">
      <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"></div>

      <div class="mx-auto max-w-7xl relative">
        <!-- Status & Navigation Top Bar -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-handshake" class="text-xs" />
            <span>Đối tác chiến lược PlayNEX</span>
          </div>

          <div class="flex items-center gap-2.5">
            <span
              v-if="isOwner"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-xs font-extrabold text-emerald-800"
            >
              <font-awesome-icon icon="fa-solid fa-circle-check" class="text-[11px]" />
              <span>Đã là Chủ sân PlayNEX</span>
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 border border-slate-300 px-3 py-1 text-xs font-bold text-slate-700"
            >
              <font-awesome-icon icon="fa-solid fa-circle-user" class="text-[11px]" />
              <span>Tài khoản người chơi</span>
            </span>

            <RouterLink
              v-if="isOwner"
              to="/owner/dashboard"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-[#BEEA4E] shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-gauge-high" />
              <span>Vào Trung tâm điều hành</span>
            </RouterLink>
          </div>
        </div>

        <!-- Main Title & Description -->
        <div class="max-w-3xl">
          <div class="space-y-4 max-w-3xl mt-2 text-left">
            <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-slate-950 leading-tight">
              Hợp tác phát triển và<br />
              <span class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1">
                Khai thác sân thể thao.
              </span>
            </h1>

            <p class="max-w-2xl text-sm sm:text-base text-slate-700 font-medium leading-relaxed">
              Đưa cơ sở sân của bạn tiếp cận hàng chục ngàn người chơi thể thao sôi động, tối ưu công suất lấp đầy slot và tự động hóa quy trình quản lý lịch đặt sân 24/7.
            </p>
          </div>

          <div class="mt-6 flex flex-wrap items-center gap-3">
            <button
              v-if="isOwner"
              type="button"
              class="inline-flex items-center gap-2.5 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              @click="openVenueModal"
            >
              <font-awesome-icon icon="fa-solid fa-plus" class="text-sm" />
              <span>Đăng ký cơ sở sân mới</span>
            </button>

            <a
              v-else
              href="#register-section"
              class="inline-flex items-center gap-2.5 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
            >
              <font-awesome-icon icon="fa-solid fa-user-check" class="text-sm" />
              <span>{{ pendingBecomeOwnerRequest ? 'Xem trạng thái hồ sơ Chủ sân' : 'Đăng ký làm Chủ sân ngay' }}</span>
            </a>

            <a
              href="#register-section"
              class="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-xs sm:text-sm font-bold text-slate-700 shadow-sm transition"
            >
              <span>Xem quy trình hợp tác</span>
              <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs text-slate-500" />
            </a>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Content Container -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-12">
      <!-- SECTION 1: LỢI ÍCH KHI TRỞ THÀNH CHỦ SÂN -->
      <section class="space-y-6">
        <div class="text-center max-w-2xl mx-auto">
          <span class="text-xs font-extrabold uppercase tracking-widest text-[#76933d] block mb-1">
            Đặc quyền đối tác
          </span>
          <h2 class="font-display text-2xl sm:text-3xl font-extrabold uppercase text-slate-900">
            Tại sao nên hợp tác cùng PlayNEX?
          </h2>
          <p class="mt-2 text-xs sm:text-sm text-slate-600 font-medium">
            Giải pháp quản trị toàn diện giúp bạn tối ưu tỷ lệ lấp đầy giờ trống và vận hành quầy sân chuyên nghiệp.
          </p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-[#BEEA4E] transition flex flex-col justify-between">
            <div>
              <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4">
                <font-awesome-icon icon="fa-solid fa-arrow-trend-up" class="text-lg" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                Tăng công suất lấp đầy sân
              </h3>
              <p class="mt-2 text-xs text-slate-600 font-medium leading-relaxed">
                Đón khách đặt vào cả khung giờ thấp điểm lẫn giờ vàng nhờ hệ thống đề xuất thông minh và định vị khoảng cách GPS.
              </p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5">
              <font-awesome-icon icon="fa-solid fa-bolt" class="text-[10px]" />
              <span>Tối ưu hóa doanh thu từng khung giờ</span>
            </div>
          </div>

          <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-[#BEEA4E] transition flex flex-col justify-between">
            <div>
              <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4">
                <font-awesome-icon icon="fa-solid fa-map-location-dot" class="text-lg" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                Ghim vị trí trực tiếp trên Google Maps
              </h3>
              <p class="mt-2 text-xs text-slate-600 font-medium leading-relaxed">
                Cơ sở của bạn hiển thị chính xác trên bản đồ khu vực, giúp người chơi tìm sân gần nhất và mở chỉ đường 1 chạm.
              </p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5">
              <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[10px]" />
              <span>Tiếp cận khách hàng quanh khu vực</span>
            </div>
          </div>

          <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-[#BEEA4E] transition flex flex-col justify-between">
            <div>
              <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4">
                <font-awesome-icon icon="fa-solid fa-table-cells-large" class="text-lg" />
              </div>
              <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
                Sơ đồ lịch trực quan &amp; POS tại quầy
              </h3>
              <p class="mt-2 text-xs text-slate-600 font-medium leading-relaxed">
                Quản lý song song cả khách đặt online lẫn khách quen gọi điện tại quầy trên cùng một ma trận lịch theo giờ, miễn hoa hồng cho đơn vãng lai.
              </p>
            </div>
            <div class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5">
              <font-awesome-icon icon="fa-solid fa-calendar-check" class="text-[10px]" />
              <span>Khóa lịch 1 chạm không lo trùng giờ</span>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 2: 2 ACTION CARDS (ĐĂNG KÝ CHỦ SÂN + ĐĂNG KÝ SÂN MỚI) -->
      <section id="register-section" class="pt-6 border-t border-slate-200">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <!-- Card 1: Đăng ký làm chủ sân (become_owner request) -->
          <div class="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm relative overflow-hidden flex flex-col justify-between h-full">
            <div class="absolute inset-x-0 top-0 h-2 bg-slate-950"></div>

            <div>
              <div class="flex items-center justify-between mb-4">
                <span class="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-[#BEEA4E] text-xs font-black">
                  01
                </span>
                <span class="text-xs font-extrabold uppercase text-slate-500 tracking-wider">Bước đầu tiên</span>
              </div>

              <h2 class="font-display text-xl font-extrabold uppercase text-slate-900">
                Đăng ký trở thành Chủ sân
              </h2>
              <p class="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                Dành cho cá nhân hoặc đơn vị muốn nâng cấp tài khoản người chơi thành tài khoản Chủ sân đối tác trên hệ thống PlayNEX.
              </p>

              <!-- State when already Owner -->
              <div
                v-if="isOwner"
                class="mt-6 rounded-2xl bg-[#F3FCE0] border border-slate-900/10 p-5 text-slate-900 space-y-3"
              >
                <div class="flex items-center gap-2.5 font-extrabold text-xs uppercase tracking-wider text-[#76933d]">
                  <font-awesome-icon icon="fa-solid fa-circle-check" class="text-sm" />
                  <span>Bạn đã là Chủ sân đối tác chính thức</span>
                </div>
                <p class="text-xs text-slate-700 font-medium">
                  Tài khoản của bạn đã được cấp quyền quản lý sân bãi. Bạn có thể vào Trung tâm điều hành hoặc mở form đăng ký thêm cơ sở mới ngay bên dưới.
                </p>
                <div class="pt-2 flex flex-wrap gap-2">
                  <RouterLink
                    to="/owner/dashboard"
                    class="rounded-xl bg-slate-950 text-[#BEEA4E] px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-slate-800 transition"
                  >
                    Vào Trung tâm điều hành
                  </RouterLink>
                  <button
                    type="button"
                    class="rounded-xl bg-[#BEEA4E] text-slate-950 px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-[#b0df3c] border border-slate-900/10 transition cursor-pointer"
                    @click="openVenueModal"
                  >
                    + Đăng ký cơ sở sân mới
                  </button>
                </div>
              </div>

              <!-- State when Admin visits this page -->
              <div
                v-else-if="isAdminAccount"
                class="mt-6 rounded-2xl bg-slate-100 border border-slate-200 p-5 text-slate-800 space-y-2.5"
              >
                <p class="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Tài khoản Quản trị viên Hệ thống
                </p>
                <p class="text-xs text-slate-600 font-medium">
                  Bạn đang đăng nhập với quyền Quản trị viên. Vui lòng truy cập trang Quản trị để xét duyệt hồ sơ đăng ký Chủ sân và Cơ sở sân của đối tác.
                </p>
                <RouterLink
                  to="/admin/requests"
                  class="inline-flex items-center gap-2 rounded-xl bg-slate-950 text-[#BEEA4E] px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-slate-800 transition"
                >
                  <span>Đi tới trang Duyệt hồ sơ</span>
                </RouterLink>
              </div>

              <!-- State when Player has a PENDING become_owner request -->
              <div
                v-else-if="pendingBecomeOwnerRequest"
                class="mt-6 rounded-2xl bg-amber-50 border border-amber-200 p-5 text-slate-900 space-y-3"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 font-extrabold text-xs uppercase tracking-wider text-amber-800">
                    <font-awesome-icon icon="fa-solid fa-clock" class="text-sm" />
                    <span>Hồ sơ Chủ sân đang chờ xét duyệt</span>
                  </div>
                  <span class="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-950">
                    Pending
                  </span>
                </div>
                <p class="text-xs text-slate-700 font-medium leading-relaxed">
                  Bạn đã gửi yêu cầu <strong>"{{ pendingBecomeOwnerRequest.title || 'Đăng ký làm chủ sân đối tác' }}"</strong>.
                  Ngay sau khi Ban quản trị PlayNEX phê duyệt, Bước 02 (Đăng ký cơ sở sân mới) sẽ tự động mở khóa.
                </p>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100/60 px-3.5 py-2 text-xs font-bold text-amber-900 transition cursor-pointer"
                  :disabled="loading"
                  @click="checkOwnerStatus"
                >
                  <font-awesome-icon icon="fa-solid fa-rotate-right" class="text-[11px]" :class="{ 'animate-spin': loading }" />
                  <span>Làm mới trạng thái duyệt</span>
                </button>
              </div>

              <!-- Form for Regular Player -->
              <form v-else class="mt-6 space-y-4" @submit.prevent="submitOwnerRequest">
                <div
                  v-if="latestRejectedBecomeOwnerRequest"
                  class="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-1"
                >
                  <strong class="block font-extrabold uppercase tracking-wider text-[11px]">
                    Hồ sơ trước đó chưa được duyệt
                  </strong>
                  <p class="font-medium whitespace-pre-line">
                    {{ latestRejectedBecomeOwnerRequest.description }}
                  </p>
                  <p class="text-[11px] text-rose-600 font-semibold">
                    Bạn có thể bổ sung đầy đủ thông tin liên hệ / kinh nghiệm quản lý và gửi lại hồ sơ bên dưới.
                  </p>
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Tiêu đề yêu cầu
                  </label>
                  <input
                    v-model="requestForm.title"
                    required
                    placeholder="Ví dụ: Đăng ký làm chủ sân đối tác PlayNEX"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                </div>

                <div>
                  <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                    Thông tin giới thiệu &amp; Kinh nghiệm quản lý
                  </label>
                  <textarea
                    v-model="requestForm.description"
                    required
                    rows="4"
                    placeholder="Cho biết tên đơn vị, số điện thoại liên hệ/Zalo, vị trí và loại hình sân bạn đang kinh doanh..."
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  class="w-full rounded-xl bg-slate-950 hover:bg-slate-800 py-3 text-xs font-extrabold uppercase tracking-wider text-[#BEEA4E] shadow-sm transition cursor-pointer"
                  :disabled="submittingOwner"
                >
                  {{ submittingOwner ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu trở thành Chủ sân' }}
                </button>
              </form>
            </div>
          </div>

          <!-- Card 2: Đăng ký Cơ sở sân mới (Dùng chung 100% cùng 1 Form chuẩn OwnerVenueFormModal) -->
          <div class="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm relative overflow-hidden flex flex-col justify-between h-full">
            <div class="absolute inset-x-0 top-0 h-2" :class="isOwner ? 'bg-[#BEEA4E]' : 'bg-slate-300'"></div>

            <div>
              <div class="flex items-center justify-between mb-4">
                <span
                  class="inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-black border border-slate-900/10"
                  :class="isOwner ? 'bg-[#BEEA4E] text-slate-950' : 'bg-slate-200 text-slate-600'"
                >
                  02
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                  :class="isOwner ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'"
                >
                  <font-awesome-icon :icon="isOwner ? 'fa-solid fa-circle-check' : 'fa-solid fa-lock'" class="text-[9px]" />
                  <span>{{ isOwner ? 'Đã mở khóa' : 'Yêu cầu quyền Chủ sân' }}</span>
                </span>
              </div>

              <h2 class="font-display text-xl font-extrabold uppercase text-slate-900">
                Đăng ký Cơ sở sân mới
              </h2>
              <p class="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                Khai báo thông tin cơ sở, chọn vị trí trực tiếp trên Bản đồ Google, thiết lập giờ mở cửa và đính kèm giấy phép kinh doanh.
              </p>

              <div class="mt-6 space-y-3.5 bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <div class="flex items-start gap-3 text-xs">
                  <div class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0">
                    1
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block">Khai báo thông tin &amp; giờ hoạt động</strong>
                    <span class="text-slate-500">Chọn nhiều môn thể thao, giờ mở/đóng cửa, số sân con và các tiện ích đi kèm.</span>
                  </div>
                </div>

                <div class="flex items-start gap-3 text-xs">
                  <div class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0">
                    2
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block">Ghim vị trí trên Bản đồ Google</strong>
                    <span class="text-slate-500">Mở bản đồ vệ tinh / đường phố và nhấn chọn đúng vị trí sân chỉ với 1 cú click.</span>
                  </div>
                </div>

                <div class="flex items-start gap-3 text-xs">
                  <div class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0">
                    3
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block">Đính kèm giấy phép &amp; ảnh thực tế</strong>
                    <span class="text-slate-500">Ban quản trị thẩm định nhanh và kích hoạt sân nhận khách đặt trực tuyến.</span>
                  </div>
                </div>
              </div>

              <div class="mt-6">
                <button
                  v-if="isOwner"
                  type="button"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
                  @click="openVenueModal"
                >
                  <font-awesome-icon icon="fa-solid fa-plus" class="text-sm" />
                  <span>Mở Form Đăng ký Sân mới</span>
                </button>

                <div
                  v-else
                  class="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-center space-y-2"
                >
                  <p class="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center justify-center gap-1.5">
                    <font-awesome-icon icon="fa-solid fa-lock" class="text-slate-500 text-xs" />
                    <span>Chỉ Chủ sân đã được duyệt mới được đăng ký sân mới</span>
                  </p>
                  <p class="text-[11px] text-slate-500 font-medium">
                    Vui lòng gửi yêu cầu tại <strong>Bước 01</strong> và chờ Quản trị viên phê duyệt tài khoản Chủ sân trước khi thêm cơ sở sân.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Dùng chung duy nhất 1 Form chuẩn OwnerVenueFormModal cho toàn bộ hệ thống -->
    <OwnerVenueFormModal
      v-model="showVenueModal"
      :venue="null"
      @saved="handleVenueCreated"
    />
  </div>
</template>
