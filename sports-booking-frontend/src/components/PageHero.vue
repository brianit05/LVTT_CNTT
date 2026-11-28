<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  badge: {
    type: String,
    default: 'PLAYNEX'
  },

  title: {
    type: String,
    required: true
  },

  description: {
    type: String,
    default: ''
  },

  image: {
    type: String,
    default: ''
  },

  imageAlt: {
    type: String,
    default: 'PlayNEX'
  },

  primaryText: {
    type: String,
    default: ''
  },

  primaryTo: {
    type: [String, Object],
    default: ''
  },

  secondaryText: {
    type: String,
    default: ''
  },

  secondaryTo: {
    type: [String, Object],
    default: ''
  },

  features: {
    type: Array,
    default: () => []
  },

  rating: {
    type: [String, Number],
    default: ''
  },

  ratingCount: {
    type: [String, Number],
    default: ''
  },

  imageLabel: {
    type: String,
    default: ''
  },

  imageTitle: {
    type: String,
    default: ''
  },

  imageLocation: {
    type: String,
    default: ''
  },

  imagePrice: {
    type: String,
    default: ''
  },

  imagePriceUnit: {
    type: String,
    default: '/giờ'
  },

  mediaCtaText: { type: String, default: '' },
  mediaCtaTo: { type: [String, Object], default: '' }
})

const hasImage = computed(() => Boolean(props.image))
const hasMediaCta = computed(() => props.mediaCtaText && props.mediaCtaTo)

const hasPrimary = computed(() => {
  return props.primaryText && props.primaryTo
})

const hasSecondary = computed(() => {
  return props.secondaryText && props.secondaryTo
})

const renderTitle = computed(() => {
  return props.title
})
</script>

<template>
  <section class="page-hero">
    <!-- Background decoration -->
    <div class="page-hero-glow page-hero-glow-left"></div>
    <div class="page-hero-glow page-hero-glow-right"></div>

    <div class="page-hero-inner">
      <!-- =====================================================
           LEFT CONTENT
           ===================================================== -->
      <div class="page-hero-content">
        <!-- Badge -->
        <div v-if="badge" class="page-hero-badge">
          <span class="page-hero-badge-dot"></span>
          {{ badge }}
        </div>

        <!-- Title -->
        <h1 class="page-hero-title">
          {{ renderTitle }}
        </h1>

        <!-- Description -->
        <p v-if="description" class="page-hero-description">
          {{ description }}
        </p>

        <!-- Actions -->
        <div
          v-if="hasPrimary || hasSecondary"
          class="page-hero-actions"
        >
          <!-- Primary -->
          <RouterLink
            v-if="hasPrimary"
            :to="primaryTo"
            class="page-hero-btn page-hero-btn-primary"
          >
            <span>{{ primaryText }}</span>
            <span class="page-hero-btn-arrow">→</span>
          </RouterLink>

          <!-- Secondary -->
          <RouterLink
            v-if="hasSecondary"
            :to="secondaryTo"
            class="page-hero-btn page-hero-btn-secondary"
          >
            {{ secondaryText }}
          </RouterLink>
        </div>

        <!-- Features -->
        <div
          v-if="features.length"
          class="page-hero-features"
        >
          <div
            v-for="(feature, index) in features"
            :key="index"
            class="page-hero-feature"
          >
            <span class="page-hero-feature-check">✓</span>
            <span>{{ feature }}</span>
          </div>
        </div>
      </div>

      <!-- =====================================================
           RIGHT MEDIA (slot override -> mediaCta -> image -> placeholder)
           ===================================================== -->
      <div v-if="$slots.media" class="page-hero-media">
        <slot name="media"></slot>
      </div>

      <RouterLink v-else-if="hasMediaCta" :to="mediaCtaTo" class="page-hero-media page-hero-media-cta">
        <span class="page-hero-media-cta-label">DÀNH CHO ĐỐI TÁC</span>
        <strong>{{ mediaCtaText }}</strong>
        <small>Hoàn tất thông tin cơ sở để bắt đầu quản lý sân trên PlayNEX.</small>
        <span class="page-hero-media-cta-arrow">→</span>
      </RouterLink>

      <div v-else-if="hasImage" class="page-hero-media">
        <!-- Image -->
        <img :src="image" :alt="imageAlt" class="page-hero-image" />

        <!-- Dark gradient -->
        <div class="page-hero-image-overlay"></div>

        <!-- Rating -->
        <div v-if="rating" class="page-hero-rating">
          <span class="page-hero-rating-star">★</span>

          <div>
            <strong>{{ rating }}</strong>

            <span v-if="ratingCount">/ 5.0</span>

            <small v-if="ratingCount">{{ ratingCount }} đánh giá</small>
          </div>
        </div>

        <!-- Image information card -->
        <div v-if="imageTitle || imageLabel" class="page-hero-image-card">
          <p v-if="imageLabel" class="page-hero-image-label">{{ imageLabel }}</p>

          <div class="page-hero-image-info">
            <div>
              <h2 v-if="imageTitle">{{ imageTitle }}</h2>

              <p v-if="imageLocation"><span>●</span> {{ imageLocation }}</p>
            </div>

            <div v-if="imagePrice" class="page-hero-price">
              <strong>{{ imagePrice }}</strong>
              <span>{{ imagePriceUnit }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- =====================================================
           EMPTY MEDIA PLACEHOLDER
           ===================================================== -->
      <div
        v-else
        class="page-hero-placeholder"
      >
        <div class="page-hero-placeholder-circle">
          ⚽
        </div>

        <span>PLAYNEX</span>
      </div>
    </div>

    <div v-if="$slots.bottom" class="page-hero-bottom-slot">
      <slot name="bottom"></slot>
    </div>
  </section>
</template>

<style scoped>
.page-hero-media-cta{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:2.75rem;color:#fff;text-decoration:none;background:linear-gradient(145deg,rgba(199,243,107,.15),rgba(63,127,141,.24)),#0b1b20}.page-hero-media-cta-icon{display:grid;place-items:center;width:3.5rem;height:3.5rem;border:1px solid rgba(199,243,107,.45);border-radius:50%;color:#c7f36b;font-size:2rem}.page-hero-media-cta-label{margin-top:2rem;color:#c7f36b;font-size:.65rem;font-weight:800;letter-spacing:.2em}.page-hero-media-cta strong{margin-top:.7rem;font-family:Inter,sans-serif;font-size:clamp(1.5rem,3vw,2.15rem);line-height:1.05}.page-hero-media-cta small{max-width:20rem;margin-top:1rem;color:#cbd5d7;font-size:.85rem;line-height:1.7}.page-hero-media-cta-arrow{position:absolute;right:1.5rem;bottom:1.25rem;color:#c7f36b;font-size:2rem;transition:transform .2s}.page-hero-media-cta:hover .page-hero-media-cta-arrow{transform:translateX(6px)}

/* =========================================
   UPCOMING BOOKINGS (applies to slotted markup via :deep)
   ========================================= */

.page-hero-media :deep(.media-upcoming) {
  padding: 1.5rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 1.25rem;
  background: #171c1a;
}

.page-hero-media :deep(.media-title) {
  margin: 0;
  color: #f7f8ee;
  font-size: 1.35rem;
  font-weight: 900;
  letter-spacing: -0.02em;
}

.page-hero-media :deep(.media-sub) {
  margin: 0.35rem 0 0;
  color: #8f9990;
  font-size: 0.78rem;
}

/* BOOKING LIST */
.page-hero-media :deep(.booking-list) {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  margin-top: 1.25rem;
}

/* BOOKING CARD */
.page-hero-media :deep(.booking-item) {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
  padding: 1rem 1.1rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 0.9rem;
  background: linear-gradient(135deg, rgba(255,255,255,0.045), rgba(255,255,255,0.018));
  transition: transform 0.25s ease, border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease;
}

.page-hero-media :deep(.booking-item)::before {
  content: "";
  position: absolute;
  left: 0;
  top: 18%;
  bottom: 18%;
  width: 3px;
  border-radius: 999px;
  background: #c7f36b;
  opacity: 0.8;
}

.page-hero-media :deep(.booking-item):hover {
  transform: translateY(-2px);
  border-color: rgba(199, 243, 107, 0.28);
  background: linear-gradient(135deg, rgba(199,243,107,0.07), rgba(255,255,255,0.025));
  box-shadow: 0 12px 30px rgba(0,0,0,0.18);
}

/* LEFT CONTENT */
.page-hero-media :deep(.booking-left) { min-width: 0; }
.page-hero-media :deep(.booking-left .venue) {
  overflow: hidden;
  color: #f7f8ee;
  font-size: 0.88rem;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.page-hero-media :deep(.booking-left .court) {
  margin-top: 0.3rem;
  color: #8f9990;
  font-size: 0.72rem;
}

/* RIGHT CONTENT */
.page-hero-media :deep(.booking-right) {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
}
.page-hero-media :deep(.booking-right .time) {
  color: #dfe6dc;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}

/* STATUS */
.page-hero-media :deep(.booking-right .status) {
  display: inline-flex;
  align-items: center;
  padding: 0.28rem 0.55rem;
  border: 1px solid rgba(199, 243, 107, 0.18);
  border-radius: 999px;
  background: rgba(199, 243, 107, 0.08);
  color: #c7f36b;
  font-size: 0.62rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* ACTION */
.page-hero-media :deep(.media-actions) {
  display: flex;
  justify-content: flex-end;
  margin-top: 1.1rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.page-hero-media :deep(.view-all) {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: #aeb5a6;
  font-size: 0.72rem;
  font-weight: 800;
  text-decoration: none;
  transition: color 0.2s ease, gap 0.2s ease;
}
.page-hero-media :deep(.view-all)::after { content: "→"; }
.page-hero-media :deep(.view-all):hover { gap: 0.65rem; color: #c7f36b; }

/* LOADING / EMPTY */
.page-hero-media :deep(.media-loading),
.page-hero-media :deep(.media-empty) {
  padding: 2rem 1rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 0.9rem;
  color: #7f8980;
  font-size: 0.75rem;
  text-align: center;
}

/* MOBILE */
@media (max-width: 640px) {
  .page-hero-media :deep(.media-upcoming) { padding: 1.1rem; }
  .page-hero-media :deep(.booking-item) { align-items: flex-start; padding: 0.9rem; gap: 0.75rem; }
  .page-hero-media :deep(.booking-right) { align-items: flex-end; }
  .page-hero-media :deep(.booking-right .time) { font-size: 0.68rem; }
}
</style>
