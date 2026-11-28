<template>
  <div class="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-6">
    <div class="flex items-center justify-between pb-3 border-b border-slate-100">
      <h3 class="font-bold text-slate-800 text-base flex items-center">
        <span class="mr-2">&#9881;</span> Bộ lọc tìm kiếm
      </h3>
      <button @click="resetFilters" class="text-xs text-emerald-600 font-semibold hover:underline">
        Đặt lại
      </button>
    </div>

    <!-- Môn thể thao -->
    <div>
      <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Môn thể thao</h4>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="sport in sportsList"
          :key="sport.value"
          @click="toggleSport(sport.value)"
          :class="[
            'px-3 py-1.5 rounded-xl text-xs font-medium transition-all',
            selectedSports.includes(sport.value)
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          ]"
        >
          {{ sport.icon }} {{ sport.label }}
        </button>
      </div>
    </div>

    <!-- Khoảng giá -->
    <div>
      <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
        Mức giá / giờ (tối đa): {{ formatCurrency(maxPrice) }}
      </h4>
      <input
        type="range"
        v-model.number="maxPrice"
        min="50000"
        max="1000000"
        step="50000"
        class="w-full accent-emerald-600 cursor-pointer"
        @input="emitChange"
      />
    </div>

    <!-- Tiện ích -->
    <div>
      <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Tiện ích đi kèm</h4>
      <div class="space-y-2">
        <label v-for="amenity in amenitiesList" :key="amenity" class="flex items-center text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            :value="amenity"
            v-model="selectedAmenities"
            @change="emitChange"
            class="rounded text-emerald-600 focus:ring-emerald-500 mr-2"
          />
          {{ amenity }}
        </label>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const emit = defineEmits(['filter-change', 'reset'])

const sportsList = [
  { label: 'Bóng đá', value: 'football', icon: '⚽' },
  { label: 'Cầu lông', value: 'badminton', icon: '🏸' },
  { label: 'Pickleball', value: 'pickleball', icon: '🏓' },
  { label: 'Tennis', value: 'tennis', icon: '🎾' },
  { label: 'Bóng rổ', value: 'basketball', icon: '🏀' },
]

const amenitiesList = ['Wifi miễn phí', 'Bãi đỗ xe ô tô', 'Căng tin / Đồ uống', 'Phòng tắm nóng lạnh', 'Cho thuê dụng cụ']

const selectedSports = ref([])
const maxPrice = ref(500000)
const selectedAmenities = ref([])

const toggleSport = (sportVal) => {
  const index = selectedSports.value.indexOf(sportVal)
  if (index > -1) {
    selectedSports.value.splice(index, 1)
  } else {
    selectedSports.value.push(sportVal)
  }
  emitChange()
}

const emitChange = () => {
  emit('filter-change', {
    sports: selectedSports.value,
    maxPrice: maxPrice.value,
    amenities: selectedAmenities.value,
  })
}

const resetFilters = () => {
  selectedSports.value = []
  maxPrice.value = 500000
  selectedAmenities.value = []
  emit('reset')
}

const formatCurrency = (val) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0)
}
</script>
