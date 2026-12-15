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

const emit = defineEmits(['approvePost', 'dismissPostReports', 'openRejectPostModal', 'deletePost', 'openDetail'])

const pageSize = 10
const currentPage = ref(1)
const quickFilter = ref('all')

const reportedCount = computed(() => props.filteredPosts.filter((p) => Number(p.reportCount || 0) > 0).length)
const pendingCount = computed(() => props.filteredPosts.filter((p) => (p.publishStatus || p.status) === 'pending').length)

const visiblePosts = computed(() => {
  if (quickFilter.value === 'reported') {
    return props.filteredPosts.filter((p) => Number(p.reportCount || 0) > 0)
  }
  if (quickFilter.value === 'pending') {
    return props.filteredPosts.filter((p) => (p.publishStatus || p.status) === 'pending')
  }
  return props.filteredPosts
})

watch(
  () => [props.filteredPosts.length, quickFilter.value],
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(visiblePosts.value.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return visiblePosts.value.slice(start, start + pageSize)
})

function getLatestReportReason(post) {
  if (!Array.isArray(post?.reports) || !post.reports.length) return ''
  const sorted = [...post.reports].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  return sorted[0]?.reason || ''
}
</script>

<template>
  <div class="table-panel">
    <div v-if="requestMessage" class="request-alert">
      {{ requestMessage }}
    </div>

    <div class="table-meta-bar" style="display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap">
      <span class="table-count-label">
        Hiển thị: <strong>{{ visiblePosts.length }}</strong> / {{ filteredPosts.length }} bài đăng
      </span>
      <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap">
        <button
          type="button"
          class="detail-btn"
          :style="quickFilter === 'all' ? 'background: #0f172a; color: #beea4e; border-color: #0f172a;' : ''"
          @click="quickFilter = 'all'"
        >
          Tất cả ({{ filteredPosts.length }})
        </button>
        <button
          type="button"
          class="detail-btn"
          :style="quickFilter === 'reported' ? 'background: #e11d48; color: #fff; border-color: #e11d48;' : 'color: #e11d48; border-color: rgba(225, 29, 72, 0.35);'"
          @click="quickFilter = 'reported'"
        >
          ⚠️ Bị báo cáo ({{ reportedCount }})
        </button>
        <button
          type="button"
          class="detail-btn"
          :style="quickFilter === 'pending' ? 'background: #d97706; color: #fff; border-color: #d97706;' : ''"
          @click="quickFilter = 'pending'"
        >
          Chờ duyệt ({{ pendingCount }})
        </button>
      </div>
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
              <small v-if="post.reportCount > 0 && getLatestReportReason(post)" style="color: #e11d48; font-weight: 600">
                Lý do báo cáo gần nhất: "{{ getLatestReportReason(post).slice(0, 70) }}{{ getLatestReportReason(post).length > 70 ? '...' : '' }}"
              </small>
              <small v-else>{{ post.content ? post.content.slice(0, 45) + '...' : '' }}</small>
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
                v-if="post.reportCount > 0 && post.publishStatus === 'approved'"
                type="button"
                class="action-btn approve"
                :disabled="postActionLoadingId === post._id"
                @click="emit('dismissPostReports', post._id)"
              >
                Bỏ qua BC
              </button>
              <button
                v-if="post.publishStatus === 'pending' || post.status === 'pending' || (post.reportCount > 0 && post.publishStatus === 'approved')"
                type="button"
                class="action-btn reject"
                :disabled="postActionLoadingId === post._id"
                @click="emit('openRejectPostModal', post)"
              >
                {{ post.publishStatus === 'approved' ? 'Gỡ bài' : 'Từ chối' }}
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
        <tr v-if="visiblePosts.length === 0">
          <td colspan="6" class="empty-state">
            Không tìm thấy bài đăng nào phù hợp.
          </td>
        </tr>
      </tbody>
    </table>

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
