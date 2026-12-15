import { defineStore } from 'pinia'
import api from '../services/api'
import { disconnectSocket } from '../services/notificationSocket'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(sessionStorage.getItem('sanviet_user') || localStorage.getItem('sanviet_user') || 'null'),
    token: sessionStorage.getItem('sanviet_token') || localStorage.getItem('sanviet_token') || null,
  }),

  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    isOwner: (state) => state.user?.role === 'owner' || state.user?.profile?.role === 'owner',
    isAdmin: (state) => state.user?.role === 'admin' || state.user?.profile?.role === 'admin',
    isPlayer: (state) => (state.user?.role === 'player' || !state.user?.role) && state.user?.role !== 'owner' && state.user?.role !== 'admin',
  },

  actions: {
    setSession(user, token, remember = true) {
      this.user = user
      this.token = token
      const storage = remember ? localStorage : sessionStorage
      const otherStorage = remember ? sessionStorage : localStorage
      otherStorage.removeItem('sanviet_user')
      otherStorage.removeItem('sanviet_token')
      storage.setItem('sanviet_user', JSON.stringify(user))
      storage.setItem('sanviet_token', token)
    },

    async login(email, password, remember = false) {
      const { data } = await api.post('/auth/login', { email, password })
      this.setSession(data.data.user, data.data.token, remember)
      return data.data.user
    },

    async register(payload) {
      const { data } = await api.post('/auth/register', payload)
      this.setSession(data.data.user, data.data.token)
      return data.data.user
    },

    async refreshUser() {
      if (!this.token) return null
      try {
        const { data } = await api.get('/auth/me')
        const user = data.data.user
        const profile = data.data.profile || null
        const membershipTier = data.data.membershipTier || null
        const activityStats = data.data.activityStats || null
        const mergedUser = profile
          ? {
              ...user,
              avatar: profile.avatar || user.avatar,
              role: user.role || profile.role,
              profile,
              membershipTier,
              activityStats,
            }
          : { ...user, membershipTier, activityStats }
        this.user = mergedUser
        const storage = sessionStorage.getItem('sanviet_token') ? sessionStorage : localStorage
        storage.setItem('sanviet_user', JSON.stringify(mergedUser))
        return mergedUser
      } catch (err) {
        if (err.response?.status === 401) {
          this.logout()
        }
        return this.user
      }
    },

    async updateProfile(payload) {
      const { data } = await api.put('/auth/profile', payload)
      const user = data.data.user
      const profile = data.data.profile || null
      const membershipTier = data.data.membershipTier || this.user?.membershipTier || null
      const activityStats = data.data.activityStats || this.user?.activityStats || null
      const mergedUser = profile
        ? {
            ...user,
            avatar: profile.avatar || user.avatar,
            role: user.role || profile.role,
            profile,
            membershipTier,
            activityStats,
          }
        : { ...user, membershipTier, activityStats }
      this.user = mergedUser
      const storage = sessionStorage.getItem('sanviet_token') ? sessionStorage : localStorage
      storage.setItem('sanviet_user', JSON.stringify(mergedUser))
      return mergedUser
    },

    async changePassword({ currentPassword, newPassword }) {
      const { data } = await api.put('/auth/change-password', {
        currentPassword,
        newPassword,
      })
      return data
    },

    logout() {
      disconnectSocket()
      this.user = null
      this.token = null
      localStorage.removeItem('sanviet_user')
      localStorage.removeItem('sanviet_token')
      sessionStorage.removeItem('sanviet_user')
      sessionStorage.removeItem('sanviet_token')
    },
  },
})
