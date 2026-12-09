<script setup>
defineProps({
  isOpen: { type: Boolean, default: false },
  title: { type: String, default: 'Từ chối yêu cầu' },
  badge: { type: String, default: 'Kiểm duyệt hệ thống' },
  targetName: { type: String, default: '' },
  targetLabel: { type: String, default: 'Đối tượng kiểm duyệt:' },
  reason: { type: String, default: '' },
  placeholder: { type: String, default: 'Nhập lý do cụ thể gửi thông báo đến người dùng (bắt buộc)...' },
  loading: { type: Boolean, default: false },
  confirmText: { type: String, default: 'Xác nhận thực hiện' },
  reasonLabel: { type: String, default: 'Lý do xử lý / Ghi chú gửi thông báo' },
})

defineEmits(['close', 'update:reason', 'confirm'])
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4" @click.self="$emit('close')">
    <div class="w-full max-w-md rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-2xl relative overflow-hidden text-slate-900 animate-in fade-in zoom-in-95 duration-200">
      
      <!-- Top Neon Accent Line -->
      <div class="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-rose-500 via-amber-500 to-[#BEEA4E]"></div>

      <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
        <div>
          <span class="text-[10px] uppercase font-black tracking-wider text-rose-600 block">{{ badge }}</span>
          <h3 class="font-display text-base sm:text-lg font-extrabold uppercase text-slate-900">{{ title }}</h3>
        </div>
        <button
          type="button"
          class="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
          @click="$emit('close')"
        >
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <div class="space-y-4">
        <div v-if="targetName" class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
          <span class="text-slate-500 font-bold block mb-1">{{ targetLabel }}</span>
          <strong class="text-slate-900 block font-bold text-sm leading-snug">{{ targetName }}</strong>
        </div>

        <div>
          <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5">
            {{ reasonLabel }} <span class="text-rose-600">*</span>:
          </label>
          <textarea
            :value="reason"
            rows="3"
            class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
            :placeholder="placeholder"
            @input="$emit('update:reason', $event.target.value)"
          ></textarea>
        </div>
      </div>

      <div class="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer"
          @click="$emit('close')"
        >
          Hủy bỏ
        </button>
        <button
          type="button"
          class="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer disabled:opacity-50"
          :disabled="!reason.trim() || loading"
          @click="$emit('confirm')"
        >
          {{ loading ? 'Đang xử lý...' : confirmText }}
        </button>
      </div>

    </div>
  </div>
</template>
