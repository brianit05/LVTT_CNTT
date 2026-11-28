import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  { path: '/', name: 'home', component: () => import('../views/HomeView.vue') },
  { path: '/search', name: 'search', component: () => import('../views/SearchResultsView.vue') },
  { path: '/venues/:id', name: 'venue-detail', component: () => import('../views/VenueDetailView.vue'), props: true },
  { path: '/login', name: 'login', component: () => import('../views/AuthView.vue'), meta: { guestOnly: true, hideHeaderFooter: true, layout: 'auth' } },
  { path: '/register', name: 'register', component: () => import('../views/AuthView.vue'), meta: { guestOnly: true, hideHeaderFooter: true, layout: 'auth' } },
  { path: '/forgot-password', name: 'forgot-password', component: () => import('../views/ForgotPasswordView.vue'), meta: { guestOnly: true, hideHeaderFooter: true, layout: 'auth' } },
  { path: '/community', name: 'community', component: () => import('../views/CommunityFeedView.vue') },
  { path: '/messages', name: 'messages', component: () => import('../views/MessagesView.vue'), meta: { requiresAuth: true } },
  {
    path: '/my-bookings',
    name: 'my-bookings',
    component: () => import('../views/MyBookingsView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/payment/vnpay-checkout',
    name: 'vnpay-checkout',
    component: () => import('../views/VNPayCheckoutView.vue'),
    meta: { hideHeaderFooter: true, layout: 'auth' },
  },
  {
    path: '/payment/vnpay-return',
    name: 'vnpay-return',
    component: () => import('../views/VNPayReturnView.vue'),
    meta: { hideHeaderFooter: true, layout: 'auth' },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../views/ProfileView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/owner-registration',
    alias: ['/owner/register', '/owner-register'],
    name: 'owner-registration',
    component: () => import('../views/OwnerRegistrationView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/dashboard',
    alias: ['/owner/dashboard', '/owner-dashboard'],
    name: 'owner-dashboard',
    component: () => import('../views/OwnerDashboardView.vue'),
    meta: { requiresAuth: true, requiresOwner: true },
  },
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/users',
    name: 'admin-users',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/users/:id',
    name: 'admin-users-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/owners',
    name: 'admin-owners',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/owners/:id',
    name: 'admin-owners-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/requests',
    name: 'admin-requests',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/requests/:id',
    name: 'admin-requests-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/venues',
    name: 'admin-venues',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/venues/:id',
    name: 'admin-venues-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/bookings',
    name: 'admin-bookings',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/bookings/:id',
    name: 'admin-bookings-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/ratings',
    name: 'admin-ratings',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/ratings/:id',
    name: 'admin-ratings-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  {
    path: '/admin/posts',
    name: 'admin-posts',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true, layout: 'admin' },
  },
  {
    path: '/admin/posts/:id',
    name: 'admin-posts-detail',
    component: () => import('../views/AdminSystemView.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()

  if (auth.isAuthenticated && !auth.user) {
    try {
      await auth.refreshUser()
    } catch (err) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  let hasOwnerRole = auth.isOwner || auth.isAdmin || auth.user?.profile?.role === 'owner' || auth.user?.profile?.role === 'admin'
  const hasAdminRole = auth.isAdmin || auth.user?.profile?.role === 'admin' || auth.user?.role === 'admin'

  // Nếu người dùng vừa được Admin duyệt lên Chủ sân, làm mới thông tin từ máy chủ trước khi chặn truy cập /dashboard
  if (to.meta.requiresOwner && !hasOwnerRole && auth.isAuthenticated) {
    try {
      await auth.refreshUser()
      hasOwnerRole = auth.isOwner || auth.isAdmin || auth.user?.profile?.role === 'owner' || auth.user?.profile?.role === 'admin'
    } catch {
      // ignore
    }
  }

  if (to.meta.requiresOwner && !hasOwnerRole) {
    return { name: 'owner-registration' }
  }
  if (to.meta.requiresAdmin && !hasAdminRole) {
    return { name: 'home' }
  }
  if (to.meta.guestOnly && auth.isAuthenticated) {
    return { name: 'home' }
  }
  return true
})

export default router
