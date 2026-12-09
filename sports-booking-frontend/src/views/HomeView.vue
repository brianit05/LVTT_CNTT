<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import api from '../services/api'
import { formatVND } from '../services/pricing'
import { useToastStore } from '../stores/toast'
import { buildCleanSearchQuery } from '../utils/urlParams'
import { requestBrowserGeolocation } from '../utils/geo'
import GlassTiltVenueCard from '../components/common/GlassTiltVenueCard.vue'

const router = useRouter()
const toastStore = useToastStore()
const venues = ref([])
const recommendedVenues = ref([])
const isPersonalizedVenues = ref(false)
const locatingHomeGps = ref(false)
const homeUserCoords = ref(null)
const posts = ref([])
const loadingVenues = ref(true)
const defaultVenueImage = 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=85'

const form = reactive({
  keyword: '',
  sport: '',
  region: '',
  province: '',
})

function normalize(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

const sportsList = [
  { value: '', label: 'Tất cả môn', icon: 'fa-trophy', desc: 'Mọi môn thể thao' },
  { value: 'Bóng đá', label: 'Bóng đá', icon: 'fa-futbol', desc: 'Sân 5 / 7 / 11 · Cỏ FIFA' },
  { value: 'Cầu lông', label: 'Cầu lông', icon: 'fa-table-tennis-paddle-ball', desc: 'Thảm PVC BWF · Trần cao' },
  { value: 'Tennis', label: 'Tennis', icon: 'fa-table-tennis-paddle-ball', desc: 'Hard Court · Đèn LED Pro' },
  { value: 'Pickleball', label: 'Pickleball', icon: 'fa-table-tennis-paddle-ball', desc: 'Mặt sân Acrylic · Tiêu chuẩn' },
  { value: 'Bóng rổ', label: 'Bóng rổ', icon: 'fa-basketball', desc: 'Sân gỗ Maple · Bảng kính' },
  { value: 'Bóng chuyền', label: 'Bóng chuyền', icon: 'fa-volleyball', desc: 'Thảm Chuyên Dụng VFV' },
]

// Floating sports icon animation config (confined within hero banner)
const fallingSports = [
  { icon: 'futbol', left: '4%', size: '1.6rem', duration: '9s', delay: '0s', drift: '30px', rot: '360deg', opacity: '0.45', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]' },
  { icon: 'basketball', left: '12%', size: '2rem', duration: '13s', delay: '3.5s', drift: '-35px', rot: '-240deg', opacity: '0.5', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)]' },
  { icon: 'table-tennis-paddle-ball', left: '20%', size: '1.4rem', duration: '8.5s', delay: '1s', drift: '25px', rot: '280deg', opacity: '0.55', color: 'text-[#BEEA4E]/60 drop-shadow-[0_0_10px_rgba(190,234,78,0.4)]' },
  { icon: 'volleyball', left: '29%', size: '1.8rem', duration: '11s', delay: '5s', drift: '-20px', rot: '180deg', opacity: '0.45', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(103,232,249,0.3)]' },
  { icon: 'trophy', left: '38%', size: '1.5rem', duration: '14s', delay: '2s', drift: '30px', rot: '45deg', opacity: '0.4', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(250,204,21,0.3)]' },
  { icon: 'futbol', left: '48%', size: '1.5rem', duration: '10s', delay: '6.5s', drift: '-30px', rot: '-360deg', opacity: '0.5', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_10px_rgba(190,234,78,0.4)]' },
  { icon: 'bolt', left: '57%', size: '1.3rem', duration: '7.5s', delay: '0.8s', drift: '20px', rot: '90deg', opacity: '0.5', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(252,211,77,0.3)]' },
  { icon: 'table-tennis-paddle-ball', left: '66%', size: '1.75rem', duration: '12.5s', delay: '4.2s', drift: '-40px', rot: '320deg', opacity: '0.4', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]' },
  { icon: 'basketball', left: '75%', size: '1.6rem', duration: '10.5s', delay: '2.8s', drift: '25px', rot: '-180deg', opacity: '0.45', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(251,146,60,0.3)]' },
  { icon: 'volleyball', left: '84%', size: '1.7rem', duration: '12s', delay: '7s', drift: '-25px', rot: '260deg', opacity: '0.55', color: 'text-[#BEEA4E]/55 drop-shadow-[0_0_10px_rgba(190,234,78,0.4)]' },
  { icon: 'fire', left: '92%', size: '1.3rem', duration: '9s', delay: '1.5s', drift: '15px', rot: '-50deg', opacity: '0.45', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(251,113,133,0.3)]' },
  { icon: 'trophy', left: '8%', size: '1.4rem', duration: '15s', delay: '8s', drift: '-20px', rot: '-70deg', opacity: '0.4', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_8px_rgba(252,211,77,0.3)]' },
  { icon: 'futbol', left: '35%', size: '1.25rem', duration: '11.5s', delay: '8.5s', drift: '35px', rot: '300deg', opacity: '0.4', color: 'text-[#BEEA4E]/50' },
  { icon: 'table-tennis-paddle-ball', left: '60%', size: '1.45rem', duration: '9.8s', delay: '5.8s', drift: '-20px', rot: '-310deg', opacity: '0.5', color: 'text-[#BEEA4E]/50 drop-shadow-[0_0_10px_rgba(190,234,78,0.4)]' },
  { icon: 'volleyball', left: '96%', size: '1.35rem', duration: '13s', delay: '4s', drift: '-15px', rot: '140deg', opacity: '0.4', color: 'text-[#BEEA4E]/50' },
]

const regions = ['Tất cả', 'Miền Bắc', 'Miền Trung', 'Miền Nam']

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

function provinceOptions() {
  if (!form.region || form.region === 'Tất cả') {
    return ['Tất cả', ...new Set(Object.values(regionToProvinces).flat())]
  }
  return ['Tất cả', ...(regionToProvinces[form.region] || [])]
}

// Real computed metrics from backend data
const totalVenues = computed(() => venues.value.length)
const totalProvinces = computed(() => new Set(venues.value.map((v) => v.province).filter(Boolean)).size)
const averageRating = computed(() => {
  if (!venues.value.length) return '5.0'
  const sum = venues.value.reduce((acc, v) => acc + (Number(v.rating) || 5), 0)
  return (sum / venues.value.length).toFixed(1)
})

const featuredVenues = computed(() => venues.value.slice(0, 4))
const heroVenue = computed(() => {
  if (!venues.value.length) return null
  // Pick highest rated or first venue
  return [...venues.value].sort((a, b) => (b.rating || 0) - (a.rating || 0))[0]
})

const SPORT_ALIAS_GROUPS = [
  ['bong da', 'football', 'futsal', 'soccer'],
  ['cau long', 'badminton'],
  ['pickleball'],
  ['tennis', 'quan vot'],
  ['bong ro', 'basketball'],
  ['bong chuyen', 'volleyball'],
]

function matchesSportAlias(rawSport, targetLabel) {
  const s = normalize(rawSport)
  const t = normalize(targetLabel)
  if (!s || !t) return false
  if (s.includes(t) || t.includes(s)) return true
  return SPORT_ALIAS_GROUPS.some((group) => group.some((a) => s.includes(a)) && group.some((a) => t.includes(a)))
}

function getSportCount(sportLabel) {
  if (!sportLabel || sportLabel === 'Tất cả môn') {
    return `${venues.value.length} sân`
  }
  const count = venues.value.filter((v) =>
    (v.sports || []).some((s) => matchesSportAlias(s, sportLabel))
  ).length
  return `${count} sân`
}

function venueImage(venue) {
  return venue?.images?.[0] || defaultVenueImage
}


const activeDropdown = ref(null)
const provinceSearch = ref('')
const provinceInputRef = ref(null)

function toggleDropdown(name) {
  if (activeDropdown.value === name) {
    activeDropdown.value = null
  } else {
    activeDropdown.value = name
    if (name === 'province') {
      provinceSearch.value = ''
      setTimeout(() => {
        provinceInputRef.value?.focus()
      }, 60)
    }
  }
}

function selectSport(val) {
  form.sport = val
  activeDropdown.value = null
}

function selectRegion(val) {
  form.region = val === 'Tất cả' ? '' : val
  form.province = ''
  activeDropdown.value = null
}

function selectProvince(val) {
  form.province = val === 'Tất cả' ? '' : val
  activeDropdown.value = null
}

function handleProvinceSearchEnter() {
  if (filteredProvinces.value.length > 0) {
    selectProvince(filteredProvinces.value[0])
  }
}

const selectedSportLabel = computed(() => {
  return sportsList.find((s) => s.value === form.sport)?.label || 'Tất cả môn'
})

const selectedSportIcon = computed(() => {
  const s = sportsList.find((item) => item.value === form.sport)
  return s?.icon?.replace('fa-', '') || 'trophy'
})

const selectedRegionLabel = computed(() => form.region || 'Tất cả')
const selectedProvinceLabel = computed(() => form.province || 'Tất cả')

const filteredProvinces = computed(() => {
  const list = provinceOptions()
  const rawQ = provinceSearch.value.trim()
  if (!rawQ) return list
  const q = normalize(rawQ)
  return list.filter((p) => {
    if (p === 'Tất cả' && q !== 'tat ca' && q !== 'all') return false
    return normalize(p).includes(q)
  })
})

function handleOutsideClick(e) {
  if (!e.target.closest('.glass-search-capsule')) {
    activeDropdown.value = null
  }
}

function handleSearch() {
  activeDropdown.value = null
  router.push({
    name: 'search',
    query: buildCleanSearchQuery({
      keyword: form.keyword,
      sport: form.sport,
      region: form.region,
      province: form.province,
    }),
  })
}

function selectSportQuick(sportName) {
  form.sport = sportName
  handleSearch()
}

async function fetchRecommendedVenues(coords = null) {
  try {
    const params = { limit: 4 }
    if (coords) {
      params.lat = coords.lat
      params.lng = coords.lng
    }
    const { data } = await api.get('/recommendations/venues', { params })
    recommendedVenues.value = data?.data?.venues || []
    isPersonalizedVenues.value = Boolean(data?.data?.isPersonalized)
  } catch {
    recommendedVenues.value = []
  }
}

async function locateAndRecommendVenues() {
  locatingHomeGps.value = true
  try {
    const coords = await requestBrowserGeolocation()
    homeUserCoords.value = coords
    await fetchRecommendedVenues(coords)
    toastStore.show('Đã cập nhật đề xuất sân thông minh theo tọa độ GPS hiện tại!', 'success', 3500)
  } catch (err) {
    toastStore.show(err.message || 'Không thể lấy vị trí hiện tại.', 'warning', 4000)
  } finally {
    locatingHomeGps.value = false
  }
}

async function fetchInitialData() {
  loadingVenues.value = true
  try {
    const [venueRes] = await Promise.allSettled([
      api.get('/venues', { params: { limit: 100 } }),
      fetchRecommendedVenues(),
    ])

    if (venueRes.status === 'fulfilled') {
      venues.value = venueRes.value.data?.data?.venues || []
    }
  } catch {
    venues.value = []
  } finally {
    loadingVenues.value = false
  }
}

onMounted(() => {
  fetchInitialData()
  window.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  window.removeEventListener('click', handleOutsideClick)
})
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 selection:bg-[#BEEA4E] selection:text-slate-950">

    <header class="relative border-b border-slate-900/40 bg-slate-950 text-white min-h-[580px] sm:min-h-[640px] flex items-center pt-10 pb-16 px-4 sm:px-6 lg:px-8 z-20">
      
      <!-- Video Loop Background -->
      <div class="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
        <video
          autoplay
          loop
          muted
          playsinline
          class="h-full w-full object-cover object-center transform scale-105 filter brightness-[0.75] contrast-[1.1]"
        >
          <source src="/videos/hero-banner.mp4" type="video/mp4" />
        </video>

        <!-- Cinematic Layered Dark Overlays -->
        <div class="absolute inset-0 bg-slate-950/65 backdrop-blur-[0.5px]"></div>
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-slate-950/80"></div>
        <div class="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#BEEA4E]/15 blur-3xl"></div>
        <div class="absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl"></div>

        <!-- Floating Falling Sport Icons Layer (Confined Strictly to Banner Area) -->
        <div class="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none" aria-hidden="true">
          <div
            v-for="(item, idx) in fallingSports"
            :key="idx"
            class="falling-icon absolute"
            :style="{
              left: item.left,
              top: '-45px',
              fontSize: item.size,
              animationDuration: item.duration,
              animationDelay: item.delay,
              '--drift': item.drift,
              '--rot': item.rot,
              '--max-op': item.opacity
            }"
          >
            <font-awesome-icon :icon="['fas', item.icon]" :class="item.color" />
          </div>
        </div>
      </div>

      <div class="relative z-10 mx-auto max-w-5xl w-full text-center">
        
        <!-- Top Badge & Quick Actions -->
        <div class="flex flex-wrap items-center justify-center sm:justify-between gap-4 mb-6">
          <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md">
            <span class="h-2 w-2 rounded-full bg-slate-950 animate-ping"></span>
            Nền tảng Thể thao PlayNEX
          </div>

          <div class="flex items-center gap-3">
            <RouterLink
              to="/community"
              class="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 backdrop-blur-md px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/20 hover:border-white/40 transition shadow-sm"
            >
              <font-awesome-icon icon="fa-solid fa-users" class="text-[#BEEA4E]" />
              <span>Ghép đội & Giao lưu</span>
            </RouterLink>

            <RouterLink
              to="/owner/register"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-[#b0df3c] transition shadow-sm"
            >
              <font-awesome-icon icon="fa-solid fa-building-columns" />
              <span>Dành cho chủ sân</span>
            </RouterLink>
          </div>
        </div>

        <!-- Main Headline & Subtitle -->
        <div class="space-y-4 max-w-3xl mx-auto mt-2">
          <h1 class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-white leading-tight drop-shadow-md">
            Đặt sân dễ dàng<br />
            <span class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1">
              Chơi thể thao thả ga
            </span>
          </h1>

          <p class="max-w-2xl mx-auto text-sm sm:text-base text-slate-200 font-medium leading-relaxed drop-shadow">
            Tìm sân nhanh chóng, cập nhật lịch trống theo thời gian thực, bảng giá công khai và kết nối cộng đồng người chơi thể thao trên toàn quốc.
          </p>
        </div>

        <!-- Apple iOS / visionOS Pure Crystal Translucent Optical Console -->
        <div class="mt-10 relative z-30 mx-auto w-full max-w-5xl group glass-search-capsule">

          <!-- Main Pure Translucent Crystal Glass Body (100% See-Through to Live Video) -->
          <div class="relative rounded-[2.25rem] lg:rounded-full border border-white/35 bg-black/15 backdrop-blur-xl backdrop-saturate-150 p-2 lg:p-2.5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),inset_0_1.5px_2px_0_rgba(255,255,255,0.65),inset_0_-1px_2px_0_rgba(0,0,0,0.4)] text-left transition-all duration-300">
            
            <!-- Specular Top Rim Reflection Line -->
            <div class="pointer-events-none absolute top-0 inset-x-12 h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent"></div>

            <form class="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-0" @submit.prevent="handleSearch">
              
              <!-- 1. Search Keyword Lens Segment -->
              <div class="flex-1 min-w-0 rounded-2xl lg:rounded-full px-4 py-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white/[0.08] hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] focus-within:bg-white/[0.14] focus-within:shadow-[inset_0_1px_2px_rgba(255,255,255,0.5)] group/seg">
                <label for="search-keyword" class="block text-[10px] font-black uppercase tracking-[0.16em] text-slate-300 group-hover/seg:text-white transition cursor-pointer">
                  Tên sân / Địa chỉ
                </label>
                <div class="mt-0.5 flex items-center gap-2.5">
                  <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[#BEEA4E] shadow-[0_0_8px_rgba(190,234,78,0.3),inset_0_1px_1px_rgba(255,255,255,0.6)] border border-white/25 shrink-0">
                    <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-[11px]" />
                  </span>
                  <input
                    id="search-keyword"
                    v-model="form.keyword"
                    type="text"
                    placeholder="Nhập tên sân, đường, quận..."
                    class="main-search-input w-full !border-0 !bg-transparent !p-0 !shadow-none !outline-none text-xs sm:text-sm font-extrabold text-white placeholder:text-slate-300/60 placeholder:font-medium truncate"
                  />
                  <button
                    v-if="form.keyword"
                    type="button"
                    class="text-slate-300 hover:text-white p-0.5 ml-0.5 cursor-pointer transition shrink-0"
                    @click="form.keyword = ''"
                  >
                    <font-awesome-icon icon="fa-solid fa-xmark" class="text-xs" />
                  </button>
                </div>
              </div>

              <!-- Hairline Optical Divider -->
              <div class="hidden lg:block h-8 w-[1.5px] bg-gradient-to-b from-white/5 via-white/30 to-white/5 shrink-0 mx-0.5"></div>

              <!-- 2. Sport Select Custom Dropdown -->
              <div
                class="lg:w-[22%] min-w-0 rounded-2xl lg:rounded-full px-4 py-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white/[0.08] hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] focus-within:bg-white/[0.14] group/seg relative"
                :class="{ 'z-50': activeDropdown === 'sport' }"
              >
                <label class="block text-[10px] font-black uppercase tracking-[0.16em] text-slate-300 group-hover/seg:text-white transition cursor-pointer" @click.stop="toggleDropdown('sport')">
                  Bộ môn
                </label>
                <div
                  class="mt-0.5 flex items-center justify-between gap-2 cursor-pointer select-none"
                  @click.stop="toggleDropdown('sport')"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[#BEEA4E] shadow-[0_0_8px_rgba(190,234,78,0.3),inset_0_1px_1px_rgba(255,255,255,0.6)] border border-white/25 shrink-0">
                      <font-awesome-icon :icon="['fas', selectedSportIcon]" class="text-[11px]" />
                    </span>
                    <span class="text-xs sm:text-sm font-extrabold text-white truncate">
                      {{ selectedSportLabel }}
                    </span>
                  </div>
                  <span class="text-slate-300 transition-transform duration-300 shrink-0" :class="{ 'rotate-180 text-[#BEEA4E]': activeDropdown === 'sport' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </div>

                <!-- Custom Popover Menu (Solid White, Black Text) -->
                <transition
                  enter-active-class="transition duration-200 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-2"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-150 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-2"
                >
                  <div
                    v-if="activeDropdown === 'sport'"
                    class="absolute top-[calc(100%+14px)] left-0 w-64 rounded-2xl bg-white border border-slate-200/90 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
                    @click.stop
                  >
                    <div class="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1 flex items-center justify-between">
                      <span>Chọn môn thể thao</span>
                      <span class="text-[9px] text-slate-900 font-extrabold bg-slate-100 px-2 py-0.5 rounded-full">{{ sportsList.length }} môn</span>
                    </div>
                    <div class="max-h-[280px] overflow-y-auto flex flex-col gap-1 pr-1 custom-dropdown-scrollbar">
                      <button
                        v-for="s in sportsList"
                        :key="s.value"
                        type="button"
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="form.sport === s.value ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectSport(s.value)"
                      >
                        <div class="flex items-center gap-2.5 min-w-0">
                          <span class="flex h-6 w-6 items-center justify-center rounded-lg text-[11px] shrink-0" :class="form.sport === s.value ? 'text-slate-950 bg-black/10' : 'text-slate-500 bg-slate-100 group-hover/item:text-slate-950 group-hover/item:bg-slate-200'">
                            <font-awesome-icon :icon="['fas', s.icon.replace('fa-', '')]" />
                          </span>
                          <span class="text-xs truncate">{{ s.label }}</span>
                        </div>
                        <font-awesome-icon v-if="form.sport === s.value" icon="fa-solid fa-check" class="text-xs text-slate-950 shrink-0 ml-2" />
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- Hairline Optical Divider -->
              <div class="hidden lg:block h-8 w-[1.5px] bg-gradient-to-b from-white/5 via-white/30 to-white/5 shrink-0 mx-0.5"></div>

              <!-- 3. Region Select Custom Dropdown -->
              <div
                class="lg:w-[18%] min-w-0 rounded-2xl lg:rounded-full px-4 py-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white/[0.08] hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] focus-within:bg-white/[0.14] group/seg relative"
                :class="{ 'z-50': activeDropdown === 'region' }"
              >
                <label class="block text-[10px] font-black uppercase tracking-[0.16em] text-slate-300 group-hover/seg:text-white transition cursor-pointer" @click.stop="toggleDropdown('region')">
                  Khu vực
                </label>
                <div
                  class="mt-0.5 flex items-center justify-between gap-2 cursor-pointer select-none"
                  @click.stop="toggleDropdown('region')"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[#BEEA4E] shadow-[0_0_8px_rgba(190,234,78,0.3),inset_0_1px_1px_rgba(255,255,255,0.6)] border border-white/25 shrink-0">
                      <font-awesome-icon icon="fa-solid fa-compass" class="text-[11px]" />
                    </span>
                    <span class="text-xs sm:text-sm font-extrabold text-white truncate">
                      {{ selectedRegionLabel }}
                    </span>
                  </div>
                  <span class="text-slate-300 transition-transform duration-300 shrink-0" :class="{ 'rotate-180 text-[#BEEA4E]': activeDropdown === 'region' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </div>

                <!-- Custom Popover Menu (Solid White, Black Text) -->
                <transition
                  enter-active-class="transition duration-200 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-2"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-150 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-2"
                >
                  <div
                    v-if="activeDropdown === 'region'"
                    class="absolute top-[calc(100%+14px)] left-0 w-56 rounded-2xl bg-white border border-slate-200/90 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-1 text-slate-900"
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
                        class="flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all duration-150 group/item cursor-pointer"
                        :class="(form.region === r || (!form.region && r === 'Tất cả')) ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectRegion(r)"
                      >
                        <div class="flex items-center gap-2.5">
                          <span class="h-2 w-2 rounded-full" :class="(form.region === r || (!form.region && r === 'Tất cả')) ? 'bg-slate-950' : 'bg-slate-400 group-hover/item:bg-slate-950'"></span>
                          <span class="text-xs">{{ r }}</span>
                        </div>
                        <font-awesome-icon v-if="(form.region === r || (!form.region && r === 'Tất cả'))" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- Hairline Optical Divider -->
              <div class="hidden lg:block h-8 w-[1.5px] bg-gradient-to-b from-white/5 via-white/30 to-white/5 shrink-0 mx-0.5"></div>

              <!-- 4. Province Select Custom Dropdown -->
              <div
                class="lg:w-[20%] min-w-0 rounded-2xl lg:rounded-full px-4 py-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white/[0.08] hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] focus-within:bg-white/[0.14] group/seg relative"
                :class="{ 'z-50': activeDropdown === 'province' }"
              >
                <label class="block text-[10px] font-black uppercase tracking-[0.16em] text-slate-300 group-hover/seg:text-white transition cursor-pointer" @click.stop="toggleDropdown('province')">
                  Tỉnh thành
                </label>
                <div
                  class="mt-0.5 flex items-center justify-between gap-2 cursor-pointer select-none"
                  @click.stop="toggleDropdown('province')"
                >
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[#BEEA4E] shadow-[0_0_8px_rgba(190,234,78,0.3),inset_0_1px_1px_rgba(255,255,255,0.6)] border border-white/25 shrink-0">
                      <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[11px]" />
                    </span>
                    <span class="text-xs sm:text-sm font-extrabold text-white truncate">
                      {{ selectedProvinceLabel }}
                    </span>
                  </div>
                  <span class="text-slate-300 transition-transform duration-300 shrink-0" :class="{ 'rotate-180 text-[#BEEA4E]': activeDropdown === 'province' }">
                    <font-awesome-icon icon="fa-solid fa-chevron-down" class="text-[10px]" />
                  </span>
                </div>

                <!-- Custom Popover Menu (Solid White, Black Text) -->
                <transition
                  enter-active-class="transition duration-200 ease-out"
                  enter-from-class="transform scale-95 opacity-0 -translate-y-2"
                  enter-to-class="transform scale-100 opacity-100 translate-y-0"
                  leave-active-class="transition duration-150 ease-in"
                  leave-from-class="transform scale-100 opacity-100 translate-y-0"
                  leave-to-class="transform scale-95 opacity-0 -translate-y-2"
                >
                  <div
                    v-if="activeDropdown === 'province'"
                    class="absolute top-[calc(100%+14px)] right-0 lg:left-0 w-64 sm:w-72 rounded-2xl bg-white border border-slate-200/90 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.35),0_0_0_1px_rgba(0,0,0,0.05)] z-[999] flex flex-col gap-2 text-slate-900"
                    @click.stop
                  >
                    <!-- Quick Province Filter Input -->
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
                        :class="(form.province === p || (!form.province && p === 'Tất cả')) ? 'bg-[#BEEA4E] text-slate-950 font-black shadow-sm' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 font-bold hover:translate-x-1'"
                        @click="selectProvince(p)"
                      >
                        <div class="flex items-center gap-2">
                          <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[10px]" :class="(form.province === p || (!form.province && p === 'Tất cả')) ? 'text-slate-950' : 'text-slate-400 group-hover/item:text-slate-950'" />
                          <span class="text-xs">{{ p }}</span>
                        </div>
                        <font-awesome-icon v-if="(form.province === p || (!form.province && p === 'Tất cả'))" icon="fa-solid fa-check" class="text-xs text-slate-950" />
                      </button>

                      <div v-if="!filteredProvinces.length" class="py-4 text-center text-xs text-slate-500 font-medium">
                        Không tìm thấy tỉnh thành "{{ provinceSearch }}"
                      </div>
                    </div>
                  </div>
                </transition>
              </div>

              <!-- 5. Rotating Conic Border CTA Button -->
              <div class="lg:pl-2 shrink-0">
                <button
                  type="submit"
                  class="rotating-border-btn w-full lg:w-auto transition-transform hover:-translate-y-0.5 active:scale-95 group/btn"
                >
                  <span class="rotating-border-btn-inner">
                    <font-awesome-icon icon="fa-solid fa-magnifying-glass" class="text-xs transition-transform group-hover/btn:scale-125" />
                    <span>Tìm sân</span>
                  </span>
                </button>
              </div>

            </form>

          </div>
        </div>

        <!-- Trust Badges & Live Stats Row -->
        <div class="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs font-bold text-slate-200">
          <span class="inline-flex items-center gap-2 rounded-full bg-slate-900/60 backdrop-blur-md border border-white/10 px-3.5 py-1.5 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-check" class="text-[#BEEA4E] text-xs" />
            <span>Không lo trùng lịch</span>
          </span>
          <span class="inline-flex items-center gap-2 rounded-full bg-slate-900/60 backdrop-blur-md border border-white/10 px-3.5 py-1.5 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-bolt" class="text-[#BEEA4E] text-xs" />
            <span>Xác nhận tức thì 24/7</span>
          </span>
          <span class="inline-flex items-center gap-2 rounded-full bg-slate-900/60 backdrop-blur-md border border-white/10 px-3.5 py-1.5 shadow-sm">
            <font-awesome-icon icon="fa-solid fa-shield-halved" class="text-[#BEEA4E] text-xs" />
            <span>Đối tác uy tín 100%</span>
          </span>
          <span class="inline-flex items-center gap-2 rounded-full bg-slate-900/60 backdrop-blur-md border border-white/10 px-3.5 py-1.5 shadow-sm">
            <span>Hơn <strong class="text-[#BEEA4E] font-display text-sm">{{ totalVenues || 10 }}+</strong> sân bãi trên <strong class="text-[#BEEA4E] font-display text-sm">{{ totalProvinces || 5 }}+</strong> tỉnh thành</span>
          </span>
        </div>

      </div>
    </header>

    
    <section v-if="recommendedVenues.length" class="py-12 bg-gradient-to-b from-[#F3FCE0]/50 to-white border-y border-slate-200/80 px-4 sm:px-6 lg:px-8">
      <div class="max-w-7xl mx-auto">
        <div class="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200/80 mb-8">
          <div>
            <span class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#76933d] mb-1">
              <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" />
              <span>{{ isPersonalizedVenues ? 'Cá nhân hóa đa tiêu chí & Haversine GPS' : 'Hệ thống Đề xuất Thông minh' }}</span>
            </span>
            <h2 class="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-slate-900">
              Đề xuất sân phù hợp với bạn
            </h2>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-xl border border-slate-900/15 bg-[#BEEA4E] hover:bg-[#b0df3c] px-4 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition cursor-pointer"
            :disabled="locatingHomeGps"
            @click="locateAndRecommendVenues"
          >
            <font-awesome-icon
              icon="fa-solid fa-location-crosshairs"
              class="text-xs"
              :class="{ 'animate-spin': locatingHomeGps }"
            />
            <span>{{ locatingHomeGps ? 'Đang định vị...' : homeUserCoords ? 'Đã xếp theo GPS gần tôi' : 'Gợi ý theo vị trí GPS của tôi' }}</span>
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <GlassTiltVenueCard
            v-for="rv in recommendedVenues"
            :key="`rec-venue-${rv._id}`"
            :venue="rv"
          />
        </div>
      </div>
    </section>

    <section class="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div class="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 mb-8">
        <div>
          <span class="text-xs font-extrabold uppercase tracking-widest text-[#76933d] block mb-1">
            Danh mục bộ môn
          </span>
          <h2 class="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-slate-900">
            Khám phá theo môn thể thao
          </h2>
        </div>

        <RouterLink
          to="/search"
          class="text-xs font-bold text-slate-700 hover:text-slate-950 flex items-center gap-1.5 transition"
        >
          <span>Xem tất cả danh mục</span>
          <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[10px]" />
        </RouterLink>
      </div>

      <!-- Categories Grid (Real Venue Count per Sport) -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div
          v-for="sport in sportsList.filter(s => s.value)"
          :key="sport.value"
          class="group flex flex-col items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm hover:border-[#BEEA4E] hover:shadow-lg hover:-translate-y-1 transition duration-200 cursor-pointer"
          @click="selectSportQuick(sport.value)"
        >
          <!-- Sport Icon -->
          <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-950 group-hover:scale-110 group-hover:bg-[#BEEA4E] transition duration-200 shadow-sm">
            <font-awesome-icon :icon="['fas', sport.icon.replace('fa-', '')]" class="text-xl" />
          </div>

          <div class="mt-4">
            <h3 class="font-display text-sm font-extrabold uppercase text-slate-900 group-hover:text-emerald-700 transition">
              {{ sport.label }}
            </h3>
            <p class="mt-0.5 text-[11px] font-bold text-slate-500">
              {{ getSportCount(sport.label) }}
            </p>
          </div>

          <div class="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 group-hover:text-slate-950">
            <span>Xem sân</span>
            <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[8px] group-hover:translate-x-0.5 transition" />
          </div>
        </div>
      </div>
    </section>

    <section class="py-14 border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div class="max-w-7xl mx-auto">
        
        <div class="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-200 mb-8">
          <div>
            <span class="text-xs font-extrabold uppercase tracking-widest text-[#76933d] block mb-1">
              Gợi ý hàng đầu
            </span>
            <h2 class="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-slate-900">
              Sân thể thao nổi bật
            </h2>
          </div>

          <RouterLink
            to="/search"
            class="text-xs font-bold text-slate-700 hover:text-slate-950 flex items-center gap-1.5 transition"
          >
            <span>Tất cả sân trên hệ thống</span>
            <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[10px]" />
          </RouterLink>
        </div>

        <!-- Venue Loading -->
        <div v-if="loadingVenues" class="py-12 text-center">
          <div class="inline-block h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#76933d]"></div>
          <p class="mt-2 text-xs font-bold uppercase text-slate-500">Đang tải danh sách sân...</p>
        </div>

        <!-- Venue Cards Grid with 3D Glass Tilt -->
        <div v-else-if="featuredVenues.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <GlassTiltVenueCard
            v-for="v in featuredVenues"
            :key="v._id"
            :venue="v"
          />
        </div>

        <div v-else class="py-12 text-center text-slate-500 text-sm font-medium">
          Chưa có sân thể thao nào được duyệt hiển thị.
        </div>

      </div>
    </section>


    <section class="py-14 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div class="relative overflow-hidden rounded-3xl border-2 border-slate-900/10 bg-gradient-to-br from-white via-[#F3FCE0]/40 to-white p-8 sm:p-12 shadow-xl shadow-slate-200/80">
        
        <!-- Glow Orbs -->
        <div class="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#BEEA4E]/30 blur-3xl"></div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          
          <div class="lg:col-span-8 space-y-3">
            <div class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E]/60 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm">
              <font-awesome-icon icon="fa-solid fa-users" />
              <span>Cộng đồng ghép đội PlayNEX</span>
            </div>

            <h2 class="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-slate-900 leading-tight">
              Thiếu người thi đấu?<br />
              <span class="inline-block bg-[#BEEA4E] px-2.5 py-0.5 text-slate-950 rounded-lg transform -rotate-1 shadow-sm mt-1">
                Tìm chiến hữu ngay.
              </span>
            </h2>

            <p class="max-w-xl text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
              Giao lưu, tìm đối tác solo cầu lông, pickleball, tennis hoặc giao hữu sân bóng đá 7 người. Đăng tin và kết nối nhanh chóng chỉ với 1 chạm.
            </p>
          </div>

          <div class="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
            <RouterLink
              to="/community"
              class="flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 px-6 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition-all duration-200 hover:-translate-y-0.5 text-center"
            >
              <font-awesome-icon icon="fa-solid fa-users" />
              <span>Đến bảng tin cộng đồng</span>
            </RouterLink>

            <RouterLink
              to="/search"
              class="flex items-center justify-center gap-2 rounded-2xl bg-white hover:bg-slate-50 py-3.5 px-6 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 border border-slate-300 shadow-sm transition text-center"
            >
              <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
              <span>Khám phá danh sách sân</span>
            </RouterLink>
          </div>

        </div>

      </div>
    </section>

    <section class="py-14 border-t border-slate-200 bg-slate-950 text-white px-4 sm:px-6 lg:px-8">
      <div class="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        
        <div class="lg:col-span-8 space-y-3">
          <span class="text-xs font-extrabold uppercase tracking-widest text-[#BEEA4E] block">
            Dành cho chủ cơ sở sân
          </span>
          <h3 class="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-white">
            Quản lý lịch đặt & Gia tăng doanh thu sân bãi
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 font-medium max-w-2xl leading-relaxed">
            Hệ thống quản lý thông minh giúp chủ sân kiểm soát lịch trống theo thời gian thực, ngăn chặn trùng lịch, tự động hóa quy trình booking và tiếp cận hàng ngàn khách hàng thể thao mỗi ngày.
          </p>
        </div>

        <div class="lg:col-span-4 flex sm:justify-end">
          <RouterLink
            to="/owner/register"
            class="inline-flex items-center gap-2.5 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-6 py-4 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-lg transition-all duration-200 hover:-translate-y-0.5"
          >
            <font-awesome-icon icon="fa-solid fa-building-columns" />
            <span>Đăng ký hợp tác chủ sân</span>
            <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-xs ml-1" />
          </RouterLink>
        </div>

      </div>
    </section>

  </div>
</template>

<style scoped>
@keyframes fallDownSway {
  0% {
    transform: translateY(0) translateX(0) rotate(0deg) scale(0.85);
    opacity: 0;
  }
  15% {
    opacity: var(--max-op, 0.4);
    transform: translateY(120px) translateX(calc(var(--drift, 20px) * 0.3)) rotate(calc(var(--rot, 360deg) * 0.2)) scale(1);
  }
  50% {
    opacity: var(--max-op, 0.4);
    transform: translateY(380px) translateX(calc(var(--drift, 20px) * -0.5)) rotate(calc(var(--rot, 360deg) * 0.6)) scale(1.05);
  }
  85% {
    opacity: var(--max-op, 0.4);
    transform: translateY(620px) translateX(calc(var(--drift, 20px) * 0.8)) rotate(calc(var(--rot, 360deg) * 0.9)) scale(0.95);
  }
  100% {
    transform: translateY(820px) translateX(var(--drift, 20px)) rotate(var(--rot, 360deg)) scale(0.8);
    opacity: 0;
  }
}

.falling-icon {
  animation-name: fallDownSway;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform, opacity;
}

.glass-search-capsule .main-search-input {
  border: 0 !important;
  outline: none !important;
  background: transparent !important;
  box-shadow: none !important;
  padding: 0 !important;
  border-radius: 0 !important;
  color: #ffffff !important;
  font-weight: 800 !important;
  line-height: 1.25 !important;
}

.glass-search-capsule .main-search-input::placeholder {
  color: rgba(226, 232, 240, 0.75) !important;
  font-weight: 500 !important;
}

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

/* =========================================================
   ROTATING CONIC GRADIENT BORDER BUTTON
   ========================================================= */
.rotating-border-btn {
  position: relative;
  overflow: hidden;
  padding: 2px;
  border-radius: 9999px;
  background: transparent;
  display: inline-flex;
  cursor: pointer;
  box-shadow: 0 10px 25px -5px rgba(190, 234, 78, 0.6), 0 0 20px rgba(190, 234, 78, 0.3);
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.rotating-border-btn:hover {
  box-shadow: 0 14px 35px -4px rgba(190, 234, 78, 0.9), 0 0 30px rgba(0, 247, 255, 0.4);
}

.rotating-border-btn:hover::before {
  animation-duration: 0.9s;
}

.rotating-border-btn::before {
  content: '';
  position: absolute;
  top: -150%;
  left: -150%;
  width: 400%;
  height: 400%;
  background: conic-gradient(
    transparent 0deg,
    #BEEA4E 60deg,
    #00f7ff 120deg,
    #ffffff 180deg,
    transparent 240deg
  );
  animation: rotateConic 1.4s linear infinite;
}

@keyframes rotateConic {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.rotating-border-btn-inner {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.625rem;
  width: 100%;
  height: 100%;
  border-radius: 9999px;
  background: linear-gradient(135deg, #BEEA4E 0%, #d4fa6a 50%, #BEEA4E 100%);
  color: #020617;
  font-family: inherit;
  font-weight: 900;
  font-size: 0.875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 0.875rem 1.75rem;
  box-shadow: inset 0 1.5px 1px rgba(255, 255, 255, 0.9);
}

/* =========================================================
   CUSTOM WHITE DROPDOWN SCROLLBAR
   ========================================================= */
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

