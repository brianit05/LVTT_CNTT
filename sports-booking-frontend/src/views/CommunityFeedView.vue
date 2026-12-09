<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useToastStore } from '../stores/toast'
import UserProfileModal from '../components/UserProfileModal.vue'
import SmartSplitBillModal from '../components/booking/SmartSplitBillModal.vue'
import CommunityHeroSection from '../components/community/CommunityHeroSection.vue'
import CommunityPostForm from '../components/community/CommunityPostForm.vue'
import CommunityFilterSidebar from '../components/community/CommunityFilterSidebar.vue'
import CommunityMatchmakingShowcase from '../components/community/CommunityMatchmakingShowcase.vue'
import CommunityPostCard from '../components/community/CommunityPostCard.vue'
import { formatLocalDatetimeInput } from '../components/community/communityConstants'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toastStore = useToastStore()

const PAGE_LIMIT = 10

// =========================================================
// STATE
// =========================================================
const posts = ref([])
const pinnedFocusedPost = ref(null)
const recommendedPosts = ref([])
const isPersonalizedRecs = ref(false)
const venues = ref([])
const serverStats = ref({ players: 0, invites: 0, matches: 0 })
const pagination = ref({ total: 0, page: 1, limit: PAGE_LIMIT, totalPages: 1 })

const loading = ref(true)
const errorMsg = ref('')
const formErrorMsg = ref('')
const showForm = ref(false)
const formMode = ref('create') // 'create' | 'edit'
const editingPostId = ref('')
const posting = ref(false)
const togglingStatusPostId = ref('')
const deletingCommentId = ref('')

const filterSport = ref('')
const filterProvince = ref('')
const filterLevel = ref('')
const filterStatus = ref('')
const searchQuery = ref('')
const currentPage = ref(1)
let searchDebounceTimer = null

const commentState = reactive({})
const requestState = reactive({})
const joinState = reactive({})

const showProfileModal = ref(false)
const activeProfileUserId = ref(null)

const linkedBookingBanner = ref(null)
const isApplyingPrefill = ref(false)
const showSplitBillModal = ref(false)
const activeSplitBookingId = ref('')

const form = reactive({
  booking_id: '',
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
  estimated_share_per_person: 0,
})

const actionModal = reactive({
  open: false,
  mode: '', // 'report' | 'reject_join' | 'delete_post'
  title: '',
  subtitle: '',
  requireReason: true,
  confirmLabel: 'Xác nhận gửi',
  input: '',
  targetPost: null,
  targetReq: null,
  submitting: false,
})

// =========================================================
// COMPUTED
// =========================================================
const focusedPostId = computed(() => (route.query.post ? String(route.query.post) : ''))

const hasActiveFilters = computed(() =>
  Boolean(
    filterSport.value ||
      filterProvince.value ||
      filterLevel.value ||
      filterStatus.value ||
      searchQuery.value.trim()
  )
)

const displayPosts = computed(() => {
  const list = [...posts.value]
  if (!focusedPostId.value) return list

  const existingIdx = list.findIndex((p) => String(p._id) === focusedPostId.value)
  if (existingIdx > 0) {
    const [target] = list.splice(existingIdx, 1)
    list.unshift(target)
  } else if (existingIdx === -1 && pinnedFocusedPost.value && String(pinnedFocusedPost.value._id) === focusedPostId.value) {
    list.unshift(pinnedFocusedPost.value)
  }
  return list
})

const visiblePageNumbers = computed(() => {
  const total = pagination.value.totalPages || 1
  const current = currentPage.value
  const pages = []
  const start = Math.max(1, current - 2)
  const end = Math.min(total, current + 2)
  for (let i = start; i <= end; i += 1) {
    pages.push(i)
  }
  return pages
})

// Reset venue_id when changing province/sport manually in Create mode
watch(
  () => [form.province, form.sport_type],
  () => {
    if (isApplyingPrefill.value || form.booking_id || formMode.value === 'edit') return
    form.venue_id = ''
  }
)

// Debounced server-side keyword search
watch(searchQuery, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    fetchPosts({ includeRecommendations: false })
  }, 350)
})

// =========================================================
// BOOKING PREFILL & FORM MANAGEMENT
// =========================================================
function resetFormFields() {
  isApplyingPrefill.value = true
  Object.assign(form, {
    booking_id: '',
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
    estimated_share_per_person: 0,
  })
  linkedBookingBanner.value = null
  editingPostId.value = ''
  formMode.value = 'create'
  formErrorMsg.value = ''
  nextTick(() => {
    isApplyingPrefill.value = false
  })
}

function handleToggleForm() {
  if (showForm.value) {
    showForm.value = false
    resetFormFields()
  } else {
    resetFormFields()
    showForm.value = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function openCreatePostForm() {
  resetFormFields()
  showForm.value = true
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function startEditPost(post) {
  isApplyingPrefill.value = true
  formMode.value = 'edit'
  editingPostId.value = String(post._id)
  formErrorMsg.value = ''
  Object.assign(form, {
    booking_id: post.booking_id?._id || post.booking_id || '',
    title: post.title || '',
    content: post.content || '',
    province: post.province || '',
    sport_type: post.sport_type || 'football',
    venue_id: post.venue_id?._id || post.venue_id || '',
    location_text: post.location_text || '',
    level: post.level || 'any',
    time: formatLocalDatetimeInput(post.time),
    end_time: formatLocalDatetimeInput(post.end_time),
    expected_players: Number(post.expected_players || 1),
    estimated_share_per_person: Number(post.estimated_share_per_person || 0),
  })
  linkedBookingBanner.value = post.booking_id
    ? {
        venue_name: post.venue_id?.name || 'Sân đã đặt',
        booked_court_label: post.booked_court_label || 'Sân tiêu chuẩn',
        booked_equipment_summary: post.booked_equipment_summary || '',
        estimated_share_per_person: post.estimated_share_per_person || 0,
      }
    : null
  showForm.value = true
  nextTick(() => {
    isApplyingPrefill.value = false
    window.scrollTo({ top: 0, behavior: 'smooth' })
  })
}

function closeForm() {
  showForm.value = false
  resetFormFields()
}

async function loadBookingPrefill(bookingId) {
  if (!bookingId || !auth.isAuthenticated) return
  try {
    const { data } = await api.get(`/bookings/${bookingId}/matchmaking-prefill`)
    const prefill = data?.data?.prefill
    const existingPost = data?.data?.existingPost || prefill?.existing_post

    if (existingPost?._id) {
      toastStore.show(
        'Ca đặt sân này đã có bài tuyển đồng đội trên bảng tin! Đã chuyển tới bài đăng của bạn.',
        'info',
        5000
      )
      router.replace({ path: '/community', query: { post: String(existingPost._id) } })
      return
    }

    if (!prefill) return
    isApplyingPrefill.value = true
    formMode.value = 'create'
    editingPostId.value = ''
    Object.assign(form, {
      booking_id: prefill.booking_id,
      title: prefill.suggested_title || '',
      content: prefill.suggested_content || '',
      province: prefill.province || 'Hồ Chí Minh',
      sport_type: prefill.sport_type || 'football',
      venue_id: prefill.venue_id || '',
      location_text: prefill.detailed_address || prefill.location_text || '',
      level: 'any',
      time: formatLocalDatetimeInput(prefill.start_time || prefill.time),
      end_time: formatLocalDatetimeInput(prefill.end_time),
      expected_players: Number(prefill.expected_players || 3),
      estimated_share_per_person: Number(prefill.estimated_share_per_person || 0),
    })
    linkedBookingBanner.value = prefill
    showForm.value = true
    await nextTick()
    isApplyingPrefill.value = false
    window.scrollTo({ top: 0, behavior: 'smooth' })
    toastStore.show(
      'Đã điền tự động thông tin sân, khung giờ & dụng cụ từ đơn đặt sân của bạn!',
      'success',
      4500
    )
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || 'Không thể tải dữ liệu tham chiếu từ đơn đặt sân.',
      'warning',
      4500
    )
  }
}

function unlinkBookingFromForm() {
  form.booking_id = ''
  form.estimated_share_per_person = 0
  linkedBookingBanner.value = null
  if (route.query['from-booking'] || route.query.fromBooking) {
    router.replace({ path: '/community' })
  }
}

function openPostSplitBill(post) {
  const bid = post?.booking_id?._id || post?.booking_id
  if (!bid) return
  if (!auth.isAuthenticated) {
    toastStore.show('Vui lòng đăng nhập để xem Quỹ kèo & mã chuyển khoản VietQR.', 'warning', 3500)
    return
  }
  activeSplitBookingId.value = String(bid)
  showSplitBillModal.value = true
}

// =========================================================
// API FETCHERS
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

async function ensureFocusedPostLoaded(postId) {
  if (!postId) {
    pinnedFocusedPost.value = null
    return
  }
  const alreadyInList = posts.value.some((p) => String(p._id) === String(postId))
  if (alreadyInList) {
    pinnedFocusedPost.value = null
  } else {
    try {
      const { data } = await api.get(`/posts/${postId}`)
      pinnedFocusedPost.value = data?.data?.post || null
    } catch {
      pinnedFocusedPost.value = null
    }
  }
  nextTick(() => {
    const el = document.getElementById(`community-post-${postId}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
}

async function fetchPosts({ includeRecommendations = true } = {}) {
  loading.value = true
  errorMsg.value = ''
  try {
    const tasks = [
      api.get('/posts', {
        params: {
          sport_type: filterSport.value || undefined,
          province: filterProvince.value || undefined,
          level: filterLevel.value || undefined,
          status: filterStatus.value || undefined,
          keyword: searchQuery.value.trim() || undefined,
          page: currentPage.value,
          limit: PAGE_LIMIT,
        },
      }),
    ]
    if (includeRecommendations) {
      tasks.push(fetchRecommendedPosts())
    }
    const [postsRes] = await Promise.all(tasks)
    const payload = postsRes.data?.data || {}
    posts.value = payload.posts || []
    if (payload.stats) {
      serverStats.value = payload.stats
    }
    if (payload.pagination) {
      pagination.value = payload.pagination
    }
    if (focusedPostId.value) {
      await ensureFocusedPostLoaded(focusedPostId.value)
    }
  } catch (e) {
    errorMsg.value = e.response?.data?.message || 'Không tải được danh sách bài đăng.'
  } finally {
    loading.value = false
  }
}

async function fetchVenues() {
  try {
    const { data } = await api.get('/venues', { params: { limit: 100 } })
    venues.value = data.data?.venues || []
  } catch {
    venues.value = []
  }
}

// =========================================================
// MUTATIONS: CREATE / UPDATE / TOGGLE STATUS / DELETE POST
// =========================================================
async function submitPostForm() {
  posting.value = true
  formErrorMsg.value = ''
  try {
    const payload = { ...form, region: form.province }
    if (!payload.venue_id) delete payload.venue_id
    if (!payload.booking_id) delete payload.booking_id
    if (!payload.estimated_share_per_person) payload.estimated_share_per_person = 0

    if (formMode.value === 'edit' && editingPostId.value) {
      const { data } = await api.put(`/posts/${editingPostId.value}`, payload)
      const autoApproved = Boolean(data?.autoApproved || data?.data?.post?.publishStatus === 'approved')
      toastStore.show(
        data?.message ||
          (autoApproved
            ? 'Cập nhật bài đăng thành công!'
            : 'Bài đăng đã cập nhật và đang chờ Quản trị viên kiểm duyệt lại.'),
        autoApproved ? 'success' : 'warning',
        4500
      )
    } else {
      const { data } = await api.post('/posts', payload)
      const wasAutoApproved = Boolean(data?.autoApproved || data?.data?.post?.publishStatus === 'approved')
      toastStore.show(
        data?.message ||
          (wasAutoApproved
            ? 'Đăng bài thành công! Bài viết đã hiển thị trên Bảng tin Cộng đồng.'
            : 'Bài đăng đã được ghi nhận và đang chờ Quản trị viên kiểm duyệt nội dung.'),
        wasAutoApproved ? 'success' : 'warning',
        5500
      )
    }

    if (route.query['from-booking'] || route.query.fromBooking) {
      router.replace({ path: '/community' })
    }
    showForm.value = false
    resetFormFields()
    currentPage.value = 1
    await fetchPosts()
  } catch (e) {
    formErrorMsg.value =
      e.response?.data?.message || e.response?.data?.errors?.[0]?.msg || 'Không thể lưu bài đăng.'
  } finally {
    posting.value = false
  }
}

async function handleTogglePostStatus(post) {
  if (togglingStatusPostId.value) return
  const nextStatus = post.status === 'open' ? 'closed' : 'open'
  togglingStatusPostId.value = String(post._id)
  try {
    await api.put(`/posts/${post._id}`, { status: nextStatus })
    post.status = nextStatus
    toastStore.show(
      nextStatus === 'closed'
        ? 'Đã đóng tuyển thành viên cho trận đấu này!'
        : 'Đã mở lại tuyển thành viên cho trận đấu!',
      'success',
      3500
    )
    await fetchPosts()
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể đổi trạng thái bài đăng.', 'error')
  } finally {
    togglingStatusPostId.value = ''
  }
}

function promptDeletePost(post) {
  actionModal.mode = 'delete_post'
  actionModal.title = 'Xác nhận xóa bài đăng'
  actionModal.subtitle = `Bạn có chắc chắn muốn xóa vĩnh viễn bài đăng "${post.title}" cùng toàn bộ yêu cầu tham gia và bình luận liên quan không?`
  actionModal.requireReason = false
  actionModal.confirmLabel = 'Xóa bài đăng'
  actionModal.input = ''
  actionModal.targetPost = post
  actionModal.targetReq = null
  actionModal.open = true
}

function reportViolatingPost(post) {
  if (!auth.isAuthenticated) {
    toastStore.show('Vui lòng đăng nhập để báo cáo bài viết.', 'warning')
    return
  }
  actionModal.mode = 'report'
  actionModal.title = 'Báo cáo bài đăng vi phạm'
  actionModal.subtitle = `Gửi lý do hậu kiểm đối với bài đăng "${post.title}" tới Quản trị viên:`
  actionModal.requireReason = true
  actionModal.confirmLabel = 'Xác nhận gửi'
  actionModal.input = 'Nội dung spam / thông tin sai lệch / không đúng tinh thần thể thao'
  actionModal.targetPost = post
  actionModal.targetReq = null
  actionModal.open = true
}

async function submitActionModal() {
  if (actionModal.submitting) return
  const reason = actionModal.input.trim()
  if (actionModal.requireReason && !reason) {
    toastStore.show('Vui lòng nhập nội dung lý do.', 'warning')
    return
  }
  actionModal.submitting = true
  try {
    if (actionModal.mode === 'delete_post' && actionModal.targetPost) {
      const deletedId = String(actionModal.targetPost._id)
      await api.delete(`/posts/${deletedId}`)
      actionModal.open = false
      if (focusedPostId.value === deletedId) {
        router.replace({ path: '/community' })
      }
      if (editingPostId.value === deletedId) {
        closeForm()
      }
      toastStore.show('Đã xóa bài đăng thành công!', 'success')
      await fetchPosts()
    } else if (actionModal.mode === 'report' && actionModal.targetPost) {
      const { data } = await api.post(`/posts/${actionModal.targetPost._id}/report`, { reason })
      actionModal.open = false
      toastStore.show(data.message || 'Đã gửi báo cáo vi phạm thành công!', 'success', 4500)
      await fetchPosts()
    } else if (actionModal.mode === 'reject_join' && actionModal.targetPost && actionModal.targetReq) {
      await api.patch(`/posts/${actionModal.targetPost._id}/join-requests/${actionModal.targetReq._id}`, {
        status: 'rejected',
        reason,
      })
      actionModal.targetReq.status = 'rejected'
      actionModal.open = false
      toastStore.show('Đã từ chối yêu cầu và gửi thông báo lý do thành công!', 'success')
      await fetchPosts()
    }
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể thực hiện thao tác.', 'error')
  } finally {
    actionModal.submitting = false
  }
}

// =========================================================
// JOIN, REQUESTS & COMMENTS
// =========================================================
function syncJoinStatusAcrossLists(postId, status) {
  const pid = String(postId)
  const mainItem = posts.value.find((p) => String(p._id) === pid)
  if (mainItem) mainItem.myJoinStatus = status
  const recItem = recommendedPosts.value.find((r) => String(r._id) === pid)
  if (recItem) recItem.myJoinStatus = status
  if (pinnedFocusedPost.value && String(pinnedFocusedPost.value._id) === pid) {
    pinnedFocusedPost.value.myJoinStatus = status
  }
}

async function join(targetPost) {
  if (!auth.isAuthenticated) {
    toastStore.show('Vui lòng đăng nhập để tham gia trận đấu.', 'warning')
    return
  }
  const pid = String(targetPost._id)
  joinState[pid] = 'sending'
  try {
    await api.post(`/posts/${pid}/join`)
    syncJoinStatusAcrossLists(pid, 'pending')
    joinState[pid] = 'sent'
    toastStore.show('Đã gửi yêu cầu tham gia trận đấu!', 'success')
  } catch (e) {
    joinState[pid] = ''
    toastStore.show(e.response?.data?.message || 'Không thể gửi yêu cầu.', 'error')
  }
}

async function toggleRequests(post) {
  const pid = String(post._id)
  if (!requestState[pid]) {
    requestState[pid] = { open: true, list: [], loading: true }
  } else {
    requestState[pid].open = !requestState[pid].open
  }
  const state = requestState[pid]
  if (!state.open) return
  state.loading = true
  try {
    const { data } = await api.get(`/posts/${pid}/join-requests`)
    state.list = data.data?.requests || []
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không tải được danh sách yêu cầu.', 'error')
  } finally {
    state.loading = false
  }
}

async function handleReviewRequest({ post, request, status }) {
  if (status === 'rejected') {
    actionModal.mode = 'reject_join'
    actionModal.title = 'Từ chối yêu cầu tham gia'
    actionModal.subtitle = `Nhập lý do gửi thông báo tới thành viên "${request.user_id?.name || 'này'}":`
    actionModal.requireReason = true
    actionModal.confirmLabel = 'Từ chối & gửi lý do'
    actionModal.input = 'Số lượng vị trí đã đủ / Trình độ chưa phù hợp'
    actionModal.targetPost = post
    actionModal.targetReq = request
    actionModal.open = true
    return
  }

  try {
    await api.patch(`/posts/${post._id}/join-requests/${request._id}`, { status, reason: '' })
    request.status = status
    toastStore.show('Đã chấp nhận thành viên tham gia trận đấu!', 'success')
    await fetchPosts()
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể cập nhật yêu cầu.', 'error')
  }
}

async function toggleComments(id) {
  const pid = String(id)
  if (!commentState[pid]) {
    commentState[pid] = { open: true, list: [], draft: '', loading: true }
  } else {
    commentState[pid].open = !commentState[pid].open
  }
  const s = commentState[pid]
  if (s.open && !s.list.length) {
    s.loading = true
    try {
      const { data } = await api.get(`/posts/${pid}/comments`)
      s.list = data.data?.comments || []
    } finally {
      s.loading = false
    }
  }
}

function updateCommentDraft({ postId, value }) {
  if (commentState[postId]) {
    commentState[postId].draft = value
  }
}

async function sendComment(post) {
  const pid = String(post._id)
  const s = commentState[pid]
  if (!s?.draft?.trim()) return
  try {
    const { data } = await api.post(`/posts/${pid}/comments`, { content: s.draft.trim() })
    s.list.push(data.data.comment)
    s.draft = ''
    post.commentCount = (post.commentCount || 0) + 1
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể gửi bình luận.', 'error')
  }
}

async function handleDeleteComment({ post, comment }) {
  if (deletingCommentId.value) return
  deletingCommentId.value = String(comment._id)
  try {
    await api.delete(`/posts/comments/${comment._id}`)
    const s = commentState[post._id]
    if (s?.list) {
      s.list = s.list.filter((c) => String(c._id) !== String(comment._id))
    }
    post.commentCount = Math.max(0, (post.commentCount || 1) - 1)
    toastStore.show('Đã xóa bình luận.', 'success', 2500)
  } catch (e) {
    toastStore.show(e.response?.data?.message || 'Không thể xóa bình luận.', 'error')
  } finally {
    deletingCommentId.value = ''
  }
}

// =========================================================
// NAVIGATION, SHARE & FILTERS
// =========================================================
function openUser(user) {
  const uid = user?._id || user?.id || (typeof user === 'string' ? user : null)
  if (!uid) return
  activeProfileUserId.value = uid
  showProfileModal.value = true
}

async function copyPostLink(post) {
  const url = `${window.location.origin}/community?post=${post._id}`
  try {
    await navigator.clipboard.writeText(url)
    toastStore.show('Đã sao chép liên kết bài đăng! Bạn có thể chia sẻ cho đồng đội.', 'success', 3000)
  } catch {
    toastStore.show('Không thể sao chép liên kết tự động.', 'warning')
  }
}

function focusPostFromRecommendation(postId) {
  router.replace({ path: '/community', query: { ...route.query, post: String(postId) } })
}

function clearFocusedPost() {
  const { post: _p, ...rest } = route.query
  pinnedFocusedPost.value = null
  router.replace({ path: '/community', query: rest })
}

function selectProvinceFilter(p) {
  filterProvince.value = p
  currentPage.value = 1
  fetchPosts({ includeRecommendations: true })
}

function selectSportFilter(s) {
  filterSport.value = s
  currentPage.value = 1
  fetchPosts({ includeRecommendations: true })
}

function selectLevelFilter(l) {
  filterLevel.value = l
  currentPage.value = 1
  fetchPosts({ includeRecommendations: false })
}

function selectStatusFilter(st) {
  filterStatus.value = st
  currentPage.value = 1
  fetchPosts({ includeRecommendations: false })
}

function clearFilters() {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  filterSport.value = ''
  filterProvince.value = ''
  filterLevel.value = ''
  filterStatus.value = ''
  searchQuery.value = ''
  currentPage.value = 1
  fetchPosts({ includeRecommendations: true })
}

function goToPage(page) {
  const total = pagination.value.totalPages || 1
  if (page < 1 || page > total || page === currentPage.value) return
  currentPage.value = page
  fetchPosts({ includeRecommendations: false })
  window.scrollTo({ top: 380, behavior: 'smooth' })
}

// =========================================================
// ROUTE WATCHERS & LIFECYCLE
// =========================================================
watch(
  () => [route.query['from-booking'] || route.query.fromBooking, auth.isAuthenticated],
  ([bid, authed]) => {
    if (bid && authed) {
      loadBookingPrefill(String(bid))
    }
  },
  { immediate: true }
)

watch(
  () => route.query.q,
  (qVal) => {
    if (qVal) {
      searchQuery.value = String(qVal)
    }
  },
  { immediate: true }
)

watch(focusedPostId, (pid) => {
  if (!loading.value) {
    ensureFocusedPostLoaded(pid)
  }
})

onMounted(() => {
  Promise.all([fetchPosts(), fetchVenues()])
})

onUnmounted(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})
</script>

<template>
  <main class="min-h-screen bg-slate-50 text-slate-900 pb-20 selection:bg-[#BEEA4E] selection:text-slate-950">
    <!-- HERO SECTION -->
    <CommunityHeroSection
      :filter-sport="filterSport"
      :stats="serverStats"
      :is-authenticated="auth.isAuthenticated"
      :show-form="showForm"
      :is-editing="formMode === 'edit'"
      @select-sport="selectSportFilter"
      @toggle-form="handleToggleForm"
    />

    <!-- CREATE / EDIT POST FORM -->
    <CommunityPostForm
      :show="showForm"
      :mode="formMode"
      :form="form"
      :venues="venues"
      :linked-booking-banner="linkedBookingBanner"
      :posting="posting"
      :error-msg="formErrorMsg"
      @submit="submitPostForm"
      @close="closeForm"
      @unlink-booking="unlinkBookingFromForm"
    />

    <!-- FEED LAYOUT: SIDEBAR FILTER + POSTS STREAM -->
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-6">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <!-- LEFT SIDEBAR FILTER -->
        <CommunityFilterSidebar
          v-model:search-query="searchQuery"
          :filter-province="filterProvince"
          :filter-sport="filterSport"
          :filter-level="filterLevel"
          :filter-status="filterStatus"
          @select-province="selectProvinceFilter"
          @select-sport="selectSportFilter"
          @select-level="selectLevelFilter"
          @select-status="selectStatusFilter"
          @clear-filters="clearFilters"
        />

        <!-- MAIN POSTS FEED -->
        <section class="lg:col-span-8 space-y-5">
          <!-- Smart Multi-Criteria Matchmaking Showcase -->
          <CommunityMatchmakingShowcase
            :recommended-posts="recommendedPosts"
            :is-personalized-recs="isPersonalizedRecs"
            :join-state="joinState"
            @join="join"
            @focus-post="focusPostFromRecommendation"
          />

          <!-- Feed Header Bar -->
          <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-display text-sm font-extrabold uppercase text-slate-900 tracking-wide tabular-nums">
                {{ pagination.total || displayPosts.length }} bài đăng thi đấu
              </span>
              <span
                v-if="hasActiveFilters"
                class="rounded-full bg-[#BEEA4E] border border-slate-900/10 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950"
              >
                Đang lọc
              </span>
            </div>

            <button
              type="button"
              class="text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center gap-1.5 cursor-pointer"
              @click="fetchPosts({ includeRecommendations: true })"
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
            <button class="mt-3 text-xs font-bold text-slate-900 underline cursor-pointer" @click="fetchPosts()">Thử lại</button>
          </div>

          <!-- Empty State -->
          <div v-else-if="!displayPosts.length" class="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-3">
            <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 shadow-sm text-2xl">
              <font-awesome-icon icon="fa-solid fa-users" />
            </div>
            <h4 class="font-display text-lg font-extrabold uppercase text-slate-900">Chưa có bài đăng nào phù hợp</h4>
            <p class="text-xs text-slate-500 max-w-md mx-auto">
              Không tìm thấy lời mời thi đấu nào theo bộ lọc hiện tại. Bạn có thể xóa bộ lọc hoặc tạo lời mời mới ngay!
            </p>
            <div class="flex items-center justify-center gap-2 pt-1">
              <button
                v-if="hasActiveFilters"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                @click="clearFilters"
              >
                <font-awesome-icon icon="fa-solid fa-rotate-right" class="text-[11px]" />
                <span>Xóa bộ lọc</span>
              </button>
              <button
                v-if="auth.isAuthenticated"
                type="button"
                class="inline-flex items-center gap-2 rounded-xl bg-[#BEEA4E] px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-[#b0df3c] transition cursor-pointer shadow-sm border border-slate-900/10"
                @click="openCreatePostForm"
              >
                <font-awesome-icon icon="fa-solid fa-plus" class="text-xs" />
                <span>Tạo lời mời ngay</span>
              </button>
            </div>
          </div>

          <!-- Posts List -->
          <div v-else class="space-y-4">
            <CommunityPostCard
              v-for="post in displayPosts"
              :key="post._id"
              :post="post"
              :current-user-id="String(auth.user?._id || '')"
              :is-admin="Boolean(auth.isAdmin)"
              :is-authenticated="Boolean(auth.isAuthenticated)"
              :is-focused="focusedPostId === String(post._id)"
              :join-status="joinState[post._id] || ''"
              :toggling-status="togglingStatusPostId === String(post._id)"
              :deleting-comment-id="deletingCommentId"
              :request-panel="requestState[post._id] || null"
              :comment-panel="commentState[post._id] || null"
              @open-user="openUser"
              @open-split-bill="openPostSplitBill"
              @report="reportViolatingPost"
              @join="join"
              @toggle-comments="toggleComments"
              @send-comment="sendComment"
              @update-comment-draft="updateCommentDraft"
              @delete-comment="handleDeleteComment"
              @toggle-requests="toggleRequests"
              @review-request="handleReviewRequest"
              @edit-post="startEditPost"
              @toggle-post-status="handleTogglePostStatus"
              @delete-post="promptDeletePost"
              @copy-link="copyPostLink"
              @clear-focus="clearFocusedPost"
            />

            <!-- Server Pagination Bar -->
            <div
              v-if="pagination.totalPages > 1"
              class="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <span class="text-xs font-semibold text-slate-500 tabular-nums">
                Trang <strong class="text-slate-900">{{ currentPage }}</strong> / {{ pagination.totalPages }}
                ({{ pagination.total }} bài đăng)
              </span>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  :disabled="currentPage <= 1"
                  class="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                  @click="goToPage(currentPage - 1)"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-left" class="text-xs" />
                </button>

                <button
                  v-for="pNum in visiblePageNumbers"
                  :key="pNum"
                  type="button"
                  class="h-8 min-w-[32px] px-2 rounded-xl text-xs font-extrabold transition cursor-pointer tabular-nums"
                  :class="
                    pNum === currentPage
                      ? 'bg-[#BEEA4E] text-slate-950 border border-slate-900/15 shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  "
                  @click="goToPage(pNum)"
                >
                  {{ pNum }}
                </button>

                <button
                  type="button"
                  :disabled="currentPage >= pagination.totalPages"
                  class="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                  @click="goToPage(currentPage + 1)"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- REUSABLE MODALS -->
    <UserProfileModal v-model="showProfileModal" :user-id="activeProfileUserId" />

    <SmartSplitBillModal
      v-model="showSplitBillModal"
      :booking-id="activeSplitBookingId"
      @updated="fetchPosts({ includeRecommendations: false })"
    />

    <!-- Modal Báo cáo vi phạm / Từ chối tham gia / Xác nhận xóa bài -->
    <Teleport to="body">
      <div
        v-if="actionModal.open"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="actionModal.open = false"
      >
        <div class="w-full max-w-md rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h3 class="font-display text-base font-extrabold uppercase text-slate-900">
              {{ actionModal.title }}
            </h3>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              @click="actionModal.open = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>
          <div class="p-6 space-y-3">
            <p class="text-xs text-slate-600 font-medium leading-relaxed">
              {{ actionModal.subtitle }}
            </p>
            <textarea
              v-if="actionModal.requireReason"
              v-model="actionModal.input"
              rows="3"
              placeholder="Nhập nội dung lý do..."
              class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
            ></textarea>
          </div>
          <div class="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              :disabled="actionModal.submitting"
              @click="actionModal.open = false"
            >
              Hủy
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-extrabold uppercase text-white shadow-sm transition cursor-pointer disabled:opacity-50"
              :disabled="actionModal.submitting"
              @click="submitActionModal"
            >
              {{ actionModal.submitting ? 'Đang xử lý...' : actionModal.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </main>
</template>
