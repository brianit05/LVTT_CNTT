<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  ratingsFiltered: {
    type: Array,
    required: true,
  },
  ratingsLoading: {
    type: Boolean,
    default: false,
  },
  actionLoadingId: {
    type: String,
    default: null,
  },
  getStatusClass: {
    type: Function,
    required: true,
  },
  formatStatus: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits(['moderateRating', 'openDetail', 'openRejectModal'])

const pageSize = 10
const currentPage = ref(1)

watch(
  () => props.ratingsFiltered.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.ratingsFiltered.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.ratingsFiltered.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số đánh giá: <strong>{{ ratingsFiltered.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Người đánh giá</th>
          <th>Sân được đánh giá</th>
          <th>Điểm sao</th>
          <th>Nội dung nhận xét</th>
          <th>Trạng thái</th>
          <th>Ngày tạo</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="rating in paginatedList" :key="rating._id">
          <td>
            <div class="user-cell">
              <strong>{{ rating.user_id?.name || 'Ẩn danh' }}</strong>
              <small>{{ rating.user_id?.email || '—' }}</small>
            </div>
          </td>
          <td>
            <div class="venue-cell">
              <strong>{{ rating.venue_id?.name || 'Sân không rõ' }}</strong>
            </div>
          </td>
          <td>
            <strong class="commission-text">⭐ {{ rating.score }} / 5</strong>
          </td>
          <td>
            <div class="timeslot-text">
              {{ rating.comment || 'Không có nhận xét' }}
            </div>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(rating.status)">
              {{ formatStatus(rating.status) }}
            </span>
          </td>
          <td>
            {{ rating.createdAt ? new Date(rating.createdAt).toLocaleDateString('vi-VN') : '—' }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn"
                @click="emit('openDetail', 'review', rating)"
              >
                Chi tiết
              </button>
              <button
                v-if="rating.status === 'pending'"
                type="button"
                class="action-btn approve"
                :disabled="actionLoadingId === rating._id"
                @click="emit('moderateRating', rating._id, 'approved')"
              >
                Duyệt
              </button>
              <button
                v-if="rating.status !== 'rejected'"
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === rating._id"
                @click="emit('openRejectModal', rating)"
              >
                Ẩn / Từ chối
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="ratingsFiltered.length === 0">
          <td colspan="7" class="empty-state">
            Không tìm thấy đánh giá nào phù hợp.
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
