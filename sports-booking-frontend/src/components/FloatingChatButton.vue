<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useChatStore } from '../stores/chat'

const auth = useAuthStore()
const chatStore = useChatStore()

onMounted(() => {
  if (auth.isAuthenticated) {
    chatStore.startPolling(3500)
  }
})

onBeforeUnmount(() => {
  chatStore.stopPolling()
})
</script>

<template>
  <div v-if="auth.isAuthenticated" class="hanging-chat-container">
    <!-- Cái đinh đóng trên tường -->
    <div class="wall-nail" title="Điểm treo">
      <div class="nail-head">
        <span class="nail-groove"></span>
      </div>
      <div class="nail-shadow"></div>
    </div>

    <!-- Cụm treo lắc lư theo con lắc (Pivot tại đinh) -->
    <div 
      class="swinging-pendulum"
      :class="{ 'has-unread-swing': chatStore.hasUnread }"
    >
      <!-- Dây treo nối từ đinh xuống 2 tai của nút -->
      <svg class="hanging-strings" viewBox="0 0 160 38" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Bóng dây -->
        <path d="M80 2 L28 36 M80 2 L132 36" stroke="rgba(0,0,0,0.3)" stroke-width="1.8" stroke-linecap="round" />
        <!-- Sợi dây chính -->
        <path d="M80 0 L26 34 M80 0 L134 34" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round" />
        <path d="M80 0 L26 34 M80 0 L134 34" stroke="#e2e8f0" stroke-width="0.7" stroke-dasharray="2 2" />
        <!-- Hai khuyên tròn móc vào nút -->
        <circle cx="26" cy="34" r="2.8" fill="#475569" stroke="#cbd5e1" stroke-width="1.2" />
        <circle cx="134" cy="34" r="2.8" fill="#475569" stroke="#cbd5e1" stroke-width="1.2" />
      </svg>

      <!-- Nút biển hiệu Tin nhắn -->
      <RouterLink 
        to="/messages" 
        class="hanging-board" 
        :class="{ 'board-has-unread': chatStore.hasUnread }"
        aria-label="Mở tin nhắn" 
        title="Tin nhắn"
      >
        <!-- Vệt sáng lướt qua mặt biển -->
        <span class="shimmer-sweep"></span>

        <!-- Icon tin nhắn với 3 chấm động -->
        <span class="icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" class="chat-svg" aria-hidden="true">
            <path class="chat-bubble" d="M20 11.5a7.5 7.5 0 0 1-10.8 6.73L4 20l1.77-4.43A7.5 7.5 0 1 1 20 11.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
            <path class="chat-dot dot-1" d="M8.5 11.5h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
            <path class="chat-dot dot-2" d="M12 11.5h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
            <path class="chat-dot dot-3" d="M15.5 11.5h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
          </svg>
          <!-- Chấm xanh online nếu không có tin chưa đọc -->
          <span v-if="!chatStore.hasUnread" class="online-badge"></span>
        </span>

        <span class="label-text">Tin nhắn</span>

        <!-- DẤU ĐỎ NHẤP NHÁY BÁO TIN MỚI (Red Pulsing Unread Badge) -->
        <div v-if="chatStore.hasUnread" class="unread-alert-wrapper">
          <!-- Vòng sóng radar đỏ tỏa ra -->
          <span class="unread-radar-ring"></span>
          <span class="unread-radar-ring-2"></span>
          <!-- Nút tròn đỏ nhấp nháy hiển thị số lượng tin nhắn mới -->
          <span class="unread-badge-pill">
            {{ chatStore.totalUnreadCount > 99 ? '99+' : chatStore.totalUnreadCount }}
          </span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
/* Khung định vị cố định góc dưới bên phải màn hình */
.hanging-chat-container {
  position: fixed;
  right: 1.5rem;
  bottom: 1.5rem;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  user-select: none;
}

/* 1. Cái đinh đóng trên tường */
.wall-nail {
  position: relative;
  z-index: 10;
  width: 14px;
  height: 14px;
  margin-bottom: -7px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nail-head {
  position: relative;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #ffffff 0%, #cbd5e1 35%, #64748b 75%, #334155 100%);
  box-shadow: 
    0 3px 6px rgba(0, 0, 0, 0.45),
    inset 0 1px 1px rgba(255, 255, 255, 0.8),
    inset 0 -1px 1px rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nail-groove {
  width: 7px;
  height: 1.5px;
  background: #1e293b;
  border-radius: 1px;
  transform: rotate(45deg);
  opacity: 0.8;
}

.nail-shadow {
  position: absolute;
  top: 4px;
  left: 2px;
  width: 12px;
  height: 12px;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 50%;
  filter: blur(2px);
  z-index: -1;
}

/* 2. Cụm lắc lư con lắc (Pivot tại đinh) */
.swinging-pendulum {
  transform-origin: top center;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: naturalSwing 3.8s ease-in-out infinite;
}

/* Khi có tin nhắn chưa đọc: Lắc sinh động hơn để báo hiệu */
.swinging-pendulum.has-unread-swing {
  animation: unreadNoticeSwing 2.8s ease-in-out infinite;
}

/* Dây treo SVG */
.hanging-strings {
  width: 130px;
  height: 30px;
  display: block;
  overflow: visible;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.25));
}

/* 3. Nút biển hiệu (Thẻ bảng treo) */
.hanging-board {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  background: linear-gradient(145deg, #d4ff70 0%, #b8f04c 100%);
  color: #121d0f;
  border: 1.5px solid rgba(255, 255, 255, 0.65);
  border-radius: 9999px;
  padding: 0.75rem 1.2rem;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  text-decoration: none;
  cursor: pointer;
  position: relative;
  overflow: visible; /* Cho phép badge đỏ nổi ra góc ngoài */
  margin-top: -3px;
  box-shadow: 
    0 12px 28px -4px rgba(0, 0, 0, 0.35),
    0 4px 12px -2px rgba(184, 240, 76, 0.4),
    inset 0 1.5px 1.5px rgba(255, 255, 255, 0.85);
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* Khi có tin chưa đọc: Biển có viền ánh đỏ/neon nổi bật */
.hanging-board.board-has-unread {
  box-shadow: 
    0 12px 28px -4px rgba(0, 0, 0, 0.35),
    0 0 18px 2px rgba(239, 68, 68, 0.45),
    inset 0 1.5px 1.5px rgba(255, 255, 255, 0.85);
}

/* Vệt sáng quét ngang qua biển hiệu */
.shimmer-sweep {
  position: absolute;
  top: 0;
  left: -120%;
  width: 70%;
  height: 100%;
  border-radius: 9999px;
  background: linear-gradient(
    115deg,
    transparent 0%,
    rgba(255, 255, 255, 0) 30%,
    rgba(255, 255, 255, 0.7) 50%,
    rgba(255, 255, 255, 0) 70%,
    transparent 100%
  );
  transform: skewX(-22deg);
  pointer-events: none;
  animation: shimmerLight 4.5s cubic-bezier(0.4, 0, 0.2, 1) infinite 1s;
}

/* Icon và chấm online */
.icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chat-svg {
  width: 22px;
  height: 22px;
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.online-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 7px;
  height: 7px;
  background-color: #10b981;
  border: 1.5px solid #c7f36b;
  border-radius: 50%;
  animation: badgePulse 2s ease-in-out infinite;
}

/* =========================================================
   DẤU ĐỎ NHẤP NHÁY BÁO TIN MỚI (RED PULSING UNREAD BADGE)
   ========================================================= */
.unread-alert-wrapper {
  position: absolute;
  top: -6px;
  right: -6px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
}

.unread-radar-ring,
.unread-radar-ring-2 {
  position: absolute;
  inset: -3px;
  border-radius: 9999px;
  background-color: rgba(239, 68, 68, 0.55);
  pointer-events: none;
  animation: radarRedPulse 2s cubic-bezier(0.25, 1, 0.5, 1) infinite;
}

.unread-radar-ring-2 {
  animation-delay: 0.6s;
}

.unread-badge-pill {
  position: relative;
  min-width: 19px;
  height: 19px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ff334b 0%, #e11d48 100%);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 900;
  border-radius: 9999px;
  border: 1.8px solid #ffffff;
  box-shadow: 
    0 2px 8px rgba(225, 29, 72, 0.65),
    0 0 10px rgba(255, 51, 75, 0.8);
  animation: redBadgePulse 1.4s ease-in-out infinite;
  letter-spacing: -0.02em;
}

/* Chấm nhảy gõ chữ */
.dot-1 { animation: dotWave 2.4s ease-in-out infinite 0.1s; }
.dot-2 { animation: dotWave 2.4s ease-in-out infinite 0.3s; }
.dot-3 { animation: dotWave 2.4s ease-in-out infinite 0.5s; }

.label-text {
  position: relative;
  z-index: 2;
  white-space: nowrap;
}

/* Hover States */
.hanging-chat-container:hover .swinging-pendulum {
  animation: excitedSwing 1.6s ease-in-out infinite;
}

.hanging-board:hover {
  transform: scale(1.05);
  box-shadow: 
    0 16px 36px -4px rgba(0, 0, 0, 0.42),
    0 8px 24px rgba(184, 240, 76, 0.65),
    inset 0 2px 2px rgba(255, 255, 255, 0.95);
  border-color: #ffffff;
}

.hanging-board:hover .chat-svg {
  transform: scale(1.18) rotate(-10deg);
}

/* Click / Nhấn xuống */
.hanging-board:active {
  transform: scale(0.96) translateY(2px);
  box-shadow: 
    0 6px 16px -2px rgba(0, 0, 0, 0.35),
    0 2px 8px rgba(184, 240, 76, 0.3);
  transition-duration: 0.1s;
}

/* KEYFRAMES */

/* Lắc nhẹ nhàng bình thường */
@keyframes naturalSwing {
  0% { transform: rotate(0deg); }
  20% { transform: rotate(10deg); }
  40% { transform: rotate(-8.5deg); }
  60% { transform: rotate(6deg); }
  80% { transform: rotate(-4.5deg); }
  100% { transform: rotate(0deg); }
}

/* Khi có tin chưa đọc: Lắc sóng sống động báo hiệu */
@keyframes unreadNoticeSwing {
  0% { transform: rotate(0deg); }
  15% { transform: rotate(12deg); }
  30% { transform: rotate(-10deg); }
  45% { transform: rotate(8deg); }
  60% { transform: rotate(-6deg); }
  75% { transform: rotate(3deg); }
  100% { transform: rotate(0deg); }
}

/* Hover: Lắc biên độ lớn */
@keyframes excitedSwing {
  0% { transform: rotate(-12deg); }
  50% { transform: rotate(12deg); }
  100% { transform: rotate(-12deg); }
}

/* Hiệu ứng sóng radar đỏ tỏa ra */
@keyframes radarRedPulse {
  0% {
    transform: scale(0.9);
    opacity: 0.85;
  }
  100% {
    transform: scale(2.4);
    opacity: 0;
  }
}

/* Hiệu ứng nhấp nháy đỏ phát sáng (Red Pulse Badge) */
@keyframes redBadgePulse {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 8px rgba(239, 68, 68, 0.6);
  }
  50% {
    transform: scale(1.15);
    box-shadow: 0 0 16px rgba(239, 68, 68, 0.95);
  }
}

/* Ánh sáng quét qua mặt biển */
@keyframes shimmerLight {
  0% { left: -120%; }
  35%, 100% { left: 170%; }
}

/* Nhấp nháy chấm xanh online */
@keyframes badgePulse {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.35);
    opacity: 0.8;
  }
}

/* 3 chấm tin nhắn nhấp nhô */
@keyframes dotWave {
  0%, 60%, 100% {
    transform: translateY(0);
    opacity: 0.7;
  }
  30% {
    transform: translateY(-1.8px);
    opacity: 1;
  }
}

/* Mobile nhỏ gọn */
@media (max-width: 600px) {
  .hanging-chat-container {
    right: 0.8rem;
    bottom: 1rem;
  }
  .hanging-strings {
    width: 65px;
    height: 24px;
  }
  .hanging-board {
    padding: 0.75rem;
  }
  .label-text {
    display: none;
  }
  .unread-alert-wrapper {
    top: -5px;
    right: -5px;
  }
}
</style>
