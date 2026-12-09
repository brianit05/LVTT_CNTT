<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  filteredPosts: {
    type: Array,
    required: true,
  },
  postsLoading: {
    type: Boolean,
    default: false,
  },
  postActionLoadingId: {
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

const emit = defineEmits(['approvePost', 'openRejectPostModal', 'deletePost', 'openDetail'])

const pageSize = 10
const currentPage = ref(1)

watch(
  () => props.filteredPosts.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.filteredPosts.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.filteredPosts.slice(start, start + pageSize)
})
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số bài đăng: <strong>{{ filteredPosts.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Tiêu đề bài đăng</th>
          <th>Tác giả</th>
          <th>Môn / Khu vực</th>
          <th>Trạng thái</th>
          <th>Ngày tạo</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="post in paginatedList" :key="post._id">
          <td>
            <div class="venue-cell">
              <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap">
                <strong>{{ post.title }}</strong>
                <span
                  v-if="post.reportCount > 0"
                  class="status-badge"
                  style="background: rgba(244, 63, 94, 0.2); color: #fb7185; font-size: 0.68rem"
                >
                  ⚠️ Bị báo cáo ({{ post.reportCount }})
                </span>
              </div>
              <small>{{ post.content ? post.content.slice(0, 45) + '...' : '' }}</small>
            </div>
          </td>
          <td>
            <div class="user-cell">
              <strong>{{ post.user_id?.name || 'Không rõ' }}</strong>
              <small>{{ post.user_id?.email || '—' }}</small>
            </div>
          </td>
          <td>
            <span class="timeslot-text">{{ post.sport_type || 'Thể thao' }} - {{ post.province || 'Toàn quốc' }}</span>
          </td>
          <td>
            <span class="status-badge" :class="getStatusClass(post.publishStatus || post.status)">
              {{ formatStatus(post.publishStatus || post.status) }}
            </span>
          </td>
          <td>
            {{ post.createdAt ? new Date(post.createdAt).toLocaleDateString('vi-VN') : '—' }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn"
                @click="emit('openDetail', 'post', post)"
              >
                Chi tiết
              </button>
              <button
                v-if="post.publishStatus === 'pending' || post.status === 'pending'"
                type="button"
                class="action-btn approve"
                :disabled="postActionLoadingId === post._id"
                @click="emit('approvePost', post._id)"
              >
                Duyệt
              </button>
              <button
                v-if="post.publishStatus === 'pending' || post.status === 'pending'"
                type="button"
                class="action-btn reject"
                :disabled="postActionLoadingId === post._id"
                @click="emit('openRejectPostModal', post)"
              >
                Từ chối
              </button>
              <button
                type="button"
                class="action-btn reject"
                :disabled="postActionLoadingId === post._id"
                @click="emit('deletePost', post._id)"
              >
                Xóa
              </button>
            </div>
          </td>
        </tr>
        <tr v-if="filteredPosts.length === 0">
          <td colspan="6" class="empty-state">
            Không tìm thấy bài đăng nào phù hợp.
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
