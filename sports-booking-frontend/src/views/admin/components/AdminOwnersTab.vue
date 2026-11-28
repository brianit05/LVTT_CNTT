<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  filteredOwners: {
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
})

const emit = defineEmits(['openDetail', 'toggleUser'])

const pageSize = 10
const currentPage = ref(1)

const totalPages = computed(() => Math.max(1, Math.ceil(props.filteredOwners.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.filteredOwners.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số chủ sân: <strong>{{ filteredOwners.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Chủ sân</th>
          <th>Liên hệ</th>
          <th>Vai trò</th>
          <th>Trạng thái</th>
          <th>Ngày đăng ký</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="owner in paginatedList" :key="owner._id">
          <td>
            <div class="user-cell">
              <strong>{{ owner.name || 'Chủ sân' }}</strong>
              <small>ID: #{{ String(owner._id).slice(-6).toUpperCase() }}</small>
            </div>
          </td>
          <td>
            <div class="user-cell">
              <span>{{ owner.email }}</span>
              <small>{{ owner.phone || 'Chưa cập nhật SĐT' }}</small>
            </div>
          </td>
          <td>
            <span class="role-badge">owner</span>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(owner.isActive !== false ? 'active' : 'locked')">
              {{ owner.isActive !== false ? 'Hoạt động' : 'Khóa' }}
            </span>
          </td>
          <td>
            {{ owner.createdAt ? new Date(owner.createdAt).toLocaleDateString('vi-VN') : '—' }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn small"
                @click="emit('openDetail', 'owner', owner)"
              >
                Chi tiết & Sân
              </button>
              <button
                type="button"
                class="action-btn"
                :class="owner.isActive !== false ? 'reject' : 'approve'"
                :disabled="actionLoadingId === owner._id"
                @click="emit('toggleUser', owner)"
              >
                {{ owner.isActive !== false ? 'Khóa' : 'Mở' }}
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="filteredOwners.length === 0">
          <td colspan="6" class="empty-state">
            Không tìm thấy chủ sân nào phù hợp.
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
