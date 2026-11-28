<template>
  <div class="flex flex-col items-center justify-center p-8 space-y-3">
    <div
      class="animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600"
      :class="sizeClasses[size] || sizeClasses.md"
    ></div>
    <p v-if="text" class="text-sm font-medium text-slate-500">{{ text }}</p>
  </div>
</template>

<script setup>
defineProps({
  size: { type: String, default: 'md' },
  text: { type: String, default: 'Đang tải...' },
})

const sizeClasses = {
  sm: 'h-6 w-6',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
}
</script>
