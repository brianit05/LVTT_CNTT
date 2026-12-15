<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  selectedDetail: {
    type: Object,
    required: true,
  },
  actionLoadingId: {
    type: String,
    default: null,
  },
  getDetailFields: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits([
  'close',
  'reviewRequest',
  'toggleUser',
  'changeVenueStatus',
  'updateBookingStatus',
  'resolveDispute',
  'approvePost',
  'dismissPostReports',
  'deletePost',
  'openRejectPostModal',
  'moderateRating',
  'openRejectModal',
])

const activeLightboxImage = ref(null)
const lightboxTitle = ref('')
const zoomScale = ref(1)
const rotationAngle = ref(0)
const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const translateOffset = ref({ x: 0, y: 0 })

function openLightbox(url, title = 'Xem hình ảnh') {
  activeLightboxImage.value = url
  lightboxTitle.value = title
  zoomScale.value = 1
  rotationAngle.value = 0
  translateOffset.value = { x: 0, y: 0 }
}

function closeLightbox() {
  activeLightboxImage.value = null
  zoomScale.value = 1
  rotationAngle.value = 0
  translateOffset.value = { x: 0, y: 0 }
}

function zoomIn() {
  zoomScale.value = Math.min(5, Number((zoomScale.value + 0.25).toFixed(2)))
}

function zoomOut() {
  zoomScale.value = Math.max(0.5, Number((zoomScale.value - 0.25).toFixed(2)))
}

function resetZoom() {
  zoomScale.value = 1
  rotationAngle.value = 0
  translateOffset.value = { x: 0, y: 0 }
}

function rotateImage() {
  rotationAngle.value = (rotationAngle.value + 90) % 360
}

function handleWheel(e) {
  e.preventDefault()
  if (e.deltaY < 0) {
    zoomIn()
  } else {
    zoomOut()
  }
}

function startDrag(e) {
  if (zoomScale.value <= 1) return
  isDragging.value = true
  dragStart.value = {
    x: e.clientX - translateOffset.value.x,
    y: e.clientY - translateOffset.value.y,
  }
}

function onDrag(e) {
  if (!isDragging.value) return
  translateOffset.value = {
    x: e.clientX - dragStart.value.x,
    y: e.clientY - dragStart.value.y,
  }
}

function endDrag() {
  isDragging.value = false
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (activeLightboxImage.value) {
      closeLightbox()
    } else {
      emit('close')
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})

const typeConfig = computed(() => {
  switch (props.selectedDetail.type) {
    case 'booking':
      return { label: 'Đơn đặt sân', icon: 'fa-calendar-check', badgeBg: 'bg-lime-100 text-lime-900 border-lime-300' }
    case 'venue':
      return { label: 'Cơ sở sân', icon: 'fa-futbol', badgeBg: 'bg-emerald-100 text-emerald-900 border-emerald-300' }
    case 'owner':
      return { label: 'Chủ cơ sở sân', icon: 'fa-building-columns', badgeBg: 'bg-amber-100 text-amber-900 border-amber-300' }
    case 'user':
      return { label: 'Người dùng', icon: 'fa-users', badgeBg: 'bg-blue-100 text-blue-900 border-blue-300' }
    case 'request':
      return { label: 'Yêu cầu đối tác', icon: 'fa-file-lines', badgeBg: 'bg-purple-100 text-purple-900 border-purple-300' }
    case 'post':
      return { label: 'Bài viết cộng đồng', icon: 'fa-newspaper', badgeBg: 'bg-cyan-100 text-cyan-900 border-cyan-300' }
    case 'comment':
      return { label: 'Bình luận cộng đồng', icon: 'fa-comments', badgeBg: 'bg-teal-100 text-teal-900 border-teal-300' }
    case 'review':
      return { label: 'Đánh giá & Nhận xét', icon: 'fa-star', badgeBg: 'bg-amber-100 text-amber-900 border-amber-300' }
    default:
      return { label: 'Thông tin chi tiết', icon: 'fa-circle-info', badgeBg: 'bg-slate-100 text-slate-900 border-slate-300' }
  }
})

const itemTitle = computed(() => {
  const item = props.selectedDetail.item
  if (!item) return 'Chi tiết thông tin'
  if (props.selectedDetail.type === 'booking') return `Chi tiết Đơn đặt sân #${String(item._id || '').slice(-6).toUpperCase()}`
  if (props.selectedDetail.type === 'comment') return `Bình luận của ${item.user_id?.name || 'Người dùng'}`
  return item.name || item.title || 'Chi tiết thông tin'
})

const rawFields = computed(() => {
  return props.getDetailFields(props.selectedDetail.type, props.selectedDetail.item) || []
})

const backendOrigin = (() => {
  const raw = String(import.meta.env.VITE_API_URL || '').trim()
  if (!raw || raw.startsWith('/')) return ''
  return raw.replace(/\/api\/?$/, '')
})()

function isMediaUrl(val) {
  if (typeof val !== 'string') return false
  const s = val.trim()
  return s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/uploads/') || s.startsWith('data:image/')
}

function resolveMediaUrl(val) {
  if (!isMediaUrl(val)) return ''
  const s = val.trim()
  if (s.startsWith('/uploads/') && backendOrigin) {
    return `${backendOrigin}${s}`
  }
  return s
}

const headerAvatarUrl = computed(() => {
  const raw =
    props.selectedDetail.item?.avatar ||
    (props.selectedDetail.type === 'venue' ? props.selectedDetail.item?.images?.[0] : '')
  return resolveMediaUrl(raw)
})

const imageList = computed(() => {
  const list = []
  const item = props.selectedDetail.item || {}

  const pushUnique = (rawUrl, title, type, badgeColor) => {
    const resolved = resolveMediaUrl(rawUrl)
    if (!resolved) return
    if (!list.some((x) => x.url === resolved)) {
      list.push({ url: resolved, title, type, badgeColor })
    }
  }

  const licenseUrl = item.business_license_url || item.payload?.venueId?.business_license_url || item.venue?.business_license_url || item.payload?.business_license_url
  pushUnique(licenseUrl, 'Giấy phép kinh doanh cơ sở', 'Giấy phép KD', 'bg-amber-500')

  const idFront = item.applicantProfile?.identity_card_front || item.profile?.identity_card_front || item.payload?.identity_card_front || item.payload?.id_card_front || item.payload?.cccd_front
  pushUnique(idFront, 'Ảnh CCCD/CMND (Mặt trước)', 'CCCD Mặt trước', 'bg-indigo-600')

  const idBack = item.applicantProfile?.identity_card_back || item.profile?.identity_card_back || item.payload?.identity_card_back || item.payload?.id_card_back || item.payload?.cccd_back
  pushUnique(idBack, 'Ảnh CCCD/CMND (Mặt sau)', 'CCCD Mặt sau', 'bg-indigo-600')

  const avatarUrl = item.user_id?.avatar || item.applicantProfile?.avatar || item.profile?.avatar || item.avatar
  pushUnique(avatarUrl, `Ảnh chân dung: ${item.user_id?.name || item.name || 'Người đăng ký'}`, 'Ảnh chân dung', 'bg-purple-600')

  const venueImages = item.images || item.payload?.venueId?.images || item.venue?.images || item.payload?.images || []
  if (Array.isArray(venueImages)) {
    venueImages.forEach((img, idx) => {
      pushUnique(img, `Hình ảnh cơ sở sân #${idx + 1}`, 'Hình ảnh sân', 'bg-emerald-600')
    })
  }

  rawFields.value.forEach(([label, val]) => {
    if (isMediaUrl(val) && (val.match(/\.(jpeg|jpg|png|webp|avif)/i) || label.toLowerCase().includes('ảnh') || label.toLowerCase().includes('giấy phép'))) {
      pushUnique(val, label, label, 'bg-blue-600')
    }
  })

  return list
})

const generalFields = computed(() => {
  return rawFields.value.filter(([label, value]) => {
    const isImage = typeof value === 'string' && (value.startsWith('http') || value.startsWith('/')) && (value.match(/\.(jpeg|jpg|png|webp|avif)/i) || label.toLowerCase().includes('ảnh') || label.toLowerCase().includes('giấy phép'))
    const isLongText = typeof value === 'string' && value.length > 80 && (label.toLowerCase().includes('nội dung') || label.toLowerCase().includes('mô tả'))
    return !isImage && !isLongText
  })
})

const longTextFields = computed(() => {
  return rawFields.value.filter(([label, value]) => {
    const isImage = typeof value === 'string' && (value.startsWith('http') || value.startsWith('/')) && (value.match(/\.(jpeg|jpg|png|webp|avif)/i) || label.toLowerCase().includes('ảnh') || label.toLowerCase().includes('giấy phép'))
    const isLongText = typeof value === 'string' && value.length > 80 && (label.toLowerCase().includes('nội dung') || label.toLowerCase().includes('mô tả'))
    return !isImage && isLongText
  })
})

function isHighlightField(label) {
  const l = label.toLowerCase()
  return l.includes('tổng tiền') || l.includes('hoa hồng') || l.includes('trạng thái') || l.includes('điểm') || l.includes('giá') || l.includes('báo cáo')
}

const postReports = computed(() => {
  if (props.selectedDetail.type !== 'post') return []
  const list = props.selectedDetail.item?.reports
  if (!Array.isArray(list)) return []
  return [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
})

const hasPostReports = computed(() => {
  if (props.selectedDetail.type !== 'post') return false
  return Number(props.selectedDetail.item?.reportCount || 0) > 0 || postReports.value.length > 0
})
</script>

<template>
  <div class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-6 overflow-y-auto" @click.self="emit('close')">
    
    <div class="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white text-slate-900 shadow-2xl relative overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
      
      <div class="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-[#BEEA4E] via-[#a3e635] to-emerald-400"></div>

      <div class="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-white shrink-0">
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="h-12 w-12 rounded-2xl bg-[#F3FCE0] border border-[#BEEA4E] text-[#4d7c0f] flex items-center justify-center text-xl shrink-0 shadow-sm shadow-[#BEEA4E]/30">
            <img
              v-if="headerAvatarUrl"
              :src="headerAvatarUrl"
              alt="Avatar"
              class="h-full w-full object-cover rounded-2xl"
            />
            <font-awesome-icon v-else :icon="typeConfig.icon" />
          </div>

          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border shadow-sm" :class="typeConfig.badgeBg">
                <span class="h-1.5 w-1.5 rounded-full bg-current"></span>
                <span>{{ typeConfig.label }}</span>
              </span>
              <span v-if="selectedDetail.item.status" class="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                {{ selectedDetail.item.status }}
              </span>
            </div>
            <h3 class="font-display text-lg sm:text-xl font-extrabold text-slate-900 truncate mt-1">
              {{ itemTitle }}
            </h3>
          </div>
        </div>

        <button
          type="button"
          class="h-9 w-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition cursor-pointer shrink-0 ml-2"
          @click="emit('close')"
        >
          <font-awesome-icon icon="fa-solid fa-xmark" class="text-base" />
        </button>
      </div>

      <div class="overflow-y-auto flex-1 p-6 space-y-5 bg-slate-50/50">
        
        <div class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3.5">
          <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
            <span class="h-2 w-2 rounded-full bg-[#84cc16]"></span>
            <h4 class="text-xs font-black uppercase tracking-wider text-slate-900">Chi tiết thông số & Dữ liệu quản lý</h4>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div
              v-for="[label, value] in generalFields"
              :key="label"
              class="rounded-xl border p-3 transition"
              :class="isHighlightField(label) ? 'border-[#BEEA4E] bg-[#F3FCE0]/50' : 'border-slate-100 bg-slate-50/80'"
            >
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-0.5">
                {{ label }}
              </span>
              <strong
                class="text-xs font-extrabold text-slate-900 break-words block"
                :class="{ 'font-mono text-sm text-[#3f6212]': isHighlightField(label) }"
              >
                {{ value }}
              </strong>
            </div>
          </div>
        </div>

        <div v-if="imageList.length" class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-3">
          <div class="flex items-center justify-between pb-2 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <font-awesome-icon icon="fa-solid fa-images" class="text-xs text-lime-600" />
              <h4 class="text-xs font-black uppercase tracking-wider text-slate-900">
                Hình ảnh thực tế & Giấy phép kinh doanh ({{ imageList.length }})
              </h4>
            </div>
            <span class="text-[10px] text-slate-500 font-medium">Click vào ảnh để phóng to / thu nhỏ</span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div
              v-for="(img, idx) in imageList"
              :key="idx"
              class="group relative h-36 rounded-2xl overflow-hidden border-2 border-slate-200 bg-slate-100 cursor-pointer shadow-sm hover:border-[#BEEA4E] hover:shadow-md transition"
              @click="openLightbox(img.url, img.title)"
            >
              <img :src="img.url" :alt="img.title" class="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
              
              <div class="absolute top-2 left-2 z-10">
                <span class="inline-block rounded-lg px-2 py-0.5 text-[9px] font-black uppercase text-white shadow-sm" :class="img.badgeColor">
                  {{ img.type }}
                </span>
              </div>

              <div class="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center text-white gap-1">
                <font-awesome-icon icon="fa-solid fa-magnifying-glass-plus" class="text-xl" />
                <span class="text-[10px] font-bold uppercase tracking-wider">Phóng to</span>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="selectedDetail.type === 'booking' && selectedDetail.item.dispute_status && selectedDetail.item.dispute_status !== 'none'"
          class="rounded-2xl border-2 border-rose-200 bg-rose-50/70 p-5 shadow-sm space-y-3"
        >
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-rose-200/80 flex-wrap">
            <div class="flex items-center gap-2">
              <font-awesome-icon icon="fa-solid fa-scale-balanced" class="text-xs text-rose-600" />
              <h4 class="text-xs font-black uppercase tracking-wider text-rose-900">
                Hồ sơ khiếu nại &amp; đối chứng 2 chiều
              </h4>
            </div>
            <span
              class="text-[10px] font-bold rounded-lg px-2 py-0.5 border"
              :class="
                selectedDetail.item.dispute_status === 'reported'
                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                  : selectedDetail.item.dispute_status === 'refunded'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-slate-100 text-slate-700 border-slate-300'
              "
            >
              {{
                selectedDetail.item.dispute_status === 'reported'
                  ? 'Đang chờ Admin phân xử'
                  : selectedDetail.item.dispute_status === 'refunded'
                    ? 'Đã chấp thuận hoàn cọc'
                    : 'Đã từ chối khiếu nại'
              }}
            </span>
          </div>

          <div class="space-y-2.5 text-xs">
            <div class="rounded-xl border border-rose-200/80 bg-white p-3">
              <strong class="block text-[11px] uppercase tracking-wider text-rose-700 mb-1">
                Lý do khiếu nại từ khách hàng
              </strong>
              <p class="text-slate-800 font-medium whitespace-pre-wrap">
                {{ selectedDetail.item.dispute_reason || 'Không có mô tả chi tiết.' }}
              </p>
            </div>

            <div class="rounded-xl border border-slate-200 bg-white p-3">
              <strong class="block text-[11px] uppercase tracking-wider text-emerald-700 mb-1">
                Giải trình đối chứng từ Chủ sân
              </strong>
              <p v-if="selectedDetail.item.owner_dispute_response" class="text-slate-800 font-medium whitespace-pre-wrap">
                {{ selectedDetail.item.owner_dispute_response }}
              </p>
              <p v-else class="text-slate-400 italic">
                Chủ sân chưa gửi giải trình đối chứng.
              </p>
            </div>

            <div v-if="selectedDetail.item.dispute_resolved_note" class="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <strong class="block text-[11px] uppercase tracking-wider text-emerald-900 mb-1">
                Kết luận xử lý của Ban quản trị
              </strong>
              <p class="text-emerald-950 font-medium whitespace-pre-wrap">
                {{ selectedDetail.item.dispute_resolved_note }}
              </p>
            </div>
          </div>
        </div>

        <div
          v-if="hasPostReports"
          class="rounded-2xl border-2 border-rose-200 bg-rose-50/70 p-5 shadow-sm space-y-3"
        >
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-rose-200/80 flex-wrap">
            <div class="flex items-center gap-2">
              <font-awesome-icon icon="fa-solid fa-flag" class="text-xs text-rose-600" />
              <h4 class="text-xs font-black uppercase tracking-wider text-rose-900">
                Danh sách báo cáo vi phạm ({{ selectedDetail.item.reportCount || postReports.length }} lượt)
              </h4>
            </div>
            <span class="text-[10px] font-semibold text-rose-700 bg-white/80 border border-rose-200 rounded-lg px-2 py-0.5">
              Đủ 3 báo cáo sẽ tự động chuyển chờ duyệt lại
            </span>
          </div>

          <div v-if="postReports.length" class="space-y-2.5">
            <div
              v-for="(rep, idx) in postReports"
              :key="rep._id || idx"
              class="rounded-xl border border-rose-200/80 bg-white p-3.5 space-y-1.5"
            >
              <div class="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                <div class="flex items-center gap-1.5 text-slate-900 font-bold">
                  <span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                    {{ idx + 1 }}
                  </span>
                  <span>{{ rep.user_id?.name || 'Người dùng PlayNEX' }}</span>
                  <span v-if="rep.user_id?.email" class="text-slate-400 font-normal">({{ rep.user_id.email }})</span>
                </div>
                <span class="text-[10px] text-slate-400 font-medium">
                  {{ rep.createdAt ? new Date(rep.createdAt).toLocaleString('vi-VN') : '—' }}
                </span>
              </div>
              <p class="text-xs text-rose-950 font-medium bg-rose-50/60 border border-rose-100 rounded-lg px-3 py-2 whitespace-pre-wrap">
                <span class="font-bold text-rose-700">Lý do: </span>{{ rep.reason || 'Vi phạm quy tắc cộng đồng' }}
              </p>
            </div>
          </div>
          <p v-else class="text-xs text-rose-800 italic">
            Bài viết có {{ selectedDetail.item.reportCount }} lượt báo cáo nhưng chưa có nội dung chi tiết.
          </p>
        </div>

        <div v-if="longTextFields.length" class="space-y-4">
          <div
            v-for="[label, value] in longTextFields"
            :key="label"
            class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-2.5"
          >
            <div class="flex items-center gap-2 pb-2 border-b border-slate-100">
              <font-awesome-icon icon="fa-solid fa-align-left" class="text-xs text-lime-600" />
              <h4 class="text-xs font-black uppercase tracking-wider text-slate-900">{{ label }}</h4>
            </div>
            <p class="text-xs text-slate-700 leading-relaxed font-medium whitespace-pre-wrap bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              {{ value }}
            </p>
          </div>
        </div>

      </div>

      <div class="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
        <span class="text-[11px] text-slate-400 font-medium hidden sm:inline">
          Mã đối tượng: <span class="font-mono font-bold text-slate-600">#{{ String(selectedDetail.item._id || '').slice(-8) }}</span>
        </span>

        <div class="flex items-center gap-2.5 w-full sm:w-auto justify-end flex-wrap">
          <template v-if="selectedDetail.type === 'request' && selectedDetail.item.status === 'pending'">
            <button
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('reviewRequest', selectedDetail.item._id, 'approved')"
            >
              <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />
              <span>Chấp thuận yêu cầu</span>
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', 'request', selectedDetail.item)"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="mr-1" />
              <span>Từ chối</span>
            </button>
          </template>

          <template v-else-if="['user', 'owner'].includes(selectedDetail.type)">
            <button
              type="button"
              class="rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer"
              :class="selectedDetail.item.isActive !== false ? 'bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200' : 'bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 border border-slate-900/10'"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('toggleUser', selectedDetail.item)"
            >
              <font-awesome-icon :icon="selectedDetail.item.isActive !== false ? 'fa-solid fa-lock' : 'fa-solid fa-unlock'" class="mr-1" />
              <span>{{ selectedDetail.item.isActive !== false ? 'Khóa tài khoản' : 'Mở khóa tài khoản' }}</span>
            </button>
          </template>

          <template v-else-if="selectedDetail.type === 'venue'">
            <button
              v-if="selectedDetail.item.status === 'pending'"
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('changeVenueStatus', selectedDetail.item, 'approved')"
            >
              <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />
              <span>Duyệt sân này</span>
            </button>
            <button
              v-if="selectedDetail.item.status === 'pending'"
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', 'venue', selectedDetail.item, 'rejected')"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="mr-1" />
              <span>Từ chối</span>
            </button>
            <button
              v-if="selectedDetail.item.status === 'approved'"
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', 'venue', selectedDetail.item, 'locked')"
            >
              <font-awesome-icon icon="fa-solid fa-lock" class="mr-1" />
              <span>Tạm khóa sân</span>
            </button>
            <button
              v-if="['locked', 'rejected'].includes(selectedDetail.item.status)"
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('changeVenueStatus', selectedDetail.item, 'approved')"
            >
              <font-awesome-icon icon="fa-solid fa-unlock" class="mr-1" />
              <span>Mở lại hoạt động</span>
            </button>
          </template>

          <template v-else-if="selectedDetail.type === 'booking'">
            <template v-if="selectedDetail.item.dispute_status === 'reported'">
              <button
                type="button"
                class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
                :disabled="actionLoadingId === selectedDetail.item._id"
                @click="emit('resolveDispute', selectedDetail.item, 'refund')"
              >
                <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />
                <span>Duyệt Hoàn cọc</span>
              </button>
              <button
                type="button"
                class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
                :disabled="actionLoadingId === selectedDetail.item._id"
                @click="emit('resolveDispute', selectedDetail.item, 'reject')"
              >
                <font-awesome-icon icon="fa-solid fa-xmark" class="mr-1" />
                <span>Từ chối khiếu nại</span>
              </button>
            </template>
            <span v-else class="text-[11px] font-medium text-slate-500 italic">
              Chủ sân trực tiếp vận hành lịch đặt (Admin chỉ can thiệp khi có khiếu nại)
            </span>
          </template>

          <template v-else-if="selectedDetail.type === 'post'">
            <button
              v-if="selectedDetail.item.publishStatus === 'pending' || selectedDetail.item.status === 'pending'"
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('approvePost', selectedDetail.item._id)"
            >
              <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />
              <span>{{ hasPostReports ? 'Duyệt lại & xóa báo cáo' : 'Duyệt bài đăng' }}</span>
            </button>
            <button
              v-if="hasPostReports && selectedDetail.item.publishStatus === 'approved'"
              type="button"
              class="rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('dismissPostReports', selectedDetail.item._id)"
            >
              <font-awesome-icon icon="fa-solid fa-shield-check" class="mr-1" />
              <span>Bỏ qua báo cáo (Giữ bài)</span>
            </button>
            <button
              v-if="selectedDetail.item.publishStatus === 'pending' || selectedDetail.item.status === 'pending' || (hasPostReports && selectedDetail.item.publishStatus === 'approved')"
              type="button"
              class="rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', 'post', selectedDetail.item)"
            >
              <font-awesome-icon icon="fa-solid fa-eye-slash" class="mr-1" />
              <span>{{ selectedDetail.item.publishStatus === 'approved' ? 'Gỡ bài vi phạm' : 'Từ chối bài đăng' }}</span>
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('deletePost', selectedDetail.item._id)"
            >
              <font-awesome-icon icon="fa-solid fa-trash-can" class="mr-1" />
              <span>Xóa vĩnh viễn</span>
            </button>
          </template>

          <template v-else-if="selectedDetail.type === 'review'">
            <button
              v-if="selectedDetail.item.status === 'pending'"
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-4 py-2 text-xs font-black uppercase shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('moderateRating', selectedDetail.item._id, 'approved')"
            >
              <font-awesome-icon icon="fa-solid fa-check" class="mr-1" />
              <span>Duyệt đánh giá</span>
            </button>
            <button
              v-if="selectedDetail.item.status !== 'rejected'"
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', 'review', selectedDetail.item)"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="mr-1" />
              <span>Ẩn / Từ chối</span>
            </button>
          </template>

          <template v-else-if="selectedDetail.type === 'comment'">
            <button
              v-if="selectedDetail.item.user_id"
              type="button"
              class="rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer"
              :class="selectedDetail.item.user_id?.isActive !== false ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200' : 'bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 border border-slate-900/10'"
              :disabled="actionLoadingId === selectedDetail.item.user_id?._id"
              @click="emit('toggleUser', selectedDetail.item.user_id)"
            >
              <font-awesome-icon :icon="selectedDetail.item.user_id?.isActive !== false ? 'fa-solid fa-lock' : 'fa-solid fa-unlock'" class="mr-1" />
              <span>{{ selectedDetail.item.user_id?.isActive !== false ? 'Khóa người dùng này' : 'Mở khóa người dùng' }}</span>
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 px-4 py-2 text-xs font-bold transition cursor-pointer"
              :disabled="actionLoadingId === selectedDetail.item._id"
              @click="emit('openRejectModal', {
                type: 'comment',
                item: selectedDetail.item,
                targetName: `Bình luận của ${selectedDetail.item.user_id?.name || 'Người dùng'}: &quot;${selectedDetail.item.content?.substring(0, 30)}...&quot;`,
                targetLabel: 'Bình luận vi phạm:',
                title: 'Xóa bình luận vi phạm',
                badge: 'Kiểm duyệt bình luận',
                placeholder: 'Nhập lý do xóa bình luận để thông báo đến người dùng (bắt buộc)...'
              })"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="mr-1" />
              <span>Xóa bình luận này</span>
            </button>
          </template>

          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer"
            @click="emit('close')"
          >
            Đóng
          </button>
        </div>
      </div>

    </div>

    <Teleport to="body">
      <div
        v-if="activeLightboxImage"
        class="fixed inset-0 z-[10000] flex flex-col items-center justify-between bg-slate-950/95 backdrop-blur-lg p-4 select-none animate-in fade-in duration-200"
        @click.self="closeLightbox"
      >
        <div class="w-full max-w-5xl flex items-center justify-between py-2 text-white shrink-0 z-20">
          <div class="flex items-center gap-3">
            <span class="h-2.5 w-2.5 rounded-full bg-[#BEEA4E]"></span>
            <h3 class="text-sm sm:text-base font-extrabold uppercase tracking-wide truncate max-w-md">
              {{ lightboxTitle }}
            </h3>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              title="Phóng to"
              @click="zoomIn"
            >
              <font-awesome-icon icon="fa-solid fa-magnifying-glass-plus" />
              <span class="hidden sm:inline">Phóng to</span>
            </button>

            <button
              type="button"
              class="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              title="Thu nhỏ"
              @click="zoomOut"
            >
              <font-awesome-icon icon="fa-solid fa-magnifying-glass-minus" />
              <span class="hidden sm:inline">Thu nhỏ</span>
            </button>

            <button
              type="button"
              class="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              title="Xoay 90 độ"
              @click="rotateImage"
            >
              <font-awesome-icon icon="fa-solid fa-rotate" />
              <span class="hidden sm:inline">Xoay</span>
            </button>

            <button
              type="button"
              class="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
              title="Đặt lại góc & kích thước"
              @click="resetZoom"
            >
              100%
            </button>

            <button
              type="button"
              class="h-9 w-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center transition cursor-pointer ml-2"
              title="Đóng xem ảnh (Esc)"
              @click="closeLightbox"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" class="text-lg" />
            </button>
          </div>
        </div>

        <div
          class="flex-1 w-full flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing p-4"
          @wheel="handleWheel"
          @mousedown="startDrag"
          @mousemove="onDrag"
          @mouseup="endDrag"
          @mouseleave="endDrag"
        >
          <img
            :src="activeLightboxImage"
            :alt="lightboxTitle"
            class="max-h-[82vh] max-w-[90vw] object-contain transition-transform duration-100 ease-out shadow-2xl rounded-lg"
            :style="{
              transform: `translate(${translateOffset.x}px, ${translateOffset.y}px) scale(${zoomScale}) rotate(${rotationAngle}deg)`,
            }"
            draggable="false"
          />
        </div>

        <div class="py-2 text-center text-xs text-slate-400 font-mono shrink-0 z-20">
          Tỉ lệ thu phóng: <strong class="text-[#BEEA4E]">{{ Math.round(zoomScale * 100) }}%</strong> | Xoay: <strong class="text-white">{{ rotationAngle }}°</strong>
          <span class="hidden sm:inline text-slate-500 ml-2">(Cuộn chuột để Zoom, Kéo thả để Di chuyển)</span>
        </div>
      </div>
    </Teleport>

  </div>
</template>
