import { ref } from 'vue'

/**
 * Composable debounce giúp trì hoãn việc gọi hàm (hữu ích cho search input).
 * @param {Function} fn - Hàm cần debounce
 * @param {number} delay - Thời gian trễ tính bằng ms
 */
export function useDebounce(fn, delay = 300) {
  const timeoutId = ref(null)

  const debouncedFn = (...args) => {
    if (timeoutId.value) {
      clearTimeout(timeoutId.value)
    }
    timeoutId.value = setTimeout(() => {
      fn(...args)
    }, delay)
  }

  const cancel = () => {
    if (timeoutId.value) {
      clearTimeout(timeoutId.value)
    }
  }

  return {
    debouncedFn,
    cancel,
  }
}
