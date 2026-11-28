<template>
  <div v-if="modelValue" class="fixed inset-0 z-50 overflow-y-auto">
    <div class="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
      <div class="fixed inset-0 transition-opacity bg-slate-900 bg-opacity-60" @click="close"></div>
      <span class="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>
      <div
        class="inline-block w-full max-w-lg p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl sm:align-middle"
      >
        <div class="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 class="text-lg font-semibold text-slate-900">{{ title }}</h3>
          <button @click="close" class="text-slate-400 hover:text-slate-600 focus:outline-none">
            <span class="text-xl">&times;</span>
          </button>
        </div>
        <div class="mt-4">
          <slot />
        </div>
        <div v-if="$slots.footer" class="mt-6 flex justify-end space-x-3 pt-3 border-t border-slate-100">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'close'])

const close = () => {
  emit('update:modelValue', false)
  emit('close')
}
</script>
