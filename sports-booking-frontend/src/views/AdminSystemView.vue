<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { useAdminNotificationStore } from '../stores/adminNotification'
import { useToastStore } from '../stores/toast'
import './admin/admin.css'

import AdminHeader from './admin/components/AdminHeader.vue'
import AdminSidebar from './admin/components/AdminSidebar.vue'
import AdminOverviewTab from './admin/components/AdminOverviewTab.vue'
import AdminUsersTab from './admin/components/AdminUsersTab.vue'
import AdminOwnersTab from './admin/components/AdminOwnersTab.vue'
import AdminVenuesTab from './admin/components/AdminVenuesTab.vue'
import AdminBookingsTab from './admin/components/AdminBookingsTab.vue'
import AdminReviewsTab from './admin/components/AdminReviewsTab.vue'
import AdminRequestsTab from './admin/components/AdminRequestsTab.vue'
import AdminPostsTab from './admin/components/AdminPostsTab.vue'
import AdminCommentsTab from './admin/components/AdminCommentsTab.vue'
import AdminSettingsAuditTab from './admin/components/AdminSettingsAuditTab.vue'
import AdminDetailModal from './admin/components/AdminDetailModal.vue'
import AdminRejectGenericModal from './admin/components/AdminRejectGenericModal.vue'

const toastStore = useToastStore()

const activeSection = ref('overview')
const loading = ref(true)
const adminTheme = ref(localStorage.getItem('playnex_admin_theme') || 'dark')

function toggleTheme() {
  adminTheme.value = adminTheme.value === 'dark' ? 'light' : 'dark'
  try {
    localStorage.setItem('playnex_admin_theme', adminTheme.value)
  } catch (e) {
    console.error('Save theme failed:', e)
  }
}

const dashboard = ref({
  stats: {
    totalUsers: 0,
    totalOwners: 0,
    totalVenues: 0,
    pendingRequests: 0,
    totalBookings: 0,
    newBookingsThisMonth: 0,
    revenueThisMonth: 0,
    grossRevenueThisMonth: 0,
    completionRate: 100,
  },
  trends: {
    users: 0,
    owners: 0,
    venues: 0,
    bookings: 0,
  },
  recentActivities: [],
  distribution: [],
  healthMetrics: [],
  revenueRecords: [],
  bookingWeek: [],
  peakBookingDay: null,
  topVenues: [],
  newUsers: [],
})

const users = ref([])
const owners = ref([])
const venues = ref([])
const bookings = ref([])
const requests = ref([])
const ratings = ref([])
const ratingsLoading = ref(false)
const route = useRoute()
const router = useRouter()
const searchTerm = ref('')
const statusFilter = ref('all')
const actionLoadingId = ref(null)
const requestMessage = ref('')
let requestMessageTimer = null

function setRequestMessage(msg, duration = 4000) {
  requestMessage.value = msg
  if (requestMessageTimer) clearTimeout(requestMessageTimer)
  if (msg) {
    requestMessageTimer = setTimeout(() => {
      requestMessage.value = ''
    }, duration)
  }
}

watch(activeSection, () => {
  requestMessage.value = ''
  searchTerm.value = ''
  statusFilter.value = 'all'
  if (requestMessageTimer) clearTimeout(requestMessageTimer)
})

const dashboardError = ref('')
const selectedDetail = ref(null)

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const stats = ref([])

const statusOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Từ chối' },
]

const bookingStatusOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
]

const userStatusOptions = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'locked', label: 'Khóa' },
]

const pendingRequestsCount = computed(() => requests.value.filter((r) => r.status === 'pending').length)
const pendingVenuesCount = computed(() => venues.value.filter((v) => v.status === 'pending').length)
const pendingPostsCount = computed(() => posts.value.filter((p) => (p.publishStatus || p.status) === 'pending').length)
const pendingRatingsCount = computed(() => ratings.value.filter((r) => r.status === 'pending').length)

const navSections = computed(() => [
  { id: 'overview', label: 'Tổng quan', faIcon: 'gauge-high' },
  { id: 'bookings', label: 'Đơn đặt sân', faIcon: 'calendar-check' },
  { id: 'users', label: 'Người dùng', faIcon: 'users' },
  { id: 'owners', label: 'Chủ sân', faIcon: 'building-columns' },
  { id: 'venues', label: 'Cơ sở sân', faIcon: 'futbol', badgeCount: pendingVenuesCount.value },
  { id: 'requests', label: 'Yêu cầu duyệt', faIcon: 'envelope', badgeCount: pendingRequestsCount.value },
  { id: 'posts', label: 'Bài đăng', faIcon: 'newspaper', badgeCount: pendingPostsCount.value },
  { id: 'comments', label: 'Bình luận', faIcon: 'comments' },
  { id: 'reviews', label: 'Đánh giá', faIcon: 'star', badgeCount: pendingRatingsCount.value },
  { id: 'settings', label: 'Cấu hình & Audit', faIcon: 'sliders' },
])

const posts = ref([])
const postsLoading = ref(false)
const postActionLoadingId = ref(null)

const genericRejectModal = reactive({
  isOpen: false,
  type: '',
  targetItem: null,
  targetId: null,
  targetName: '',
  targetLabel: 'Đối tượng kiểm duyệt:',
  title: 'Từ chối yêu cầu',
  badge: 'Kiểm duyệt hệ thống',
  placeholder: 'Nhập lý do cụ thể (bắt buộc)...',
  confirmText: 'Xác nhận thực hiện',
  reasonLabel: 'Lý do xử lý / Ghi chú gửi thông báo',
  extraStatus: null,
  reason: '',
  loading: false,
})

function openGenericRejectModal(config) {
  genericRejectModal.isOpen = true
  genericRejectModal.type = config.type || ''
  genericRejectModal.targetItem = config.item || null
  genericRejectModal.targetId = config.item?._id || config.item || null
  genericRejectModal.targetName = config.targetName || config.item?.name || config.item?.title || ''
  genericRejectModal.targetLabel = config.targetLabel || 'Đối tượng kiểm duyệt:'
  genericRejectModal.title = config.title || 'Từ chối yêu cầu'
  genericRejectModal.badge = config.badge || 'Kiểm duyệt hệ thống'
  genericRejectModal.placeholder = config.placeholder || 'Nhập lý do cụ thể gửi thông báo đến người dùng (bắt buộc)...'
  genericRejectModal.confirmText = config.confirmText || 'Xác nhận thực hiện'
  genericRejectModal.reasonLabel = config.reasonLabel || 'Lý do xử lý / Ghi chú gửi thông báo'
  genericRejectModal.extraStatus = config.extraStatus || null
  genericRejectModal.reason = config.defaultReason || ''
  genericRejectModal.loading = false
}

function closeGenericRejectModal() {
  genericRejectModal.isOpen = false
  genericRejectModal.targetItem = null
  genericRejectModal.reason = ''
  genericRejectModal.loading = false
}

async function confirmGenericReject() {
  if (!genericRejectModal.reason.trim()) return
  genericRejectModal.loading = true
  const reason = genericRejectModal.reason.trim()
  const item = genericRejectModal.targetItem
  const id = genericRejectModal.targetId
  const type = genericRejectModal.type

  try {
    if (type === 'post') {
      await api.put(`/admin/posts/${id}/reject`, { reason })
      toastStore.show('Đã từ chối bài đăng và gửi thông báo lý do đến tác giả.', 'success')
      await loadPosts()
      closeDetail()
    } else if (type === 'delete_post') {
      await api.delete(`/admin/posts/${id}`)
      toastStore.show('Đã xóa bài đăng cộng đồng.', 'success')
      await loadPosts()
      closeDetail()
    } else if (type === 'request') {
      await reviewRequest(id, 'rejected', reason)
      toastStore.show('Đã từ chối yêu cầu và gửi thông báo lý do.', 'success')
      closeDetail()
    } else if (type === 'venue') {
      const statusToSet = genericRejectModal.extraStatus || 'rejected'
      await changeVenueStatus(item, statusToSet, reason)
      toastStore.show(`Đã ${statusToSet === 'locked' ? 'khóa' : 'từ chối'} sân và gửi thông báo lý do đến chủ sân.`, 'success')
      closeDetail()
    } else if (type === 'review') {
      await moderateRating(id, 'rejected', reason)
      closeDetail()
    } else if (type === 'booking') {
      await updateBookingStatus(id, 'cancelled', reason)
      toastStore.show('Đã hủy đơn đặt sân và gửi thông báo lý do.', 'success')
      closeDetail()
    } else if (type === 'comment') {
      await api.delete(`/admin/comments/${id}`, { data: { reason } })
      toastStore.show('Đã gỡ bình luận vi phạm và gửi thông báo lý do đến tác giả.', 'success')
      await loadComments()
      closeDetail()
    } else if (type === 'dispute_refund' || type === 'dispute_reject') {
      const resolution = type === 'dispute_refund' ? 'refund' : 'reject'
      const { data } = await api.patch(`/admin/bookings/${id}/resolve-dispute`, {
        resolution,
        note: reason,
      })
      toastStore.show(data?.message || 'Đã xử lý khiếu nại thành công!', 'success')
      await loadBookings()
    } else if (type === 'owner_remind' || type === 'owner_lock_venues') {
      const action = type === 'owner_lock_venues' ? 'lock_venues' : 'remind'
      const { data } = await api.post(`/admin/owners/${id}/debt-action`, {
        action,
        reason,
      })
      toastStore.show(data?.message || 'Đã thực hiện thao tác quản lý công nợ!', 'success')
      await Promise.all([
        loadDashboard(),
        api.get('/admin/owners').then((r) => {
          owners.value = r.data?.data?.owners || []
        }),
      ])
    }
    closeGenericRejectModal()
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Có lỗi xảy ra khi thực hiện thao tác.', 'error')
  } finally {
    genericRejectModal.loading = false
  }
}

function handleDetailReject(typeOrConfig, item, extraStatus) {
  if (typeOrConfig && typeof typeOrConfig === 'object') {
    openGenericRejectModal(typeOrConfig)
    return
  }
  const type = typeOrConfig
  if (type === 'request') {
    openGenericRejectModal({
      type: 'request',
      item,
      targetName: `${item.user_id?.name || 'Người dùng'} - ${item.title || (item.type === 'venue_registration' ? 'Đăng ký sân' : 'Yêu cầu làm chủ sân')}`,
      targetLabel: 'Yêu cầu của:',
      title: 'Từ chối yêu cầu chủ sân',
      badge: 'Xét duyệt đối tác',
      placeholder: 'Nhập lý do từ chối yêu cầu gửi đến người dùng (bắt buộc)...',
    })
  } else if (type === 'venue') {
    openGenericRejectModal({
      type: 'venue',
      item,
      targetName: item.name,
      targetLabel: 'Tên cơ sở sân:',
      title: extraStatus === 'locked' ? 'Tạm khóa cơ sở sân' : 'Từ chối đăng ký sân',
      badge: 'Quản lý cơ sở sân',
      placeholder: extraStatus === 'locked' ? 'Nhập lý do tạm khóa cơ sở sân gửi đến chủ sân (bắt buộc)...' : 'Nhập lý do từ chối duyệt sân (bắt buộc)...',
      extraStatus,
    })
  } else if (type === 'booking') {
    openGenericRejectModal({
      type: 'booking',
      item,
      targetName: `Đơn #${item.code || item._id} (${item.user_id?.name || 'Khách hàng'})`,
      targetLabel: 'Đơn đặt sân:',
      title: 'Hủy đơn đặt sân',
      badge: 'Quản lý đơn đặt sân',
      placeholder: 'Nhập lý do hủy đơn đặt sân (bắt buộc)...',
    })
  } else if (type === 'post') {
    openGenericRejectModal({
      type: 'post',
      item,
      targetName: item.title,
      targetLabel: 'Tiêu đề bài viết:',
      title: 'Từ chối bài đăng',
      badge: 'Kiểm duyệt bài viết',
      placeholder: 'Nhập lý do từ chối bài viết gửi đến tác giả (bắt buộc)...',
    })
  } else if (type === 'review') {
    openGenericRejectModal({
      type: 'review',
      item,
      targetName: `${item.user_id?.name || 'Ẩn danh'} (${item.score} ⭐): "${item.comment || 'Không có nhận xét'}"`,
      targetLabel: 'Nội dung nhận xét:',
      title: 'Ẩn / Từ chối đánh giá',
      badge: 'Kiểm duyệt đánh giá',
      placeholder: 'Nhập lý do từ chối/ẩn đánh giá gửi đến người đánh giá (bắt buộc)...',
    })
  }
}

function openReviewRejectModal(review) {
  openGenericRejectModal({
    type: 'review',
    item: review,
    targetName: `${review.user_id?.name || 'Ẩn danh'} (${review.score} ⭐): "${review.comment || 'Không có nhận xét'}"`,
    targetLabel: 'Nội dung nhận xét:',
    title: 'Ẩn / Từ chối đánh giá',
    badge: 'Kiểm duyệt đánh giá',
    placeholder: 'Nhập lý do từ chối/ẩn đánh giá gửi đến người đánh giá (bắt buộc)...',
  })
}

function openRequestRejectModal(req) {
  openGenericRejectModal({
    type: 'request',
    item: req,
    targetName: `${req.user_id?.name || 'Người dùng'} - ${req.title || (req.type === 'venue_registration' ? 'Đăng ký cơ sở sân' : 'Yêu cầu làm chủ sân')}`,
    targetLabel: 'Yêu cầu của:',
    title: 'Từ chối yêu cầu chủ sân',
    badge: 'Xét duyệt đối tác',
    placeholder: 'Nhập lý do từ chối yêu cầu gửi thông báo đến người dùng (bắt buộc)...',
  })
}

function openVenueRejectModal(venue, status) {
  openGenericRejectModal({
    type: 'venue',
    item: venue,
    targetName: venue.name,
    targetLabel: 'Tên cơ sở sân:',
    title: status === 'locked' ? 'Tạm khóa cơ sở sân' : 'Từ chối đăng ký sân',
    badge: 'Quản lý cơ sở sân',
    placeholder: status === 'locked' ? 'Nhập lý do tạm khóa sân gửi đến chủ sân (bắt buộc)...' : 'Nhập lý do từ chối đăng ký sân gửi đến chủ sân (bắt buộc)...',
    extraStatus: status,
  })
}

function openPostRejectModal(post) {
  openGenericRejectModal({
    type: 'post',
    item: post,
    targetName: post.title,
    targetLabel: 'Tiêu đề bài viết:',
    title: 'Từ chối bài đăng cộng đồng',
    badge: 'Kiểm duyệt bài viết',
    placeholder: 'Nhập lý do từ chối bài viết gửi đến tác giả (bắt buộc)...',
  })
}

async function toggleUser(user) {
  actionLoadingId.value = user._id
  try {
    const res = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive })
    user.isActive = res.data?.data?.user?.isActive ?? !user.isActive
    setRequestMessage(user.isActive ? `Đã mở khóa tài khoản ${user.name || ''}` : `Đã khóa tài khoản ${user.name || ''}`)
  } catch (error) {
    setRequestMessage(error.response?.data?.message || 'Không thể thay đổi trạng thái tài khoản.')
  } finally {
    actionLoadingId.value = null
  }
}

async function changeVenueStatus(venue, newStatus, reason = '') {
  actionLoadingId.value = venue._id
  try {
    await api.patch(`/admin/venues/${venue._id}/status`, { status: newStatus, reason })
    venue.status = newStatus
    setRequestMessage(`Đã cập nhật trạng thái sân thành ${formatStatus(newStatus)}`)
    await loadDashboard()
  } catch (error) {
    setRequestMessage(error.response?.data?.message || 'Không thể cập nhật trạng thái sân.')
  } finally {
    actionLoadingId.value = null
  }
}

async function updateBookingStatus(id, newStatus, reason = '') {
  actionLoadingId.value = id
  try {
    await api.patch(`/admin/bookings/${id}/status`, { status: newStatus, cancel_reason: reason })
    const found = bookings.value.find((b) => b._id === id)
    if (found) found.status = newStatus
    setRequestMessage(`Đã cập nhật đơn đặt sân thành ${formatStatus(newStatus)}`)
  } catch (error) {
    setRequestMessage(error.response?.data?.message || 'Không thể cập nhật trạng thái đơn đặt sân.')
  } finally {
    actionLoadingId.value = null
  }
}

function handleResolveDispute(booking, resolution) {
  const isRefund = resolution === 'refund'
  const ownerReplySummary = booking.owner_dispute_response
    ? ` | Giải trình Chủ sân: "${booking.owner_dispute_response}"`
    : ' | Chủ sân chưa gửi giải trình'
  openGenericRejectModal({
    type: isRefund ? 'dispute_refund' : 'dispute_reject',
    item: booking,
    targetName: `Đơn #${String(booking._id).slice(-6).toUpperCase()} — Khách KN: "${booking.dispute_reason || '—'}"${ownerReplySummary}`,
    targetLabel: 'Hồ sơ đối chứng hai chiều:',
    title: isRefund ? 'Chấp thuận khiếu nại & Hoàn tiền cọc' : 'Từ chối yêu cầu khiếu nại',
    badge: 'Xử lý tranh chấp sàn',
    reasonLabel: 'Ghi chú kết luận gửi tới khách hàng & chủ sân',
    confirmText: isRefund ? 'Xác nhận hoàn cọc' : 'Xác nhận từ chối',
    defaultReason: isRefund
      ? 'Xác nhận sự cố vận hành tại sân — Đã phê duyệt hoàn trả tiền cọc qua cổng thanh toán.'
      : 'Khách hàng hủy quá thời hạn quy định — Không đủ điều kiện hoàn cọc.',
  })
}

function handleOwnerDebtAction(owner, action) {
  const isLock = action === 'lock_venues'
  openGenericRejectModal({
    type: isLock ? 'owner_lock_venues' : 'owner_remind',
    item: owner,
    targetName: `${owner.name} (${owner.email})`,
    targetLabel: 'Chủ cơ sở sân:',
    title: isLock ? 'Tạm khóa các cơ sở sân quá hạn nợ' : 'Gửi nhắc nhở quyết toán hoa hồng',
    badge: 'Quản trị công nợ đối tác',
    reasonLabel: isLock ? 'Lý do tạm khóa cơ sở' : 'Nội dung nhắc quyết toán',
    confirmText: isLock ? 'Xác nhận khóa cơ sở' : 'Gửi thông báo nhắc nợ',
    defaultReason: isLock
      ? 'Tạm khóa hiển thị cơ sở do chưa tất toán công nợ hoa hồng sàn đúng kỳ hạn.'
      : 'Vui lòng truy cập Bảng quản lý sân để quyết toán khoản phí hoa hồng sàn đang chờ thu.',
  })
}

async function loadBookings() {
  try {
    const res = await api.get('/admin/bookings')
    bookings.value = res.data?.data?.bookings || []
  } catch (e) {
    console.error('Load bookings failed:', e)
    bookings.value = []
  }
}

async function loadPosts() {
  postsLoading.value = true
  try {
    const res = await api.get('/admin/posts')
    posts.value = res.data?.data?.posts || res.data?.posts || []
  } catch (e) {
    console.error('Load posts failed:', e)
    posts.value = []
  } finally {
    postsLoading.value = false
  }
}

async function approvePost(id) {
  postActionLoadingId.value = id
  try {
    await api.put(`/admin/posts/${id}/approve`)
    await loadPosts()
    setRequestMessage('Đã duyệt bài đăng thành công.')
  } catch (e) {
    setRequestMessage(e.response?.data?.message || 'Không thể duyệt bài đăng.')
  } finally {
    postActionLoadingId.value = null
  }
}

async function dismissPostReports(id) {
  postActionLoadingId.value = id
  try {
    await api.put(`/admin/posts/${id}/dismiss-reports`)
    await loadPosts()
    setRequestMessage('Đã bỏ qua báo cáo vi phạm và giữ lại bài đăng.')
  } catch (e) {
    setRequestMessage(e.response?.data?.message || 'Không thể xử lý báo cáo bài đăng.')
  } finally {
    postActionLoadingId.value = null
  }
}

function deletePost(id) {
  const found = posts.value.find((p) => String(p._id) === String(id))
  openGenericRejectModal({
    type: 'delete_post',
    item: found || { _id: id },
    targetName: found?.title || `Bài đăng #${String(id).slice(-6).toUpperCase()}`,
    targetLabel: 'Bài đăng sẽ bị xóa vĩnh viễn:',
    title: 'Xác nhận xóa bài đăng',
    badge: 'Quản trị nội dung cộng đồng',
    reasonLabel: 'Ghi chú quản trị',
    confirmText: 'Xóa vĩnh viễn',
    defaultReason: 'Bài đăng vi phạm tiêu chuẩn cộng đồng PlayNEX.',
  })
}

const filteredPosts = computed(() => {
  const term = normalizeText(searchTerm.value)
  let list = Array.isArray(posts.value) ? posts.value.slice() : []
  if (statusFilter.value && statusFilter.value !== 'all') {
    list = list.filter((p) => p.publishStatus === statusFilter.value)
  }
  if (term) {
    list = list.filter((p) => [p.title, p.content, p.user_id?.name, p.province, p.sport_type].some((v) => normalizeText(v).includes(term)))
  }
  return list
})

const comments = ref([])
const commentsLoading = ref(false)

async function loadComments() {
  commentsLoading.value = true
  try {
    const res = await api.get('/admin/comments')
    comments.value = res.data?.data?.comments || []
  } catch (e) {
    console.error('Load comments failed:', e)
    comments.value = []
  } finally {
    commentsLoading.value = false
  }
}

function openCommentRejectModal(config) {
  openGenericRejectModal(config)
}

const filteredComments = computed(() => {
  const term = normalizeText(searchTerm.value)
  let list = Array.isArray(comments.value) ? comments.value.slice() : []
  if (term) {
    list = list.filter((c) =>
      [c.content, c.user_id?.name, c.user_id?.email, c.post_id?.title, c.post_id?.sport].some((v) =>
        normalizeText(v).includes(term)
      )
    )
  }
  return list
})

const normalizeText = (value) => String(value || '').toLowerCase().trim()

const currentStatusOptions = computed(() => {
  if (activeSection.value === 'users') return userStatusOptions
  if (activeSection.value === 'bookings') return bookingStatusOptions
  return statusOptions
})

function formatStatus(value) {
  if (!value) return 'Không rõ'
  const map = {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
    confirmed: 'Đã xác nhận',
    completed: 'Hoàn tất',
    cancelled: 'Đã hủy',
    active: 'Hoạt động',
    locked: 'Khóa',
  }
  return map[value] || value
}

function getStatusClass(status) {
  const value = status || 'default'
  const map = {
    pending: 'status-pending',
    approved: 'status-approved',
    rejected: 'status-rejected',
    active: 'status-approved',
    locked: 'status-rejected',
    confirmed: 'status-approved',
    completed: 'status-approved',
    cancelled: 'status-rejected',
  }
  return map[value] || 'status-neutral'
}

function formatDetailValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ') || '—'
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}

const DETAIL_TYPE_TO_SECTION = {
  user: 'users',
  owner: 'owners',
  venue: 'venues',
  booking: 'bookings',
  request: 'requests',
  post: 'posts',
  review: 'reviews',
  comment: 'comments',
}

function navigateSection(sectionId) {
  selectedDetail.value = null
  activeSection.value = sectionId
  const targetPath = sectionId === 'overview' ? '/admin' : `/admin/${sectionId}`
  if (route.path !== targetPath || Object.keys(route.query || {}).length > 0) {
    router.push(targetPath)
  }
}

async function openDetail(type, item, { skipUrlSync = false } = {}) {
  if (!item?._id) {
    selectedDetail.value = { type, item }
    return
  }

  const sec = DETAIL_TYPE_TO_SECTION[type]
  if (!skipUrlSync && sec) {
    const detailPath = `/admin/${sec}/${item._id}`
    if (route.path !== detailPath) {
      router.replace({ path: detailPath, query: route.query })
    }
  }

  const endpointMap = {
    user: `/admin/users/${item._id}`,
    owner: `/admin/owners/${item._id}`,
    venue: `/admin/venues/${item._id}`,
    booking: `/admin/bookings/${item._id}`,
    request: `/admin/requests/${item._id}`,
    post: `/admin/posts/${item._id}`,
  }

  if (!endpointMap[type]) {
    selectedDetail.value = { type, item }
    return
  }

  try {
    const response = await api.get(endpointMap[type])
    const payload = response.data?.data || {}
    const nextItem =
      payload.user ||
      payload.owner ||
      payload.venue ||
      payload.booking ||
      payload.request ||
      payload.post ||
      (type === 'post' && payload._id ? payload : null) ||
      item
    selectedDetail.value = { type, item: nextItem }
  } catch (error) {
    console.error('Load detail failed:', error)
    selectedDetail.value = { type, item }
  }
}

function closeDetail() {
  selectedDetail.value = null
  const cleanQuery = { ...route.query }
  let hasId = false
  ;['requestId', 'venueId', 'bookingId', 'postId', 'userId', 'ownerId', 'ratingId'].forEach((k) => {
    if (cleanQuery[k]) {
      delete cleanQuery[k]
      hasId = true
    }
  })
  const basePath = activeSection.value === 'overview' ? '/admin' : `/admin/${activeSection.value}`
  if (route.params?.id || route.path !== basePath || hasId) {
    router.replace({ path: basePath, query: cleanQuery })
  }
}

function getUserDetailFields(item) {
  const profile = item?.profile || {}
  return [
    ['Họ tên', item.name || profile.full_name || '—'],
    ['Email', item.email || '—'],
    ['Số điện thoại', profile.phone || item.phone || '—'],
    ['Vai trò', item.role || profile.role || 'player'],
    ['Trạng thái', item.isActive !== false ? 'Hoạt động' : 'Khóa'],
    ['Số lượt đặt sân', item.bookingsCount || 0],
    ['Địa chỉ', profile.address || '—'],
    ['Sở thích', Array.isArray(profile.interests) && profile.interests.length ? profile.interests.join(', ') : '—'],
    ['Ngày tham gia', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
  ]
}

function getOwnerDetailFields(item) {
  const profile = item?.profile || {}
  return [
    ['Họ tên', item.name || profile.full_name || '—'],
    ['Email', item.email || '—'],
    ['Số điện thoại', profile.phone || item.phone || '—'],
    ['Vai trò', item.role || profile.role || 'owner'],
    ['Trạng thái', item.isActive !== false ? 'Hoạt động' : 'Khóa'],
    ['Địa chỉ', profile.address || '—'],
    ['Danh sách sân sở hữu', Array.isArray(item.venues) && item.venues.length ? item.venues.map((venue) => venue.name).join(', ') : 'Chưa có sân nào'],
    ['Ngày đăng ký', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
  ]
}

function getVenueDetailFields(item) {
  const owner = item.owner_id || {}
  const fields = [
    ['Tên cơ sở sân', item.name || '—'],
    ['Chủ sở hữu', owner.name || '—'],
    ['Email chủ sân', owner.email || '—'],
    ['Số điện thoại chủ sân', owner.phone || '—'],
    ['Khu vực / Miền', item.region || '—'],
    ['Tỉnh / Thành', item.province || '—'],
    ['Địa chỉ chi tiết', item.detailed_address || item.address || '—'],
    ['Môn thể thao', Array.isArray(item.sports) && item.sports.length ? item.sports.join(', ') : (item.sports || '—')],
    ['Tiện ích dịch vụ', Array.isArray(item.amenities) && item.amenities.length ? item.amenities.join(', ') : (item.amenities || '—')],
    ['Số lượng sân con', item.courts?.length || item.court_count || '—'],
    ['Giá cơ bản / giờ', currency.format(Number(item.price_per_hour || 0))],
    ['Điểm đánh giá', item.rating ? `${item.rating} / 5` : '5.0 / 5'],
    ['Trạng thái', formatStatus(item.status)],
    ['Mô tả cơ sở', item.description || 'Không có mô tả'],
    ['Ngày tạo', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
  ]
  return fields
}

function getBookingDetailFields(item) {
  const user = item.user_id || {}
  const venue = item.venue_id || {}
  const court = item.court_id || {}
  const owner = venue.owner_id || {}

  const cancelActorMap = {
    player: 'Khách hàng tự hủy',
    owner: 'Chủ sân hủy',
    admin: 'Quản trị viên hủy',
    system_timeout: 'Hệ thống tự hủy (Quá hạn cọc VNPay)',
  }

  return [
    ['Mã đơn', `#${String(item._id || '').slice(-6).toUpperCase()}`],
    ['Khách hàng', user.name || '—'],
    ['Email khách', user.email || '—'],
    ['Số điện thoại khách', user.phone || '—'],
    ['Cơ sở sân', venue.name || '—'],
    ['Sân con', court.name ? `${court.name} (${court.type || 'Sân tiêu chuẩn'})` : '—'],
    ['Chủ sân quản lý', owner.name ? `${owner.name} (${owner.phone || owner.email || ''})` : '—'],
    ['Thời gian bắt đầu', item.start_time ? new Date(item.start_time).toLocaleString('vi-VN') : '—'],
    ['Thời gian kết thúc', item.end_time ? new Date(item.end_time).toLocaleString('vi-VN') : '—'],
    ['Tổng tiền đơn', currency.format(Number(item.total_price || 0))],
    ['Tiền cọc VNPay', item.deposit_paid ? `Đã cọc ${currency.format(Number(item.deposit_amount || 0))}` : 'Chưa đặt cọc'],
    [
      'Hoa hồng nền tảng',
      item.is_walk_in
        ? '0 ₫ (Khách tại quầy — 0%)'
        : item.status === 'cancelled' || item.dispute_status === 'refunded'
          ? '0 ₫ (Đơn hủy / hoàn cọc)'
          : currency.format(
              item.commission_amount !== undefined && item.commission_amount !== null
                ? Number(item.commission_amount)
                : item.commission !== undefined
                  ? Number(item.commission)
                  : Math.round(Number(item.total_price || 0) * 0.05)
            ),
    ],
    ['Hình thức thanh toán', item.payment_method === 'vnpay' ? 'VNPay' : item.payment_method === 'bank_transfer' ? 'Chuyển khoản' : 'Tiền mặt'],
    ['Trạng thái thanh toán', item.paid ? 'Đã thanh toán' : 'Chưa thanh toán'],
    ['Trạng thái đơn', formatStatus(item.status)],
    ['Bên thực hiện hủy', item.cancelled_by ? (cancelActorMap[item.cancelled_by] || item.cancelled_by) : '—'],
    ['Lý do hủy đơn', item.cancel_reason || '—'],
    ['Ghi chú', item.note || 'Không có'],
    ['Lý do hủy (nếu có)', item.cancel_reason || '—'],
    ['Nội dung khiếu nại của Khách', item.dispute_reason || '—'],
    ['Nội dung giải trình của Chủ sân', item.owner_dispute_response || 'Chưa có giải trình'],
    ['Kết luận phân xử của Admin', item.dispute_resolved_note || '—'],
    ['Ngày tạo đơn', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
  ]
}

function getRequestDetailFields(item) {
  const requestUser = item.user_id || {}
  const profile = item.profile || item.applicantProfile || {}
  const payload = item.payload || {}
  const venueInfo = (payload && typeof payload.venueId === 'object' && payload.venueId) ? payload.venueId : (item.venue || payload.venue || payload || {})

  const fields = [
    ['Tiêu đề yêu cầu', item.title || 'Yêu cầu mới'],
    ['Người gửi hồ sơ', requestUser.name || 'Không rõ'],
    ['Email liên hệ', requestUser.email || '—'],
    ['Số điện thoại liên hệ', requestUser.phone || profile.phone || venueInfo.phone || '—'],
    ['Phân loại yêu cầu', item.type === 'become_owner' ? 'Đăng ký làm Chủ cơ sở sân' : item.type === 'venue_registration' ? 'Đăng ký Cơ sở sân mới' : item.type],
    ['Trạng thái duyệt', formatStatus(item.status)],
    ['Thời gian gửi yêu cầu', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
    ['Mô tả / Ghi chú từ người gửi', item.description || 'Không có mô tả thêm'],
  ]

  if (item.type === 'venue_registration') {
    if (venueInfo.name) fields.push(['Tên cơ sở sân đăng ký', venueInfo.name])
    if (venueInfo.region) fields.push(['Khu vực / Miền', venueInfo.region])
    if (venueInfo.province) fields.push(['Tỉnh / Thành phố', venueInfo.province])
    if (venueInfo.detailed_address || venueInfo.address) fields.push(['Địa chỉ chi tiết cơ sở', venueInfo.detailed_address || venueInfo.address])
    if (venueInfo.price_per_hour) fields.push(['Giá thuê sân / giờ', currency.format(Number(venueInfo.price_per_hour))])
    if (venueInfo.court_count) fields.push(['Số lượng sân con', `${venueInfo.court_count} sân`])
    
    const sportsList = Array.isArray(venueInfo.sports) ? venueInfo.sports.join(', ') : (venueInfo.sports || '')
    if (sportsList) fields.push(['Môn thể thao phục vụ', sportsList])

    const amenitiesList = Array.isArray(venueInfo.amenities) ? venueInfo.amenities.join(', ') : (venueInfo.amenities || '')
    if (amenitiesList) fields.push(['Tiện ích & Dịch vụ đi kèm', amenitiesList])

    if (venueInfo.description && venueInfo.description !== item.description) {
      fields.push(['Mô tả chi tiết sân', venueInfo.description])
    }
  }

  if (item.type === 'become_owner') {
    const fullName = profile.full_name || payload.full_name || requestUser.name
    if (fullName) fields.push(['Họ và tên đầy đủ', fullName])

    const idCard = profile.id_card_number || profile.cccd || payload.id_card_number || payload.cccd
    if (idCard) fields.push(['Số CCCD / CMND', idCard])

    const birthYear = profile.birth_year || payload.birth_year
    if (birthYear) fields.push(['Năm sinh / Độ tuổi', `${birthYear} (${new Date().getFullYear() - Number(birthYear)} tuổi)`])

    const gender = profile.gender || payload.gender
    if (gender) fields.push(['Giới tính', gender === 'male' ? 'Nam' : gender === 'female' ? 'Nữ' : 'Khác'])

    const address = profile.address || payload.address
    if (address) fields.push(['Địa chỉ thường trú', address])

    const exp = profile.experience || payload.experience || profile.bio
    if (exp) fields.push(['Kinh nghiệm / Giới thiệu', exp])

    const interests = profile.interests || payload.interests
    if (Array.isArray(interests) && interests.length) {
      fields.push(['Môn thể thao thế mạnh / Quan tâm', interests.join(', ')])
    }

    if (requestUser.createdAt) {
      fields.push(['Ngày đăng ký tài khoản', new Date(requestUser.createdAt).toLocaleDateString('vi-VN')])
    }
  }

  return fields
}

function getPostDetailFields(item) {
  const author = item.user_id || {}
  const reportCount = Number(item.reportCount || (Array.isArray(item.reports) ? item.reports.length : 0))
  const fields = [
    ['Tiêu đề bài viết', item.title || '—'],
    ['Tác giả', author.name || 'Không rõ'],
    ['Email tác giả', author.email || '—'],
    ['Môn thể thao', item.sport_type || 'Thể thao'],
    ['Khu vực / Tỉnh thành', item.province || 'Toàn quốc'],
    ['Trạng thái duyệt', formatStatus(item.publishStatus || item.status)],
    ['Số lượt báo cáo', reportCount > 0 ? `⚠️ ${reportCount} lượt báo cáo vi phạm` : '0 lượt'],
    ['Ngày đăng', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
    ['Nội dung bài viết', item.content || '—'],
  ]
  if (item.rejectionReason) {
    fields.push(['Lý do từ chối / gỡ bài', item.rejectionReason])
  }
  if (item.images && item.images.length) {
    fields.push(['Hình ảnh bài đăng', item.images[0]])
  }
  return fields
}

function getReviewDetailFields(item) {
  const reviewer = item.user_id || {}
  const venue = item.venue_id || {}
  return [
    ['Người đánh giá', reviewer.name || 'Ẩn danh'],
    ['Email', reviewer.email || '—'],
    ['Cơ sở sân', venue.name || '—'],
    ['Điểm số', `⭐ ${item.score || 5} / 5`],
    ['Nội dung nhận xét', item.comment || 'Không có nhận xét'],
    ['Trạng thái', formatStatus(item.status)],
    ['Ngày tạo', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
  ]
}

function getCommentDetailFields(item) {
  const author = item.user_id || {}
  const post = item.post_id || {}
  return [
    ['Người bình luận', author.name || 'Người dùng ẩn danh'],
    ['Email tác giả', author.email || '—'],
    ['Số điện thoại', author.phone || '—'],
    ['Trạng thái tài khoản', author.isActive !== false ? 'Hoạt động' : 'Đã khóa'],
    ['Bài viết liên quan', post.title || 'Bài viết đã bị gỡ'],
    ['Môn thể thao bài viết', post.sport || '—'],
    ['Thời gian bình luận', item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'],
    ['Nội dung bình luận', item.content || '—'],
  ]
}

function getDetailFields(type, item) {
  if (!item) return []
  if (type === 'user') return getUserDetailFields(item)
  if (type === 'owner') return getOwnerDetailFields(item)
  if (type === 'venue') return getVenueDetailFields(item)
  if (type === 'booking') return getBookingDetailFields(item)
  if (type === 'post') return getPostDetailFields(item)
  if (type === 'comment') return getCommentDetailFields(item)
  if (type === 'review') return getReviewDetailFields(item)
  return getRequestDetailFields(item)
}

const filteredUsers = computed(() => {
  const term = normalizeText(searchTerm.value)
  return users.value.filter((user) => {
    const matchesStatus = statusFilter.value === 'all'
      || (statusFilter.value === 'active' && user.isActive)
      || (statusFilter.value === 'locked' && !user.isActive)
    const matchesSearch = !term || [user.name, user.email, user.phone, user.role].some((value) => normalizeText(value).includes(term))
    return matchesStatus && matchesSearch
  })
})

const filteredOwners = computed(() => {
  const term = normalizeText(searchTerm.value)
  return owners.value.filter((owner) => {
    const matchesSearch = !term || [owner.name, owner.email, owner.phone, owner.role].some((value) => normalizeText(value).includes(term))
    return matchesSearch
  })
})

const filteredVenues = computed(() => {
  const term = normalizeText(searchTerm.value)
  return venues.value.filter((venue) => {
    const matchesStatus = statusFilter.value === 'all' || venue.status === statusFilter.value
    const matchesSearch = !term || [venue.name, venue.province, venue.region, venue.owner_id?.name, venue.owner_id?.email].some((value) => normalizeText(value).includes(term))
    return matchesStatus && matchesSearch
  })
})

const filteredRequests = computed(() => {
  const term = normalizeText(searchTerm.value)
  return requests.value.filter((request) => {
    const matchesStatus = statusFilter.value === 'all' || request.status === statusFilter.value
    const matchesSearch = !term || [request.title, request.type, request.user_id?.name, request.user_id?.email, request.description].some((value) => normalizeText(value).includes(term))
    return matchesStatus && matchesSearch
  })
})

async function reviewRequest(id, status, reason = '') {
  actionLoadingId.value = id
  try {
    await api.patch(`/admin/requests/${id}/review`, { status, note: reason })
    await loadDashboard()
    setRequestMessage(status === 'approved' ? 'Đã duyệt yêu cầu thành công.' : 'Đã từ chối yêu cầu.')
  } catch (error) {
    setRequestMessage(error.response?.data?.message || 'Không thể xử lý yêu cầu.')
  } finally {
    actionLoadingId.value = null
  }
}

async function loadRatings() {
  ratingsLoading.value = true
  try {
    const r = await api.get('/admin/ratings')
    ratings.value = r.data.data?.ratings || []
  } catch (e) {
    ratings.value = []
  } finally {
    ratingsLoading.value = false
  }
}

async function moderateRating(id, action, reason = '') {
  actionLoadingId.value = id
  try {
    const res = await api.put(`/admin/ratings/${id}/approve`, { action, reason })
    const updated = res.data?.data?.rating
    if (updated) {
      const idx = ratings.value.findIndex((x) => x._id === id)
      if (idx !== -1) {
        ratings.value[idx].status = updated.status
        ratings.value[idx].updatedAt = updated.updatedAt || new Date().toISOString()
      }
    }
    toastStore.show(res.data?.message || (action === 'approved' ? 'Đã duyệt đánh giá thành công!' : 'Đã từ chối / ẩn đánh giá!'), 'success')
    await loadRatings()
  } catch (e) {
    const errMsg = e.response?.data?.message || 'Thao tác đánh giá thất bại.'
    toastStore.show(errMsg, 'error')
    console.error('Moderation failed', e)
  } finally {
    actionLoadingId.value = null
  }
}

function resolveAdminSectionFromRoute() {
  const rawTab = route.query?.tab || route.query?.section
  if (rawTab) return rawTab === 'ratings' ? 'reviews' : String(rawTab)
  const path = route.path || ''
  if (path.startsWith('/admin/bookings')) return 'bookings'
  if (path.startsWith('/admin/requests')) return 'requests'
  if (path.startsWith('/admin/venues')) return 'venues'
  if (path.startsWith('/admin/posts')) return 'posts'
  if (path.startsWith('/admin/comments')) return 'comments'
  if (path.startsWith('/admin/users')) return 'users'
  if (path.startsWith('/admin/owners')) return 'owners'
  if (path.startsWith('/admin/reviews') || path.startsWith('/admin/ratings')) return 'reviews'
  if (path.startsWith('/admin/settings')) return 'settings'
  return 'overview'
}

activeSection.value = resolveAdminSectionFromRoute()

async function syncRouteWithView() {
  const nextSection = resolveAdminSectionFromRoute()
  activeSection.value = nextSection

  const paramId =
    route.params?.id && String(route.params.id) !== 'undefined' && String(route.params.id).length === 24
      ? String(route.params.id)
      : null

  const alreadyShowingId = (id) => id && String(selectedDetail.value?.item?._id || '') === String(id)

  if (nextSection === 'bookings') {
    const targetBookingId = route.query?.bookingId || paramId
    if (targetBookingId && bookings.value?.length && !alreadyShowingId(targetBookingId)) {
      const found = bookings.value.find((b) => String(b._id) === String(targetBookingId))
      if (found) {
        await openDetail('booking', found, { skipUrlSync: true })
        if (route.query?.bookingId) {
          const { bookingId: _b, ...cleanQ } = route.query
          router.replace({ path: `/admin/bookings/${targetBookingId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'requests') {
    const targetRequestId = route.query?.requestId || paramId
    if (targetRequestId && requests.value?.length && !alreadyShowingId(targetRequestId)) {
      const found = requests.value.find((r) => String(r._id) === String(targetRequestId))
      if (found) {
        await openDetail('request', found, { skipUrlSync: true })
        if (route.query?.requestId) {
          const { requestId: _r, ...cleanQ } = route.query
          router.replace({ path: `/admin/requests/${targetRequestId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'venues') {
    const targetVenueId = route.query?.venueId || paramId
    if (targetVenueId && venues.value?.length && !alreadyShowingId(targetVenueId)) {
      const found = venues.value.find((v) => String(v._id) === String(targetVenueId))
      if (found) {
        await openDetail('venue', found, { skipUrlSync: true })
        if (route.query?.venueId) {
          const { venueId: _v, ...cleanQ } = route.query
          router.replace({ path: `/admin/venues/${targetVenueId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'posts') {
    const targetPostId = route.query?.postId || paramId
    if (targetPostId && posts.value?.length && !alreadyShowingId(targetPostId)) {
      const found = posts.value.find((p) => String(p._id) === String(targetPostId))
      if (found) {
        selectedDetail.value = { type: 'post', item: found }
        if (route.query?.postId) {
          const { postId: _p, ...cleanQ } = route.query
          router.replace({ path: `/admin/posts/${targetPostId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'users') {
    const targetUserId = route.query?.userId || paramId
    if (targetUserId && users.value?.length && !alreadyShowingId(targetUserId)) {
      const found = users.value.find((u) => String(u._id) === String(targetUserId))
      if (found) {
        await openDetail('user', found, { skipUrlSync: true })
        if (route.query?.userId) {
          const { userId: _u, ...cleanQ } = route.query
          router.replace({ path: `/admin/users/${targetUserId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'owners') {
    const targetOwnerId = route.query?.ownerId || paramId
    if (targetOwnerId && owners.value?.length && !alreadyShowingId(targetOwnerId)) {
      const found = owners.value.find((o) => String(o._id) === String(targetOwnerId))
      if (found) {
        await openDetail('owner', found, { skipUrlSync: true })
        if (route.query?.ownerId) {
          const { ownerId: _o, ...cleanQ } = route.query
          router.replace({ path: `/admin/owners/${targetOwnerId}`, query: cleanQ })
        }
      }
    }
  } else if (nextSection === 'reviews') {
    const targetRatingId = route.query?.ratingId || paramId
    if (targetRatingId && ratings.value?.length && !alreadyShowingId(targetRatingId)) {
      const found = ratings.value.find((r) => String(r._id) === String(targetRatingId))
      if (found) {
        selectedDetail.value = { type: 'review', item: found }
      }
    }
  }
  if (!paramId && !route.query?.requestId && !route.query?.venueId && !route.query?.bookingId && !route.query?.postId && !route.query?.userId && !route.query?.ownerId && !route.query?.ratingId) {
    selectedDetail.value = null
  }
}

watch(
  () => route.fullPath,
  () => {
    syncRouteWithView()
  }
)

async function loadDashboard() {
  loading.value = true
  dashboardError.value = ''
  try {
    const [dashboardRes, usersRes, ownersRes, venuesRes, requestsRes] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/users'),
      api.get('/admin/owners'),
      api.get('/admin/venues'),
      api.get('/admin/requests'),
    ])

    dashboard.value = dashboardRes.data.data || dashboard.value
    users.value = usersRes.data.data?.users || []
    owners.value = ownersRes.data.data?.owners || []
    venues.value = venuesRes.data.data?.venues || []
    requests.value = requestsRes.data.data?.requests || []
    try {
      await loadBookings()
      await loadPosts()
      await loadComments()
      await loadRatings()
      await syncRouteWithView()
    } catch (e) {
      console.error('sync route error:', e)
    }

    stats.value = [
      {
        label: 'DOANH THU HOA HỒNG SÀN',
        value: currency.format(Number(dashboard.value.stats?.revenueThisMonth || 0)),
        change: `${dashboard.value.trends?.bookings ?? 0}%`,
        trend: Number(dashboard.value.trends?.bookings || 0) >= 0 ? 'up' : 'down',
        subLabel: `Tổng GMV: ${currency.format(Number(dashboard.value.stats?.grossRevenueThisMonth || 0))}`,
      },
      {
        label: 'TỔNG ĐƠN ĐẶT SÂN',
        value: Number(dashboard.value.stats?.totalBookings || 0).toLocaleString('vi-VN'),
        change: `${dashboard.value.trends?.bookings ?? 0}%`,
        trend: Number(dashboard.value.trends?.bookings || 0) >= 0 ? 'up' : 'down',
        subLabel: `Hoàn tất: ${dashboard.value.stats?.completionRate || 100}%`,
      },
      {
        label: 'NGƯỜI DÙNG HOẠT ĐỘNG',
        value: Number(dashboard.value.stats?.totalUsers || 0).toLocaleString('vi-VN'),
        change: `${dashboard.value.trends?.users ?? 0}%`,
        trend: Number(dashboard.value.trends?.users || 0) >= 0 ? 'up' : 'down',
        subLabel: `Chủ sân: ${dashboard.value.stats?.totalOwners || 0}`,
      },
      {
        label: 'CƠ SỞ SÂN HOẠT ĐỘNG',
        value: Number(dashboard.value.stats?.totalVenues || 0).toLocaleString('vi-VN'),
        change: `${dashboard.value.trends?.venues ?? 0}%`,
        trend: Number(dashboard.value.trends?.venues || 0) >= 0 ? 'up' : 'down',
        subLabel: `Chờ duyệt: ${dashboard.value.stats?.pendingRequests || 0}`,
      },
    ]
  } catch (error) {
    console.error('Load admin dashboard failed:', error)
    const status = error.response?.status
    dashboardError.value = status === 401
      ? 'Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.'
      : status === 403
        ? 'Tài khoản hiện tại không có quyền admin.'
        : 'Không thể tải dữ liệu admin. Vui lòng kiểm tra kết nối hoặc quyền truy cập.'
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)

if (route.query && route.query.section) {
  activeSection.value = String(route.query.section)
}

const ratingsFiltered = computed(() => {
  const term = normalizeText(searchTerm.value)
  const venueId = route.query?.venue
  let list = Array.isArray(ratings.value) ? ratings.value.slice() : []
  if (venueId) {
    list = list.filter((r) => String(r.venue_id?._id || r.venue_id) === String(venueId))
  }
  if (statusFilter.value && statusFilter.value !== 'all') {
    list = list.filter((r) => r.status === statusFilter.value)
  }
  if (term) {
    list = list.filter((r) => [r.user_id?.name, r.user_id?.email, r.venue_id?.name, r.comment, String(r.score || '')].some((v) => normalizeText(v).includes(term)))
  }
  return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
})

const notificationStore = useAdminNotificationStore()

watch(
  () => notificationStore.liveAlerts.length,
  async (newLen, oldLen) => {
    if (newLen > (oldLen || 0)) {
      await loadDashboard()
    }
  }
)

watch(
  () => [route.query?.tab, route.query?.section],
  ([tab, sec]) => {
    const target = tab || sec
    if (target) activeSection.value = target === 'ratings' ? 'reviews' : String(target)
  },
  { immediate: true },
)
</script>

<template>
  <div
    class="admin-dashboard-shell"
    :class="{ 'admin-theme-light': adminTheme === 'light' }"
    :data-theme="adminTheme"
  >
    <AdminSidebar
      :nav-sections="navSections"
      :active-section="activeSection"
      @update:active-section="navigateSection"
    />

    <main class="admin-main-panel">
      <AdminHeader
        :active-section="activeSection"
        :nav-sections="navSections"
        :loading="loading"
        :pending-requests-count="dashboard.stats?.pendingRequests || 0"
        :theme="adminTheme"
        @toggle-theme="toggleTheme"
        @refresh="loadDashboard"
        @navigate="navigateSection"
      />

      <div v-if="loading" class="admin-loading-banner">
        <font-awesome-icon icon="rotate-right" class="is-spinning" />
        <span>Đang đồng bộ dữ liệu hệ thống thời gian thực...</span>
      </div>

      <div v-else-if="dashboardError" class="admin-error-banner">
        <font-awesome-icon icon="circle-exclamation" />
        <span>{{ dashboardError }}</span>
      </div>

      <template v-else>
        <AdminOverviewTab
          v-if="activeSection === 'overview'"
          :dashboard="dashboard"
          :stats="stats"
          :currency="currency"
          :theme="adminTheme"
          @open-detail="openDetail"
        />

        <section v-else class="management-section">
          <div v-if="activeSection !== 'bookings'" class="section-toolbar">
            <div class="section-title-wrap">
              <span class="section-kicker">
                <span class="pulse-dot"></span>
                PlayNEX Admin Core
              </span>
              <h2>{{ navSections.find((item) => item.id === activeSection)?.label }}</h2>
            </div>
            <div class="filter-group">
              <div class="search-input-wrapper">
                <font-awesome-icon icon="magnifying-glass" class="search-ico" />
                <input
                  v-model="searchTerm"
                  type="text"
                  class="admin-search-input"
                  placeholder="Tìm kiếm nhanh..."
                />
              </div>
              <div class="status-filter-pills">
                <button
                  v-for="option in currentStatusOptions"
                  :key="option.value"
                  type="button"
                  class="filter-pill"
                  :class="{ active: statusFilter === option.value }"
                  @click="statusFilter = option.value"
                >
                  {{ option.label }}
                </button>
              </div>
            </div>
          </div>

          <AdminBookingsTab
            v-if="activeSection === 'bookings'"
            :bookings="bookings"
            :venues="venues"
            :action-loading-id="actionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            :format-status="formatStatus"
            :currency="currency"
            :search-term="searchTerm"
            :status-filter="statusFilter"
            @open-detail="openDetail"
            @update-booking-status="updateBookingStatus"
            @resolve-dispute="handleResolveDispute"
          />

          <AdminUsersTab
            v-else-if="activeSection === 'users'"
            :filtered-users="filteredUsers"
            :action-loading-id="actionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            @open-detail="openDetail"
            @toggle-user="toggleUser"
          />

          <AdminOwnersTab
            v-else-if="activeSection === 'owners'"
            :filtered-owners="filteredOwners"
            :action-loading-id="actionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            @open-detail="openDetail"
            @toggle-user="toggleUser"
            @owner-debt-action="handleOwnerDebtAction"
          />

          <AdminVenuesTab
            v-else-if="activeSection === 'venues'"
            :filtered-venues="filteredVenues"
            :action-loading-id="actionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            :format-status="formatStatus"
            :currency="currency"
            @open-detail="openDetail"
            @change-venue-status="changeVenueStatus"
            @open-reject-modal="openVenueRejectModal"
          />

          <AdminRequestsTab
            v-else-if="activeSection === 'requests'"
            :filtered-requests="filteredRequests"
            :action-loading-id="actionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            :format-status="formatStatus"
            @open-detail="openDetail"
            @review-request="reviewRequest"
            @open-reject-modal="openRequestRejectModal"
          />

          <AdminPostsTab
            v-else-if="activeSection === 'posts'"
            :filtered-posts="filteredPosts"
            :posts-loading="postsLoading"
            :post-action-loading-id="postActionLoadingId"
            :request-message="requestMessage"
            :get-status-class="getStatusClass"
            :format-status="formatStatus"
            @open-detail="openDetail"
            @approve-post="approvePost"
            @dismiss-post-reports="dismissPostReports"
            @open-reject-post-modal="openPostRejectModal"
            @delete-post="deletePost"
          />

          <AdminCommentsTab
            v-else-if="activeSection === 'comments'"
            :comments-filtered="filteredComments"
            :comments-loading="commentsLoading"
            :action-loading-id="actionLoadingId"
            @open-detail="openDetail"
            @open-reject-modal="openCommentRejectModal"
            @toggle-user-status="toggleUser"
          />

          <AdminReviewsTab
            v-else-if="activeSection === 'reviews'"
            :ratings-filtered="ratingsFiltered"
            :ratings-loading="ratingsLoading"
            :action-loading-id="actionLoadingId"
            :get-status-class="getStatusClass"
            :format-status="formatStatus"
            @moderate-rating="moderateRating"
            @open-detail="openDetail"
            @open-reject-modal="openReviewRejectModal"
          />

          <AdminSettingsAuditTab
            v-else-if="activeSection === 'settings'"
          />
        </section>
      </template>
    </main>

    <AdminDetailModal
      v-if="selectedDetail"
      :selected-detail="selectedDetail"
      :action-loading-id="actionLoadingId"
      :get-detail-fields="getDetailFields"
      @close="closeDetail"
      @review-request="(id, status) => { reviewRequest(id, status); closeDetail(); }"
      @toggle-user="(user) => { toggleUser(user); closeDetail(); }"
      @change-venue-status="(venue, status) => { changeVenueStatus(venue, status); closeDetail(); }"
      @update-booking-status="(id, status) => { updateBookingStatus(id, status); closeDetail(); }"
      @resolve-dispute="(booking, res) => { closeDetail(); handleResolveDispute(booking, res); }"
      @approve-post="(id) => { approvePost(id); closeDetail(); }"
      @dismiss-post-reports="(id) => { dismissPostReports(id); closeDetail(); }"
      @delete-post="(id) => { closeDetail(); deletePost(id); }"
      @moderate-rating="(id, action) => { moderateRating(id, action); closeDetail(); }"
      @open-reject-modal="handleDetailReject"
    />

    <AdminRejectGenericModal
      :is-open="genericRejectModal.isOpen"
      :modal-type="genericRejectModal.type"
      :title="genericRejectModal.title"
      :badge="genericRejectModal.badge"
      :target-name="genericRejectModal.targetName"
      :target-label="genericRejectModal.targetLabel"
      :placeholder="genericRejectModal.placeholder"
      :confirm-text="genericRejectModal.confirmText"
      :reason-label="genericRejectModal.reasonLabel"
      :reason="genericRejectModal.reason"
      :loading="genericRejectModal.loading"
      @update:reason="genericRejectModal.reason = $event"
      @close="closeGenericRejectModal"
      @confirm="confirmGenericReject"
    />
  </div>
</template>
