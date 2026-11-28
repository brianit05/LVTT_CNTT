import axios from 'axios'

// Đọc base URL từ biến môi trường Vite (xem .env.example)
const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const api = axios.create({ baseURL })

// Tự động gắn Bearer token vào mọi request nếu người dùng đã đăng nhập
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sanviet_token') || sessionStorage.getItem('sanviet_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Nếu token hết hạn/không hợp lệ (401), tự động đăng xuất phía client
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
