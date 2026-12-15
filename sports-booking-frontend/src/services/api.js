import axios from 'axios'

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const api = axios.create({ baseURL })

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('sanviet_token') || localStorage.getItem('sanviet_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('sanviet_token')
      localStorage.removeItem('sanviet_user')
      sessionStorage.removeItem('sanviet_token')
      sessionStorage.removeItem('sanviet_user')
    }
    return Promise.reject(error)
  }
)

export default api
