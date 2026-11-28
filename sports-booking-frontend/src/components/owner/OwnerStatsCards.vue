<template>
  <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
    <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tổng Doanh Thu</p>
        <h4 class="text-2xl font-bold text-slate-800 mt-1">{{ formatCurrency(totalRevenue) }}</h4>
        <span class="text-xs text-emerald-600 font-medium flex items-center mt-1">
          <span>&uarr; 12%</span>
          <span class="text-slate-400 ml-1">so với tháng trước</span>
        </span>
      </div>
      <div class="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
        &#128176;
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Lượt Đặt Sân</p>
        <h4 class="text-2xl font-bold text-slate-800 mt-1">{{ totalBookings }}</h4>
        <span class="text-xs text-emerald-600 font-medium flex items-center mt-1">
          <span>&uarr; 8 đơn</span>
          <span class="text-slate-400 ml-1">hôm nay</span>
        </span>
      </div>
      <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
        &#128197;
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tỉ Lệ Lấp Đầy</p>
        <h4 class="text-2xl font-bold text-slate-800 mt-1">{{ occupancyRate }}%</h4>
        <span class="text-xs text-blue-600 font-medium flex items-center mt-1">
          <span>Khung giờ vàng</span>
        </span>
      </div>
      <div class="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl">
        &#9878;
      </div>
    </div>

    <div class="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between">
      <div>
        <p class="text-xs font-semibold text-slate-400 uppercase tracking-wider">Đánh Giá Trung Bình</p>
        <h4 class="text-2xl font-bold text-slate-800 mt-1">{{ rating }} / 5.0</h4>
        <span class="text-xs text-amber-600 font-medium flex items-center mt-1">
          <span>&#9733;&#9733;&#9733;&#9733;&#9733;</span>
          <span class="text-slate-400 ml-1">({{ reviewCount }} lượt)</span>
        </span>
      </div>
      <div class="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl">
        &#11088;
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  totalRevenue: { type: Number, default: 0 },
  totalBookings: { type: Number, default: 0 },
  occupancyRate: { type: Number, default: 75 },
  rating: { type: Number, default: 4.8 },
  reviewCount: { type: Number, default: 24 },
})

const formatCurrency = (val) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0)
}
</script>
