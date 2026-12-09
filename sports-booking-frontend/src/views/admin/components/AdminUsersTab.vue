<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  filteredUsers: {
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

watch(
  () => props.filteredUsers.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.filteredUsers.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.filteredUsers.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số người dùng: <strong>{{ filteredUsers.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Người dùng</th>
          <th>Liên hệ</th>
          <th>Vai trò</th>
          <th>Trạng thái</th>
          <th>Ngày tạo</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="user in paginatedList" :key="user._id">
          <td>
            <div class="user-cell">
              <strong>{{ user.name || 'Người dùng' }}</strong>
              <small>ID: #{{ String(user._id).slice(-6).toUpperCase() }}</small>
            </div>
          </td>
          <td>
            <div class="user-cell">
              <span>{{ user.email }}</span>
              <small>{{ user.phone || 'Chưa cập nhật SĐT' }}</small>
            </div>
          </td>
          <td>
            <span class="role-badge">{{ user.role || 'player' }}</span>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(user.isActive !== false ? 'active' : 'locked')">
              {{ user.isActive !== false ? 'Hoạt động' : 'Khóa' }}
            </span>
          </td>
          <td>
            {{ user.createdAt ? new Date(user.createdAt).toLocaleDateString('vi-VN') : '—' }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn small"
                @click="emit('openDetail', 'user', user)"
              >
                Chi tiết
              </button>
              <button
                type="button"
                class="action-btn"
                :class="user.isActive !== false ? 'reject' : 'approve'"
                :disabled="actionLoadingId === user._id"
                @click="emit('toggleUser', user)"
              >
                {{ user.isActive !== false ? 'Khóa' : 'Mở' }}
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="filteredUsers.length === 0">
          <td colspan="6" class="empty-state">
            Không tìm thấy người dùng nào phù hợp.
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
