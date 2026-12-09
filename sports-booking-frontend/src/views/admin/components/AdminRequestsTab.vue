<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  filteredRequests: {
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
})

const emit = defineEmits(['openDetail', 'reviewRequest', 'openRejectModal'])

const pageSize = 10
const currentPage = ref(1)

watch(
  () => props.filteredRequests.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.filteredRequests.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.filteredRequests.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số yêu cầu: <strong>{{ filteredRequests.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Tiêu đề yêu cầu</th>
          <th>Người gửi</th>
          <th>Loại yêu cầu</th>
          <th>Trạng thái</th>
          <th>Ngày gửi</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="request in paginatedList" :key="request._id">
          <td>
            <div class="venue-cell">
              <strong>{{ request.title || 'Yêu cầu mới' }}</strong>
              <small>{{ request.description ? request.description.slice(0, 50) + '...' : 'Không có mô tả' }}</small>
            </div>
          </td>
          <td>
            <div class="user-cell">
              <strong>{{ request.user_id?.name || 'Không rõ' }}</strong>
              <small>{{ request.user_id?.email || '—' }}</small>
            </div>
          </td>
          <td>
            <span class="role-badge">
              {{ request.type === 'become_owner' ? 'Làm Chủ sân' : request.type === 'venue_registration' ? 'Tạo Sân mới' : request.type }}
            </span>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(request.status)">
              {{ formatStatus(request.status) }}
            </span>
          </td>
          <td>
            {{ request.createdAt ? new Date(request.createdAt).toLocaleDateString('vi-VN') : '—' }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn small"
                @click="emit('openDetail', 'request', request)"
              >
                Chi tiết
              </button>
              <button
                v-if="request.status === 'pending'"
                type="button"
                class="action-btn approve"
                :disabled="actionLoadingId === request._id"
                @click="emit('reviewRequest', request._id, 'approved')"
              >
                Duyệt
              </button>
              <button
                v-if="request.status === 'pending'"
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === request._id"
                @click="emit('openRejectModal', request)"
              >
                Từ chối
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="filteredRequests.length === 0">
          <td colspan="6" class="empty-state">
            Không tìm thấy yêu cầu nào phù hợp.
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
