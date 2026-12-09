<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  bookings: {
    type: Array,
    default: () => [],
  },
  venues: {
    type: Array,
    default: () => [],
  },
  actionLoadingId: {
    type: String,
    default: null,
  },
  requestMessage: {
    type: String,
    default: '',
  },
  getStatusClass: {
    type: Function,
    required: true,
  },
  formatStatus: {
    type: Function,
    required: true,
  },
  currency: {
    type: Object,
    required: true,
  },
  searchTerm: {
    type: String,
    default: '',
  },
  statusFilter: {
    type: String,
    default: 'all',
  },
})

const emit = defineEmits(['openDetail', 'updateBookingStatus', 'resolveDispute', 'update:searchTerm', 'update:statusFilter'])

const pageSize = 10
const currentPage = ref(1)

// Bộ lọc đa tầng nội bộ
const selectedRegion = ref('all')
const selectedProvince = ref('all')
const selectedVenue = ref('all')
const localStatus = ref(props.statusFilter || 'all')
const localSearch = ref(props.searchTerm || '')

watch(() => props.statusFilter, (val) => { localStatus.value = val || 'all' })
watch(() => props.searchTerm, (val) => { localSearch.value = val || '' })

// Mapping Tỉnh thành theo Miền
const regionToProvinces = {
  north: [
    'Hà Nội', 'Hải Phòng', 'Quảng Ninh', 'Bắc Ninh', 'Hải Dương', 'Hưng Yên', 'Hà Nam', 'Nam Định', 'Thái Bình', 'Ninh Bình', 'Vĩnh Phúc', 'Phú Thọ', 'Bắc Giang', 'Thái Nguyên', 'Lạng Sơn', 'Tuyên Quang', 'Cao Bằng', 'Hà Giang', 'Lào Cai', 'Yên Bái', 'Bắc Kạn', 'Điện Biên', 'Lai Châu', 'Sơn La', 'Hòa Bình'
  ],
  central: [
    'Đà Nẵng', 'Thừa Thiên Huế', 'Quảng Bình', 'Quảng Trị', 'Quảng Nam', 'Quảng Ngãi', 'Bình Định', 'Phú Yên', 'Khánh Hòa', 'Ninh Thuận', 'Bình Thuận', 'Kon Tum', 'Gia Lai', 'Đắk Lắk', 'Đắk Nông', 'Lâm Đồng', 'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh'
  ],
  south: [
    'Hồ Chí Minh', 'Cần Thơ', 'Bình Dương', 'Đồng Nai', 'Bà Rịa - Vũng Tàu', 'Tây Ninh', 'Bình Phước', 'Long An', 'Tiền Giang', 'Bến Tre', 'Trà Vinh', 'Vĩnh Long', 'Đồng Tháp', 'An Giang', 'Kiên Giang', 'Hậu Giang', 'Sóc Trăng', 'Bạc Liêu', 'Cà Mau'
  ],
}

function getVenueRegion(item) {
  const reg = String(item?.region || '').toLowerCase()
  const prov = String(item?.province || item?.city || '').toLowerCase()

  if (reg.includes('bắc') || reg.includes('north') || reg === 'mb') return 'north'
  if (reg.includes('trung') || reg.includes('central') || reg === 'mt') return 'central'
  if (reg.includes('nam') || reg.includes('south') || reg === 'mn') return 'south'

  if (regionToProvinces.north.some((p) => prov.includes(p.toLowerCase()))) return 'north'
  if (regionToProvinces.central.some((p) => prov.includes(p.toLowerCase()))) return 'central'
  if (regionToProvinces.south.some((p) => prov.includes(p.toLowerCase()))) return 'south'

  return 'south'
}

// Danh sách tỉnh khả dụng theo miền đang chọn
const availableProvinces = computed(() => {
  if (selectedRegion.value === 'all') {
    return [...regionToProvinces.north, ...regionToProvinces.central, ...regionToProvinces.south]
  }
  return regionToProvinces[selectedRegion.value] || []
})

// Danh sách sân khả dụng theo miền & tỉnh đang chọn
const availableVenues = computed(() => {
  let list = props.venues || []
  if (selectedRegion.value !== 'all') {
    list = list.filter((v) => getVenueRegion(v) === selectedRegion.value)
  }
  if (selectedProvince.value !== 'all') {
    list = list.filter((v) => String(v.province || v.city || '').toLowerCase().includes(selectedProvince.value.toLowerCase()))
  }
  return list
})

// Reset các bộ lọc con khi đổi bộ lọc cha
watch(selectedRegion, () => {
  selectedProvince.value = 'all'
  selectedVenue.value = 'all'
  currentPage.value = 1
})

watch(selectedProvince, () => {
  selectedVenue.value = 'all'
  currentPage.value = 1
})

watch([localStatus, localSearch, selectedVenue], () => {
  currentPage.value = 1
})

// Danh sách đơn sau khi áp dụng toàn bộ bộ lọc đa tầng
const filteredList = computed(() => {
  const term = localSearch.value.toLowerCase().trim()
  let list = props.bookings || []

  // 1. Lọc theo trạng thái
  if (localStatus.value && localStatus.value !== 'all') {
    list = list.filter((b) => b.status === localStatus.value)
  }

  // 2. Lọc theo miền
  if (selectedRegion.value !== 'all') {
    list = list.filter((b) => getVenueRegion(b.venue_id) === selectedRegion.value)
  }

  // 3. Lọc theo tỉnh
  if (selectedProvince.value !== 'all') {
    list = list.filter((b) => {
      const p = String(b.venue_id?.province || b.venue_id?.city || '').toLowerCase()
      return p.includes(selectedProvince.value.toLowerCase())
    })
  }

  // 4. Lọc theo sân
  if (selectedVenue.value !== 'all') {
    list = list.filter((b) => String(b.venue_id?._id || b.venue_id) === selectedVenue.value)
  }

  // 5. Lọc theo từ khóa tìm kiếm
  if (term) {
    list = list.filter((b) => {
      const code = String(b._id || '').slice(-6).toLowerCase()
      const userName = (b.user_id?.name || '').toLowerCase()
      const userEmail = (b.user_id?.email || '').toLowerCase()
      const userPhone = (b.user_id?.phone || '').toLowerCase()
      const venueName = (b.venue_id?.name || '').toLowerCase()
      const courtName = (b.court_id?.name || '').toLowerCase()
      return code.includes(term) || userName.includes(term) || userEmail.includes(term) || userPhone.includes(term) || venueName.includes(term) || courtName.includes(term)
    })
  }

  return list
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredList.value.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredList.value.slice(start, start + pageSize)
})

watch(
  () => filteredList.value.length,
  () => {
    currentPage.value = 1
  }
)

function formatTimeSlot(start, end) {
  if (!start || !end) return '—'
  const s = new Date(start)
  const e = new Date(end)
  const timeS = s.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const timeE = e.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const dateS = s.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return `${timeS} - ${timeE} (${dateS})`
}
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <!-- Multi-Tier Filter Toolbar -->
    <div class="bookings-multi-filter">
      <!-- Row 1: Search & Status Filter -->
      <div class="filter-top-row">
        <div class="search-input-wrapper">
          <font-awesome-icon icon="magnifying-glass" class="search-ico" />
          <input
            v-model="localSearch"
            type="text"
            placeholder="Tìm theo mã đơn, khách hàng, sân..."
            class="admin-search-input"
          />
        </div>

        <div class="status-filter-pills">
          <button
            type="button"
            class="filter-pill"
            :class="{ active: localStatus === 'all' }"
            @click="localStatus = 'all'"
          >
            Tất cả
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ active: localStatus === 'pending' }"
            @click="localStatus = 'pending'"
          >
            Chờ duyệt
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ active: localStatus === 'confirmed' }"
            @click="localStatus = 'confirmed'"
          >
            Đã duyệt
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ active: localStatus === 'completed' }"
            @click="localStatus = 'completed'"
          >
            Hoàn tất
          </button>
          <button
            type="button"
            class="filter-pill"
            :class="{ active: localStatus === 'cancelled' }"
            @click="localStatus = 'cancelled'"
          >
            Đã hủy
          </button>
        </div>
      </div>

      <!-- Row 2: Region, Province, Venue Cascading Filters -->
      <div class="filter-location-row">
        <!-- Region Filter -->
        <div class="filter-select-item">
          <span class="filter-label"><span class="filter-dot"></span>Miền:</span>
          <select v-model="selectedRegion" class="admin-select-dropdown">
            <option value="all">Tất cả miền</option>
            <option value="north">Miền Bắc</option>
            <option value="central">Miền Trung</option>
            <option value="south">Miền Nam</option>
          </select>
        </div>

        <!-- Province Filter -->
        <div class="filter-select-item">
          <span class="filter-label"><span class="filter-dot"></span>Tỉnh / Thành:</span>
          <select v-model="selectedProvince" class="admin-select-dropdown">
            <option value="all">Tất cả tỉnh thành</option>
            <option
              v-for="prov in availableProvinces"
              :key="prov"
              :value="prov"
            >
              {{ prov }}
            </option>
          </select>
        </div>

        <!-- Venue Filter -->
        <div class="filter-select-item">
          <span class="filter-label"><span class="filter-dot"></span>Cơ sở sân:</span>
          <select v-model="selectedVenue" class="admin-select-dropdown">
            <option value="all">Tất cả cơ sở sân</option>
            <option
              v-for="v in availableVenues"
              :key="v._id"
              :value="v._id"
            >
              {{ v.name }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- Meta Info Bar -->
    <div class="table-meta-bar">
      <span class="table-count-label">
        Hiển thị: <strong>{{ filteredList.length }}</strong> đơn đặt sân
      </span>
    </div>

    <!-- Data Table (Đã bỏ cột 'Thanh toán' và bỏ nút 'Hoàn tất' của admin) -->
    <table class="data-table">
      <thead>
        <tr>
          <th>Mã đơn</th>
          <th>Khách hàng</th>
          <th>Cơ sở sân & Sân con</th>
          <th>Khung giờ chơi</th>
          <th>Tổng tiền / Hoa hồng sàn (5%)</th>
          <th>Trạng thái</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="booking in paginatedList" :key="booking._id">
          <td>
            <span class="code-badge">#{{ String(booking._id).slice(-6).toUpperCase() }}</span>
          </td>
          <td>
            <div class="user-cell">
              <strong>{{ booking.user_id?.name || 'Khách vãng lai' }}</strong>
              <small>{{ booking.user_id?.email || booking.user_id?.phone || '—' }}</small>
            </div>
          </td>
          <td>
            <div class="venue-cell">
              <strong>{{ booking.venue_id?.name || 'Sân không rõ' }}</strong>
              <small>{{ booking.court_id?.name ? `Sân con: ${booking.court_id.name}` : 'Chưa chọn sân con' }}</small>
            </div>
          </td>
          <td>
            <span class="timeslot-text">{{ formatTimeSlot(booking.start_time, booking.end_time) }}</span>
          </td>
          <td>
            <div class="price-cell">
              <strong>{{ currency.format(Number(booking.total_price || 0)) }}</strong>
              <small class="commission-text">
                Hoa hồng sàn: +{{ currency.format(Number(booking.commission_amount || booking.total_price * 0.05 || 0)) }}
                <span v-if="booking.commission_paid_to_system" class="text-emerald-400 font-bold"> (Đã thu)</span>
                <span v-else class="text-amber-400 font-semibold"> (Chờ thu)</span>
              </small>
            </div>
          </td>
          <td>
            <div style="display: flex; flex-direction: column; gap: 0.25rem; align-items: flex-start">
              <span class="status-badge" :class="getStatusClass(booking.status)">
                {{ formatStatus(booking.status) }}
              </span>
              <span
                v-if="booking.is_walk_in"
                class="code-badge"
                style="font-size: 0.65rem"
              >
                Khách tại quầy
              </span>
              <span
                v-if="booking.dispute_status === 'reported'"
                class="status-badge"
                style="background: rgba(244, 63, 94, 0.2); color: #fb7185; font-size: 0.68rem"
              >
                ⚠️ Đang khiếu nại
              </span>
              <span
                v-if="booking.dispute_status === 'reported' && booking.owner_dispute_response"
                class="code-badge"
                style="font-size: 0.63rem; color: #86efac"
              >
                ✓ Sân đã giải trình
              </span>
              <span
                v-else-if="booking.dispute_status === 'refunded'"
                class="status-badge"
                style="background: rgba(16, 185, 129, 0.2); color: #34d399; font-size: 0.68rem"
              >
                ✓ Đã hoàn cọc
              </span>
            </div>
          </td>
          <td>
            <div class="action-buttons" style="flex-wrap: wrap">
              <button
                type="button"
                class="detail-btn small"
                @click="emit('openDetail', 'booking', booking)"
              >
                Chi tiết
              </button>

              <!-- Quản trị viên KHÔNG xác nhận đơn thay Chủ sân; chỉ xử lý khiếu nại / hoàn cọc hoặc hủy đơn vi phạm -->
              <template v-if="booking.dispute_status === 'reported'">
                <button
                  type="button"
                  class="action-btn approve"
                  :disabled="actionLoadingId === booking._id"
                  @click="emit('resolveDispute', booking, 'refund')"
                >
                  Duyệt Hoàn cọc
                </button>
                <button
                  type="button"
                  class="action-btn reject"
                  :disabled="actionLoadingId === booking._id"
                  @click="emit('resolveDispute', booking, 'reject')"
                >
                  Từ chối KN
                </button>
              </template>

              <button
                v-else-if="['pending', 'confirmed'].includes(booking.status)"
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === booking._id"
                @click="emit('updateBookingStatus', booking._id, 'cancelled')"
              >
                Hủy đơn
              </button>
            </div>
          </td>
        </tr>

        <tr v-if="!paginatedList.length">
          <td colspan="7" class="empty-state">
            Không tìm thấy đơn đặt sân phù hợp với bộ lọc hiện tại.
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="pagination-wrap">
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === 1"
        @click="currentPage--"
      >
        Trang trước
      </button>
      <span class="page-info">Trang {{ currentPage }} / {{ totalPages }}</span>
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === totalPages"
        @click="currentPage++"
      >
        Trang sau
      </button>
    </div>
  </div>
</template>
