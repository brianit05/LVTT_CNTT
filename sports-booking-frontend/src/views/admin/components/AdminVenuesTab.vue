<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  filteredVenues: {
    type: Array,
    required: true,
  },
  actionLoadingId: {
    type: String,
    default: null,
  },
  requestMessage: {
    type: String,
    default: '',
  },
  getStatusClass: {
    type: Function,
    required: true,
  },
  formatStatus: {
    type: Function,
    required: true,
  },
  currency: {
    type: Object,
    required: true,
  },
})

const emit = defineEmits(['openDetail', 'changeVenueStatus', 'openRejectModal'])

const pageSize = 10
const currentPage = ref(1)

watch(
  () => props.filteredVenues.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.filteredVenues.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.filteredVenues.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số cơ sở sân: <strong>{{ filteredVenues.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Tên sân & Khu vực</th>
          <th>Chủ sân</th>
          <th>Môn thể thao</th>
          <th>Giá cơ bản / giờ</th>
          <th>Đánh giá</th>
          <th>Trạng thái</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="venue in paginatedList" :key="venue._id">
          <td>
            <div class="venue-cell">
              <strong>{{ venue.name }}</strong>
              <small>{{ venue.province || venue.region || 'Chưa cập nhật vị trí' }}</small>
            </div>
          </td>
          <td>
            <div class="user-cell">
              <strong>{{ venue.owner_id?.name || 'Không rõ' }}</strong>
              <small>{{ venue.owner_id?.email || '—' }}</small>
            </div>
          </td>
          <td>
            <span class="timeslot-text">
              {{ Array.isArray(venue.sports) && venue.sports.length ? venue.sports.join(', ') : 'Chung' }}
            </span>
          </td>
          <td>
            <strong class="commission-text">{{ currency.format(Number(venue.price_per_hour || 0)) }}</strong>
          </td>
          <td>
            <span>⭐ {{ venue.rating ? `${venue.rating} / 5` : 'Mới' }}</span>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(venue.status)">
              {{ formatStatus(venue.status) }}
            </span>
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn small"
                @click="emit('openDetail', 'venue', venue)"
              >
                Chi tiết
              </button>
              <button
                v-if="venue.status === 'pending'"
                type="button"
                class="action-btn approve"
                :disabled="actionLoadingId === venue._id"
                @click="emit('changeVenueStatus', venue, 'approved')"
              >
                Duyệt
              </button>
              <button
                v-if="venue.status === 'pending'"
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === venue._id"
                @click="emit('openRejectModal', venue, 'rejected')"
              >
                Từ chối
              </button>
              <button
                v-if="venue.status === 'approved'"
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === venue._id"
                @click="emit('openRejectModal', venue, 'locked')"
              >
                Khóa
              </button>
              <button
                v-if="['locked', 'rejected'].includes(venue.status)"
                type="button"
                class="action-btn approve"
                :disabled="actionLoadingId === venue._id"
                @click="emit('changeVenueStatus', venue, 'approved')"
              >
                Mở
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="filteredVenues.length === 0">
          <td colspan="7" class="empty-state">
            Không tìm thấy cơ sở sân nào phù hợp.
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="pagination-wrap">
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === 1"
        @click="currentPage -= 1"
      >
        ← Trước
      </button>
      <span class="page-info">Trang {{ currentPage }} / {{ totalPages }}</span>
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === totalPages"
        @click="currentPage += 1"
      >
        Sau →
      </button>
    </div>
  </div>
</template>
