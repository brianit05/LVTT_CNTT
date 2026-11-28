<template>
  <div class="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
    <div class="flex items-start space-x-3">
      <img
        :src="userAvatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix'"
        alt="Avatar"
        class="w-10 h-10 rounded-full object-cover border border-slate-200"
      />
      <div class="flex-1">
        <textarea
          v-model="content"
          placeholder="Bạn đang tìm đối thủ, tìm đồng đội hay muốn chia sẻ điều gì?"
          rows="3"
          class="w-full text-sm rounded-xl border border-slate-200 p-3 focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none"
        ></textarea>
        
        <div class="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
          <div class="flex items-center space-x-2 text-xs text-slate-500">
            <span class="px-2.5 py-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200">
              &#9917; Chọn môn thể thao
            </span>
            <span class="px-2.5 py-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200">
              &#128247; Đính kèm ảnh
            </span>
          </div>
          <button
            @click="handleSubmit"
            :disabled="!content.trim() || loading"
            class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50 transition-all"
          >
            {{ loading ? 'Đang đăng...' : 'Đăng bài' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  userAvatar: { type: String, default: '' },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['create-post'])
const content = ref('')

const handleSubmit = () => {
  if (!content.value.trim()) return
  emit('create-post', { content: content.value })
  content.value = ''
}
</script>
