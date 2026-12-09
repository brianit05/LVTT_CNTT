<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { formatVND } from '../../services/pricing'

const props = defineProps({
  venue: {
    type: Object,
    required: true,
  },
})

const router = useRouter()
const defaultVenueImage =
  'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=85'

const cardRef = ref(null)
const rotateX = ref(0)
const rotateY = ref(0)
const scale = ref(1)
const glareX = ref(50)
const glareY = ref(50)
const isHovered = ref(false)

const transformStyle = computed(() => {
  if (!isHovered.value) {
    return {
      transform: 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
      transition: 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.5s ease',
    }
  }
  return {
    transform: `perspective(1000px) rotateX(${rotateX.value}deg) rotateY(${rotateY.value}deg) scale3d(${scale.value}, ${scale.value}, ${scale.value})`,
    transition: 'transform 0.08s ease-out, box-shadow 0.2s ease',
  }
})

const glareStyle = computed(() => {
  if (!isHovered.value) return { opacity: 0 }
  return {
    opacity: 0.5,
    background: `radial-gradient(circle at ${glareX.value}% ${glareY.value}%, rgba(255, 255, 255, 0.45) 0%, rgba(190, 234, 78, 0.2) 30%, transparent 65%)`,
    transition: 'opacity 0.2s ease',
  }
})

function onMouseMove(e) {
  if (!cardRef.value) return
  const rect = cardRef.value.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  const xPct = (x / rect.width - 0.5) * 2
  const yPct = (y / rect.height - 0.5) * 2

  const maxTilt = 10
  rotateX.value = Number((-yPct * maxTilt).toFixed(2))
  rotateY.value = Number((xPct * maxTilt).toFixed(2))
  scale.value = 1.025
  glareX.value = Number(((x / rect.width) * 100).toFixed(1))
  glareY.value = Number(((y / rect.height) * 100).toFixed(1))
}

function onMouseEnter() {
  isHovered.value = true
}

function onMouseLeave() {
  isHovered.value = false
  rotateX.value = 0
  rotateY.value = 0
  scale.value = 1
}

function navigateToDetail() {
  router.push({ name: 'venue-detail', params: { id: props.venue.slug || props.venue._id } })
}

const venueImg = computed(() => props.venue?.images?.[0] || defaultVenueImage)

const courtCount = computed(() => props.venue?.courts?.length || props.venue?.court_count || 1)

const lowestPrice = computed(() => {
  if (props.venue?.price_per_hour) return props.venue.price_per_hour
  if (props.venue?.courts?.length) {
    const prices = props.venue.courts
      .map((c) => c.defaultPricePerHour || c.price_per_hour || 0)
      .filter(Boolean)
    if (prices.length) return Math.min(...prices)
  }
  return 100000
})

const hasRating = computed(() => Number(props.venue?.rating || 0) > 0)
</script>

<template>
  <article
    ref="cardRef"
    role="link"
    tabindex="0"
    class="tilt-card-wrapper group relative flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-md hover:border-[#BEEA4E] hover:shadow-[0_22px_45px_-10px_rgba(0,0,0,0.18),0_0_25px_rgba(190,234,78,0.2)] cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#96c421]"
    :style="transformStyle"
    @click="navigateToDetail"
    @keydown.enter="navigateToDetail"
    @mousemove="onMouseMove"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <!-- Dynamic 3D Glare Reflection Layer -->
    <div
      class="pointer-events-none absolute inset-0 z-30 rounded-2xl mix-blend-overlay overflow-hidden"
      :style="glareStyle"
    ></div>

    <div class="tilt-card-inner flex flex-col h-full rounded-2xl overflow-hidden">
      <!-- Image Area -->
      <div class="relative h-48 w-full overflow-hidden bg-slate-900">
        <img
          :src="venueImg"
          :alt="venue.name"
          class="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
          loading="lazy"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"></div>

        <!-- Rating & Match Score Badges -->
        <div class="absolute top-3 right-3 z-20 layer-pop-3d flex flex-col items-end gap-1.5">
          <span class="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-black text-slate-900 shadow-md backdrop-blur border border-white/60">
            <font-awesome-icon icon="fa-solid fa-star" class="text-amber-500 text-[10px]" />
            <span>{{ hasRating ? Number(venue.rating).toFixed(1) : 'Mới' }}</span>
          </span>
          <span
            v-if="venue.matchScore"
            class="inline-flex items-center gap-1 rounded-full bg-[#BEEA4E] px-2.5 py-0.5 text-[10px] font-black text-slate-950 shadow-md border border-slate-950/15"
          >
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[9px]" />
            <span>Phù hợp {{ venue.matchScore }}%</span>
          </span>
        </div>

        <!-- Sport Badge Tag -->
        <div class="absolute top-3 left-3 flex flex-wrap gap-1.5 z-20 layer-pop-3d">
          <span
            v-for="sport in (venue.sports || ['Thể thao']).slice(0, 1)"
            :key="sport"
            class="rounded-full bg-slate-950/85 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#BEEA4E] backdrop-blur border border-white/15 shadow-sm"
          >
            {{ sport }}
          </span>
          <span
            v-if="(venue.sports || []).length > 1"
            class="rounded-full bg-slate-900/70 px-2 py-0.5 text-[9px] font-bold text-slate-200 backdrop-blur"
          >
            +{{ (venue.sports || []).length - 1 }}
          </span>
        </div>

        <!-- Location Bottom Strip -->
        <div class="absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between gap-2">
          <p class="text-[11px] font-bold text-white/95 flex items-center gap-1.5 truncate drop-shadow">
            <font-awesome-icon icon="fa-solid fa-location-dot" class="text-[#BEEA4E] text-[11px]" />
            <span>{{ venue.province || venue.region || 'Toàn quốc' }}</span>
          </p>
          <span
            v-if="typeof venue.distanceKm === 'number'"
            class="shrink-0 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur shadow-sm"
          >
            {{ venue.distanceKm }} km
          </span>
        </div>
      </div>

      <!-- Text & Pricing Area -->
      <div class="flex flex-1 flex-col justify-between p-4 bg-white">
        <div>
          <h3 class="font-display text-base font-black uppercase tracking-tight text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1 layer-pop-subtle">
            {{ venue.name }}
          </h3>

          <p class="mt-1 text-xs text-slate-500 line-clamp-1">
            {{ venue.detailed_address || venue.address || 'Khu phức hợp thể thao tiêu chuẩn' }}
          </p>

          <p
            v-if="venue.matchReasons?.length"
            class="mt-2 inline-flex items-center gap-1 rounded-md bg-[#F3FCE0] border border-[#BEEA4E]/60 px-2 py-0.5 text-[10px] font-bold text-slate-800 line-clamp-1"
          >
            <font-awesome-icon icon="fa-solid fa-wand-magic-sparkles" class="text-[9px] text-[#76933d]" />
            <span>{{ venue.matchReasons[0] }}</span>
          </p>

          <!-- Highlights pill row -->
          <div class="mt-3 flex items-center gap-2 text-[11px] text-slate-600 flex-wrap">
            <span class="inline-flex items-center gap-1 font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
              <font-awesome-icon icon="fa-solid fa-layer-group" class="text-[#76933d] text-[10px]" />
              <span>{{ courtCount }} sân</span>
            </span>
            <span class="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
              <font-awesome-icon icon="fa-solid fa-clock" class="text-slate-500 text-[9px]" />
              <span>{{ venue.open_time || '06:00' }}–{{ venue.close_time || '22:00' }}</span>
            </span>
          </div>
        </div>

        <!-- Price & CTA Button -->
        <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 layer-pop-cta">
          <div>
            <span class="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Giá chỉ từ</span>
            <span class="font-display text-base font-black text-slate-950 group-hover:text-emerald-600 transition font-mono">
              {{ formatVND(lowestPrice) }}<span class="text-xs font-sans font-normal text-slate-500">/h</span>
            </span>
          </div>

          <span
            class="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 group-hover:bg-[#BEEA4E] px-3.5 py-2 text-xs font-extrabold text-[#BEEA4E] group-hover:text-slate-950 shadow-sm transition-all duration-200 transform group-hover:scale-105 group-hover:shadow-md"
          >
            <span>Đặt sân</span>
            <font-awesome-icon icon="fa-solid fa-arrow-right" class="text-[10px] group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.tilt-card-wrapper {
  transform-style: preserve-3d;
  will-change: transform;
}

.tilt-card-inner {
  transform-style: preserve-3d;
}

.layer-pop-3d {
  transform: translateZ(28px);
}

.layer-pop-subtle {
  transform: translateZ(16px);
}

.layer-pop-cta {
  transform: translateZ(24px);
}
</style>
