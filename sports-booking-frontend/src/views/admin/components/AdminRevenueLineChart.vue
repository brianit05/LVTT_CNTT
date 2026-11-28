<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  revenueRecords: {
    type: Array,
    default: () => [],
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

// Chế độ phân tích: 'month' (theo ngày trong tháng), 'year' (theo tháng trong năm), 'week' (theo ngày trong tuần), 'quarter' (theo tháng trong quý)
const timeframe = ref('month')
const isCompareMode = ref(false)
const hoveredIndex = ref(null)

const COMMISSION = 0.05

const COLOR_PALETTE = [
  { stroke: '#c1ff2e', bg: 'rgba(193, 255, 46, 0.15)', name: 'Neon Lime' },
  { stroke: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)', name: 'Electric Cyan' },
  { stroke: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)', name: 'Amber Gold' },
  { stroke: '#ec4899', bg: 'rgba(236, 72, 153, 0.15)', name: 'Hot Pink' },
  { stroke: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)', name: 'Purple' },
]

const now = new Date()
const currentYear = now.getFullYear()
const currentMonth = now.getMonth() + 1 // 1-12

// Danh sách các lựa chọn có sẵn cho từng loại timeframe
const availablePeriods = computed(() => {
  if (timeframe.value === 'week') {
    return [
      { id: 'w0', label: 'Tuần này', offset: 0 },
      { id: 'w-1', label: 'Tuần trước', offset: -1 },
      { id: 'w-2', label: 'Cách 2 tuần trước', offset: -2 },
      { id: 'w-3', label: 'Cách 3 tuần trước', offset: -3 },
      { id: 'w-4', label: 'Cách 4 tuần trước', offset: -4 },
    ]
  }

  if (timeframe.value === 'month') {
    const list = []
    // 12 tháng gần nhất
    for (let i = 0; i < 18; i++) {
      const d = new Date(currentYear, currentMonth - 1 - i, 1)
      const y = d.getFullYear()
      const m = d.getMonth() + 1
      list.push({
        id: `m_${y}_${m}`,
        label: `Tháng ${m}/${y}`,
        year: y,
        month: m,
      })
    }
    return list
  }

  if (timeframe.value === 'quarter') {
    const list = []
    const currentQ = Math.floor((currentMonth - 1) / 3) + 1
    for (let i = 0; i < 8; i++) {
      let q = currentQ - i
      let y = currentYear
      while (q <= 0) {
        q += 4
        y -= 1
      }
      list.push({
        id: `q_${y}_${q}`,
        label: `Quý ${q}/${y}`,
        year: y,
        quarter: q,
      })
    }
    return list
  }

  // year
  return [
    { id: `y_${currentYear}`, label: `Năm ${currentYear}`, year: currentYear },
    { id: `y_${currentYear - 1}`, label: `Năm ${currentYear - 1}`, year: currentYear - 1 },
    { id: `y_${currentYear - 2}`, label: `Năm ${currentYear - 2}`, year: currentYear - 2 },
    { id: `y_${currentYear - 3}`, label: `Năm ${currentYear - 3}`, year: currentYear - 3 },
  ]
})

// Danh sách các kỳ được chọn
const selectedPeriodIds = ref([])

function resetSelectedPeriods() {
  const avail = availablePeriods.value
  if (!avail.length) return
  if (!isCompareMode.value) {
    // Chỉ chọn 1 kỳ đầu tiên
    selectedPeriodIds.value = [avail[0].id]
  } else {
    // Mặc định chọn 2 kỳ đầu tiên để so sánh
    selectedPeriodIds.value = avail.slice(0, 2).map((p) => p.id)
  }
}

// Watch khi đổi timeframe
watch(timeframe, () => {
  resetSelectedPeriods()
  hoveredIndex.value = null
}, { immediate: true })

// Watch khi bật/tắt compare mode
watch(isCompareMode, (newVal) => {
  const avail = availablePeriods.value
  if (!newVal) {
    selectedPeriodIds.value = [selectedPeriodIds.value[0] || avail[0].id]
  } else {
    if (selectedPeriodIds.value.length < 2 && avail.length >= 2) {
      selectedPeriodIds.value = [avail[0].id, avail[1].id]
    }
  }
})

function addPeriod() {
  const avail = availablePeriods.value
  const unselected = avail.find((p) => !selectedPeriodIds.value.includes(p.id))
  if (unselected && selectedPeriodIds.value.length < COLOR_PALETTE.length) {
    selectedPeriodIds.value.push(unselected.id)
  }
}

function removePeriod(index) {
  if (selectedPeriodIds.value.length <= 1) return
  selectedPeriodIds.value.splice(index, 1)
}

function updatePeriod(index, newId) {
  selectedPeriodIds.value[index] = newId
}

// Xử lý dữ liệu từng kỳ
const getDayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const chartDataset = computed(() => {
  const records = props.revenueRecords || []
  const tf = timeframe.value

  // Trục X
  let xLabels = []
  if (tf === 'week') {
    xLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật']
  } else if (tf === 'month') {
    // 31 ngày
    xLabels = Array.from({ length: 31 }, (_, i) => `N${i + 1}`)
  } else if (tf === 'quarter') {
    xLabels = ['Tháng thứ 1', 'Tháng thứ 2', 'Tháng thứ 3']
  } else {
    // year: 12 tháng
    xLabels = Array.from({ length: 12 }, (_, i) => `T${i + 1}`)
  }

  // Dữ liệu cho từng kỳ được chọn
  const series = selectedPeriodIds.value.map((pid, idx) => {
    const periodObj = availablePeriods.value.find((p) => p.id === pid) || { id: pid, label: 'Kỳ' }
    const color = COLOR_PALETTE[idx % COLOR_PALETTE.length]
    const dataPoints = []

    if (tf === 'week') {
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const dayOfWeek = today.getDay() === 0 ? 6 : today.getDay() - 1
      const startThisWeek = new Date(today)
      startThisWeek.setDate(today.getDate() - dayOfWeek + (periodObj.offset || 0) * 7)

      for (let i = 0; i < 7; i++) {
        const d = new Date(startThisWeek)
        d.setDate(startThisWeek.getDate() + i)
        const k = getDayKey(d)
        const val = records
          .filter((b) => getDayKey(new Date(b.createdAt)) === k)
          .reduce((sum, b) => sum + Number(b.total_price || 0) * COMMISSION, 0)

        dataPoints.push({
          label: xLabels[i],
          subLabel: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
          value: Math.round(val),
        })
      }
    } else if (tf === 'month') {
      const y = periodObj.year || currentYear
      const m = periodObj.month || currentMonth
      for (let day = 1; day <= 31; day++) {
        const d = new Date(y, m - 1, day)
        // Kiểm tra xem ngày có hợp lệ trong tháng không
        if (d.getMonth() + 1 !== m) {
          dataPoints.push({ label: `N${day}`, subLabel: '', value: 0, disabled: true })
          continue
        }
        const k = getDayKey(d)
        const val = records
          .filter((b) => getDayKey(new Date(b.createdAt)) === k)
          .reduce((sum, b) => sum + Number(b.total_price || 0) * COMMISSION, 0)

        dataPoints.push({
          label: `N${day}`,
          subLabel: `${day}/${m}`,
          value: Math.round(val),
        })
      }
    } else if (tf === 'quarter') {
      const y = periodObj.year || currentYear
      const q = periodObj.quarter || 1
      const months = [(q - 1) * 3, (q - 1) * 3 + 1, (q - 1) * 3 + 2]
      months.forEach((mIdx, i) => {
        const val = records
          .filter((b) => {
            const d = new Date(b.createdAt)
            return d.getFullYear() === y && d.getMonth() === mIdx
          })
          .reduce((sum, b) => sum + Number(b.total_price || 0) * COMMISSION, 0)

        dataPoints.push({
          label: `Tháng ${mIdx + 1}`,
          subLabel: `Tháng ${mIdx + 1}/${y}`,
          value: Math.round(val),
        })
      })
    } else {
      // year
      const y = periodObj.year || currentYear
      for (let m = 0; m < 12; m++) {
        const val = records
          .filter((b) => {
            const d = new Date(b.createdAt)
            return d.getFullYear() === y && d.getMonth() === m
          })
          .reduce((sum, b) => sum + Number(b.total_price || 0) * COMMISSION, 0)

        dataPoints.push({
          label: `T${m + 1}`,
          subLabel: `Tháng ${m + 1}/${y}`,
          value: Math.round(val),
        })
      }
    }

    const totalRevenue = dataPoints.reduce((sum, pt) => sum + (pt.value || 0), 0)
    const peakValue = Math.max(...dataPoints.map((pt) => pt.value || 0), 0)

    return {
      id: pid,
      label: periodObj.label,
      color: color.stroke,
      bgColor: color.bg,
      dataPoints,
      totalRevenue,
      peakValue,
    }
  })

  return {
    xLabels,
    series,
  }
})

// Tính toán SVG Coordinates
const svgWidth = 860
const svgHeight = 270
const padding = { top: 30, right: 30, bottom: 40, left: 30 }

const maxValue = computed(() => {
  const allValues = chartDataset.value.series.flatMap((s) => s.dataPoints.map((p) => p.value || 0))
  return Math.max(...allValues, 1000)
})

const seriesWithPoints = computed(() => {
  const dataset = chartDataset.value
  const dataLen = dataset.xLabels.length
  const stepX = (svgWidth - padding.left - padding.right) / Math.max(dataLen - 1, 1)
  const chartH = svgHeight - padding.top - padding.bottom

  return dataset.series.map((s) => {
    const points = s.dataPoints.map((item, idx) => {
      const x = padding.left + idx * stepX
      const y = padding.top + chartH - ((item.value || 0) / maxValue.value) * chartH
      return { x, y, ...item }
    })

    const path = generateSmoothPath(points)
    const areaPath = points.length
      ? `${path} L ${points[points.length - 1].x} ${svgHeight - padding.bottom} L ${points[0].x} ${svgHeight - padding.bottom} Z`
      : ''

    return {
      ...s,
      points,
      path,
      areaPath,
    }
  })
})

function generateSmoothPath(points) {
  if (!points || points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`

  let path = `M ${points[0].x} ${points[0].y}`
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i]
    const p1 = points[i + 1]
    const cpX1 = p0.x + (p1.x - p0.x) / 2
    const cpX2 = cpX1
    path += ` C ${cpX1} ${p0.y}, ${cpX2} ${p1.y}, ${p1.x} ${p1.y}`
  }
  return path
}
</script>

<template>
  <div class="line-chart-card panel">
    <!-- Panel Header: Timeframe Switcher & Compare Mode Toggle -->
    <div class="panel-header">
      <div>
        <span class="panel-kicker">PHÂN TÍCH DOANH THU HOA HỒNG (5%)</span>
        <h2>
          {{ isCompareMode ? `So sánh Doanh thu (${seriesWithPoints.length} kỳ đã chọn)` : `Biểu đồ Doanh thu: ${seriesWithPoints[0]?.label || ''}` }}
        </h2>
      </div>

      <!-- Controls: Timeframe selector & Compare toggle -->
      <div class="chart-controls-wrap">
        <!-- Timeframe Scope (Week / Month / Quarter / Year) -->
        <div class="timeframe-pills">
          <button
            type="button"
            class="tf-pill"
            :class="{ active: timeframe === 'week' }"
            @click="timeframe = 'week'"
          >
            Theo Tuần
          </button>
          <button
            type="button"
            class="tf-pill"
            :class="{ active: timeframe === 'month' }"
            @click="timeframe = 'month'"
          >
            Theo Tháng
          </button>
          <button
            type="button"
            class="tf-pill"
            :class="{ active: timeframe === 'quarter' }"
            @click="timeframe = 'quarter'"
          >
            Theo Quý
          </button>
          <button
            type="button"
            class="tf-pill"
            :class="{ active: timeframe === 'year' }"
            @click="timeframe = 'year'"
          >
            Theo Năm
          </button>
        </div>

        <!-- Compare Toggle Switch -->
        <button
          type="button"
          class="compare-toggle-btn"
          :class="{ active: isCompareMode }"
          @click="isCompareMode = !isCompareMode"
        >
          <font-awesome-icon icon="sliders" />
          <span>{{ isCompareMode ? 'Đang so sánh' : 'Bật so sánh' }}</span>
        </button>
      </div>
    </div>

    <!-- Period Selection Toolbar -->
    <div class="period-selection-bar">
      <div class="period-chips-list">
        <div
          v-for="(s, idx) in seriesWithPoints"
          :key="`chip-${idx}`"
          class="period-chip"
          :style="{ borderColor: s.color, background: s.bgColor }"
        >
          <span class="chip-dot" :style="{ background: s.color }"></span>
          
          <!-- Dropdown to freely select any period -->
          <select
            class="period-select"
            :value="selectedPeriodIds[idx]"
            @change="updatePeriod(idx, $event.target.value)"
          >
            <option
              v-for="avail in availablePeriods"
              :key="avail.id"
              :value="avail.id"
            >
              {{ avail.label }}
            </option>
          </select>

          <strong class="chip-revenue" :style="{ color: s.color }">
            {{ currency.format(s.totalRevenue) }}
          </strong>

          <!-- Remove Period Button (only when in compare mode with > 1 periods) -->
          <button
            v-if="isCompareMode && selectedPeriodIds.length > 1"
            type="button"
            class="remove-period-btn"
            title="Bỏ kỳ này"
            @click="removePeriod(idx)"
          >
            <font-awesome-icon icon="xmark" />
          </button>
        </div>

        <!-- Add Period Button (When in compare mode) -->
        <button
          v-if="isCompareMode && selectedPeriodIds.length < 5"
          type="button"
          class="add-period-btn"
          @click="addPeriod"
        >
          <font-awesome-icon icon="plus" />
          <span>Thêm kỳ so sánh</span>
        </button>
      </div>
    </div>

    <!-- SVG Interactive Line Chart -->
    <div class="svg-chart-wrapper">
      <svg
        :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
        class="revenue-svg-chart"
      >
        <defs>
          <linearGradient
            v-for="(s, idx) in seriesWithPoints"
            :id="`glow-${idx}`"
            :key="`grad-${idx}`"
            x1="0"
            y1="0"
            x2="0"
            y2="1"
          >
            <stop offset="0%" :stop-color="s.color" stop-opacity="0.28" />
            <stop offset="100%" :stop-color="s.color" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        <!-- Horizontal Guide Grid Lines -->
        <g class="grid-lines">
          <line
            v-for="i in 4"
            :key="i"
            :x1="padding.left"
            :y1="padding.top + ((svgHeight - padding.top - padding.bottom) / 4) * (i - 1)"
            :x2="svgWidth - padding.right"
            :y2="padding.top + ((svgHeight - padding.top - padding.bottom) / 4) * (i - 1)"
            class="guide-line"
          />
        </g>

        <!-- Single Period Area Glow (Only render area fill when viewing 1 period) -->
        <path
          v-if="!isCompareMode && seriesWithPoints[0]"
          :d="seriesWithPoints[0].areaPath"
          fill="url(#glow-0)"
        />

        <!-- Multi-period or Single Lines -->
        <path
          v-for="(s, idx) in seriesWithPoints"
          :key="`line-${idx}`"
          :d="s.path"
          class="custom-line-path"
          :style="{
            stroke: s.color,
            strokeWidth: !isCompareMode ? '3.5px' : '2.5px',
            filter: `drop-shadow(0 2px 6px ${s.color}66)`,
          }"
        />

        <!-- Hover Guideline -->
        <line
          v-if="hoveredIndex !== null && seriesWithPoints[0]?.points[hoveredIndex]"
          :x1="seriesWithPoints[0].points[hoveredIndex].x"
          :y1="padding.top"
          :x2="seriesWithPoints[0].points[hoveredIndex].x"
          :y2="svgHeight - padding.bottom"
          class="hover-crosshair"
        />

        <!-- Data Dots for All Series -->
        <g v-for="(s, sIdx) in seriesWithPoints" :key="`dots-${sIdx}`">
          <circle
            v-for="(p, pIdx) in s.points"
            :key="`dot-${sIdx}-${pIdx}`"
            :cx="p.x"
            :cy="p.y"
            :r="hoveredIndex === pIdx ? 6 : 3.5"
            :fill="theme === 'light' ? '#ffffff' : '#0d1114'"
            :stroke="s.color"
            :stroke-width="hoveredIndex === pIdx ? 3 : 2"
            class="data-dot"
          />
        </g>

        <!-- Transparent Hover Triggers -->
        <rect
          v-for="(_, idx) in chartDataset.xLabels"
          :key="`trigger-${idx}`"
          :x="padding.left + idx * ((svgWidth - padding.left - padding.right) / Math.max(chartDataset.xLabels.length - 1, 1)) - (svgWidth / (chartDataset.xLabels.length * 2))"
          :y="padding.top"
          :width="svgWidth / chartDataset.xLabels.length"
          :height="svgHeight - padding.top - padding.bottom"
          class="hover-trigger-rect"
          @mouseenter="hoveredIndex = idx"
          @mouseleave="hoveredIndex = null"
        />

        <!-- X-Axis Labels -->
        <g class="x-labels">
          <text
            v-for="(lbl, idx) in chartDataset.xLabels"
            :key="`lbl-${idx}`"
            :x="padding.left + idx * ((svgWidth - padding.left - padding.right) / Math.max(chartDataset.xLabels.length - 1, 1))"
            :y="svgHeight - 12"
            text-anchor="middle"
            class="axis-label"
            :class="{ 'active-label': hoveredIndex === idx }"
            :style="{ display: timeframe === 'month' && idx % 3 !== 0 && idx !== chartDataset.xLabels.length - 1 ? 'none' : 'block' }"
          >
            {{ lbl }}
          </text>
        </g>
      </svg>

      <!-- Multi-Series Tooltip -->
      <div
        v-if="hoveredIndex !== null && seriesWithPoints[0]?.points[hoveredIndex]"
        class="chart-tooltip"
        :style="{
          left: `${(seriesWithPoints[0].points[hoveredIndex].x / svgWidth) * 100}%`,
          top: '20px',
        }"
      >
        <div class="tooltip-header">
          <strong>{{ seriesWithPoints[0].points[hoveredIndex].label }}</strong>
          <span v-if="seriesWithPoints[0].points[hoveredIndex].subLabel" class="tooltip-date">
            ({{ seriesWithPoints[0].points[hoveredIndex].subLabel }})
          </span>
        </div>
        <div class="tooltip-rows">
          <div
            v-for="s in seriesWithPoints"
            :key="`tt-${s.id}`"
            class="tooltip-row"
          >
            <span class="tooltip-legend-tag">
              <i :style="{ background: s.color }"></i>
              {{ s.label }}:
            </span>
            <strong :style="{ color: s.color }">
              {{ currency.format(s.points[hoveredIndex]?.value || 0) }}
            </strong>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
