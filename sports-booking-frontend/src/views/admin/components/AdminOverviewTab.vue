<script setup>
import { computed, ref } from 'vue'
import AdminRevenueLineChart from './AdminRevenueLineChart.vue'

const props = defineProps({
  dashboard: {
    type: Object,
    required: true,
  },
  stats: {
    type: Array,
    required: true,
  },
  currency: {
    type: Object,
    required: true,
  },
  theme: {
    type: String,
    default: 'dark',
  },
})

const emit = defineEmits(['openDetail'])

// Bộ lọc Miền: 'all' | 'north' | 'central' | 'south'
const selectedRegion = ref('all')

const regionOptions = [
  { id: 'all', label: 'Toàn quốc', icon: 'compass' },
  { id: 'north', label: 'Miền Bắc', tag: 'Bắc' },
  { id: 'central', label: 'Miền Trung', tag: 'Trung' },
  { id: 'south', label: 'Miền Nam', tag: 'Nam' },
]

function getVenueRegion(item) {
  const reg = String(item?.region || '').toLowerCase()
  const prov = String(item?.province || item?.city || '').toLowerCase()

  if (reg.includes('bắc') || reg.includes('north') || reg === 'mb') return 'north'
  if (reg.includes('trung') || reg.includes('central') || reg === 'mt') return 'central'
  if (reg.includes('nam') || reg.includes('south') || reg === 'mn') return 'south'

  const northProvinces = ['hà nội', 'ha noi', 'hải phòng', 'hai phong', 'quảng ninh', 'bắc ninh', 'hải dương', 'hưng yên', 'hà nam', 'nam định', 'thái bình', 'ninh bình', 'vĩnh phúc', 'phú thọ', 'bắc giang', 'thái nguyên', 'lạng sơn', 'tuyên quang', 'cao bằng', 'hà giang', 'lào cai', 'yên bái', 'bắc kạn', 'điện biên', 'lai châu', 'sơn la', 'hòa bình']
  const centralProvinces = ['đà nẵng', 'da nang', 'huế', 'thừa thiên', 'quảng bình', 'quảng trị', 'quảng nam', 'quảng ngãi', 'bình định', 'phú yên', 'khánh hòa', 'nha trang', 'ninh thuận', 'bình thuận', 'phan thiết', 'kon tum', 'gia lai', 'đắk lắk', 'dak lak', 'đắk nông', 'lâm đồng', 'đà lạt', 'thanh hóa', 'nghệ an', 'vinh', 'hà tĩnh']
  const southProvinces = ['hồ chí minh', 'ho chi minh', 'hcm', 'sài gòn', 'bình dương', 'đồng nai', 'bà rịa', 'vũng tàu', 'tây ninh', 'bình phước', 'long an', 'tiền giang', 'bến tre', 'trà vinh', 'vĩnh long', 'đồng tháp', 'an giang', 'kiên giang', 'hậu giang', 'sóc trăng', 'bạc liêu', 'cà mau', 'cần thơ']

  if (northProvinces.some((p) => prov.includes(p))) return 'north'
  if (centralProvinces.some((p) => prov.includes(p))) return 'central'
  if (southProvinces.some((p) => prov.includes(p))) return 'south'

  return 'south'
}

// Bảng màu công nghệ cao cho từng môn
const SPORT_COLORS = {
  'Bóng đá': '#c1ff2e',
  'Cầu lông': '#38bdf8',
  'Pickleball': '#f59e0b',
  'Tennis': '#ec4899',
  'Bóng rổ': '#a855f7',
  'Bóng chuyền': '#10b981',
  'Bóng bàn': '#f43f5e',
  'Bơi lội': '#06b6d4',
  'Billiards / Bida': '#6366f1',
  'Gym / Thể hình': '#84cc16',
  'Yoga / Pilates': '#d946ef',
}

const FALLBACK_PALETTE = ['#c1ff2e', '#38bdf8', '#f59e0b', '#ec4899', '#a855f7', '#10b981', '#f43f5e', '#06b6d4', '#6366f1', '#84cc16', '#d946ef']

function normalizeSportName(raw) {
  const s = String(raw || '').trim()
  const lower = s.toLowerCase()
  if (lower.includes('bóng đá') || lower.includes('football') || lower.includes('futsal')) return 'Bóng đá'
  if (lower.includes('cầu lông') || lower.includes('badminton')) return 'Cầu lông'
  if (lower.includes('pickleball')) return 'Pickleball'
  if (lower.includes('tennis') || lower.includes('quần vợt')) return 'Tennis'
  if (lower.includes('bóng rổ') || lower.includes('basketball')) return 'Bóng rổ'
  if (lower.includes('bóng chuyền') || lower.includes('volleyball')) return 'Bóng chuyền'
  if (lower.includes('bóng bàn') || lower.includes('table tennis') || lower.includes('ping pong')) return 'Bóng bàn'
  if (lower.includes('bơi') || lower.includes('swimming') || lower.includes('hồ bơi')) return 'Bơi lội'
  if (lower.includes('bida') || lower.includes('billiard') || lower.includes('bi-a')) return 'Billiards / Bida'
  if (lower.includes('gym') || lower.includes('fitness') || lower.includes('thể hình')) return 'Gym / Thể hình'
  if (lower.includes('yoga') || lower.includes('pilates')) return 'Yoga / Pilates'
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Thể thao khác'
}

// 1. Phân bổ môn thể thao theo Miền (Liệt kê tất cả các môn riêng lẻ)
const filteredDistribution = computed(() => {
  const venues = props.dashboard.venuesSummary || []
  const region = selectedRegion.value

  const filteredVenues = region === 'all'
    ? venues
    : venues.filter((v) => getVenueRegion(v) === region)

  const sportMap = {}

  filteredVenues.forEach((v) => {
    const sports = Array.isArray(v.sports) && v.sports.length ? v.sports : ['Bóng đá']
    sports.forEach((sport) => {
      const name = normalizeSportName(sport)
      sportMap[name] = (sportMap[name] || 0) + 1
    })
  })

  // Nếu chưa có dữ liệu từ venuesSummary thì dùng dashboard.distribution fallback
  if (Object.keys(sportMap).length === 0 && props.dashboard.distribution?.length) {
    return {
      totalVenuesCount: filteredVenues.length || props.dashboard.stats?.totalVenues || 0,
      list: props.dashboard.distribution,
    }
  }

  const totalSportsCount = Object.values(sportMap).reduce((a, b) => a + b, 0) || 1
  const totalVenuesCount = filteredVenues.length

  const list = Object.entries(sportMap)
    .map(([label, count], idx) => ({
      label,
      count,
      value: Math.round((count / totalSportsCount) * 100) || 0,
      color: SPORT_COLORS[label] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
    }))
    .sort((a, b) => b.count - a.count)

  return {
    totalVenuesCount,
    list,
  }
})

// 2. Tần suất lượt đặt 7 ngày qua theo Miền
const filteredBookingWeek = computed(() => {
  const records = props.dashboard.revenueRecords || []
  const region = selectedRegion.value
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1
  const startThisWeek = new Date(today)
  startThisWeek.setDate(today.getDate() - dayOfWeek)

  const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const weekDays = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(startThisWeek)
    d.setDate(startThisWeek.getDate() + i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

    const count = records.filter((b) => {
      const bDate = new Date(b.createdAt)
      const bKey = `${bDate.getFullYear()}-${String(bDate.getMonth() + 1).padStart(2, '0')}-${String(bDate.getDate()).padStart(2, '0')}`
      const matchDay = bKey === key
      const matchRegion = region === 'all' || getVenueRegion(b.venue_id) === region
      return matchDay && matchRegion
    }).length

    weekDays.push({
      label: labels[i],
      dateLabel: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
      count,
    })
  }

  const maxCount = Math.max(...weekDays.map((d) => d.count), 1)
  const totalWeekBookings = weekDays.reduce((sum, d) => sum + d.count, 0)
  const peakDay = weekDays.reduce((peak, day) => (day.count > (peak?.count || 0) ? day : peak), weekDays[0])

  return {
    weekDays,
    maxCount,
    totalWeekBookings,
    peakDay,
  }
})
</script>

<template>
  <div class="overview-container">
    <!-- 4 High Authority KPI Cards -->
    <div class="stats-grid">
      <div v-for="item in stats" :key="item.label" class="stat-card">
        <div class="stat-header">
          <span class="stat-title">{{ item.label }}</span>
          <span v-if="item.change" class="trend-badge" :class="item.trend">
            <font-awesome-icon :icon="item.trend === 'up' ? 'arrow-trend-up' : 'arrow-trend-down'" />
            <span>{{ item.change }}</span>
          </span>
        </div>
        <div class="stat-value">{{ item.value }}</div>
        <div v-if="item.subLabel" class="stat-sub">{{ item.subLabel }}</div>
      </div>
    </div>

    <!-- Interactive Line Chart (Week/Month/Quarter/Year comparison) -->
    <AdminRevenueLineChart
      :revenue-records="dashboard.revenueRecords || []"
      :currency="currency"
      :theme="theme"
    />

    <!-- Regional Filter Toolbar for Sports & Weekday Analytics -->
    <div class="region-filter-banner">
      <div class="region-filter-header">
        <div class="region-title-group">
          <font-awesome-icon icon="compass" class="region-icon-accent" />
          <div>
            <h3>PHÂN TÍCH THEO MIỀN BẮC - TRUNG - NAM</h3>
            <p>Lọc cơ cấu môn thể thao & tần suất đơn đặt sân theo từng khu vực địa lý</p>
          </div>
        </div>

        <div class="region-buttons-group">
          <button
            v-for="r in regionOptions"
            :key="r.id"
            type="button"
            class="region-btn"
            :class="{ active: selectedRegion === r.id }"
            @click="selectedRegion = r.id"
          >
            <span>{{ r.label }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Sport Distribution & Peak Times Grid -->
    <div class="analytics-double-grid">
      <!-- Sport Distribution Panel (Liệt kê tất cả các môn riêng lẻ) -->
      <div class="panel">
        <div class="panel-header">
          <div>
            <span class="panel-kicker">CƠ CẤU TOÀN DIỆN CÁC MÔN THỂ THAO</span>
            <h2>
              Phân bổ Môn: {{ regionOptions.find(r => r.id === selectedRegion)?.label }} ({{ filteredDistribution.list.length }} môn)
            </h2>
          </div>
          <span class="meta-count-badge">
            {{ filteredDistribution.totalVenuesCount }} cơ sở sân
          </span>
        </div>

        <div class="distribution-list">
          <div
            v-for="sport in filteredDistribution.list"
            :key="sport.label"
            class="distribution-item"
          >
            <div class="distribution-info">
              <span class="sport-name">
                <span class="sport-dot" :style="{ background: sport.color || '#c1ff2e' }"></span>
                {{ sport.label }}
              </span>
              <span class="sport-count">{{ sport.count }} sân ({{ sport.value }}%)</span>
            </div>
            <div class="distribution-progress-track">
              <div
                class="distribution-progress-fill"
                :style="{ width: `${sport.value}%`, backgroundColor: sport.color || '#c1ff2e' }"
              ></div>
            </div>
          </div>
          <div v-if="filteredDistribution.list.length === 0" class="empty-state">
            Chưa có cơ sở sân nào tại khu vực này.
          </div>
        </div>
      </div>

      <!-- Booking Frequency Weekday Panel -->
      <div class="panel">
        <div class="panel-header">
          <div>
            <span class="panel-kicker">TẦN SUẤT 7 NGÀY QUA</span>
            <h2>
              Đơn đặt tuần: {{ regionOptions.find(r => r.id === selectedRegion)?.label }}
            </h2>
          </div>
          <span class="peak-day-badge">
            {{ filteredBookingWeek.totalWeekBookings }} đơn | Cao điểm: {{ filteredBookingWeek.peakDay.label }} ({{ filteredBookingWeek.peakDay.count }} đơn)
          </span>
        </div>

        <div class="weekday-chart">
          <div
            v-for="day in filteredBookingWeek.weekDays"
            :key="day.label"
            class="weekday-col"
          >
            <span class="weekday-count">{{ day.count }}</span>
            <div class="weekday-bar-track">
              <div
                class="weekday-bar-fill"
                :style="{ height: `${Math.max(8, (day.count / filteredBookingWeek.maxCount) * 100)}%` }"
              ></div>
            </div>
            <small class="weekday-label">{{ day.label }}</small>
          </div>
        </div>
      </div>
    </div>

    <!-- Bottom Highlights Grid -->
    <div class="bottom-grid">
      <!-- Recent Activities -->
      <div class="panel">
        <div class="panel-header">
          <div>
            <span class="panel-kicker">DÒNG SỰ KIỆN HỆ THỐNG</span>
            <h2>Hoạt động Gần đây</h2>
          </div>
        </div>
        <div class="activity-list">
          <div
            v-for="(act, idx) in dashboard.recentActivities"
            :key="idx"
            class="activity-item"
          >
            <div class="activity-icon" :class="act.type">
              <font-awesome-icon :icon="act.type === 'user' ? 'user-plus' : act.type === 'success' ? 'check' : act.type === 'payment' ? 'receipt' : 'circle-exclamation'" />
            </div>
            <div class="activity-copy">
              <div class="activity-title">{{ act.title }}</div>
              <div class="activity-detail">{{ act.detail }}</div>
            </div>
            <span class="activity-time">{{ act.time }}</span>
          </div>
        </div>
      </div>

      <!-- Right Column: Top Venues & New Users -->
      <div class="right-column">
        <!-- Top Venues -->
        <div class="panel">
          <div class="panel-header">
            <div>
              <span class="panel-kicker">BẢNG XẾP HẠNG</span>
              <h2>Top Sân Doanh thu Cao nhất</h2>
            </div>
          </div>
          <ul class="venue-ranking-list">
            <li
              v-for="(venue, index) in dashboard.topVenues"
              :key="venue._id"
              class="venue-rank-item cursor-pointer"
              @click="emit('openDetail', 'venue', venue)"
            >
              <span class="venue-rank-number">#{{ index + 1 }}</span>
              <div class="venue-rank-image">
                <img
                  v-if="venue.image"
                  :src="venue.image"
                  :alt="venue.name"
                />
                <font-awesome-icon v-else icon="futbol" class="fallback-ico" />
              </div>
              <div class="venue-rank-meta">
                <strong>{{ venue.name }}</strong>
                <small>{{ venue.bookings || 0 }} lượt đặt thành công</small>
              </div>
              <div class="venue-rank-revenue">
                {{ currency.format(Number(venue.revenue || 0)) }}
              </div>
            </li>
            <li v-if="!dashboard.topVenues?.length" class="empty-state">
              Chưa có dữ liệu đặt sân.
            </li>
          </ul>
        </div>

        <!-- New Users -->
        <div class="panel">
          <div class="panel-header">
            <div>
              <span class="panel-kicker">THÀNH VIÊN MỚI</span>
              <h2>Người dùng Mới Đăng ký</h2>
            </div>
          </div>
          <ul class="user-list">
            <li
              v-for="user in dashboard.newUsers"
              :key="user._id"
              class="user-item cursor-pointer"
              @click="emit('openDetail', 'user', user)"
            >
              <div class="user-avatar">
                <img
                  v-if="user.avatar"
                  :src="user.avatar"
                  :alt="user.name"
                />
                <font-awesome-icon v-else icon="circle-user" class="fallback-ico" />
              </div>
              <div class="user-meta">
                <strong>{{ user.name }}</strong>
                <small>{{ user.email }}</small>
              </div>
              <span class="role-badge">{{ user.role }}</span>
            </li>
            <li v-if="!dashboard.newUsers?.length" class="empty-state">
              Chưa có người dùng mới.
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>
