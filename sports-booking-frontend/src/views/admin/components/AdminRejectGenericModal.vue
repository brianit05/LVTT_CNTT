<script setup>
import { computed } from 'vue'
import ReasonPicker from '../../../components/common/ReasonPicker.vue'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  modalType: { type: String, default: '' },
  title: { type: String, default: 'Từ chối yêu cầu' },
  badge: { type: String, default: 'Kiểm duyệt hệ thống' },
  targetName: { type: String, default: '' },
  targetLabel: { type: String, default: 'Đối tượng kiểm duyệt:' },
  reason: { type: String, default: '' },
  reasonOptions: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Nhập lý do cụ thể gửi thông báo đến người dùng (bắt buộc)...' },
  loading: { type: Boolean, default: false },
  confirmText: { type: String, default: 'Xác nhận thực hiện' },
  reasonLabel: { type: String, default: 'Lý do xử lý / Ghi chú gửi thông báo' },
})

defineEmits(['close', 'update:reason', 'confirm'])

const PRESET_REASONS = {
  request: [
    'Hồ sơ CCCD / Giấy phép kinh doanh mờ hoặc không hợp lệ',
    'Thông tin cơ sở sân và địa chỉ chưa đầy đủ',
    'Số điện thoại hoặc thông tin liên hệ chưa xác thực được',
    'Yêu cầu trùng lặp với hồ sơ đã đăng ký trước đó',
  ],
  venue: [
    'Giấy phép kinh doanh hoặc hình ảnh cơ sở chưa đạt yêu cầu',
    'Thông tin giá sân / giờ mở cửa không khớp thực tế',
    'Cơ sở vi phạm quy định vận hành hoặc bị nhiều khách khiếu nại',
    'Tạm khóa theo yêu cầu rà soát hồ sơ từ Quản trị viên',
  ],
  booking: [
    'Hủy đơn theo yêu cầu xác nhận từ khách hàng / chủ sân',
    'Sự cố vận hành hoặc bảo trì đột xuất tại cơ sở sân',
    'Đơn đặt sân vi phạm điều khoản sử dụng hệ thống',
    'Sai lệch thông tin thanh toán / khung giờ đặt',
  ],
  post: [
    'Bài đăng chứa nội dung spam / quảng cáo trái phép',
    'Ngôn từ xúc phạm, công kích hoặc thiếu văn minh',
    'Thông tin kèo thể thao sai sự thật / nghi vấn lừa đảo',
    'Nội dung không liên quan đến hoạt động thể thao cộng đồng',
  ],
  delete_post: [
    'Bài đăng vi phạm tiêu chuẩn cộng đồng PlayNEX.',
    'Nội dung spam, quảng cáo hoặc lừa đảo nhiều lần',
    'Bài đăng chứa thông tin sai lệch gây ảnh hưởng người dùng',
  ],
  comment: [
    'Bình luận chứa ngôn từ xúc phạm / thiếu văn minh',
    'Nội dung spam / quảng cáo đường link trái phép',
    'Bình luận gây tranh cãi tiêu cực, không liên quan bài viết',
  ],
  review: [
    'Đánh giá chứa ngôn từ thô tục, xúc phạm nhân phẩm',
    'Nghi vấn đánh giá ảo / spam cạnh tranh không lành mạnh',
    'Nội dung đánh giá không liên quan đến trải nghiệm tại sân',
  ],
  owner_lock_venues: [
    'Tạm khóa hiển thị cơ sở do chưa tất toán công nợ hoa hồng sàn đúng kỳ hạn.',
    'Quá hạn thanh toán hoa hồng nhiều kỳ liên tiếp sau khi đã nhắc nhở',
    'Tạm khóa cơ sở để rà soát vi phạm quy chế đối tác',
  ],
  owner_remind: [
    'Vui lòng truy cập Bảng quản lý sân để quyết toán khoản phí hoa hồng sàn đang chờ thu.',
    'Nhắc nhở đối soát và tất toán công nợ hoa hồng kỳ này trước hạn quy định.',
  ],
  dispute_refund: [
    'Xác nhận sự cố vận hành tại sân — Đã phê duyệt hoàn trả tiền cọc qua cổng thanh toán.',
    'Chủ sân không đảm bảo đúng khung giờ / chất lượng sân đã cam kết — Hoàn cọc 100%.',
  ],
  dispute_reject: [
    'Khách hàng hủy quá thời hạn quy định — Không đủ điều kiện hoàn cọc.',
    'Bằng chứng đối soát từ chủ sân xác nhận dịch vụ đã cung cấp đầy đủ.',
  ],
}

const DEFAULT_REASONS = [
  'Vi phạm quy định và tiêu chuẩn cộng đồng PlayNEX',
  'Thông tin cung cấp chưa đầy đủ hoặc không chính xác',
  'Xử lý theo yêu cầu rà soát từ Quản trị viên hệ thống',
]

const resolvedOptions = computed(() => {
  if (Array.isArray(props.reasonOptions) && props.reasonOptions.length) {
    return props.reasonOptions
  }
  return PRESET_REASONS[props.modalType] || DEFAULT_REASONS
})
</script>

<template>
  <div v-if="isOpen" class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4" @click.self="$emit('close')">
    <div class="w-full max-w-md rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-2xl relative overflow-hidden text-slate-900 animate-in fade-in zoom-in-95 duration-200">
      
      <div class="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-rose-500 via-amber-500 to-[#BEEA4E]"></div>

      <div class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
        <div>
          <span class="text-[10px] uppercase font-black tracking-wider text-rose-600 block">{{ badge }}</span>
          <h3 class="font-display text-base sm:text-lg font-extrabold uppercase text-slate-900">{{ title }}</h3>
        </div>
        <button
          type="button"
          class="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
          @click="$emit('close')"
        >
          <font-awesome-icon icon="fa-solid fa-xmark" />
        </button>
      </div>

      <div class="space-y-4">
        <div v-if="targetName" class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
          <span class="text-slate-500 font-bold block mb-1">{{ targetLabel }}</span>
          <strong class="text-slate-900 block font-bold text-sm leading-snug">{{ targetName }}</strong>
        </div>

        <ReasonPicker
          :model-value="reason"
          :options="resolvedOptions"
          :label="reasonLabel"
          :placeholder="placeholder"
          @update:model-value="$emit('update:reason', $event)"
        />
      </div>

      <div class="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer"
          @click="$emit('close')"
        >
          Hủy bỏ
        </button>
        <button
          type="button"
          class="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black uppercase tracking-wider shadow-md transition cursor-pointer disabled:opacity-50"
          :disabled="!reason.trim() || loading"
          @click="$emit('confirm')"
        >
          {{ loading ? 'Đang xử lý...' : confirmText }}
        </button>
      </div>

    </div>
  </div>
</template>
