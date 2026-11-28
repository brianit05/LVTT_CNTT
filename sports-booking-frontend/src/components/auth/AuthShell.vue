<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import defaultLogoSrc from '../../assets/logo.png'
import api from '../../services/api'

const route = useRoute()

const props = defineProps({
  logoSrc: {
    type: String,
    default: defaultLogoSrc,
  },
  isAdminSplitting: {
    type: Boolean,
    default: false,
  },
})

const isRegister = computed(() => route.name === 'register')

// Real stats fetched from Backend
const stats = ref({
  usersCount: 0,
  venuesCount: 0,
  bookingsCount: 0,
  satisfactionRate: '99.8%',
  sampleVenue: null,
})

const loadingStats = ref(true)

async function fetchStats() {
  try {
    const res = await api.get('/auth/stats')
    if (res.data?.success && res.data?.data) {
      stats.value = res.data.data
    }
  } catch (err) {
    console.warn('Failed to load live auth stats', err)
  } finally {
    loadingStats.value = false
  }
}

onMounted(() => {
  fetchStats()
})
</script>

<template>
  <main class="auth-page">
    <!-- Background Ambient Glow & Geometric Field Lines -->
    <div class="auth-bg-ambient auth-bg-ambient-1"></div>
    <div class="auth-bg-ambient auth-bg-ambient-2"></div>
    <div class="court-lines-pattern" aria-hidden="true">
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="court-grid" width="120" height="120" patternUnits="userSpaceOnUse">
            <path d="M 120 0 L 0 0 0 120" fill="none" stroke="rgba(191, 236, 75, 0.035)" stroke-width="1" />
            <circle cx="60" cy="60" r="1.5" fill="rgba(75, 122, 138, 0.08)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#court-grid)" />
      </svg>
    </div>

    <!-- Main Auth Card Container (Clip outer border-radius) -->
    <section
      class="auth-shell"
      :class="{
        'auth-shell-register': isRegister,
        'auth-shell-admin-splitting': props.isAdminSplitting
      }"
    >
      <!-- =====================================================
           FORM PANEL (Bên Form Nhập Liệu)
      ====================================================== -->
      <div class="auth-form-side">
        <div class="auth-form-inner">
          <!-- Mobile logo -->
          <RouterLink to="/" class="auth-mobile-logo" title="Trang chủ PlayNEX">
            <img :src="props.logoSrc" alt="PlayNEX" class="auth-mobile-logo-image" />
          </RouterLink>

          <!-- Animated form container -->
          <Transition name="auth-form" mode="out-in">
            <div :key="route.name" class="auth-form-content">
              <slot />
            </div>
          </Transition>
        </div>
      </div>

      <!-- =====================================================
           PROMO / HERO PANEL (Bên Banner Thể Thao Độc Đáo)
      ====================================================== -->
      <aside class="auth-promo-side">
        <!-- Ambient Glow & Orbits inside Promo -->
        <div class="promo-ambient promo-ambient-1"></div>
        <div class="promo-ambient promo-ambient-2"></div>

        <!-- Sport Geometric Vectors -->
        <div class="sport-court-art" aria-hidden="true">
          <div class="court-circle"></div>
          <div class="court-corner-arc"></div>
        </div>

        <!-- Top Header: Logo + Live Pulse -->
        <div class="promo-top-header">
          <RouterLink to="/" class="promo-logo" title="PlayNEX Home">
            <img :src="props.logoSrc" alt="PlayNEX" class="promo-logo-image" />
          </RouterLink>
          <div class="promo-live-badge">
            <span class="live-dot"></span>
            <span>NỀN TẢNG THỂ THAO 24/7</span>
          </div>
        </div>

        <!-- Dynamic Promo Content Switch -->
        <div class="promo-content-wrapper">
          <Transition name="promo-copy" mode="out-in">
            <!-- 1. LOGIN PROMO STATE (Hiển thị khi ở trang Đăng nhập) -->
            <div v-if="!isRegister" key="login-promo" class="promo-copy">
              <div class="promo-eyebrow">
                <span>PLAYNEX COMMUNITY</span>
              </div>

              <h2 class="promo-heading">
                Chơi thể thao.<br />
                <strong>Kết nối đam mê.</strong>
              </h2>

              <p class="promo-desc">
                Tìm sân gần bạn, đặt lịch trong vài giây và kết nối giao lưu cùng hàng nghìn vận động viên thể thao.
              </p>

             

              <!-- Feature Highlights -->
              <div class="promo-pills-list">
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Giữ sân tức thì 24/7</span>
                </div>
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Tìm đối thủ & ghép đội nhanh</span>
                </div>
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Ưu đãi giờ vàng độc quyền</span>
                </div>
              </div>

              <!-- CTA Switcher Button -->
              <div class="promo-action-box">
                <RouterLink to="/register" class="promo-cta-btn">
                  <span>Tạo tài khoản mới</span>
                  <svg class="cta-arrow" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
                  </svg>
                </RouterLink>
                <span class="promo-hint">Miễn phí hoàn toàn cho người chơi</span>
              </div>
            </div>

            <!-- 2. REGISTER PROMO STATE (Hiển thị khi ở trang Đăng ký) -->
            <div v-else key="register-promo" class="promo-copy">
              <div class="promo-eyebrow">
                <span>CHÀO MỪNG THÀNH VIÊN MỚI</span>
              </div>

              <h2 class="promo-heading">
                Bạn đã có<br />
                <strong>tài khoản?</strong>
              </h2>

              <p class="promo-desc">
                Đăng nhập để xem lịch đặt sân cá nhân, quản lý đội thi đấu và nhận các thông báo trận cầu sắp diễn ra.
              </p>

              <!-- Community Metric Badge: Dữ liệu thật từ Database -->
              <div class="promo-stats-grid">
                <div class="stat-mini-box">
                  <div class="stat-num">
                    {{ stats.usersCount > 0 ? `${stats.usersCount.toLocaleString()}+` : '1,000+' }}
                  </div>
                  <div class="stat-lbl">Người chơi</div>
                </div>
                <div class="stat-mini-box">
                  <div class="stat-num">
                    {{ stats.venuesCount > 0 ? `${stats.venuesCount.toLocaleString()}+` : '50+' }}
                  </div>
                  <div class="stat-lbl">Cụm sân đối tác</div>
                </div>
                <div class="stat-mini-box">
                  <div class="stat-num">
                    {{ stats.satisfactionRate || '99.8%' }}
                  </div>
                  <div class="stat-lbl">Tỷ lệ hài lòng</div>
                </div>
              </div>

              <!-- Feature Highlights -->
              <div class="promo-pills-list">
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Đồng bộ lịch đặt trên mọi thiết bị</span>
                </div>
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Lưu danh sách sân yêu thích</span>
                </div>
                <div class="promo-pill">
                  <span class="pill-check">✓</span>
                  <span>Tích lũy điểm thưởng thành viên</span>
                </div>
              </div>

              <!-- CTA Switcher Button -->
              <div class="promo-action-box">
                <RouterLink to="/login" class="promo-cta-btn promo-cta-btn--reverse">
                  <svg class="cta-arrow cta-arrow--back" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clip-rule="evenodd" />
                  </svg>
                  <span>Đăng nhập ngay</span>
                </RouterLink>
                <span class="promo-hint">Chào mừng bạn quay trở lại sân</span>
              </div>
            </div>
          </Transition>
        </div>

        
      </aside>
    </section>
  </main>
</template>

<style scoped>
/* =========================================================
   PAGE CONTAINER & BACKGROUND
========================================================= */
.auth-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.5rem 1.25rem;
  overflow: hidden;
  background-color: #040c0e;
  background-image: 
    radial-gradient(circle at 10% 20%, rgba(191, 236, 75, 0.08) 0%, transparent 40%),
    radial-gradient(circle at 90% 80%, rgba(75, 122, 138, 0.15) 0%, transparent 45%),
    linear-gradient(180deg, #040d10 0%, #061518 50%, #030a0c 100%);
}

.auth-bg-ambient {
  position: absolute;
  pointer-events: none;
  border-radius: 9999px;
  filter: blur(90px);
}

.auth-bg-ambient-1 {
  width: 460px;
  height: 460px;
  top: -120px;
  left: -150px;
  background: rgba(191, 236, 75, 0.07);
}

.auth-bg-ambient-2 {
  width: 520px;
  height: 520px;
  bottom: -150px;
  right: -180px;
  background: rgba(75, 122, 138, 0.12);
}

.court-lines-pattern {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.7;
}

/* =========================================================
   MAIN CARD SHELL (DUAL-PANEL WITH INDEPENDENT DOOR PANELS)
   Không đặt nền/viền ở container ngoài để khi mở cửa không bị sót lại khung đen
========================================================= */
.auth-shell {
  position: relative;
  z-index: 10;
  width: min(1120px, 100%);
  min-height: 680px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  overflow: visible;
  background: transparent;
  border: none;
  box-shadow: none;
}

/* =========================================================
   FORM SIDE (Cánh Cửa Form)
========================================================= */
.auth-form-side {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  background: #ffffff;
  border-top-left-radius: 2rem;
  border-bottom-left-radius: 2rem;
  border: 1px solid rgba(191, 236, 75, 0.15);
  border-right: none;
  box-shadow: 0 35px 90px -15px rgba(0, 0, 0, 0.65);
  will-change: transform;
  transition: transform 700ms cubic-bezier(0.77, 0, 0.18, 1);
}

.auth-form-inner {
  width: 100%;
  max-width: 520px;
  margin: auto;
  padding: 3.5rem 3.5rem;
}

.auth-form-content {
  width: 100%;
}

.auth-mobile-logo {
  display: none;
}

.auth-mobile-logo-image {
  width: 140px;
  height: auto;
  object-fit: contain;
}

/* =========================================================
   PROMO SIDE (Cánh Cửa Banner)
========================================================= */
.auth-promo-side {
  position: relative;
  z-index: 30;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 3rem 3.25rem;
  overflow: hidden;
  color: #ffffff;
  background:
    radial-gradient(circle at 15% 15%, rgba(191, 236, 75, 0.14) 0%, transparent 45%),
    radial-gradient(circle at 85% 85%, rgba(75, 122, 138, 0.3) 0%, transparent 50%),
    linear-gradient(155deg, #071518 0%, #0a252a 55%, #081d21 100%);
  border-top-right-radius: 2rem;
  border-bottom-right-radius: 2rem;
  border: 1px solid rgba(191, 236, 75, 0.15);
  border-left: 1px solid rgba(191, 236, 75, 0.1);
  box-shadow: 0 35px 90px -15px rgba(0, 0, 0, 0.65);
  will-change: transform;
  transition: transform 700ms cubic-bezier(0.77, 0, 0.18, 1);
}

/* =========================================================
   SLIDE STATES (WHEN IN REGISTER MODE)
========================================================= */
.auth-shell-register .auth-promo-side {
  transform: translateX(-100%);
  border-radius: 2rem 0 0 2rem;
  border-left: 1px solid rgba(191, 236, 75, 0.15);
  border-right: none;
}

.auth-shell-register .auth-form-side {
  transform: translateX(100%);
  border-radius: 0 2rem 2rem 0;
  border-right: 1px solid rgba(191, 236, 75, 0.15);
  border-left: none;
}

/* =========================================================
   PROMO INNER ELEMENTS
========================================================= */
.promo-ambient {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  filter: blur(65px);
}

.promo-ambient-1 {
  width: 220px;
  height: 220px;
  top: -40px;
  right: -40px;
  background: rgba(191, 236, 75, 0.12);
}

.promo-ambient-2 {
  width: 200px;
  height: 200px;
  bottom: 30px;
  left: -40px;
  background: rgba(75, 122, 138, 0.2);
}

/* Sports Court Vector Geometry in Background */
.sport-court-art {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  opacity: 0.25;
}

.court-circle {
  position: absolute;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  border: 1.5px solid rgba(191, 236, 75, 0.35);
  top: 50%;
  right: -140px;
  transform: translateY(-50%);
}

.court-corner-arc {
  position: absolute;
  width: 180px;
  height: 180px;
  border-radius: 50%;
  border: 1.5px dashed rgba(75, 122, 138, 0.4);
  bottom: -60px;
  left: -60px;
}

/* Top Header */
.promo-top-header {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.promo-logo-image {
  width: 140px;
  height: auto;
  object-fit: contain;
  filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.3));
}

.promo-live-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.75rem;
  border-radius: 9999px;
  background: rgba(191, 236, 75, 0.08);
  border: 1px solid rgba(191, 236, 75, 0.25);
  color: #bfec4b;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #bfec4b;
  box-shadow: 0 0 8px #bfec4b;
  animation: pulseDot 2s infinite ease-in-out;
}

@keyframes pulseDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.4; transform: scale(0.85); }
}

/* Promo Body */
.promo-content-wrapper {
  position: relative;
  z-index: 5;
  margin: 2rem 0;
}

.promo-copy {
  display: flex;
  flex-direction: column;
}

.promo-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 1rem;
  color: #bfec4b;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.eyebrow-icon {
  font-size: 0.85rem;
}

.promo-heading {
  margin: 0;
  font-family: 'Oswald', sans-serif;
  font-size: clamp(2.3rem, 4vw, 3.3rem);
  line-height: 1.05;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.promo-heading strong {
  color: #bfec4b;
  font-weight: 600;
}

.promo-desc {
  margin-top: 1rem;
  color: rgba(226, 232, 240, 0.75);
  font-family: 'Inter', sans-serif;
  font-size: 0.9rem;
  line-height: 1.65;
  max-width: 400px;
}

/* Feature Mockup Card in Promo */
.promo-feature-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  margin-top: 1.5rem;
  padding: 0.85rem 1.1rem;
  border-radius: 1.1rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
}

.card-court-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.6rem;
  height: 2.6rem;
  border-radius: 0.8rem;
  background: rgba(191, 236, 75, 0.15);
  border: 1px solid rgba(191, 236, 75, 0.3);
  font-size: 1.25rem;
}

.card-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: #ffffff;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.2rem;
}

.meta-tag {
  font-size: 0.7rem;
  color: rgba(226, 232, 240, 0.65);
}

.meta-status {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 9999px;
  background: rgba(191, 236, 75, 0.2);
  color: #bfec4b;
}

/* Stats Grid for Register Mode */
.promo-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.65rem;
  margin-top: 1.4rem;
}

.stat-mini-box {
  padding: 0.75rem 0.6rem;
  text-align: center;
  border-radius: 0.9rem;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.stat-num {
  font-family: 'Oswald', sans-serif;
  font-size: 1.3rem;
  font-weight: 700;
  color: #bfec4b;
  line-height: 1;
}

.stat-lbl {
  margin-top: 0.3rem;
  font-size: 0.65rem;
  color: rgba(226, 232, 240, 0.65);
  font-weight: 500;
}

/* Pills list */
.promo-pills-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  margin-top: 1.35rem;
}

.promo-pill {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.8rem;
  color: rgba(226, 232, 240, 0.85);
}

.pill-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.15rem;
  height: 1.15rem;
  border-radius: 50%;
  background: rgba(191, 236, 75, 0.16);
  color: #bfec4b;
  font-size: 0.65rem;
  font-weight: 800;
}

/* Promo CTA Switcher */
.promo-action-box {
  display: flex;
  align-items: center;
  gap: 1.2rem;
  margin-top: 2rem;
}

.promo-cta-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1.4rem;
  border-radius: 9999px;
  background: #bfec4b;
  color: #071518;
  font-size: 0.85rem;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 10px 25px rgba(191, 236, 75, 0.25);
  transition: all 220ms cubic-bezier(0.16, 1, 0.3, 1);
}

.promo-cta-btn:hover {
  transform: translateY(-2px);
  background: #cbf35e;
  box-shadow: 0 14px 30px rgba(191, 236, 75, 0.35);
}

.promo-cta-btn--reverse {
  background: transparent;
  color: #ffffff;
  border: 1.5px solid rgba(191, 236, 75, 0.5);
  box-shadow: none;
}

.promo-cta-btn--reverse:hover {
  background: rgba(191, 236, 75, 0.12);
  border-color: #bfec4b;
  color: #bfec4b;
  box-shadow: 0 10px 25px rgba(191, 236, 75, 0.15);
}

.cta-arrow {
  width: 1.1rem;
  height: 1.1rem;
  transition: transform 200ms ease;
}

.promo-cta-btn:hover .cta-arrow {
  transform: translateX(3px);
}

.promo-cta-btn:hover .cta-arrow--back {
  transform: translateX(-3px);
}

.promo-hint {
  font-size: 0.72rem;
  color: rgba(148, 163, 184, 0.75);
}

/* Bottom Bar */
.promo-bottom-bar {
  position: relative;
  z-index: 5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1.25rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: rgba(148, 163, 184, 0.45);
}

/* =========================================================
   CONTENT TRANSITIONS
========================================================= */
.auth-form-enter-active,
.auth-form-leave-active,
.promo-copy-enter-active,
.promo-copy-leave-active {
  transition:
    opacity 350ms ease,
    transform 450ms cubic-bezier(0.77, 0, 0.18, 1);
}

.auth-form-enter-from,
.promo-copy-enter-from {
  opacity: 0;
  transform: translateX(30px);
}

.auth-form-leave-to,
.promo-copy-leave-to {
  opacity: 0;
  transform: translateX(-30px);
}

/* =========================================================
   RESPONSIVE LAYOUT
========================================================= */
@media (max-width: 960px) {
  .auth-shell {
    grid-template-columns: 1fr;
    min-height: auto;
    max-width: 540px;
    border-radius: 1.75rem;
  }

  .auth-promo-side {
    display: none;
  }

  .auth-form-side,
  .auth-shell-register .auth-form-side {
    transform: none;
    border-radius: 0;
  }

  .auth-form-inner {
    padding: 2.5rem 2rem;
  }

  .auth-mobile-logo {
    display: flex;
    justify-content: center;
    margin-bottom: 1.75rem;
  }
}

@media (max-width: 540px) {
  .auth-page {
    padding: 1rem 0.75rem;
  }

  .auth-form-inner {
    padding: 2rem 1.25rem;
  }
}

/* Reduce motion accessibility */
@media (prefers-reduced-motion: reduce) {
  .auth-shell,
  .auth-form-side,
  .auth-promo-side,
  .promo-cta-btn {
    transition: none;
  }
  .live-dot {
    animation: none;
  }
}

/* =========================================================
   HIỆU ỨNG MỞ CỬA TỪ GIỮA SANG 2 BÊN (DOORS OPENING)
========================================================= */
.auth-shell-admin-splitting {
  overflow: visible !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
}

/* Cửa bên trái (Form ở login) trượt dạt hẳn ra ngoài màn hình */
.auth-shell:not(.auth-shell-register).auth-shell-admin-splitting .auth-form-side {
  transform: translate3d(-130%, 0, 0) !important;
  opacity: 0.9 !important;
  box-shadow: -25px 0 50px rgba(0, 0, 0, 0.8) !important;
  transition: transform 0.65s cubic-bezier(0.4, 0, 0.15, 1) !important;
  pointer-events: none;
}

/* Cửa bên phải (Banner ở login) trượt dạt hẳn ra ngoài màn hình */
.auth-shell:not(.auth-shell-register).auth-shell-admin-splitting .auth-promo-side {
  transform: translate3d(130%, 0, 0) !important;
  opacity: 0.9 !important;
  box-shadow: 25px 0 50px rgba(0, 0, 0, 0.8) !important;
  transition: transform 0.65s cubic-bezier(0.4, 0, 0.15, 1) !important;
  pointer-events: none;
}

/* Trường hợp đăng ký */
.auth-shell-register.auth-shell-admin-splitting .auth-promo-side {
  transform: translate3d(-130%, 0, 0) !important;
  transition: transform 0.65s cubic-bezier(0.4, 0, 0.15, 1) !important;
  pointer-events: none;
}
.auth-shell-register.auth-shell-admin-splitting .auth-form-side {
  transform: translate3d(130%, 0, 0) !important;
  transition: transform 0.65s cubic-bezier(0.4, 0, 0.15, 1) !important;
  pointer-events: none;
}
</style>
