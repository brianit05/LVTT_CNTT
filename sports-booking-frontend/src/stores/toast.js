import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToastStore = defineStore('toast', () => {
  const message = ref('')
  const type = ref('info') // 'info' | 'success' | 'warning' | 'error'
  let timer = null

  const show = (msg, toastType = 'warning', duration = 5000) => {
    message.value = msg
    type.value = toastType

    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      message.value = ''
    }, duration)
  }

  const hide = () => {
    message.value = ''
    if (timer) clearTimeout(timer)
  }

  return {
    message,
    type,
    show,
    hide,
  }
})
