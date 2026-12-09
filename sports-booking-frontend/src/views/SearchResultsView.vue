<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'
import { calculateHaversineDistanceKm, requestBrowserGeolocation } from '../utils/geo'
import { buildCleanSearchQuery, parseCleanSearchQuery } from '../utils/urlParams'
import GlassTiltVenueCard from '../components/common/GlassTiltVenueCard.vue'

const route = useRoute()
const router = useRouter()
const toastStore = useToastStore()

// =========================================================
// STATE
// =========================================================
const venues = ref([])
const loading = ref(true)
const errorMsg = ref('')
const viewMode = ref('grid') // 'grid' | 'list' (used when a single sport is selected)
const sortBy = ref('recommended') // 'recommended' | 'distance' | 'rating' | 'price-asc' | 'price-desc'
const userCoords = ref(null) // { lat, lng }
const locatingGps = ref(false)
const maxDistanceKm = ref(0) // 0 = mọi khoảng cách, 5, 10, 25

const activeDropdown = ref(null) // 'sport' | 'region' | 'province' | null
const provinceSearch = ref('')
const provinceInputRef = ref(null)

const initialParsedQuery = parseCleanSearchQuery(route.query)
const filters = reactive({
  keyword: initialParsedQuery.keyword,
  area: initialParsedQuery.area,
  sport: initialParsedQuery.sport,
  region: initialParsedQuery.region,
  province: initialParsedQuery.province,
  priceRange: initialParsedQuery.priceRange,
  onlyDeals: initialParsedQuery.onlyDeals,
  highRatingOnly: initialParsedQuery.highRatingOnly,
})

// Slide index tracker for each sport category in slideshow mode
const sportSlideIndices = reactive({})

// =========================================================
// CONSTANTS & METADATA
// =========================================================
const sportsList = [
  { value: '', label: 'Tất cả môn', icon: 'fa-trophy' },
  { value: 'Bóng đá', label: 'Bóng đá', icon: 'fa-futbol', aliases: ['bóng đá', 'bong da', 'football', 'soccer', 'sân 5', 'sân 7', 'sân 11'] },
  { value: 'Cầu lông', label: 'Cầu lông', icon: 'fa-table-tennis-paddle-ball', aliases: ['cầu lông', 'cau long', 'badminton'] },
  { value: 'Tennis', label: 'Tennis', icon: 'fa-table-tennis-paddle-ball', aliases: ['tennis', 'quần vợt', 'quan vot'] },
  { value: 'Pickleball', label: 'Pickleball', icon: 'fa-table-tennis-paddle-ball', aliases: ['pickleball'] },
  { value: 'Bóng rổ', label: 'Bóng rổ', icon: 'fa-basketball', aliases: ['bóng rổ', 'bong ro', 'basketball'] },
  { value: 'Bóng chuyền', label: 'Bóng chuyền', icon: 'fa-volleyball', aliases: ['bóng chuyền', 'bong chuyen', 'volleyball'] },
]

const priceRanges = [
  { value: '', label: 'Mọi mức giá' },
  { value: '0-100', label: 'Dưới 100k' },
  { value: '100-200', label: '100k - 200k' },
  { value: '200-350', label: '200k - 350k' },
  { value: '350+', label: 'Trên 350k' },
]

const regions = ['Tất cả', 'Miền Bắc', 'Miền Trung', 'Miền Nam']

// Danh mục 34 đơn vị hành chính cấp tỉnh/thành phố sau sáp nhập
const regionToProvinces = {
  'Miền Bắc': [
    'Hà Nội', 'Hải Phòng', 'Quảng Ninh', 'Bắc Ninh', 'Hưng Yên',
    'Phú Thọ', 'Ninh Bình', 'Thái Nguyên', 'Tuyên Quang', 'Lào Cai',
    'Lạng Sơn', 'Cao Bằng', 'Điện Biên', 'Lai Châu', 'Sơn La'
  ],
  'Miền Trung': [
    'Thanh Hóa', 'Nghệ An', 'Hà Tĩnh', 'Quảng Bình', 'Huế',
    'Đà Nẵng', 'Quảng Ngãi', 'Bình Định', 'Khánh Hòa', 'Lâm Đồng', 'Gia Lai'
  ],
  'Miền Nam': [
    'Hồ Chí Minh', 'Cần Thơ', 'Bình Dương', 'Long An', 'Bến Tre', 'Đồng Tháp', 'Kiên Giang'
  ]
}

// Bảng ánh xạ các tỉnh thành sáp nhập để hỗ trợ tìm kiếm cả tên mới và tên cũ
const provinceMergersMap = {
  'Hải Phòng': ['Hải Phòng', 'Hải Dương'],
  'Bắc Ninh': ['Bắc Ninh', 'Bắc Giang'],
  'Hưng Yên': ['Hưng Yên', 'Thái Bình'],
  'Phú Thọ': ['Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình'],
  'Ninh Bình': ['Ninh Bình', 'Nam Định', 'Hà Nam'],
  'Thái Nguyên': ['Thái Nguyên', 'Bắc Kạn'],
  'Tuyên Quang': ['Tuyên Quang', 'Hà Giang'],
  'Lào Cai': ['Lào Cai', 'Yên Bái'],
  'Quảng Bình': ['Quảng Bình', 'Quảng Trị'],
  'Huế': ['Huế', 'Thừa Thiên Huế'],
  'Đà Nẵng': ['Đà Nẵng', 'Quảng Nam'],
  'Quảng Ngãi': ['Quảng Ngãi', 'Kon Tum'],
  'Bình Định': ['Bình Định', 'Phú Yên'],
  'Khánh Hòa': ['Khánh Hòa', 'Ninh Thuận'],
  'Lâm Đồng': ['Lâm Đồng', 'Bình Thuận', 'Đắk Nông'],
  'Gia Lai': ['Gia Lai', 'Đắk Lắk'],
  'Hồ Chí Minh': ['Hồ Chí Minh', 'TP. Hồ Chí Minh', 'TP.HCM', 'Tây Ninh', 'Bình Phước'],
  'Cần Thơ': ['Cần Thơ', 'Hậu Giang', 'Sóc Trăng'],
  'Bình Dương': ['Bình Dương', 'Đồng Nai', 'Bà Rịa - Vũng Tàu'],
  'Long An': ['Long An', 'Tiền Giang'],
  'Bến Tre': ['Bến Tre', 'Trà Vinh', 'Vĩnh Long'],
  'Đồng Tháp': ['Đồng Tháp', 'An Giang'],
  'Kiên Giang': ['Kiên Giang', 'Bạc Liêu', 'Cà Mau'],
}

const defaultThumb = 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1000&q=80'

// =========================================================
// TEXT NORMALIZATION & DROPDOWN HELPERS
// =========================================================
function normalize(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

// =========================================================
// COMPUTED & HELPERS
// =========================================================
function provinceOptions() {
  if (!filters.region || filters.region === 'Tất cả') {
    return ['Tất cả', ...new Set([].concat(...Object.values(regionToProvinces)))]
  }
  return ['Tất cả', ...regionToProvinces[filters.region]]
}

const filteredProvinces = computed(() => {
  const list = provinceOptions()
  if (!provinceSearch.value.trim()) return list
  const q = normalize(provinceSearch.value)
  return list.filter((p) => {
    if (p === 'Tất cả') return false
    const pNorm = normalize(p)
    const aliases = (provinceMergersMap[p] || [p]).map(normalize)
    return pNorm.includes(q) || aliases.some((a) => a.includes(q))
  })
})

const selectedSportLabel = computed(() => {
  const item = sportsList.find((s) => s.value === filters.sport)
  return item?.label || 'Tất cả môn'
})

const selectedSportIcon = computed(() => {
  const item = sportsList.find((s) => s.value === filters.sport)
  return item?.icon ? item.icon.replace('fa-', '') : 'trophy'
})

const selectedRegionLabel = computed(() => {
  return filters.region || 'Tất cả'
})

const selectedProvinceLabel = computed(() => {
  return filters.province || 'Tất cả'
})

function venueThumb(venue) {
  return venue?.images?.[0] || defaultThumb
}

function getSportIcon(sportName) {
  const norm = normalize(sportName)
  const item = sportsList.find((s) => s.value && (normalize(s.value) === norm || s.aliases?.some((a) => normalize(a) === norm)))
  return item?.icon || 'fa-trophy'
}

// Check if a specific single sport is chosen by the user
const isSingleSportSelected = computed(() => {
  const s = normalize(filters.sport)
  return !!s && s !== 'tat ca' && s !== 'tat ca mon'
})

// Base venues filtered by Keyword, Region, Province, Price, Deals, Rating, and Sorted
const baseFilteredVenues = computed(() => {
  let list = [...venues.value]

  const kw = normalize(filters.keyword)
  const selectedProvince = normalize(filters.province)
  const selectedRegion = normalize(filters.region)

  // 1. Keyword Filter (Name, Address, Province, Description, Sports)
  if (kw) {
    list = list.filter((v) => {
      const nameNorm = normalize(v.name)
      const addrNorm = normalize(v.detailed_address)
      const provNorm = normalize(v.province)
      const descNorm = normalize(v.description)
      const sportsNorm = (v.sports || []).map(normalize).join(' ')
      return (
        nameNorm.includes(kw) ||
        addrNorm.includes(kw) ||
        provNorm.includes(kw) ||
        descNorm.includes(kw) ||
        sportsNorm.includes(kw)
      )
    })
  }

  // 2. Region Filter
  if (selectedRegion && selectedRegion !== 'tat ca') {
    const rawProvinces = regionToProvinces[filters.region] || []
    const provincesInRegion = rawProvinces
      .flatMap((p) => provinceMergersMap[p] || [p])
      .map(normalize)

    list = list.filter((v) => {
      const reg = normalize(v.region)
      const prov = normalize(v.province)
      const addr = normalize(v.detailed_address)
      return reg === selectedRegion || provincesInRegion.some((p) => prov.includes(p) || p.includes(prov) || addr.includes(p))
    })
  }

  // 3. Province Filter
  if (selectedProvince && selectedProvince !== 'tat ca') {
    const aliases = (provinceMergersMap[filters.province] || [filters.province]).map(normalize)
    list = list.filter((v) => {
      const prov = normalize(v.province)
      const addr = normalize(v.detailed_address)
      return aliases.some((a) => prov.includes(a) || a.includes(prov) || addr.includes(a))
    })
  }

  // 4. Price Range Filter
  if (filters.priceRange) {
    if (filters.priceRange === '0-100') {
      list = list.filter((v) => (v.price_per_hour || 0) <= 100000)
    } else if (filters.priceRange === '100-200') {
      list = list.filter((v) => (v.price_per_hour || 0) > 100000 && (v.price_per_hour || 0) <= 200000)
    } else if (filters.priceRange === '200-350') {
      list = list.filter((v) => (v.price_per_hour || 0) > 200000 && (v.price_per_hour || 0) <= 350000)
    } else if (filters.priceRange === '350+') {
      list = list.filter((v) => (v.price_per_hour || 0) > 350000)
    }
  }

  // 5. Only Deals Filter
  if (filters.onlyDeals) {
    list = list.filter((v) => (v.quick_updates || []).length > 0)
  }

  // 6. High Rating Only Filter (4.0+)
  if (filters.highRatingOnly) {
    list = list.filter((v) => (v.rating || 0) >= 4.0)
  }

  // 6b. Enrich Haversine Distance if user enabled GPS
  if (userCoords.value) {
    list = list.map((v) => {
      const vLat = v.coordinates?.lat ?? v.latitude
      const vLng = v.coordinates?.lng ?? v.longitude
      const dist = calculateHaversineDistanceKm(userCoords.value.lat, userCoords.value.lng, vLat, vLng)
      return { ...v, distanceKm: dist }
    })
    if (maxDistanceKm.value > 0) {
      list = list.filter((v) => typeof v.distanceKm === 'number' && v.distanceKm <= maxDistanceKm.value)
    }
  }

  // 7. Sorting
  if (sortBy.value === 'distance' && userCoords.value) {
    list.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
  } else if (sortBy.value === 'rating') {
    list.sort((a, b) => (b.rating || 0) - (a.rating || 0))
  } else if (sortBy.value === 'price-asc') {
    list.sort((a, b) => (a.price_per_hour || 0) - (b.price_per_hour || 0))
  } else if (sortBy.value === 'price-desc') {
    list.sort((a, b) => (b.price_per_hour || 0) - (a.price_per_hour || 0))
  }

  return list
})

// Specific sport filtered list (when user explicitly filters by 1 sport)
const singleSportFilteredVenues = computed(() => {
  const selectedSport = normalize(filters.sport)
  if (!selectedSport || selectedSport === 'tat ca' || selectedSport === 'tat ca mon') {
    return baseFilteredVenues.value
  }
  const sportObj = sportsList.find((s) => normalize(s.value) === selectedSport)
  const aliases = sportObj?.aliases || [selectedSport]
  return baseFilteredVenues.value.filter((v) => {
    const venueSports = (v.sports || []).map(normalize)
    const venueName = normalize(v.name)
    const venueDesc = normalize(v.description)
    return (
      aliases.some((alias) => venueSports.some((vs) => vs.includes(normalize(alias)))) ||
      aliases.some((alias) => venueName.includes(normalize(alias)) || venueDesc.includes(normalize(alias)))
    )
  })
})

// Group venues by each sport for the Slideshow Sections (chỉ hiển thị các môn thực sự có sân khớp bộ lọc)
const sportSections = computed(() => {
  return sportsList
    .filter((s) => s.value) // Exclude "Tất cả môn"
    .map((sportItem) => {
      const aliases = sportItem.aliases || [sportItem.value]
      const matchingVenues = baseFilteredVenues.value.filter((v) => {
        const venueSports = (v.sports || []).map(normalize)
        const venueName = normalize(v.name)
        const venueDesc = normalize(v.description)
        return (
          aliases.some((alias) => venueSports.some((vs) => vs.includes(normalize(alias)))) ||
          aliases.some((alias) => venueName.includes(normalize(alias)) || venueDesc.includes(normalize(alias)))
        )
      })

      const currentIndex = sportSlideIndices[sportItem.value] || 0
      const totalSlides = Math.ceil(matchingVenues.length / 4) || 1
      const validIndex = Math.min(currentIndex, Math.max(0, totalSlides - 1))
      const pagedVenues = matchingVenues.slice(validIndex * 4, (validIndex + 1) * 4)

      return {
        ...sportItem,
        totalVenues: matchingVenues.length,
        totalSlides,
        currentIndex: validIndex,
        pagedVenues,
      }
    })
    .filter((section) => section.totalVenues > 0)
})

function prevSlide(sportValue) {
  const current = sportSlideIndices[sportValue] || 0
  if (current > 0) {
    sportSlideIndices[sportValue] = current - 1
  }
}

function nextSlide(sportValue, totalSlides) {
  const current = sportSlideIndices[sportValue] || 0
  if (current < totalSlides - 1) {
    sportSlideIndices[sportValue] = current + 1
  }
}

const sportsStats = computed(() => {
  const map = {}
  sportsList.forEach((s) => {
    if (!s.value) return
    const aliases = s.aliases || [s.value]
    map[s.value] = baseFilteredVenues.value.filter((v) => {
      const venueSports = (v.sports || []).map(normalize)
      const venueName = normalize(v.name)
      return aliases.some((alias) => venueSports.some((vs) => vs.includes(normalize(alias))) || venueName.includes(normalize(alias)))
    }).length
  })
  return map
})

const activeFilterCount = computed(() => {
  let count = 0
  if (filters.keyword.trim()) count++
  if (filters.sport && filters.sport !== 'Tất cả') count++
  if (filters.region && filters.region !== 'Tất cả') count++
  if (filters.province && filters.province !== 'Tất cả') count++
  if (filters.priceRange) count++
  if (filters.onlyDeals) count++
  if (filters.highRatingOnly) count++
  return count
})

// =========================================================
// API ACTIONS
// =========================================================
async function fetchVenues() {
  loading.value = true
  errorMsg.value = ''
  try {
    const { data } = await api.get('/venues', {
      params: {
        limit: 200,
      },
    })
    venues.value = data.data.venues || []
  } catch (err) {
    venues.value = []
    errorMsg.value = err.response?.data?.message || 'Không tải được danh sách sân. Vui lòng thử lại.'
  } finally {
    loading.value = false
  }
}

function applyFilters() {
  router.push({
    name: 'search',
    query: buildCleanSearchQuery(filters),
  })
}

function toggleDropdown(name) {
  if (activeDropdown.value === name) {
    activeDropdown.value = null
  } else {
    activeDropdown.value = name
    if (name === 'province') {
      provinceSearch.value = ''
      nextTick(() => {
        provinceInputRef.value?.focus()
      })
    }
  }
}

function selectSport(val) {
  filters.sport = val
  activeDropdown.value = null
  applyFilters()
}

function selectRegion(val) {
  filters.region = val === 'Tất cả' ? '' : val
  filters.province = ''
  activeDropdown.value = null
  applyFilters()
}

function selectProvince(val) {
  filters.province = val === 'Tất cả' ? '' : val
  activeDropdown.value = null
  applyFilters()
}

function handleProvinceSearchEnter() {
  if (filteredProvinces.value.length > 0) {
    selectProvince(filteredProvinces.value[0])
  }
}

function handleOutsideClick(event) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (!target.closest('.custom-search-dropdown-container')) {
    activeDropdown.value = null
  }
}

function setSportQuick(sportValue) {
  filters.sport = sportValue
  applyFilters()
}

function clearFilters() {
  filters.keyword = ''
  filters.area = ''
  filters.sport = ''
  filters.region = ''
  filters.province = ''
  filters.priceRange = ''
  filters.onlyDeals = false
  filters.highRatingOnly = false
  userCoords.value = null
  maxDistanceKm.value = 0
  if (sortBy.value === 'distance') sortBy.value = 'recommended'
  applyFilters()
}

async function toggleNearbyGps() {
  if (userCoords.value) {
    userCoords.value = null
    maxDistanceKm.value = 0
    if (sortBy.value === 'distance') sortBy.value = 'recommended'
    return
  }
  locatingGps.value = true
  try {
    userCoords.value = await requestBrowserGeolocation()
    sortBy.value = 'distance'
    toastStore.show('Đã bật định vị GPS! Danh sách sân được sắp xếp từ gần bạn nhất.', 'success', 4000)
  } catch (err) {
    toastStore.show(err.message || 'Không thể truy cập vị trí hiện tại.', 'warning', 4000)
  } finally {
    locatingGps.value = false
  }
}

onMounted(() => {
  fetchVenues()
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
})

watch(
  () => route.query,
  (newQuery) => {
    const parsed = parseCleanSearchQuery(newQuery)
    filters.keyword = parsed.keyword
    filters.sport = parsed.sport
    filters.region = parsed.region
    filters.province = parsed.province
    filters.priceRange = parsed.priceRange
    filters.onlyDeals = parsed.onlyDeals
    filters.highRatingOnly = parsed.highRatingOnly
  }
)
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 selection:bg-[#BEEA4E] selection:text-slate-950">

    <!-- =======================================================
         HERO & SEARCH FILTER HEADER (LIGHT MODE + NEON ACCENT)
         ======================================================= -->
    <header class="relative z-30 border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-10 pb-12 px-4 sm:px-6 lg:px-8">
      <!-- Glow ambient background -->
      <div class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"></div>
      <div class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"></div>

      <div class="mx-auto max-w-7xl relative z-10">
        <!-- Breadcrumb / Badge -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
            <span class="h-2 w-2 rounded-full bg-slate-950 animate-ping"></span>
            Hệ thống Tìm Sân PlayNEX
          </div>

          <div class="flex items-center gap-2">
            <RouterLink
              to="/community"
              class="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-900 hover:text-slate-950 transition shadow-sm"
            >
              <font-awesome-icon icon="fa-solid fa-users" class="text-slate-600" />
              <span>Ghép đội & Tìm đối thủ</span>
            </RouterLink>
          </div>
        </div>

        <!-- Main Headline -->
        <h1 class="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold uppercase tracking-tight text-slate-900 leading-tight">
          Tìm & Đặt sân thể thao.<br />
          <span class="inline-block bg-[#BEEA4E] px-2.5 py-0.5 text-slate-950 rounded-lg transform -rotate-1 shadow-sm mt-1">
            Nhanh chóng · Uy tín · Giá tốt
          </span>
        </h1>
        <p class="mt-2.5 max-w-2xl text-xs sm:text-sm text-slate-600 font-medium">
          Dễ dàng tra cứu thông tin sân, bảng giá, tiện ích và đặt lịch trực tuyến 24/7 trên toàn quốc.
        </p>

        <!-- ===================================================
             MULTI-FACETED SEARCH COMPOSER BAR
             =================================================== -->
        <div class="mt-8 rounded-3xl border-2 border-slate-900/10 bg-white p-4 sm:p-6 shadow-xl shadow-slate-200/80 relative z-30">
          <form class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12" @submit.prevent="applyFilters">
            
            <!-- 1. Search Keyword Input -->
            <div class="lg:col-span-4">
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                Tên sân / Địa chỉ
              </label>
              <div class="relative">
                <span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                  <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-xs" />
                </span>
                <input
                  v-model="filters.keyword"
                  type="text"
                  placeholder="Nhập tên sân, đường, quận..."
                  class="w-full rounded-xl border border-slate-300 bg-slate-50/60 pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BEEA4E]/50 transition font-medium"
                />
              </div>
            </div>

            <!-- 2. Sport Custom Dropdown -->
            <div class="lg:col-span-3 custom-search-dropdown-container relative" :class="{ 'z-50': activeDropdown === 'sport' }">
              <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1 cursor-pointer" @click.stop="toggleDropdown('sport')">
                Môn thể thao
              </label>
              <button
                type="button"
                class="w-full flex h-[42px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50/70 hover:bg-white hover:border-slate-400 px-3 text-xs sm:text-sm font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                :class="{ 'border-slate-900 ring-2 ring-slate-900/10 bg-white': activeDropdown === 'sport' }"
                @click.stop="toggleDropdown('sport')"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="flex h-6 w-6 items-center justify-center rounded-lg bg-[#BEEA4E] text-slate-950 text-xs shrink-0 shadow-xs">
                    <font-awesome-icon :icon="['fas', selectedSportIcon]" />
                  </span>
                  <span class="truncate">{{ selectedSportLabel }}</span>
                </div>
                <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeDropdown === 'sport' }">
                  <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-xs" />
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
                  v-if="activeDropdown === 'sport'"
                  class="absolute top-[calc(100%+6px)] left-0 w-64 rounded-2xl bg-white border border-slate-200 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
                  @click.stop
                >
                  <div class="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1 flex items-center justify-between">
                    <span>Chọn môn thể thao</span>
                    <span class="text-[9px] text-slate-900 font-extrabold bg-slate-100 px-2 py-0.5 rounded-full">{{ sportsList.length }} môn</span>
                  </div>
                  <div class="max-h-[260px] overflow-y-auto flex flex-col gap-1 pr-1 custom-dropdown-scrollbar">
                    <button
                      v-for="s in sportsList"
                      :key="s.value"
                      type="button"
                      class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                      :class="filters.sport === s.value ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                      @click="selectSport(s.value)"
                    >
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span class="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] shrink-0" :class="filters.sport === s.value ? 'text-slate-950 bg-black/10' : 'text-slate-500 bg-slate-100 group-hover/item:text-slate-950 group-hover/item:bg-slate-200'">
                          <font-awesome-icon :icon="['fas', s.icon.replace('fa-', '')]" />
                        </span>
                        <span class="text-xs truncate">{{ s.label }}</span>
                      </div>
                      <font-awesome-icon v-if="filters.sport === s.value" icon="fa-solid fa-check" class="text-xs text-slate-950 shrink-0 ml-2" />
                    </button>
                  </div>
                </div>
              </transition>
            </div>

            <!-- 3. Region / Province Custom Dropdowns -->
            <div class="lg:col-span-3 grid grid-cols-2 gap-2" :class="{ 'z-50 relative': activeDropdown === 'region' || activeDropdown === 'province' }">
              <!-- Region Dropdown -->
              <div class="custom-search-dropdown-container relative" :class="{ 'z-50': activeDropdown === 'region' }">
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1 cursor-pointer" @click.stop="toggleDropdown('region')">
                  Khu vực
                </label>
                <button
                  type="button"
                  class="w-full flex h-[42px] items-center justify-between gap-1.5 rounded-xl border border-slate-300 bg-slate-50/70 hover:bg-white hover:border-slate-400 px-2.5 text-xs font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                  :class="{ 'border-slate-900 ring-2 ring-slate-900/10 bg-white': activeDropdown === 'region' }"
                  @click.stop="toggleDropdown('region')"
                >
                  <span class="truncate">{{ selectedRegionLabel }}</span>
                  <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeDropdown === 'region' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </button>

                <!-- Region Popover -->
                <transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-1"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-1"
                >
                  <div
                    v-if="activeDropdown === 'region'"
                    class="absolute top-[calc(100%+6px)] left-0 w-48 rounded-2xl bg-white border border-slate-200 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
                    @click.stop
                  >
                    <div class="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
                      Chọn miền
                    </div>
                    <div class="flex flex-col gap-1">
                      <button
                        v-for="r in regions"
                        :key="r"
                        type="button"
                        class="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="(filters.region === r || (!filters.region && r === 'Tất cả')) ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectRegion(r)"
                      >
                        <div class="flex items-center gap-2">
                          <span class="h-2 w-2 rounded-full" :class="(filters.region === r || (!filters.region && r === 'Tất cả')) ? 'bg-slate-950' : 'bg-slate-400 group-hover/item:bg-slate-950'"></span>
                          <span class="text-xs">{{ r }}</span>
                        </div>
                        <font-awesome-icon v-if="(filters.region === r || (!filters.region && r === 'Tất cả'))" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- Province Dropdown -->
              <div class="custom-search-dropdown-container relative" :class="{ 'z-50': activeDropdown === 'province' }">
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1 cursor-pointer" @click.stop="toggleDropdown('province')">
                  Tỉnh thành
                </label>
                <button
                  type="button"
                  class="w-full flex h-[42px] items-center justify-between gap-1.5 rounded-xl border border-slate-300 bg-slate-50/70 hover:bg-white hover:border-slate-400 px-2.5 text-xs font-bold text-slate-900 transition cursor-pointer select-none shadow-2xs"
                  :class="{ 'border-slate-900 ring-2 ring-slate-900/10 bg-white': activeDropdown === 'province' }"
                  @click.stop="toggleDropdown('province')"
                >
                  <span class="truncate">{{ selectedProvinceLabel }}</span>
                  <span class="text-slate-400 transition-transform duration-200 shrink-0" :class="{ 'rotate-180 text-slate-900': activeDropdown === 'province' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </button>

                <!-- Province Popover -->
                <transition
                  enter-active-class="transition duration-150 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-1"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-100 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-1"
                >
                  <div
                    v-if="activeDropdown === 'province'"
                    class="absolute top-[calc(100%+6px)] right-0 w-64 sm:w-72 rounded-2xl bg-white border border-slate-200 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.25),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-2 text-slate-900"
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
                        v-for="p in filteredProvinces"
                        :key="p"
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="(filters.province === p || (!filters.province && p === 'Tất cả')) ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectProvince(p)"
                      >
                        <div class="flex items-center gap-2">
                          <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[10px]" :class="(filters.province === p || (!filters.province && p === 'Tất cả')) ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                          <span class="text-xs">{{ p }}</span>
                        </div>
                        <font-awesome-icon v-if="(filters.province === p || (!filters.province && p === 'Tất cả'))" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>

                      <div v-if="!filteredProvinces.length" class="py-4 text-center text-xs text-slate-500 font-medium">
                        Không tìm thấy tỉnh thành "{{ provinceSearch }}"
                      </div>
                    </div>
                  </div>
                </transition>
              </div>
            </div>

            <!-- 4. Submit Search Button -->
            <div class="lg:col-span-2 flex items-end">
              <button
                type="submit"
                class="w-full flex h-[42px] items-center justify-center gap-2 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition hover:-translate-y-0.5 cursor-pointer"
              >
                <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
                <span>Tìm sân</span>
              </button>
            </div>
          </form>

          <!-- Quick Secondary Filters (Price Range + Toggles) -->
          <div class="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-extrabold uppercase text-slate-500 text-[10px] tracking-wider">Khoảng giá:</span>
              <button
                v-for="pr in priceRanges"
                :key="pr.value"
                type="button"
                class="rounded-lg px-2.5 py-1 font-bold transition cursor-pointer border"
                :class="filters.priceRange === pr.value ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'"
                @click="filters.priceRange = pr.value; applyFilters()"
              >
                {{ pr.label }}
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-3">
              <!-- GPS Geolocation Button -->
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-bold transition cursor-pointer border"
                :class="userCoords ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm' : 'bg-[#F3FCE0] text-slate-900 border-[#BEEA4E] hover:bg-[#BEEA4E]'"
                :disabled="locatingGps"
                @click="toggleNearbyGps"
              >
                <font-awesome-icon
                  icon="fa-solid fa-location-crosshairs"
                  class="text-xs"
                  :class="{ 'animate-spin': locatingGps }"
                />
                <span>{{ locatingGps ? 'Đang định vị...' : userCoords ? 'Đang bật GPS gần tôi' : 'Sân gần vị trí của tôi' }}</span>
              </button>

              <!-- Radius Selector when GPS is active -->
              <select
                v-if="userCoords"
                v-model.number="maxDistanceKm"
                class="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-900 focus:outline-none"
              >
                <option :value="0">Bán kính: Tất cả</option>
                <option :value="5">Dưới 5 km</option>
                <option :value="10">Dưới 10 km</option>
                <option :value="25">Dưới 25 km</option>
              </select>

              <label class="inline-flex items-center gap-1.5 cursor-pointer select-none font-bold text-slate-700">
                <input
                  v-model="filters.onlyDeals"
                  type="checkbox"
                  class="rounded text-[#BEEA4E] focus:ring-[#BEEA4E] h-4 w-4 accent-[#96c421]"
                  @change="applyFilters"
                />
                <font-awesome-icon icon="fa-solid fa-fire" class="text-slate-700 text-xs" />
                <span>Ưu đãi HOT</span>
              </label>

              <label class="inline-flex items-center gap-1.5 cursor-pointer select-none font-bold text-slate-700">
                <input
                  v-model="filters.highRatingOnly"
                  type="checkbox"
                  class="rounded text-[#BEEA4E] focus:ring-[#BEEA4E] h-4 w-4 accent-[#96c421]"
                  @change="applyFilters"
                />
                <font-awesome-icon icon="fa-solid fa-star" class="text-amber-500 text-xs" />
                <span>Đánh giá 4.0+</span>
              </label>

              <button
                v-if="activeFilterCount > 0"
                type="button"
                class="text-rose-600 hover:text-rose-800 font-extrabold underline cursor-pointer flex items-center gap-1"
                @click="clearFilters"
              >
                <font-awesome-icon icon="fa-solid fa-xmark" class="text-xs" />
                <span>Xóa bộ lọc ({{ activeFilterCount }})</span>
              </button>
            </div>
          </div>
        </div>

        <!-- ===================================================
             QUICK SPORT TABS CAROUSEL (MONOCHROME ICONS)
             =================================================== -->
        <div class="mt-6 flex flex-wrap gap-2 pt-2">
          <button
            v-for="sport in sportsList"
            :key="sport.value"
            type="button"
            class="flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition border cursor-pointer shadow-sm"
            :class="[
              filters.sport === sport.value
                ? 'bg-[#BEEA4E] text-slate-950 border-slate-900/20 ring-2 ring-[#BEEA4E]/50 shadow-md'
                : 'bg-white border-slate-200 text-slate-700 hover:border-[#BEEA4E] hover:bg-[#F3FCE0]/50'
            ]"
            @click="setSportQuick(sport.value)"
          >
            <font-awesome-icon :icon="['fas', sport.icon.replace('fa-', '')]" class="text-xs" />
            <span>{{ sport.label }}</span>
            <span
              v-if="sport.value && sportsStats[sport.value]"
              class="rounded-full px-1.5 py-0.2 text-[10px] font-extrabold"
              :class="filters.sport === sport.value ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'"
            >
              {{ sportsStats[sport.value] }}
            </span>
          </button>
        </div>

      </div>
    </header>

    <!-- =======================================================
         MAIN CONTENT AREA
         ======================================================= -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">

      <!-- =======================================================
           STATE: LOADING SKELETON
           ======================================================= -->
      <div v-if="loading" class="py-16 text-center">
        <div class="inline-block h-10 w-10 animate-spin rounded-full border-3 border-[#BEEA4E] border-t-slate-900 mb-4"></div>
        <h3 class="font-display text-base font-extrabold uppercase text-slate-900">Đang tìm kiếm sân phù hợp...</h3>
        <p class="text-xs text-slate-500 font-medium mt-1">Đang đồng bộ dữ liệu thời gian thực từ các cơ sở đối tác PlayNEX</p>
      </div>

      <!-- =======================================================
           STATE: ERROR
           ======================================================= -->
      <div v-else-if="errorMsg" class="my-8 rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center shadow-sm">
        <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 font-bold text-xl mb-3">
          <font-awesome-icon icon="fa-solid fa-circle-exclamation" />
        </div>
        <h3 class="font-display text-lg font-bold text-rose-900">Không thể tải danh sách sân</h3>
        <p class="text-xs text-rose-700 mt-1">{{ errorMsg }}</p>
        <button
          type="button"
          class="mt-4 rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer"
          @click="fetchVenues"
        >
          Thử lại
        </button>
      </div>

      <!-- =======================================================
           GLOBAL EMPTY STATE (KHI KHÔNG CÓ SÂN NÀO THỎA BỘ LỌC)
           ======================================================= -->
      <div v-else-if="!baseFilteredVenues.length" class="my-10 rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-4">
        <div class="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-slate-900/10 bg-[#F3FCE0] text-3xl shadow-md text-slate-900">
          <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
        </div>
        <h3 class="font-display text-xl font-extrabold uppercase text-slate-900">
          Chưa tìm thấy sân phù hợp
        </h3>
        <p class="text-xs sm:text-sm text-slate-600 max-w-md mx-auto font-medium">
          Rất tiếc, hiện tại không có sân nào đáp ứng toàn bộ các điều kiện lọc của bạn. Bạn hãy thử mở rộng phạm vi tìm kiếm hoặc xóa các bộ lọc nhé!
        </p>
        <div class="pt-2">
          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 font-display text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
            @click="clearFilters"
          >
            <font-awesome-icon icon="fa-solid fa-rotate-right" />
            <span>Xóa tất cả bộ lọc & Tìm lại</span>
          </button>
        </div>
      </div>

      <!-- =======================================================
           MODE 1: NHÓM THEO TỪNG DANH MỤC MÔN THỂ THAO (SLIDESHOW)
           (Hiển thị khi chọn 'Tất cả môn' hoặc không chọn môn cụ thể,
            kể cả khi đã lọc Tỉnh thành, Giá, Deal, Đánh giá, Từ khóa)
           ======================================================= -->
      <div v-else-if="!isSingleSportSelected" class="space-y-10">

        <!-- Top summary bar for all-sports view -->
        <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 class="font-display text-lg sm:text-xl font-extrabold uppercase text-slate-900 tracking-wide">
              Danh mục môn thể thao
            </h2>
            <p class="text-xs text-slate-500 font-medium">
              Tìm thấy <strong class="text-slate-900">{{ baseFilteredVenues.length }}</strong> sân phù hợp với các tiêu chí lọc
            </p>
          </div>

          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-slate-500 hidden sm:inline">Sắp xếp:</span>
            <select
              v-model="sortBy"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:outline-none transition shadow-sm"
            >
              <option value="recommended">Nổi bật nhất</option>
              <option v-if="userCoords" value="distance">Gần tôi nhất (km)</option>
              <option value="rating">Đánh giá cao nhất</option>
              <option value="price-asc">Giá: Thấp đến Cao</option>
              <option value="price-desc">Giá: Cao đến Thấp</option>
            </select>
          </div>
        </div>
        
        <!-- Sport Slideshow Sections -->
        <section
          v-for="sportGroup in sportSections"
          :key="sportGroup.value"
          class="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-sm transition hover:shadow-md"
        >
          <!-- Section Header with Controls -->
          <div class="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div class="flex items-center gap-3">
              <div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 shadow-sm">
                <font-awesome-icon :icon="['fas', sportGroup.icon.replace('fa-', '')]" class="text-base text-slate-950" />
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="font-display text-lg sm:text-xl font-extrabold uppercase text-slate-900 tracking-wide">
                    {{ sportGroup.label }}
                  </h2>
                  <span
                    class="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                    :class="sportGroup.totalVenues > 0 ? 'bg-[#F3FCE0] text-slate-950 border border-slate-900/10' : 'bg-slate-100 text-slate-500'"
                  >
                    {{ sportGroup.totalVenues }} sân
                  </span>
                </div>
                <p class="text-xs text-slate-500 font-medium mt-0.5">
                  Các cơ sở sân {{ sportGroup.label.toLowerCase() }} chất lượng trên PlayNEX
                </p>
              </div>
            </div>

            <!-- Slideshow Controls & View All Button -->
            <div class="flex items-center gap-2.5">
              <!-- Slideshow Prev / Next -->
              <div v-if="sportGroup.totalSlides > 1" class="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                <button
                  type="button"
                  class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white hover:text-slate-950 transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-none hover:shadow-sm"
                  :disabled="sportGroup.currentIndex === 0"
                  title="Trang trước"
                  @click="prevSlide(sportGroup.value)"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-left" class="text-xs" />
                </button>

                <span class="px-2 text-[11px] font-extrabold text-slate-600 select-none">
                  {{ sportGroup.currentIndex + 1 }} / {{ sportGroup.totalSlides }}
                </span>

                <button
                  type="button"
                  class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white hover:text-slate-950 transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer shadow-none hover:shadow-sm"
                  :disabled="sportGroup.currentIndex >= sportGroup.totalSlides - 1"
                  title="Trang sau"
                  @click="nextSlide(sportGroup.value, sportGroup.totalSlides)"
                >
                  <font-awesome-icon icon="fa-solid fa-chevron-right" class="text-xs" />
                </button>
              </div>

              <!-- View All Sport Venues -->
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-900 hover:text-slate-950 hover:bg-[#F3FCE0] transition cursor-pointer"
                @click="setSportQuick(sportGroup.value)"
              >
                <span>Xem tất cả</span>
                <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[10px]" />
              </button>
            </div>
          </div>

          <!-- Slideshow Content: 4 Venues Grid with 3D Glass Tilt -->
          <div v-if="sportGroup.totalVenues > 0" class="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <GlassTiltVenueCard
              v-for="v in sportGroup.pagedVenues"
              :key="v._id"
              :venue="v"
            />
          </div>

          <!-- Empty Sport State -->
          <div v-else class="py-8 text-center bg-slate-50 rounded-2xl mt-4 border border-dashed border-slate-200">
            <p class="text-xs text-slate-500 font-medium">
              Không có sân {{ sportGroup.label.toLowerCase() }} nào phù hợp với các tiêu chí lọc hiện tại.
            </p>
          </div>

        </section>

      </div>

      <!-- =======================================================
           MODE 2: KHI NGƯỜI DÙNG CHỌN ĐÍCH DANH 1 MÔN THỂ THAO
           (Ví dụ: Chỉ xem 'Bóng đá' hoặc chỉ xem 'Cầu lông')
           ======================================================= -->
      <div v-else>

        <!-- TOOLBAR: RESULTS COUNT, SORTING, VIEW MODES -->
        <div class="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h2 class="font-display text-lg sm:text-xl font-extrabold uppercase text-slate-900 tracking-wide flex items-center gap-2">
              <span>Sân {{ filters.sport }}</span>
            </h2>
            <p class="text-xs text-slate-500 font-medium">
              Hiển thị <strong class="text-slate-900">{{ singleSportFilteredVenues.length }}</strong> sân phù hợp với tiêu chí của bạn
            </p>
          </div>

          <div class="flex items-center gap-3">
            <!-- Sort Selector -->
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-500 hidden sm:inline">Sắp xếp:</span>
              <select
                v-model="sortBy"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:outline-none transition shadow-sm"
              >
                <option value="recommended">Nổi bật nhất</option>
                <option v-if="userCoords" value="distance">Gần tôi nhất (km)</option>
                <option value="rating">Đánh giá cao nhất</option>
                <option value="price-asc">Giá: Thấp đến Cao</option>
                <option value="price-desc">Giá: Cao đến Thấp</option>
              </select>
            </div>

            <!-- View Mode Toggle Buttons -->
            <div class="flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1 shadow-inner">
              <button
                type="button"
                class="rounded-lg p-1.5 transition cursor-pointer"
                :class="viewMode === 'grid' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-700'"
                title="Chế độ lưới"
                @click="viewMode = 'grid'"
              >
                <font-awesome-icon icon="fa-solid fa-table-cells-large" class="w-4 h-4" />
              </button>
              <button
                type="button"
                class="rounded-lg p-1.5 transition cursor-pointer"
                :class="viewMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-700'"
                title="Chế độ danh sách"
                @click="viewMode = 'list'"
              >
                <font-awesome-icon icon="fa-solid fa-list" class="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <!-- STATE: EMPTY FILTER RESULTS FOR THIS SPORT -->
        <div v-if="!singleSportFilteredVenues.length" class="my-10 rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm space-y-4">
          <div class="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-slate-900/10 bg-[#F3FCE0] text-3xl shadow-md text-slate-900">
            <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
          </div>
          <h3 class="font-display text-xl font-extrabold uppercase text-slate-900">
            Chưa tìm thấy sân {{ filters.sport }} phù hợp
          </h3>
          <p class="text-xs sm:text-sm text-slate-600 max-w-md mx-auto font-medium">
            Rất tiếc, hiện tại không có sân nào đáp ứng toàn bộ các điều kiện lọc của bạn. Bạn hãy thử mở rộng phạm vi tìm kiếm hoặc xóa các bộ lọc nhé!
          </p>
          <div class="pt-2">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 font-display text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              @click="clearFilters"
            >
              <font-awesome-icon icon="fa-solid fa-rotate-right" />
              <span>Xóa tất cả bộ lọc & Tìm lại</span>
            </button>
          </div>
        </div>

        <!-- RESULTS GRID VIEW WITH 3D GLASS TILT -->
        <div
          v-else-if="viewMode === 'grid'"
          class="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          <GlassTiltVenueCard
            v-for="v in singleSportFilteredVenues"
            :key="v._id"
            :venue="v"
          />
        </div>

        <!-- RESULTS LIST VIEW -->
        <div v-else class="mt-8 space-y-4">
          <article
            v-for="v in singleSportFilteredVenues"
            :key="v._id"
            role="link"
            tabindex="0"
            class="group relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm transition-all duration-200 hover:border-slate-900/30 hover:shadow-lg cursor-pointer"
            @click="router.push({ name: 'venue-detail', params: { id: v.slug || v._id } })"
            @keydown.enter="router.push({ name: 'venue-detail', params: { id: v.slug || v._id } })"
          >
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              
              <!-- Thumbnail (Left) -->
              <div class="sm:col-span-4 lg:col-span-3 relative h-40 sm:h-32 w-full rounded-2xl overflow-hidden bg-slate-100 shrink-0">
                <img
                  :src="venueThumb(v)"
                  :alt="v.name"
                  class="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                <span
                  v-if="v.quick_updates?.length"
                  class="absolute left-2 top-2 rounded-full bg-rose-500 px-2 py-0.5 text-[9px] font-extrabold text-white shadow flex items-center gap-1"
                >
                  <font-awesome-icon icon="fa-solid fa-fire" class="text-[8px]" />
                  <span>HOT</span>
                </span>
              </div>

              <!-- Content (Center) -->
              <div class="sm:col-span-5 lg:col-span-6 space-y-1.5">
                <div class="flex items-center gap-2 flex-wrap">
                  <span
                    v-for="sport in (v.sports || []).slice(0, 2)"
                    :key="sport"
                    class="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 flex items-center gap-1"
                  >
                    <font-awesome-icon :icon="['fas', getSportIcon(sport).replace('fa-', '')]" class="text-[9px]" />
                    <span>{{ sport }}</span>
                  </span>
                  <span class="text-xs font-bold text-amber-950 flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200/80">
                    <font-awesome-icon icon="fa-solid fa-star" class="text-amber-500 text-[10px]" />
                    <span>{{ Number(v.rating || 0) > 0 ? Number(v.rating).toFixed(1) : 'Mới' }}</span>
                  </span>
                  <span class="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {{ v.open_time || '06:00' }}–{{ v.close_time || '22:00' }}
                  </span>
                  <span
                    v-if="typeof v.distanceKm === 'number'"
                    class="text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md"
                  >
                    Cách {{ v.distanceKm }} km
                  </span>
                </div>

                <h3 class="font-display text-lg font-extrabold text-slate-900 group-hover:text-emerald-800 transition">
                  {{ v.name }}
                </h3>

                <p class="text-xs text-slate-600 flex items-center gap-1 font-medium">
                  <font-awesome-icon icon="fa-solid fa-location-dot" class="text-slate-400 text-xs" />
                  <span>{{ v.detailed_address || v.province || 'Chưa cập nhật địa chỉ' }}</span>
                </p>
              </div>

              <!-- Price & CTA (Right) -->
              <div class="sm:col-span-3 lg:col-span-3 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div class="text-left sm:text-right">
                  <span class="text-[10px] uppercase font-bold text-slate-400 block">Giá thuê từ</span>
                  <strong class="font-display text-lg font-extrabold text-slate-900 font-mono">
                    {{ formatVND(v.price_per_hour || 0) }}
                  </strong>
                  <span class="text-[10px] text-slate-500"> /giờ</span>
                </div>

                <span
                  class="inline-flex items-center gap-1.5 rounded-xl bg-[#BEEA4E] group-hover:bg-[#b0df3c] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition group-hover:-translate-y-0.5"
                >
                  <span>Đặt ngay</span>
                  <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs" />
                </span>
              </div>

            </div>
          </article>
        </div>

      </div>

    </main>

  </div>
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

