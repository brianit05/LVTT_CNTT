<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  commentsFiltered: {
    type: Array,
    required: true,
  },
  commentsLoading: {
    type: Boolean,
    default: false,
  },
  actionLoadingId: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['deleteComment', 'toggleUserStatus', 'openDetail', 'openRejectModal'])

const pageSize = 10
const currentPage = ref(1)

watch(
  () => props.commentsFiltered.length,
  () => {
    currentPage.value = 1
  }
)

const totalPages = computed(() => Math.max(1, Math.ceil(props.commentsFiltered.length / pageSize)))
const paginatedList = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return props.commentsFiltered.slice(start, start + pageSize)
})

function formatDateTime(isoString) {
  if (!isoString) return '—'
  const d = new Date(isoString)
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}
</script>

<template>
  <div class="table-panel">
    <div class="table-meta-bar">
      <span class="table-count-label">
        Tổng số bình luận: <strong>{{ commentsFiltered.length }}</strong>
      </span>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>Người bình luận</th>
          <th>Nội dung bình luận</th>
          <th>Bài viết liên quan</th>
          <th>Thời gian</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in paginatedList" :key="c._id">
          <td>
            <div class="user-cell">
              <div style="display: flex; align-items: center; gap: 8px;">
                <img
                  v-if="c.user_id?.avatar"
                  :src="c.user_id.avatar"
                  alt="Avatar"
                  style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255,255,255,0.1);"
                />
                <div>
                  <strong>{{ c.user_id?.name || 'Người dùng ẩn danh' }}</strong>
                  <div style="font-size: 0.78rem; color: #8fa0b5;">{{ c.user_id?.email || '—' }}</div>
                </div>
              </div>
              <span
                v-if="c.user_id && c.user_id.isActive === false"
                class="status-badge status-rejected"
                style="margin-top: 4px; display: inline-block; font-size: 0.7rem; padding: 2px 6px;"
              >
                Đã khóa tài khoản
              </span>
            </div>
          </td>
          <td style="max-width: 320px;">
            <div style="font-size: 0.9rem; line-height: 1.45; color: inherit; word-break: break-word;">
              {{ c.content }}
            </div>
          </td>
          <td>
            <div class="venue-cell" style="max-width: 220px;">
              <strong style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                {{ c.post_id?.title || 'Bài viết đã bị gỡ' }}
              </strong>
              <small v-if="c.post_id?.sport" style="color: #0284c7;">
                🏷️ {{ c.post_id.sport }}
              </small>
            </div>
          </td>
          <td style="white-space: nowrap; font-size: 0.85rem; opacity: 0.75;">
            {{ formatDateTime(c.createdAt) }}
          </td>
          <td>
            <div class="action-buttons">
              <button
                type="button"
                class="detail-btn"
                @click="emit('openDetail', 'comment', c)"
              >
                Chi tiết
              </button>
              <button
                type="button"
                class="action-btn reject"
                :disabled="actionLoadingId === c._id"
                title="Gỡ bỏ bình luận này"
                @click="emit('openRejectModal', {
                  type: 'comment',
                  item: c,
                  targetName: `Bình luận của ${c.user_id?.name || 'Người dùng'}: &quot;${c.content.substring(0, 30)}...&quot;`,
                  targetLabel: 'Bình luận vi phạm:',
                  title: 'Xóa bình luận vi phạm',
                  badge: 'Kiểm duyệt bình luận',
                  placeholder: 'Nhập lý do xóa bình luận để thông báo đến người dùng (bắt buộc)...'
                })"
              >
                {{ actionLoadingId === c._id ? 'Đang xóa...' : 'Xóa' }}
              </button>
            </div>
          </td>
        </tr>

        <tr v-if="paginatedList.length === 0 && !commentsLoading">
          <td colspan="5" class="empty-state">
            Không tìm thấy bình luận nào phù hợp.
          </td>
        </tr>

        <tr v-if="commentsLoading">
          <td colspan="5" class="empty-state">
            Đang tải danh sách bình luận...
          </td>
        </tr>
      </tbody>
    </table>

    <div v-if="totalPages > 1" class="pagination-wrap">
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === 1"
        @click="currentPage--"
      >
        ‹ Trang trước
      </button>
      <span class="page-info">Trang {{ currentPage }} / {{ totalPages }}</span>
      <button
        type="button"
        class="page-btn"
        :disabled="currentPage === totalPages"
        @click="currentPage++"
      >
        Trang sau ›
      </button>
    </div>
  </div>
</template>
