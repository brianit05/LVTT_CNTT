import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const VALID_OWNER_TABS = ['schedule', 'venues', 'equipment', 'finance', 'reviews']
const VALID_ADMIN_SECTIONS = [
  'bookings',
  'users',
  'owners',
  'venues',
  'requests',
  'posts',
  'comments',
  'reviews',
  'settings',
]

const adminMeta = { requiresAuth: true, requiresAdmin: true, layout: 'admin' }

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

  // --- Payment Gateway Clean Routes ---
  {
    path: '/payment/checkout/:id',
    name: 'vnpay-checkout',
    component: () => import('../views/VNPayCheckoutView.vue'),
    props: true,
    meta: { requiresAuth: true, hideHeaderFooter: true, layout: 'auth' },
  },
  {
    path: '/payment/vnpay-checkout',
    redirect: (to) => {
      const targetId = to.query.booking_id || to.query.bookingId
      return targetId
        ? { name: 'vnpay-checkout', params: { id: String(targetId) } }
        : { name: 'my-bookings' }
    },
  },
  {
    path: '/payment/vnpay-return',
    name: 'vnpay-return',
    component: () => import('../views/VNPayReturnView.vue'),
    meta: { hideHeaderFooter: true, layout: 'auth' },
  },

  // --- User Profile ---
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../views/ProfileView.vue'),
    meta: { requiresAuth: true },
  },

  // --- Canonical Owner Namespace (/owner/...) ---
  {
    path: '/owner',
    redirect: '/owner/dashboard',
  },
  {
    path: '/owner/register',
    name: 'owner-registration',
    component: () => import('../views/OwnerRegistrationView.vue'),
    meta: { requiresAuth: true },
  },
  { path: '/owner-registration', redirect: '/owner/register' },
  { path: '/owner-register', redirect: '/owner/register' },
  {
    path: '/owner/dashboard',
    name: 'owner-dashboard',
    component: () => import('../views/OwnerDashboardView.vue'),
    meta: { requiresAuth: true, requiresOwner: true },
    beforeEnter: (to) => {
      const rawTab = String(to.query?.tab || '').trim()
      if (rawTab && VALID_OWNER_TABS.includes(rawTab)) {
        const { tab: _t, ...restQuery } = to.query
        return {
          path: rawTab === 'schedule' ? '/owner/dashboard' : `/owner/${rawTab}`,
          query: restQuery,
          replace: true,
        }
      }
      return true
    },
  },
  {
    path: '/owner/:tab(schedule|venues|equipment|finance|reviews)',
    name: 'owner-tab',
    component: () => import('../views/OwnerDashboardView.vue'),
    meta: { requiresAuth: true, requiresOwner: true },
    beforeEnter: (to) => {
      if (to.params.tab === 'schedule') {
        return { path: '/owner/dashboard', query: to.query, replace: true }
      }
      return true
    },
  },
  {
    path: '/dashboard',
    redirect: (to) => {
      const rawTab = String(to.query?.tab || '').trim()
      const { tab: _t, ...restQuery } = to.query
      if (rawTab && VALID_OWNER_TABS.includes(rawTab) && rawTab !== 'schedule') {
        return { path: `/owner/${rawTab}`, query: restQuery }
      }
      return { path: '/owner/dashboard', query: restQuery }
    },
  },
  {
    path: '/owner-dashboard',
    redirect: (to) => {
      const rawTab = String(to.query?.tab || '').trim()
      const { tab: _t, ...restQuery } = to.query
      if (rawTab && VALID_OWNER_TABS.includes(rawTab) && rawTab !== 'schedule') {
        return { path: `/owner/${rawTab}`, query: restQuery }
      }
      return { path: '/owner/dashboard', query: restQuery }
    },
  },

  // --- Canonical Admin Namespace (/admin/...) ---
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: () => import('../views/AdminSystemView.vue'),
    meta: adminMeta,
    beforeEnter: (to) => {
      const rawTab = String(to.query?.tab || to.query?.section || '').trim()
      if (!rawTab) return true
      const mapped = rawTab === 'ratings' ? 'reviews' : rawTab
      const { tab: _t, section: _s, ...restQuery } = to.query
      if (mapped === 'overview') {
        return { path: '/admin', query: restQuery, replace: true }
      }
      if (VALID_ADMIN_SECTIONS.includes(mapped)) {
        return { path: `/admin/${mapped}`, query: restQuery, replace: true }
      }
      return true
    },
  },
  { path: '/admin/bookings', name: 'admin-bookings', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/bookings/:id', name: 'admin-bookings-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/users', name: 'admin-users', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/users/:id', name: 'admin-users-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/owners', name: 'admin-owners', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/owners/:id', name: 'admin-owners-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/venues', name: 'admin-venues', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/venues/:id', name: 'admin-venues-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/requests', name: 'admin-requests', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/requests/:id', name: 'admin-requests-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/posts', name: 'admin-posts', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/posts/:id', name: 'admin-posts-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/comments', name: 'admin-comments', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/comments/:id', name: 'admin-comments-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/reviews', name: 'admin-reviews', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/reviews/:id', name: 'admin-reviews-detail', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  { path: '/admin/settings', name: 'admin-settings', component: () => import('../views/AdminSystemView.vue'), meta: adminMeta },
  // Legacy /admin/ratings redirects
  { path: '/admin/ratings/pending', redirect: '/admin/reviews' },
  { path: '/admin/ratings', redirect: '/admin/reviews' },
  { path: '/admin/ratings/:id', redirect: (to) => `/admin/reviews/${to.params.id}` },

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
