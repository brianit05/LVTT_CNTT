import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../services/api'
import { useAuthStore } from './auth'

export const useChatStore = defineStore('chat', () => {
  const friends = ref([])
  const requests = ref([])
  const isLoading = ref(false)
  let pollInterval = null

  const auth = useAuthStore()

  const totalUnreadCount = computed(() => {
    return friends.value.reduce((sum, f) => sum + (f.unread_count || 0), 0)
  })

  const hasUnread = computed(() => totalUnreadCount.value > 0)

  async function fetchSocialData() {
    if (!auth.isAuthenticated) {
      friends.value = []
      requests.value = []
      return
    }

    try {
      const { data } = await api.get('/social/friends')
      friends.value = data.data.friends || []
      requests.value = data.data.requests || []
    } catch (e) {
      // silently ignore or retry on next tick
    }
  }

  function markFriendRead(friendId) {
    const friend = friends.value.find(
      (f) => String(f.user?._id) === String(friendId) || String(f.friendship_id) === String(friendId)
    )
    if (friend) {
      friend.unread_count = 0
    }
  }

  function startPolling(intervalMs = 3000) {
    if (pollInterval) clearInterval(pollInterval)
    fetchSocialData()
    pollInterval = setInterval(() => {
      if (auth.isAuthenticated) {
        fetchSocialData()
      }
    }, intervalMs)
  }

  function stopPolling() {
    if (pollInterval) {
      clearInterval(pollInterval)
      pollInterval = null
    }
  }

  return {
    friends,
    requests,
    isLoading,
    totalUnreadCount,
    hasUnread,
    fetchSocialData,
    markFriendRead,
    startPolling,
    stopPolling,
  }
})
