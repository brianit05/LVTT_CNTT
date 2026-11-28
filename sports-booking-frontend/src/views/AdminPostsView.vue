<template>
  <div class="admin-posts-view">
    <div class="posts-header">
      <h1>Quản lý bài đăng</h1>
      <div class="filter-controls">
        <div class="status-filter">
          <select v-model="statusFilter" class="filter-select">
            <option value="all">Tất cả</option>
            <option value="pending">Chờ duyệt</option>
            <option value="approved">Đã duyệt</option>
            <option value="rejected">Từ chối</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="isLoading" class="loading">
      <div class="spinner"></div>
      <p>Đang tải bài đăng...</p>
    </div>

    <!-- Empty state -->
    <div v-else-if="filteredPosts.length === 0" class="empty-state">
      <i class="fas fa-inbox"></i>
      <p>Không có bài đăng nào</p>
    </div>

    <!-- Posts list -->
    <div v-else class="posts-list">
      <div v-for="post in filteredPosts" :key="post._id" class="post-card">
        <div class="post-header">
          <div class="post-info">
            <h3 class="post-title">{{ post.title }}</h3>
            <div class="post-meta">
              <span class="post-author">
                <i class="fas fa-user"></i>
                {{ post.user_id?.name || 'Người dùng' }}
              </span>
              <span class="post-date">
                <i class="fas fa-calendar"></i>
                {{ formatDate(post.createdAt) }}
              </span>
              <span class="post-status" :class="`status-${post.publishStatus}`">
                {{ getStatusLabel(post.publishStatus) }}
              </span>
            </div>
          </div>
        </div>

        <div class="post-content">
          <p class="post-excerpt">{{ post.content.substring(0, 150) }}...</p>
          <div class="post-details">
            <span class="detail-item">
              <i class="fas fa-football"></i>
              {{ getSportType(post.sport_type) }}
            </span>
            <span class="detail-item">
              <i class="fas fa-map-marker-alt"></i>
              {{ post.province }}
            </span>
            <span class="detail-item">
              <i class="fas fa-users"></i>
              {{ post.expected_players }} người
            </span>
          </div>
        </div>

        <!-- Actions for pending posts -->
        <div v-if="post.publishStatus === 'pending'" class="post-actions">
          <button class="btn-approve" @click="showApproveModal(post)">
            <i class="fas fa-check"></i> Duyệt
          </button>
          <button class="btn-reject" @click="showRejectModal(post)">
            <i class="fas fa-times"></i> Từ chối
          </button>
          <button class="btn-view" @click="viewPostDetail(post._id)">
            <i class="fas fa-eye"></i> Xem chi tiết
          </button>
        </div>

        <!-- Show rejection reason if rejected -->
        <div v-else-if="post.publishStatus === 'rejected'" class="rejection-reason">
          <p><strong>Lý do từ chối:</strong> {{ post.rejectionReason }}</p>
        </div>

        <!-- Show approval info -->
        <div v-else-if="post.publishStatus === 'approved'" class="approval-info">
          <p>Đã duyệt bởi: <strong>{{ post.reviewedBy?.name || 'Admin' }}</strong></p>
          <p>Lúc: {{ formatDate(post.reviewedAt) }}</p>
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1" class="pagination">
      <button :disabled="currentPage === 1" @click="previousPage" class="btn-page">
        <i class="fas fa-chevron-left"></i> Trước
      </button>
      <span class="page-info">Trang {{ currentPage }} / {{ totalPages }}</span>
      <button :disabled="currentPage === totalPages" @click="nextPage" class="btn-page">
        Sau <i class="fas fa-chevron-right"></i>
      </button>
    </div>

    <!-- Approve modal -->
    <div v-if="approveModalOpen" class="modal-overlay" @click.self="closeModals">
      <div class="modal">
        <div class="modal-header">
          <h3>Xác nhận duyệt bài đăng</h3>
          <button class="modal-close" @click="closeModals">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="modal-body">
          <p>Bạn có chắc chắn muốn duyệt bài đăng: <strong>{{ selectedPost?.title }}</strong>?</p>
          <p class="text-secondary">Bài đăng sẽ hiển thị trên bảng tin cộng đồng sau khi được duyệt.</p>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeModals">Hủy</button>
          <button class="btn-confirm" @click="confirmApprove" :disabled="isProcessing">
            <span v-if="!isProcessing">Duyệt</span>
            <span v-else><i class="fas fa-spinner fa-spin"></i> Đang xử lý...</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Reject modal -->
    <div v-if="rejectModalOpen" class="modal-overlay" @click.self="closeModals">
      <div class="modal">
        <div class="modal-header">
          <h3>Từ chối bài đăng</h3>
          <button class="modal-close" @click="closeModals">
            <i class="fas fa-times"></i>
          </button>
        </div>
        <div class="modal-body">
          <p>Bài đăng: <strong>{{ selectedPost?.title }}</strong></p>
          <div class="form-group">
            <label for="rejection-reason">Lý do từ chối:</label>
            <textarea
              id="rejection-reason"
              v-model="rejectionReason"
              class="form-textarea"
              placeholder="Nhập lý do từ chối..."
              rows="4"
            ></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel" @click="closeModals">Hủy</button>
          <button class="btn-confirm btn-danger" @click="confirmReject" :disabled="isProcessing || !rejectionReason.trim()">
            <span v-if="!isProcessing">Từ chối</span>
            <span v-else><i class="fas fa-spinner fa-spin"></i> Đang xử lý...</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '../services/api'

const router = useRouter()

const posts = ref([])
const currentPage = ref(1)
const limit = ref(20)
const total = ref(0)
const isLoading = ref(false)
const isProcessing = ref(false)
const statusFilter = ref('all')

const approveModalOpen = ref(false)
const rejectModalOpen = ref(false)
const selectedPost = ref(null)
const rejectionReason = ref('')

const totalPages = computed(() => Math.ceil(total.value / limit.value))

const filteredPosts = computed(() => {
  if (statusFilter.value === 'all') return posts.value
  return posts.value.filter((p) => p.publishStatus === statusFilter.value)
})

const formatDate = (date) => {
  return new Date(date).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getSportType = (type) => {
  const sportTypes = {
    football: 'Bóng đá',
    badminton: 'Cầu lông',
    tennis: 'Tennis',
    pickleball: 'Pickleball',
    basketball: 'Bóng rổ',
    volleyball: 'Bóng chuyền',
    other: 'Khác',
  }
  return sportTypes[type] || type
}

const getStatusLabel = (status) => {
  const labels = {
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
  }
  return labels[status] || status
}

const fetchPosts = async () => {
  try {
    isLoading.value = true
    const response = await api.get('/admin/posts', {
      params: {
        page: currentPage.value,
        limit: limit.value,
        publishStatus: statusFilter.value !== 'all' ? statusFilter.value : undefined,
      },
    })

    if (response.data.success) {
      posts.value = response.data.data
      total.value = response.data.pagination.total
    }
  } catch (error) {
    console.error('Error fetching posts:', error)
  } finally {
    isLoading.value = false
  }
}

const showApproveModal = (post) => {
  selectedPost.value = post
  approveModalOpen.value = true
}

const showRejectModal = (post) => {
  selectedPost.value = post
  rejectionReason.value = ''
  rejectModalOpen.value = true
}

const confirmApprove = async () => {
  if (!selectedPost.value) return

  try {
    isProcessing.value = true
    await api.put(`/admin/posts/${selectedPost.value._id}/approve`)
    await fetchPosts()
    closeModals()
  } catch (error) {
    console.error('Error approving post:', error)
    alert('Lỗi khi duyệt bài đăng')
  } finally {
    isProcessing.value = false
  }
}

const confirmReject = async () => {
  if (!selectedPost.value || !rejectionReason.value.trim()) return

  try {
    isProcessing.value = true
    await api.put(`/admin/posts/${selectedPost.value._id}/reject`, {
      reason: rejectionReason.value.trim(),
    })
    await fetchPosts()
    closeModals()
  } catch (error) {
    console.error('Error rejecting post:', error)
    alert('Lỗi khi từ chối bài đăng')
  } finally {
    isProcessing.value = false
  }
}

const closeModals = () => {
  approveModalOpen.value = false
  rejectModalOpen.value = false
  selectedPost.value = null
  rejectionReason.value = ''
}

const viewPostDetail = (postId) => {
  router.push(`/admin/posts/${postId}`)
}

const previousPage = () => {
  if (currentPage.value > 1) {
    currentPage.value--
    fetchPosts()
  }
}

const nextPage = () => {
  if (currentPage.value < totalPages.value) {
    currentPage.value++
    fetchPosts()
  }
}

onMounted(() => {
  fetchPosts()
})
</script>

<style scoped>
.admin-posts-view {
  padding: 2rem;
  background: #f9fafb;
  min-height: calc(100vh - 80px);
}

.posts-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  gap: 1rem;
}

.posts-header h1 {
  margin: 0;
  font-size: 2rem;
  color: #111827;
}

.filter-controls {
  display: flex;
  gap: 1rem;
}

.status-filter {
  flex: 1;
  min-width: 150px;
}

.filter-select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  background: white;
  cursor: pointer;
  font-size: 0.875rem;
}

.loading,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  color: #6b7280;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e5e7eb;
  border-top-color: #dc2626;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.empty-state i {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.posts-list {
  display: grid;
  gap: 1.5rem;
}

.post-card {
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  overflow: hidden;
  transition: all 0.2s ease;
}

.post-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  border-color: #dc2626;
}

.post-header {
  padding: 1.5rem;
  border-bottom: 1px solid #f3f4f6;
  background: #f9fafb;
}

.post-title {
  margin: 0 0 0.5rem 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #111827;
}

.post-meta {
  display: flex;
  gap: 1.5rem;
  flex-wrap: wrap;
  font-size: 0.85rem;
}

.post-author,
.post-date,
.post-status {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: #6b7280;
}

.post-status {
  padding: 0.25rem 0.75rem;
  border-radius: 0.25rem;
  font-weight: 500;
}

.status-pending {
  background: #fef3c7;
  color: #92400e;
}

.status-approved {
  background: #d1fae5;
  color: #065f46;
}

.status-rejected {
  background: #fee2e2;
  color: #7f1d1d;
}

.post-content {
  padding: 1.5rem;
}

.post-excerpt {
  margin: 0 0 1rem 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: #374151;
}

.post-details {
  display: flex;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: #6b7280;
}

.post-actions {
  padding: 1rem 1.5rem;
  background: #f3f4f6;
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  border-top: 1px solid #e5e7eb;
}

.btn-approve,
.btn-reject,
.btn-view {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  transition: all 0.2s ease;
}

.btn-approve {
  background: #10b981;
  color: white;
}

.btn-approve:hover {
  background: #059669;
}

.btn-reject {
  background: #dc2626;
  color: white;
}

.btn-reject:hover {
  background: #b91c1c;
}

.btn-view {
  background: #6366f1;
  color: white;
}

.btn-view:hover {
  background: #4f46e5;
}

.rejection-reason,
.approval-info {
  padding: 1rem 1.5rem;
  background: #f3f4f6;
  border-top: 1px solid #e5e7eb;
  font-size: 0.9rem;
  color: #374151;
}

.rejection-reason {
  background: #fee2e2;
  color: #7f1d1d;
}

.approval-info {
  background: #d1fae5;
  color: #065f46;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1rem;
  margin-top: 2rem;
}

.btn-page {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 0.375rem;
  cursor: pointer;
  font-size: 0.875rem;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  transition: all 0.2s ease;
}

.btn-page:hover:not(:disabled) {
  border-color: #dc2626;
  color: #dc2626;
}

.btn-page:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-info {
  font-size: 0.875rem;
  color: #6b7280;
  min-width: 120px;
  text-align: center;
}

/* Modal styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 0.5rem;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  max-width: 500px;
  width: 90%;
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.25rem;
  color: #111827;
}

.modal-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #6b7280;
  cursor: pointer;
  padding: 0;
}

.modal-body {
  padding: 1.5rem;
}

.modal-body p {
  margin: 0 0 1rem 0;
  color: #374151;
  line-height: 1.6;
}

.text-secondary {
  color: #6b7280;
  font-size: 0.9rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
  font-weight: 500;
  color: #111827;
}

.form-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-family: inherit;
  font-size: 0.875rem;
  resize: vertical;
}

.form-textarea:focus {
  outline: none;
  border-color: #dc2626;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 1rem;
  padding: 1.5rem;
  border-top: 1px solid #e5e7eb;
  background: #f9fafb;
}

.btn-cancel,
.btn-confirm {
  padding: 0.5rem 1.5rem;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
  font-size: 0.875rem;
  font-weight: 500;
  transition: all 0.2s ease;
}

.btn-cancel {
  background: #e5e7eb;
  color: #111827;
}

.btn-cancel:hover {
  background: #d1d5db;
}

.btn-confirm {
  background: #10b981;
  color: white;
}

.btn-confirm:hover:not(:disabled) {
  background: #059669;
}

.btn-confirm:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-danger {
  background: #dc2626;
}

.btn-danger:hover:not(:disabled) {
  background: #b91c1c;
}

@media (max-width: 768px) {
  .admin-posts-view {
    padding: 1rem;
  }

  .posts-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .post-meta {
    flex-direction: column;
    gap: 0.5rem;
  }

  .post-actions {
    flex-direction: column;
  }

  .btn-approve,
  .btn-reject,
  .btn-view {
    width: 100%;
    justify-content: center;
  }
}
</style>
