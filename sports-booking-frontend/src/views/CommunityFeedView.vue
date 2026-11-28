<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import UserProfileModal from '../components/UserProfileModal.vue'

const auth = useAuthStore()
const toastStore = useToastStore()

// =========================================================
// STATE
// =========================================================
const posts = ref([])
const recommendedPosts = ref([])
const isPersonalizedRecs = ref(false)
const venues = ref([])
const loading = ref(true)
const errorMsg = ref('')
const showForm = ref(false)
const posting = ref(false)

const filterSport = ref('')
const filterProvince = ref('')
const filterLevel = ref('')
const searchQuery = ref('')

const activeSidebarDropdown = ref(null) // 'province' | 'sport' | 'level' | null
const provinceSearch = ref('')
const provinceInputRef = ref(null)

const commentState = reactive({})
const requestState = reactive({})
const joinState = reactive({})

const showProfileModal = ref(false)
const activeProfileUserId = ref(null)

// =========================================================
// CONSTANTS & OPTIONS
// =========================================================
const sports = [
  { value: 'football', label: 'Bóng đá', icon: 'fa-futbol' },
  { value: 'badminton', label: 'Cầu lông', icon: 'fa-table-tennis-paddle-ball' },
  { value: 'tennis', label: 'Tennis', icon: 'fa-table-tennis-paddle-ball' },
  { value: 'pickleball', label: 'Pickleball', icon: 'fa-table-tennis-paddle-ball' },
  { value: 'basketball', label: 'Bóng rổ', icon: 'fa-basketball' },
  { value: 'volleyball', label: 'Bóng chuyền', icon: 'fa-volleyball' },
]

const levels = {
  any: 'Mọi trình độ',
  beginner: 'Mới chơi (Beginner)',
  intermediate: 'Trung bình (Intermediate)',
  advanced: 'Khá / Giỏi (Advanced)',
}

const form = reactive({
  title: '',
  content: '',
  province: '',
  sport_type: 'football',
  venue_id: '',
  location_text: '',
  level: 'any',
  time: '',
  end_time: '',
  expected_players: 1,
})

const provinces = [
  'An Giang', 'Bà Rịa - Vũng Tàu', 'Bắc Giang', 'Bắc Kạn', 'Bạc Liêu', 'Bắc Ninh', 'Bến Tre', 'Bình Định',
  'Bình Dương', 'Bình Phước', 'Bình Thuận', 'Cà Mau', 'Cần Thơ', 'Cao Bằng', 'Đà Nẵng', 'Đắk Lắk', 'Đắk Nông',
  'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Giang', 'Hà Nam', 'Hà Nội', 'Hà Tĩnh', 'Hải Dương',
  'Hải Phòng', 'Hậu Giang', 'Hòa Bình', 'Hưng Yên', 'Khánh Hòa', 'Kiên Giang', 'Kon Tum', 'Lai Châu', 'Lâm Đồng',
  'Lạng Sơn', 'Lào Cai', 'Long An', 'Nam Định', 'Nghệ An', 'Ninh Bình', 'Ninh Thuận', 'Phú Thọ', 'Phú Yên',
  'Quảng Bình', 'Quảng Nam', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sóc Trăng', 'Sơn La', 'Tây Ninh', 'Thái Bình',
  'Thái Nguyên', 'Thanh Hóa', 'Thừa Thiên Huế', 'Tiền Giang', 'TP. Hồ Chí Minh', 'Trà Vinh', 'Tuyên Quang', 'Vĩnh Long',
  'Vĩnh Phúc', 'Yên Bái',
]

const sportAliases = {
  football: ['football', 'bóng đá', 'bong da'],
  badminton: ['badminton', 'cầu lông', 'cau long'],
  tennis: ['tennis'],
  pickleball: ['pickleball'],
  basketball: ['basketball', 'bóng rổ', 'bong ro'],
  volleyball: ['volleyball', 'bóng chuyền', 'bong chuyen'],
}

const normalizeText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()

// =========================================================
// COMPUTED & DROPDOWN HELPERS
// =========================================================
const filteredProvinces = computed(() => {
  if (!provinceSearch.value.trim()) return provinces
  const q = normalizeText(provinceSearch.value)
  return provinces.filter((p) => normalizeText(p).includes(q))
})

const selectedProvinceLabel = computed(() => {
  return filterProvince.value || 'Tất cả tỉnh / thành phố'
})

const selectedSportLabel = computed(() => {
  const item = sports.find((s) => s.value === filterSport.value)
  return item?.label || 'Tất cả các môn'
})

const selectedSportIcon = computed(() => {
  const item = sports.find((s) => s.value === filterSport.value)
  return item?.icon ? item.icon.replace('fa-', '') : 'layer-group'
})

const selectedLevelLabel = computed(() => {
  return levels[filterLevel.value] || 'Mọi trình độ'
})
const filteredVenues = computed(() =>
  venues.value.filter((venue) => {
    const matchesProvince = !form.province || normalizeText(venue.province) === normalizeText(form.province)
    const aliases = sportAliases[form.sport_type] || [form.sport_type]
    const matchesSport = !venue.sports?.length || venue.sports.some((sport) => aliases.includes(normalizeText(sport)))
    return matchesProvince && matchesSport
  })
)

const filteredPosts = computed(() =>
  posts.value.filter((post) => {
    const matchesProvince = !filterProvince.value || normalizeText(post.province) === normalizeText(filterProvince.value)
    const matchesLevel = !filterLevel.value || post.level === filterLevel.value
    const matchesSport = !filterSport.value || post.sport_type === filterSport.value
    const query = normalizeText(searchQuery.value)
    const matchesSearch =
      !query ||
      normalizeText(post.title).includes(query) ||
      normalizeText(post.content).includes(query) ||
      normalizeText(post.user_id?.name).includes(query) ||
      normalizeText(post.venue_id?.name).includes(query) ||
      normalizeText(post.location_text).includes(query)
    return matchesProvince && matchesLevel && matchesSport && matchesSearch
  })
)

const communityStats = computed(() => {
  const visiblePosts = posts.value || []
  const uniquePlayers = new Set(visiblePosts.map((post) => post.user_id?._id).filter(Boolean))
  return {
    players: uniquePlayers.size || 120,
    invites: visiblePosts.filter((post) => post.status === 'open').length || visiblePosts.length,
    matches: visiblePosts.length || 45,
  }
})

watch(
  () => [form.province, form.sport_type],
  () => {
    form.venue_id = ''
  }
)

// =========================================================
// HELPERS
// =========================================================
function formatTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatRelativeTime(value) {
  if (!value) return 'Vừa xong'
  const date = new Date(value)
  const now = new Date()
  const diff = Math.floor((now - date) / 1000)
  if (diff < 60) return 'Vừa xong'
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`
  return `${Math.floor(diff / 86400)} ngày trước`
}

function formatCommunityStat(value) {
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '')}k+`
  return `${value}+`
}

function isMine(post) {
  return String(post.user_id?._id) === String(auth.user?._id)
}

function isPostExpired(post) {
  return post.end_time && new Date(post.end_time).getTime() <= Date.now()
}

function getSportInfo(sportKey) {
  return sports.find((s) => s.value === sportKey) || { label: sportKey, icon: 'fa-trophy' }
}

function getLevelLabel(levelKey) {
  return levels[levelKey] || levelKey || 'Mọi trình độ'
}

// =========================================================
// API ACTIONS
// =========================================================
async function fetchRecommendedPosts() {
  try {
    const { data } = await api.get('/recommendations/posts', {
      params: {
        limit: 3,
        sport: filterSport.value || undefined,
        province: filterProvince.value || undefined,
      },
    })
    recommendedPosts.value = data.data?.posts || []
    isPersonalizedRecs.value = Boolean(data.data?.isPersonalized)
  } catch {
    recommendedPosts.value = []
  }
}

async function fetchPosts() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [postsRes] = await Promise.all([
      api.get('/posts', {
        params: { sport_type: filterSport.value || undefined },
      }),
      fetchRecommendedPosts(),
    ])
    posts.value = postsRes.data.data.posts || []
  } catch (e) {
    errorMsg.value = e.response?.data?.message || 'Không tải được danh sách bài đăng.'
  } finally {
    loading.value = false
  }
}

async function fetchVenues() {
  try {
    const { data } = await api.get('/venues', { params: { limit: 100 } })
    venues.value = data.data.venues || []
  } catch {
    venues.value = []
  }
}

async function createPost() {
  posting.value = true
  errorMsg.value = ''
  try {
    const payload = { ...form, region: form.province }
    if (!payload.venue_id) delete payload.venue_id
    await api.post('/posts', payload)
    Object.assign(form, {
      title: '',
      content: '',
      province: '',
      sport_type: 'football',
      venue_id: '',
      location_text: '',
      level: 'any',
      time: '',
      end_time: '',
      expected_players: 1,
    })
    showForm.value = false
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show(
      'Bài đăng của bạn đã được gửi thành công! Vui lòng chờ Admin duyệt bài trước khi xuất hiện trên Cộng đồng.',
      'warning',
      6000
    )
    await fetchPosts()
  } catch (e) {
    errorMsg.value = e.response?.data?.message || e.response?.data?.errors?.[0]?.msg || 'Đăng bài thất bại.'
  } finally {
    posting.value = false
  }
}

async function reportViolatingPost(post) {
  if (!auth.isAuthenticated) {
    toastStore.show('Vui lòng đăng nhập để báo cáo bài viết.', 'warning')
    return
  }
  const input = window.prompt(
    `Nhập lý do báo cáo bài đăng "${post.title}" tới Quản trị viên (hậu kiểm):`,
    'Nội dung spam / thông tin sai lệch / không đúng tinh thần thể thao'
  )
  if (!input || !input.trim()) return
  try {
    const { data } = await api.post(`/posts/${post._id}/report`, { reason: input.trim() })
    toastStore.show(data.message || 'Đã gửi báo cáo vi phạm thành công!', 'success', 4500)
    await fetchPosts()
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể gửi báo cáo.', 'error')
  }
}

async function join(post) {
  if (!auth.isAuthenticated) {
    toastStore.show('Vui lòng đăng nhập để tham gia trận đấu.', 'warning')
    return
  }
  joinState[post._id] = 'sending'
  try {
    await api.post(`/posts/${post._id}/join`)
    post.myJoinStatus = 'pending'
    joinState[post._id] = 'sent'
    toastStore.show('Đã gửi yêu cầu tham gia trận đấu!', 'success')
  } catch (e) {
    joinState[post._id] = ''
    toastStore.show(e.response?.data?.message || 'Không thể gửi yêu cầu.', 'error')
  }
}

function openUser(user) {
  const uid = user?._id || user?.id || (typeof user === 'string' ? user : null)
  if (!uid) return
  activeProfileUserId.value = uid
  showProfileModal.value = true
}


async function toggleRequests(post) {
  if (!requestState[post._id]) {
    requestState[post._id] = { open: true, list: [], loading: true }
  } else {
    requestState[post._id].open = !requestState[post._id].open
  }
  const state = requestState[post._id]
  if (!state.open || state.list.length) return
  try {
    const { data } = await api.get(`/posts/${post._id}/join-requests`)
    state.list = data.data.requests || []
  } catch (e) {
    alert(e.response?.data?.message || 'Không tải được danh sách yêu cầu.')
  } finally {
    state.loading = false
  }
}

async function review(post, request, status) {
  let reason = ''
  if (status === 'rejected') {
    const input = window.prompt(
      `Nhập lý do từ chối thành viên "${request.user_id?.name || 'này'}" tham gia trận đấu (thông báo kèm lý do sẽ được gửi đến thành viên):`,
      'Số lượng vị trí đã đủ / Trình độ chưa phù hợp'
    )
    if (input === null) return // Người dùng hủy thao tác
    reason = input.trim() || 'Số lượng vị trí đã đủ hoặc trình độ chưa phù hợp'
  }

  try {
    await api.patch(`/posts/${post._id}/join-requests/${request._id}`, { status, reason })
    request.status = status
    toastStore.show(status === 'accepted' ? 'Đã chấp nhận thành viên!' : 'Đã từ chối yêu cầu và gửi lý do thành công!', 'success')
    await fetchPosts()
  } catch (e) {
    alert(e.response?.data?.message || 'Không thể cập nhật.')
  }
}

async function toggleComments(id) {
  if (!commentState[id]) {
    commentState[id] = { open: true, list: [], draft: '', loading: true }
  } else {
    commentState[id].open = !commentState[id].open
  }
  const s = commentState[id]
  if (s.open && !s.list.length) {
    try {
      const { data } = await api.get(`/posts/${id}/comments`)
      s.list = data.data.comments || []
    } finally {
      s.loading = false
    }
  }
}

async function sendComment(post) {
  const s = commentState[post._id]
  if (!s?.draft?.trim()) return
  try {
    const { data } = await api.post(`/posts/${post._id}/comments`, { content: s.draft })
    s.list.push(data.data.comment)
    s.draft = ''
    post.commentCount = (post.commentCount || 0) + 1
  } catch (e) {
    alert(e.response?.data?.message || 'Không thể gửi bình luận.')
  }
}

function toggleSidebarDropdown(name) {
  if (activeSidebarDropdown.value === name) {
    activeSidebarDropdown.value = null
  } else {
    activeSidebarDropdown.value = name
    if (name === 'province') {
      provinceSearch.value = ''
      nextTick(() => {
        provinceInputRef.value?.focus()
      })
    }
  }
}

function selectProvinceFilter(p) {
  filterProvince.value = p === 'Tất cả' ? '' : p
  activeSidebarDropdown.value = null
}

function selectSportFilter(s) {
  filterSport.value = s
  activeSidebarDropdown.value = null
  fetchPosts()
}

function selectLevelFilter(l) {
  filterLevel.value = l === 'any' ? '' : l
  activeSidebarDropdown.value = null
}

function handleProvinceSearchEnter() {
  if (filteredProvinces.value.length > 0) {
    selectProvinceFilter(filteredProvinces.value[0])
  }
}

function handleOutsideClick(event) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (!target.closest('.custom-community-dropdown-container')) {
    activeSidebarDropdown.value = null
  }
}

function clearFilters() {
  filterSport.value = ''
  filterProvince.value = ''
  filterLevel.value = ''
  searchQuery.value = ''
  activeSidebarDropdown.value = null
  fetchPosts()
}

onMounted(() => {
  Promise.all([fetchPosts(), fetchVenues()])
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
})
</script>

<template>
  <main class="min-h-screen bg-slate-50 text-slate-900 pb-20 selection:bg-[#BEEA4E] selection:text-slate-950">
    
    <!-- =======================================================
         HERO SECTION: BRIGHT LIGHT WITH NEON TURF ACCENT
         ======================================================= -->
    <header class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-12 pb-14 px-4 sm:px-6 lg:px-8">
      <!-- Subtle accent background lights -->
      <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"></div>

      <div class="mx-auto max-w-7xl">
        <div class="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          
          <!-- Hero Copy (Left) -->
          <div class="lg:col-span-7 space-y-5">
            <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
              <span class="h-2 w-2 rounded-full bg-slate-950 animate-ping"></span>
              Cộng đồng thể thao PlayNEX
            </div>

            <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-slate-900 leading-none">
              Tìm đồng đội.<br />
              <span class="inline-block bg-[#BEEA4E] px-2 py-0.5 text-slate-950 rounded-lg transform -rotate-1 shadow-sm">
                Hẹn trận ngay.
              </span>
            </h1>

            <p class="max-w-xl text-sm sm:text-base text-slate-600 leading-relaxed font-body font-medium">
              Giao lưu, ghép đội thi đấu theo từng môn thể thao, khu vực và trình độ. Kết nối hàng ngàn người chơi và chủ sân trên toàn quốc.
            </p>

            <!-- Quick Sport Selectors (Pills) -->
            <div class="pt-2">
              <p class="text-xs uppercase tracking-widest text-slate-500 font-bold mb-3">Môn thể thao phổ biến:</p>
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition border cursor-pointer shadow-sm"
                  :class="filterSport === '' ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/20 shadow-md ring-2 ring-[#BEEA4E]/50' : 'bg-white border-slate-200 text-slate-700 hover:border-[#BEEA4E] hover:bg-[#F3FCE0]/50'"
                  @click="filterSport = ''; fetchPosts()"
                >
                  <font-awesome-icon icon="fa-solid fa-layer-group" class="text-xs" />
                  <span>Tất cả</span>
                </button>
                <button
                  v-for="sport in sports"
                  :key="sport.value"
                  type="button"
                  class="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition border cursor-pointer shadow-sm"
                  :class="filterSport === sport.value ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/20 shadow-md ring-2 ring-[#BEEA4E]/50' : 'bg-white border-slate-200 text-slate-700 hover:border-[#BEEA4E] hover:bg-[#F3FCE0]/50'"
                  @click="filterSport = sport.value; fetchPosts()"
                >
                  <font-awesome-icon :icon="['fas', sport.icon.replace('fa-', '')]" class="text-xs" />
                  <span>{{ sport.label }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Hero Action Card (Right) -->
          <div class="lg:col-span-5">
            <div class="relative overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/80">
              <!-- Top accent neon bar -->
              <div class="absolute inset-x-0 top-0 h-2 bg-[#BEEA4E]"></div>
              
             

              <h3 class="mt-4 font-display text-xl font-extrabold uppercase text-slate-900 tracking-wide">
                Chưa có đồng đội hay đối thủ?
              </h3>
              <p class="mt-1 text-xs text-slate-600 leading-snug">
                Đăng bài tìm người hoặc tham gia các trận đấu đang mở chỉ với 1 chạm.
              </p>

              <!-- Live Stats Mini Grid -->
              <div class="mt-5 grid grid-cols-3 gap-3">
                <div class="rounded-2xl border border-slate-200 bg-[#F3FCE0]/40 p-3 text-center">
                  <strong class="block font-display text-2xl font-extrabold text-slate-900">{{ formatCommunityStat(communityStats.players) }}</strong>
                  <span class="text-[10px] uppercase font-bold text-slate-600">Người chơi</span>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-[#F3FCE0]/40 p-3 text-center">
                  <strong class="block font-display text-2xl font-extrabold text-emerald-700">{{ formatCommunityStat(communityStats.invites) }}</strong>
                  <span class="text-[10px] uppercase font-bold text-slate-600">Lời mời mở</span>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-[#F3FCE0]/40 p-3 text-center">
                  <strong class="block font-display text-2xl font-extrabold text-blue-700">{{ formatCommunityStat(communityStats.matches) }}</strong>
                  <span class="text-[10px] uppercase font-bold text-slate-600">Bài đăng</span>
                </div>
              </div>

              <!-- Main Post Trigger Button -->
              <div class="mt-6">
                <button
                  v-if="auth.isAuthenticated"
                  type="button"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 px-6 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  @click="showForm = !showForm"
                >
                  <font-awesome-icon :icon="showForm ? 'fa-solid fa-xmark' : 'fa-solid fa-plus'" class="text-sm" />
                  <span>{{ showForm ? 'Đóng biểu mẫu tạo bài' : 'Tạo lời mời thi đấu mới' }}</span>
                </button>

                <RouterLink
                  v-else
                  to="/login"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 px-6 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition hover:-translate-y-0.5"
                >
                  <span>Đăng nhập để đăng bài</span>
                  <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs" />
                </RouterLink>
              </div>
            </div>
          </div>

        </div>
      </div>
    </header>

    <!-- =======================================================
         CREATE POST FORM ACCORDION
         ======================================================= -->
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-8">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="-translate-y-4 opacity-0"
        enter-to-class="translate-y-0 opacity-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="translate-y-0 opacity-100"
        leave-to-class="-translate-y-4 opacity-0"
      >
        <form
          v-if="showForm"
          class="relative mb-10 overflow-hidden rounded-3xl border-2 border-[#BEEA4E] bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/70"
          @submit.prevent="createPost"
        >
          <div class="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <div>
              <span class="inline-block rounded-md bg-[#BEEA4E] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 mb-1">Tạo lời mời</span>
              <h3 class="font-display text-xl font-extrabold uppercase text-slate-900">Đăng tin tìm đồng đội / đối thủ</h3>
            </div>
            <button
              type="button"
              class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
              @click="showForm = false"
              title="Đóng"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="text-base" />
            </button>
          </div>

          <div v-if="errorMsg" class="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 font-medium">
            {{ errorMsg }}
          </div>

          <div class="space-y-4">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Tiêu đề bài đăng <span class="text-rose-500">*</span>
              </label>
              <input
                v-model="form.title"
                required
                maxlength="120"
                placeholder="Ví dụ: Tìm 2 bạn đá bóng sân 7 tối thứ Bảy tại Tân Bình"
                class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition"
              />
            </div>

            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Mô tả chi tiết & yêu cầu <span class="text-rose-500">*</span>
              </label>
              <textarea
                v-model="form.content"
                required
                rows="3"
                placeholder="Mô tả cụ thể về thể thức, chi phí chia sẻ, yêu cầu thể lực hoặc thông tin liên hệ..."
                class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Tỉnh / Thành phố <span class="text-rose-500">*</span>
                </label>
                <select
                  v-model="form.province"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                >
                  <option value="" disabled>-- Chọn tỉnh thành --</option>
                  <option v-for="p in provinces" :key="p" :value="p">{{ p }}</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Môn thể thao <span class="text-rose-500">*</span>
                </label>
                <select
                  v-model="form.sport_type"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                >
                  <option v-for="sport in sports" :key="sport.value" :value="sport.value">
                    {{ sport.label }}
                  </option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Trình độ mong muốn
                </label>
                <select
                  v-model="form.level"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                >
                  <option v-for="(name, key) in levels" :key="key" :value="key">{{ name }}</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Số người tuyển thêm <span class="text-rose-500">*</span>
                </label>
                <input
                  v-model.number="form.expected_players"
                  required
                  type="number"
                  min="1"
                  max="50"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Chọn sân trong hệ thống PlayNEX
                </label>
                <select
                  v-model="form.venue_id"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                >
                  <option value="">-- Chọn sân liên kết (không bắt buộc) --</option>
                  <option v-for="venue in filteredVenues" :key="venue._id" :value="venue._id">
                    {{ venue.name }} ({{ venue.province }})
                  </option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Hoặc địa điểm sân tự do
                </label>
                <input
                  v-model="form.location_text"
                  maxlength="200"
                  placeholder="Ví dụ: Sân cỏ nhân tạo Chảo Lửa, Quận Tân Bình"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Ngày & Giờ bắt đầu <span class="text-rose-500">*</span>
                </label>
                <input
                  v-model="form.time"
                  required
                  type="datetime-local"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                />
              </div>

              <div>
                <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Ngày & Giờ kết thúc <span class="text-rose-500">*</span>
                </label>
                <input
                  v-model="form.end_time"
                  required
                  type="datetime-local"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                />
              </div>
            </div>
          </div>

          <div class="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              class="rounded-xl px-5 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition cursor-pointer"
              @click="showForm = false"
            >
              Hủy bỏ
            </button>

            <button
              type="submit"
              class="flex items-center gap-2 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-2.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
              :disabled="posting"
            >
              <font-awesome-icon icon="fa-solid fa-paper-plane" class="text-xs" />
              <span v-if="posting">Đang xử lý...</span>
              <span v-else>Gửi bài đăng</span>
            </button>
          </div>
        </form>
      </Transition>
    </div>

    <!-- =======================================================
         FEED LAYOUT: SIDEBAR FILTER + POSTS STREAM
         ======================================================= -->
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-6">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        <!-- ====================
             LEFT SIDEBAR FILTER
             ==================== -->
        <aside class="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <!-- Filter Card -->
          <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <span class="text-xs font-extrabold uppercase tracking-wider text-slate-900">Bộ lọc tìm kiếm</span>
              <button
                type="button"
                class="text-[11px] font-bold text-slate-500 hover:text-slate-900 transition cursor-pointer flex items-center gap-1"
                @click="clearFilters"
              >
                <font-awesome-icon icon="fa-solid fa-rotate-right" class="text-[10px]" />
                <span>Xóa bộ lọc</span>
              </button>
            </div>

            <div class="space-y-4">
              <!-- Search box -->
              <div>
                <label class="block text-xs font-bold uppercase text-slate-600 mb-1">Tìm từ khóa</label>
                <div class="relative">
                  <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                    <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-xs" />
                  </span>
                  <input
                    v-model="searchQuery"
                    placeholder="Tìm tên bài, sân, người đăng..."
                    class="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition font-medium"
                  />
                </div>
              </div>

              <!-- 1. Province Dropdown -->
              <div class="custom-community-dropdown-container relative" :class="{ 'z-50': activeSidebarDropdown === 'province' }">
                <label class="block text-xs font-bold uppercase text-slate-600 mb-1 cursor-pointer" @click.stop="toggleSidebarDropdown('province')">
                  Tỉnh / Thành phố
                </label>
                <button
                  type="button"
                  class="w-full flex h-[42px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white hover:border-slate-400 px-3 text-xs font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                  :class="{ 'border-slate-900 ring-2 ring-slate-900/10': activeSidebarDropdown === 'province' }"
                  @click.stop="toggleSidebarDropdown('province')"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-slate-600 text-[10px] shrink-0">
                      <font-awesome-icon icon="fa-solid fa-location-dot" />
                    </span>
                    <span class="truncate">{{ selectedProvinceLabel }}</span>
                  </div>
                  <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeSidebarDropdown === 'province' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </button>

                <!-- Popover -->
                <transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-1"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-1"
                >
                  <div
                    v-if="activeSidebarDropdown === 'province'"
                    class="absolute top-[calc(100%+6px)] left-0 w-full rounded-2xl bg-white border border-slate-200 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-2 text-slate-900"
                    @click.stop
                  >
                    <!-- Quick Province Search Filter Input -->
                    <div class="relative flex items-center mb-1" @click.stop>
                      <font-awesome-icon
                        icon="fa-solid fa-magnifying-glass"
                        class="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none z-10"
                      />
                      <input
                        ref="provinceInputRef"
                        v-model="provinceSearch"
                        type="text"
                        placeholder="Tìm tỉnh, thành phố..."
                        class="province-filter-input"
                        @click.stop
                        @keydown.enter.prevent.stop="handleProvinceSearchEnter"
                      />
                      <button
                        v-if="provinceSearch"
                        type="button"
                        class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer z-10"
                        @click.stop="provinceSearch = ''"
                      >
                        <font-awesome-icon icon="fa-solid fa-circle-xmark" class="text-xs" />
                      </button>
                    </div>

                    <div class="max-h-[220px] overflow-y-auto flex flex-col gap-1 pr-1.5 custom-dropdown-scrollbar" @click.stop>
                      <button
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="!filterProvince ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectProvinceFilter('Tất cả')"
                      >
                        <div class="flex items-center gap-2">
                          <span class="text-xs">Tất cả tỉnh / thành phố</span>
                        </div>
                        <font-awesome-icon v-if="!filterProvince" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>

                      <button
                        v-for="p in filteredProvinces"
                        :key="p"
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="filterProvince === p ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectProvinceFilter(p)"
                      >
                        <div class="flex items-center gap-2">
                          <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[10px]" :class="filterProvince === p ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                          <span class="text-xs">{{ p }}</span>
                        </div>
                        <font-awesome-icon v-if="filterProvince === p" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>

                      <div v-if="!filteredProvinces.length" class="py-4 text-center text-xs text-slate-500 font-medium">
                        Không tìm thấy tỉnh thành "{{ provinceSearch }}"
                      </div>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- 2. Sport Dropdown -->
              <div class="custom-community-dropdown-container relative" :class="{ 'z-50': activeSidebarDropdown === 'sport' }">
                <label class="block text-xs font-bold uppercase text-slate-600 mb-1 cursor-pointer" @click.stop="toggleSidebarDropdown('sport')">
                  Môn thể thao
                </label>
                <button
                  type="button"
                  class="w-full flex h-[42px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white hover:border-slate-400 px-3 text-xs font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                  :class="{ 'border-slate-900 ring-2 ring-slate-900/10': activeSidebarDropdown === 'sport' }"
                  @click.stop="toggleSidebarDropdown('sport')"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="flex h-5 w-5 items-center justify-center rounded-md bg-[#BEEA4E] text-slate-950 text-[10px] shrink-0">
                      <font-awesome-icon :icon="['fas', selectedSportIcon]" />
                    </span>
                    <span class="truncate">{{ selectedSportLabel }}</span>
                  </div>
                  <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeSidebarDropdown === 'sport' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </button>

                <!-- Popover -->
                <transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-1"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-1"
                >
                  <div
                    v-if="activeSidebarDropdown === 'sport'"
                    class="absolute top-[calc(100%+6px)] left-0 w-full rounded-2xl bg-white border border-slate-200 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
                    @click.stop
                  >
                    <div class="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1 flex items-center justify-between">
                      <span>Chọn môn thể thao</span>
                      <span class="text-[9px] text-slate-900 font-extrabold bg-slate-100 px-2 py-0.5 rounded-full">{{ sports.length + 1 }} lựa chọn</span>
                    </div>
                    <div class="max-h-[260px] overflow-y-auto flex flex-col gap-1 pr-1 custom-dropdown-scrollbar">
                      <button
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="!filterSport ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectSportFilter('')"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] shrink-0" :class="!filterSport ? 'text-slate-950 bg-black/10' : 'text-slate-500 bg-slate-100 group-hover/item:text-slate-950 group-hover/item:bg-slate-200'">
                            <font-awesome-icon icon="fa-solid fa-layer-group" />
                          </span>
                          <span class="text-xs truncate">Tất cả các môn</span>
                        </div>
                        <font-awesome-icon v-if="!filterSport" icon="fa-solid fa-check" class="text-xs text-slate-950 shrink-0 ml-2" />
                      </button>

                      <button
                        v-for="sport in sports"
                        :key="sport.value"
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="filterSport === sport.value ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectSportFilter(sport.value)"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] shrink-0" :class="filterSport === sport.value ? 'text-slate-950 bg-black/10' : 'text-slate-500 bg-slate-100 group-hover/item:text-slate-950 group-hover/item:bg-slate-200'">
                            <font-awesome-icon :icon="['fas', sport.icon.replace('fa-', '')]" />
                          </span>
                          <span class="text-xs truncate">{{ sport.label }}</span>
                        </div>
                        <font-awesome-icon v-if="filterSport === sport.value" icon="fa-solid fa-check" class="text-xs text-slate-950 shrink-0 ml-2" />
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- 3. Level Dropdown -->
              <div class="custom-community-dropdown-container relative" :class="{ 'z-50': activeSidebarDropdown === 'level' }">
                <label class="block text-xs font-bold uppercase text-slate-600 mb-1 cursor-pointer" @click.stop="toggleSidebarDropdown('level')">
                  Trình độ
                </label>
                <button
                  type="button"
                  class="w-full flex h-[42px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white hover:border-slate-400 px-3 text-xs font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                  :class="{ 'border-slate-900 ring-2 ring-slate-900/10': activeSidebarDropdown === 'level' }"
                  @click.stop="toggleSidebarDropdown('level')"
                >
                  <span class="truncate">{{ selectedLevelLabel }}</span>
                  <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeSidebarDropdown === 'level' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </button>

                <!-- Popover -->
                <transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-1"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-1"
                >
                  <div
                    v-if="activeSidebarDropdown === 'level'"
                    class="absolute top-[calc(100%+6px)] left-0 w-full rounded-2xl bg-white border border-slate-200 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
                    @click.stop
                  >
                    <div class="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
                      Chọn trình độ
                    </div>
                    <div class="flex flex-col gap-1">
                      <button
                        v-for="(name, key) in levels"
                        :key="key"
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="(filterLevel === key || (!filterLevel && key === 'any')) ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectLevelFilter(key)"
                      >
                        <span class="text-xs">{{ name }}</span>
                        <font-awesome-icon v-if="(filterLevel === key || (!filterLevel && key === 'any'))" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>
                    </div>
                  </div>
                </transition>
              </div>
            </div>
          </div>

          <!-- Community Guidelines / Pro-tip Card -->
          <div class="rounded-3xl border-2 border-[#BEEA4E]/60 bg-[#F3FCE0]/50 p-5 shadow-sm">
            <div class="flex items-center gap-2 text-slate-950 font-extrabold mb-2">
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-[#BEEA4E] text-slate-950 text-xs shadow-sm">
                <font-awesome-icon icon="fa-solid fa-lightbulb" class="text-[10px]" />
              </span>
              <span class="text-xs uppercase tracking-wider">Mẹo giao lưu an toàn</span>
            </div>
            <p class="text-xs text-slate-700 leading-relaxed font-medium">
              Hãy xác nhận thời gian & sân thi đấu trước 2 tiếng. Tôn trọng tinh thần thể thao Fair-Play và đúng giờ nhé!
            </p>
          </div>
        </aside>

        <!-- ====================
             MAIN POSTS FEED
             ==================== -->
        <section class="lg:col-span-8 space-y-5">
          <!-- Smart Multi-Criteria Matchmaking Showcase -->
          <div
            v-if="recommendedPosts.length > 0"
            class="rounded-3xl border-2 border-[#BEEA4E] bg-gradient-to-br from-[#F3FCE0]/90 via-white to-slate-50 p-5 shadow-md"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 mb-4">
              <div class="flex items-center gap-2.5">
                <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-[#BEEA4E] shadow-sm">
                  <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-xs" />
                </span>
                <div>
                  <h3 class="font-display text-sm sm:text-base font-extrabold uppercase text-slate-900 tracking-wide">
                    Gợi ý Ghép kèo Phù hợp với Bạn
                  </h3>
                  <p class="text-[11px] font-medium text-slate-600">
                    {{ isPersonalizedRecs ? 'Chấm điểm đa tiêu chí theo môn yêu thích, khu vực & khung giờ đặt sân của bạn' : 'Đề xuất các trận đấu sôi nổi dễ ghép đội nhất hôm nay' }}
                  </p>
                </div>
              </div>
              <span class="rounded-full bg-[#BEEA4E] px-2.5 py-0.5 text-[10px] font-black uppercase text-slate-950 border border-slate-900/15">
                Smart Matchmaking
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div
                v-for="rec in recommendedPosts"
                :key="`rec-${rec._id}`"
                class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs hover:border-slate-900/40 transition"
              >
                <div>
                  <div class="flex items-center justify-between gap-1.5 mb-2">
                    <span class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
                      <font-awesome-icon :icon="['fas', getSportInfo(rec.sport_type).icon.replace('fa-', '')]" class="text-[9px]" />
                      <span>{{ getSportInfo(rec.sport_type).label }}</span>
                    </span>
                    <span class="inline-flex items-center gap-1 rounded-full bg-[#BEEA4E] px-2 py-0.5 text-[10px] font-black text-slate-950">
                      <span>Phù hợp {{ rec.matchScore }}%</span>
                    </span>
                  </div>

                  <h4 class="font-display text-xs sm:text-sm font-extrabold text-slate-900 line-clamp-2 leading-snug">
                    {{ rec.title }}
                  </h4>

                  <p class="mt-1.5 text-[11px] text-slate-500 font-medium flex items-center gap-1 truncate">
                    <font-awesome-icon icon="fa-solid fa-location-dot" class="text-rose-500 text-[10px]" />
                    <span class="truncate">{{ rec.venue_id?.name || rec.location_text || rec.province }}</span>
                  </p>

                  <p class="mt-0.5 text-[11px] text-slate-500 font-medium flex items-center gap-1">
                    <font-awesome-icon icon="fa-solid fa-clock" class="text-slate-400 text-[10px]" />
                    <span>{{ formatTime(rec.time) }}</span>
                  </p>

                  <div v-if="rec.matchReasons?.length" class="mt-2 flex flex-wrap gap-1">
                    <span
                      v-for="(reason, rIdx) in rec.matchReasons.slice(0, 2)"
                      :key="rIdx"
                      class="rounded bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800"
                    >
                      ✓ {{ reason }}
                    </span>
                  </div>
                </div>

                <div class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span class="text-[10px] font-bold text-slate-500">
                    {{ rec.participantCount || 0 }}/{{ rec.expected_players }} người
                  </span>
                  <button
                    type="button"
                    class="rounded-lg bg-slate-950 hover:bg-[#BEEA4E] text-[#BEEA4E] hover:text-slate-950 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider transition cursor-pointer"
                    :disabled="joinState[rec._id] === 'sending' || rec.myJoinStatus === 'pending'"
                    @click="join(rec)"
                  >
                    {{ rec.myJoinStatus === 'pending' || joinState[rec._id] === 'sent' ? 'Đã gửi yêu cầu' : 'Xin ghép kèo' }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Feed Header Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
            <div class="flex items-center gap-2">
              <span class="font-display text-sm font-extrabold uppercase text-slate-900 tracking-wide">
                {{ filteredPosts.length }} bài đăng thi đấu
              </span>
              <span v-if="filterSport || filterProvince || filterLevel" class="rounded-full bg-[#BEEA4E] border border-slate-900/10 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950">
                Đang lọc
              </span>
            </div>

            <button
              type="button"
              class="text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center gap-1.5 cursor-pointer"
              @click="fetchPosts"
            >
              <font-awesome-icon icon="fa-solid fa-rotate-right" class="text-xs" :class="{ 'animate-spin': loading }" />
              <span>Làm mới</span>
            </button>
          </div>

          <!-- Loading State -->
          <div v-if="loading" class="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <div class="inline-block h-8 w-8 animate-spin rounded-full border-3 border-[#BEEA4E] border-t-slate-900 mb-3"></div>
            <p class="text-sm font-bold text-slate-600">Đang tải danh sách bài đăng từ cộng đồng PlayNEX...</p>
          </div>

          <!-- Error State -->
          <div v-else-if="errorMsg" class="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center shadow-sm">
            <p class="text-sm text-rose-700 font-medium">{{ errorMsg }}</p>
            <button class="mt-3 text-xs font-bold text-slate-900 underline cursor-pointer" @click="fetchPosts">Thử lại</button>
          </div>

          <!-- Empty State -->
          <div v-else-if="!filteredPosts.length" class="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-3">
            <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 shadow-sm text-2xl">
              <font-awesome-icon icon="fa-solid fa-users" />
            </div>
            <h4 class="font-display text-lg font-extrabold uppercase text-slate-900">Chưa có bài đăng nào phù hợp</h4>
            <p class="text-xs text-slate-500 max-w-md mx-auto">
              Không tìm thấy lời mời thi đấu nào theo bộ lọc hiện tại. Bạn có thể là người đầu tiên tạo lời mời!
            </p>
            <button
              v-if="auth.isAuthenticated"
              type="button"
              class="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#BEEA4E] px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-[#b0df3c] transition cursor-pointer shadow-sm border border-slate-900/10"
              @click="showForm = true; window.scrollTo({ top: 0, behavior: 'smooth' })"
            >
              <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
              <span>Tạo lời mời ngay</span>
            </button>
          </div>

          <!-- Posts List -->
          <div v-else class="space-y-4">
            <article
              v-for="post in filteredPosts"
              :key="post._id"
              class="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm transition-all duration-200 hover:border-slate-900/30 hover:shadow-md"
            >
              <!-- Author & Header Meta -->
              <div class="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <button
                  type="button"
                  class="flex items-center gap-3 text-left group-author cursor-pointer"
                  @click="openUser(post.user_id)"
                >
                  <!-- Avatar -->
                  <div class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-xs font-extrabold uppercase text-slate-950 overflow-hidden shadow-sm">
                    <img v-if="post.user_id?.avatar" :src="post.user_id.avatar" alt="Avatar" class="h-full w-full object-cover" />
                    <template v-else>{{ post.user_id?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
                  </div>
                  <div>
                    <div class="flex items-center gap-1.5">
                      <strong class="text-sm font-extrabold text-slate-900 group-hover:text-emerald-800 transition">
                        {{ post.user_id?.name || 'Người dùng PlayNEX' }}
                      </strong>
                      <span v-if="isMine(post)" class="rounded-md bg-[#BEEA4E] px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950 border border-slate-900/10">
                        Bạn
                      </span>
                    </div>
                    <span class="text-[11px] text-slate-400 font-medium">{{ formatRelativeTime(post.createdAt) }}</span>
                  </div>
                </button>

                <!-- Status Badge -->
                <div class="shrink-0">
                  <span
                    v-if="post.status === 'open' && !isPostExpired(post)"
                    class="inline-flex items-center gap-1.5 rounded-full bg-[#BEEA4E] border border-slate-900/10 px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow-sm"
                  >
                    <span class="h-2 w-2 rounded-full bg-emerald-600 animate-pulse"></span>
                    ĐANG TUYỂN
                  </span>
                  <span
                    v-else-if="isPostExpired(post)"
                    class="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-[11px] font-bold text-slate-500"
                  >
                    ĐÃ HẾT HẠN
                  </span>
                  <span
                    v-else
                    class="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-[11px] font-bold text-rose-700"
                  >
                    ĐÃ ĐỦ NGƯỜI
                  </span>
                </div>
              </div>

              <!-- Title & Content -->
              <div class="mt-4">
                <h3 class="font-display text-lg sm:text-xl font-extrabold text-slate-900 tracking-wide leading-snug">
                  {{ post.title }}
                </h3>
                <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed font-body whitespace-pre-line">
                  {{ post.content }}
                </p>
              </div>

              <!-- Bento Match Detail Tags -->
              <div class="mt-4 flex flex-wrap gap-2 pt-2">
                <!-- Sport -->
                <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900">
                  <font-awesome-icon :icon="['fas', getSportInfo(post.sport_type).icon.replace('fa-', '')]" class="text-slate-700 text-xs" />
                  <span>{{ getSportInfo(post.sport_type).label }}</span>
                </span>

                <!-- Level -->
                <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
                  <font-awesome-icon icon="fa-solid fa-gauge-high" class="text-slate-600 text-xs" />
                  <span>{{ getLevelLabel(post.level) }}</span>
                </span>

                <!-- Location -->
                <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
                  <font-awesome-icon icon="fa-solid fa-location-dot" class="text-slate-600 text-xs" />
                  <span>{{ post.venue_id?.name || post.location_text || post.province }}</span>
                </span>

                <!-- Time -->
                <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800">
                  <font-awesome-icon icon="fa-solid fa-clock" class="text-slate-600 text-xs" />
                  <span>{{ formatTime(post.time) }} – {{ formatTime(post.end_time) }}</span>
                </span>
              </div>

              <!-- Participant Progress & Action Row -->
              <div class="mt-5 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100">
                <!-- Participants progress -->
                <div class="flex items-center gap-3">
                  <div class="flex flex-col">
                    <span class="text-xs font-extrabold text-slate-900 flex items-center gap-1">
                      <font-awesome-icon icon="fa-solid fa-users" class="text-slate-500 text-xs" />
                      <span>{{ post.participantCount || 0 }} / {{ post.expected_players || 0 }}</span>
                      <span class="text-slate-500 font-medium">thành viên tham gia</span>
                    </span>
                    <!-- Progress bar -->
                    <div class="mt-1 h-2 w-32 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                      <div
                        class="h-full bg-[#BEEA4E] rounded-full transition-all duration-300"
                        :style="{
                          width: `${Math.min(100, (((post.participantCount || 0) / (post.expected_players || 1)) * 100))}%`
                        }"
                      ></div>
                    </div>
                  </div>
                </div>

                <!-- Action buttons -->
                <div class="flex items-center gap-2">
                  <button
                    v-if="!isMine(post)"
                    type="button"
                    class="rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 px-2.5 py-2 text-[11px] font-bold text-slate-500 transition cursor-pointer"
                    title="Báo cáo bài đăng vi phạm quy chuẩn cộng đồng"
                    @click="reportViolatingPost(post)"
                  >
                    Báo cáo
                  </button>
                  <!-- Join Button (if not author) -->
                  <button
                    v-if="!isMine(post)"
                    type="button"
                    class="rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition"
                    :class="[
                      post.myJoinStatus === 'accepted'
                        ? 'bg-emerald-600 text-white cursor-default border border-emerald-500 shadow-sm'
                        : post.myJoinStatus === 'rejected'
                          ? 'bg-rose-50 text-rose-700 cursor-default border border-rose-200 shadow-sm'
                          : post.myJoinStatus === 'pending' || joinState[post._id] === 'sent'
                            ? 'bg-[#F3FCE0] text-slate-950 cursor-default border border-slate-900/20 shadow-sm'
                            : isPostExpired(post) || post.status === 'closed'
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                              : 'bg-[#BEEA4E] text-slate-950 hover:bg-[#b0df3c] cursor-pointer shadow-sm border border-slate-900/10'
                    ]"
                    :disabled="
                      post.myJoinStatus === 'accepted' ||
                      post.myJoinStatus === 'rejected' ||
                      post.myJoinStatus === 'pending' ||
                      joinState[post._id] === 'sent' ||
                      joinState[post._id] === 'sending' ||
                      isPostExpired(post) ||
                      post.status === 'closed'
                    "
                    @click="join(post)"
                  >
                    <span v-if="post.myJoinStatus === 'accepted'" class="flex items-center gap-1.5 font-black">
                      <font-awesome-icon icon="fa-solid fa-circle-check" class="text-xs text-white" />
                      <span>Đã tham gia thành công</span>
                    </span>
                    <span v-else-if="post.myJoinStatus === 'rejected'" class="flex items-center gap-1.5">
                      <font-awesome-icon icon="fa-solid fa-circle-xmark" class="text-xs text-rose-500" />
                      <span>Yêu cầu bị từ chối</span>
                    </span>
                    <span v-else-if="joinState[post._id] === 'sending'">Đang gửi...</span>
                    <span v-else-if="post.myJoinStatus === 'pending' || joinState[post._id] === 'sent'" class="flex items-center gap-1.5 text-slate-900 font-bold">
                      <font-awesome-icon icon="fa-solid fa-hourglass-start" class="text-xs text-amber-600" />
                      <span>Đang chờ duyệt</span>
                    </span>
                    <span v-else-if="post.status === 'closed'">Đã đủ người</span>
                    <span v-else-if="isPostExpired(post)">Đã hết hạn</span>
                    <span v-else>Tham gia trận</span>
                  </button>

                  <!-- Toggle Comments Button -->
                  <button
                    type="button"
                    class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-slate-400 hover:text-slate-900 hover:bg-white transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    @click="toggleComments(post._id)"
                  >
                    <font-awesome-icon icon="fa-solid fa-comments" class="text-slate-500 text-xs" />
                    <span>Bình luận ({{ post.commentCount || 0 }})</span>
                  </button>

                  <!-- Manage Join Requests Button (if author) -->
                  <button
                    v-if="isMine(post)"
                    type="button"
                    class="rounded-xl border border-slate-900/15 bg-[#F3FCE0] px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-[#BEEA4E] transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    @click="toggleRequests(post)"
                  >
                    <font-awesome-icon icon="fa-solid fa-sliders" class="text-slate-950 text-xs" />
                    <span>Quản lý đăng ký</span>
                  </button>
                </div>
              </div>

              <!-- ============================================
                   EXPANDABLE: JOIN REQUESTS MANAGEMENT PANEL
                   ============================================ -->
              <Transition
                enter-active-class="transition duration-200 ease-out"
                enter-from-class="-translate-y-2 opacity-0"
                enter-to-class="translate-y-0 opacity-100"
              >
                <div v-if="requestState[post._id]?.open" class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-3">
                  <div class="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span class="font-extrabold text-slate-900 uppercase tracking-wider">Danh sách đăng ký tham gia</span>
                    <span class="text-slate-500 font-bold">{{ requestState[post._id]?.list?.length || 0 }} yêu cầu</span>
                  </div>

                  <p v-if="requestState[post._id].loading" class="text-slate-500 py-2">Đang tải danh sách...</p>
                  
                  <div v-else-if="!requestState[post._id].list.length" class="text-slate-500 py-2 text-center">
                    Chưa có yêu cầu tham gia nào.
                  </div>

                  <div v-else class="space-y-2">
                    <div
                      v-for="req in requestState[post._id].list"
                      :key="req._id"
                      class="flex items-center justify-between rounded-xl bg-white p-2.5 border border-slate-200 shadow-sm"
                    >
                      <button
                        type="button"
                        class="flex items-center gap-2.5 text-left cursor-pointer hover:opacity-80 transition group"
                        @click="openUser(req.user_id)"
                      >
                        <div class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-xs font-extrabold uppercase text-slate-950 overflow-hidden shadow-xs">
                          <img v-if="req.user_id?.avatar" :src="req.user_id.avatar" alt="Avatar" class="h-full w-full object-cover" />
                          <template v-else>{{ req.user_id?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
                        </div>
                        <div class="flex items-center gap-1.5">
                          <strong class="text-slate-900 font-bold group-hover:text-emerald-800 transition">{{ req.user_id?.name || 'Thành viên' }}</strong>
                          <span
                            class="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
                            :class="req.status === 'accepted' ? 'bg-[#BEEA4E] text-slate-950 border border-slate-900/10' : req.status === 'rejected' ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-800 border border-amber-200'"
                          >
                            {{ req.status === 'accepted' ? 'Đã duyệt' : req.status === 'rejected' ? 'Từ chối' : 'Chờ xác nhận' }}
                          </span>
                        </div>
                      </button>

                      <div v-if="req.status === 'pending'" class="flex items-center gap-1.5">
                        <button
                          type="button"
                          class="rounded-lg bg-[#BEEA4E] px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-[#b0df3c] transition cursor-pointer shadow-sm border border-slate-900/10"
                          @click="review(post, req, 'accepted')"
                        >
                          Duyệt
                        </button>
                        <button
                          type="button"
                          class="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                          @click="review(post, req, 'rejected')"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </Transition>

              <!-- ============================================
                   EXPANDABLE: COMMENTS THREAD
                   ============================================ -->
              <Transition
                enter-active-class="transition duration-200 ease-out"
                enter-from-class="-translate-y-2 opacity-0"
                enter-to-class="translate-y-0 opacity-100"
              >
                <div v-if="commentState[post._id]?.open" class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-3">
                  <div class="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span class="font-extrabold text-slate-900 uppercase tracking-wider">Bình luận & Thảo luận</span>
                    <span class="text-slate-500 font-bold">{{ commentState[post._id]?.list?.length || 0 }} trao đổi</span>
                  </div>

                  <p v-if="commentState[post._id].loading" class="text-slate-500 py-2">Đang tải bình luận...</p>

                  <div v-else-if="!commentState[post._id].list.length" class="text-slate-500 py-2 text-center">
                    Chưa có bình luận nào. Hãy bắt đầu cuộc trò chuyện!
                  </div>

                  <!-- Comment list -->
                  <div v-else class="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    <div
                      v-for="c in commentState[post._id].list"
                      :key="c._id"
                      class="rounded-xl bg-white p-2.5 border border-slate-200 shadow-sm"
                    >
                      <div class="flex items-center justify-between mb-1.5">
                        <!-- Avatar tròn bên trái + Tên bên phải (Bấm vào xem hồ sơ) -->
                        <button
                          type="button"
                          class="flex items-center gap-2 text-left cursor-pointer hover:opacity-80 transition group"
                          @click="openUser(c.user_id)"
                        >
                          <div class="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-900/10 bg-[#BEEA4E] text-[10px] font-extrabold uppercase text-slate-950 overflow-hidden shadow-xs">
                            <img v-if="c.user_id?.avatar" :src="c.user_id.avatar" alt="Avatar" class="h-full w-full object-cover" />
                            <template v-else>{{ c.user_id?.name?.charAt(0)?.toUpperCase() || 'P' }}</template>
                          </div>
                          <strong class="font-extrabold text-slate-900 text-xs group-hover:text-emerald-800 transition">{{ c.user_id?.name || 'Người dùng' }}</strong>
                        </button>

                        <span class="text-[10px] text-slate-400">{{ formatRelativeTime(c.createdAt) }}</span>
                      </div>
                      <p class="text-slate-700 leading-snug pl-8">{{ c.content }}</p>
                    </div>
                  </div>

                  <!-- Comment Input Form -->
                  <form
                    v-if="auth.isAuthenticated"
                    class="flex items-center gap-2 pt-2 border-t border-slate-200"
                    @submit.prevent="sendComment(post)"
                  >
                    <input
                      v-model="commentState[post._id].draft"
                      placeholder="Viết bình luận hoặc thắc mắc về trận đấu..."
                      class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:outline-none transition shadow-sm"
                    />
                    <button
                      type="submit"
                      class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer shadow-sm border border-slate-900/10 flex items-center gap-1.5"
                    >
                      <font-awesome-icon icon="fa-solid fa-paper-plane" class="text-xs" />
                      <span>Gửi</span>
                    </button>
                  </form>
                  <p v-else class="text-center text-slate-500 py-1">
                    <RouterLink to="/login" class="text-slate-900 font-extrabold underline">Đăng nhập</RouterLink> để tham gia bình luận.
                  </p>
                </div>
              </Transition>

            </article>
          </div>
        </section>

      </div>
    </div>

    <!-- =======================================================
         REUSABLE USER PROFILE MODAL
         ======================================================= -->
    <UserProfileModal
      v-model="showProfileModal"
      :user-id="activeProfileUserId"
    />

  </main>

</template>

<style scoped>
/* =========================================================
   PROVINCE FILTER INPUT & CUSTOM SCROLLBAR
   ========================================================= */
.province-filter-input {
  width: 100% !important;
  background-color: #f1f5f9 !important;
  color: #0f172a !important;
  caret-color: #0f172a !important;
  font-weight: 700 !important;
  font-size: 0.75rem !important;
  line-height: 1.25rem !important;
  padding-left: 2.25rem !important;
  padding-right: 2rem !important;
  padding-top: 0.5rem !important;
  padding-bottom: 0.5rem !important;
  border-radius: 0.75rem !important;
  border: 1px solid #e2e8f0 !important;
  outline: none !important;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.04) !important;
  transition: all 0.2s ease !important;
}

.province-filter-input:focus {
  background-color: #ffffff !important;
  border-color: #0f172a !important;
  box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.12) !important;
}

.province-filter-input::placeholder {
  color: #94a3b8 !important;
  font-weight: 500 !important;
}

.custom-dropdown-scrollbar::-webkit-scrollbar {
  width: 4px;
}

.custom-dropdown-scrollbar::-webkit-scrollbar-track {
  background: transparent;
  margin: 4px 0;
}

.custom-dropdown-scrollbar::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 9999px;
}

.custom-dropdown-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}
</style>

