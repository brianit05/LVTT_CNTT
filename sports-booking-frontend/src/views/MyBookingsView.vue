<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter, RouterLink } from "vue-router";
import api from "../services/api";
import { formatVND } from "../services/pricing";
import { useAuthStore } from "../stores/auth";
import { useToastStore } from "../stores/toast";
import BookingTicketModal from "../components/booking/BookingTicketModal.vue";

const auth = useAuthStore();
const toastStore = useToastStore();
const router = useRouter();

const bookings = ref([]);
const loading = ref(true);
const errorMsg = ref("");

// View mode: 'timetable' | 'list'
const viewMode = ref("timetable");
const currentWeekOffset = ref(0);
const selectedDayTab = ref(null);

const searchQuery = ref("");
const selectedTab = ref("all");

const showCancelModal = ref(false);
const cancelTarget = ref(null);
const cancelReason = ref("");
const cancelSubmitting = ref(false);

const payingDepositId = ref(null);
const showTicketModal = ref(false);
const activeTicketBookingId = ref("");

function openTicketModal(b) {
  const targetId = b.bookings?.[0]?._id || b._id;
  if (!targetId) return;
  activeTicketBookingId.value = String(targetId);
  showTicketModal.value = true;
}

async function handleReportDispute(b) {
  const targetId = b.bookings?.[0]?._id || b._id;
  if (!targetId) return;
  const input = window.prompt(
    'Mô tả lý do khiếu nại / yêu cầu hoàn tiền cọc gửi Ban quản trị PlayNEX (VD: Sân đóng cửa, trùng sân tại quầy, mưa ngập không thi đấu được...):',
    ''
  );
  if (!input || !input.trim()) return;
  try {
    const { data } = await api.post(`/bookings/${targetId}/dispute`, {
      reason: input.trim(),
    });
    toastStore.show(
      data?.message || 'Đã gửi khiếu nại tới Ban quản trị thành công!',
      'success',
      5000,
    );
    await fetchBookings();
  } catch (err) {
    toastStore.show(
      err.response?.data?.errors?.[0]?.msg ||
        err.response?.data?.message ||
        'Không thể gửi khiếu nại.',
      'error',
      5000,
    );
  }
}

async function payDepositVNPay(b) {
  const bookingId = b.bookings?.[0]?._id || b._id;
  if (!bookingId) return;

  payingDepositId.value = bookingId;
  try {
    const { data } = await api.post('/payment/create-vnpay-url', {
      booking_id: bookingId,
      deposit_rate: b.deposit_rate || 0.3,
    });
    if (data.success && data.data) {
      toastStore.show('Đang chuyển hướng sang cổng thanh toán VNPay...', 'success', 3000);
      router.push({
        name: 'vnpay-checkout',
        query: {
          booking_id: bookingId,
          amount: data.data.deposit_amount,
          txnRef: data.data.txnRef,
          paymentUrl: data.data.paymentUrl || '',
        },
      });
    }
  } catch (err) {
    toastStore.show(err.response?.data?.message || 'Không thể tạo liên kết thanh toán VNPay', 'error', 5000);
  } finally {
    payingDepositId.value = null;
  }
}

async function fetchBookings() {
  loading.value = true;
  errorMsg.value = "";
  try {
    const { data } = await api.get("/bookings/me");
    bookings.value = data.data.bookings || [];
  } catch (err) {
    errorMsg.value =
      err.response?.data?.message ||
      "Không tải được danh sách đặt sân của bạn.";
  } finally {
    loading.value = false;
  }
}

// Helper to get Sport icon
function getSportIcon(sport) {
  if (!sport) return "fa-solid fa-medal";
  const s = String(sport).toLowerCase();
  if (s.includes("cầu lông") || s.includes("badminton"))
    return "fa-solid fa-feather-pointed";
  if (s.includes("bóng đá") || s.includes("football") || s.includes("soccer"))
    return "fa-solid fa-futbol";
  if (s.includes("pickleball")) return "fa-solid fa-table-tennis-paddle-ball";
  if (s.includes("tennis") || s.includes("quần vợt"))
    return "fa-solid fa-baseball";
  if (s.includes("bóng rổ") || s.includes("basketball"))
    return "fa-solid fa-basketball";
  if (s.includes("bóng chuyền") || s.includes("volleyball"))
    return "fa-solid fa-volleyball";
  if (s.includes("chạy") || s.includes("running"))
    return "fa-solid fa-person-running";
  if (s.includes("bơi") || s.includes("swimming"))
    return "fa-solid fa-person-swimming";
  if (s.includes("gym") || s.includes("fitness")) return "fa-solid fa-dumbbell";
  return "fa-solid fa-medal";
}

// Stats computations
const nowTimestamp = Date.now();

const upcomingBookings = computed(() => {
  return bookings.value.filter((b) => {
    return (
      new Date(b.start_time).getTime() > nowTimestamp &&
      b.status !== "cancelled"
    );
  });
});

const pendingCount = computed(
  () => bookings.value.filter((b) => b.status === "pending").length,
);
const confirmedCount = computed(
  () => bookings.value.filter((b) => b.status === "confirmed").length,
);
const completedCount = computed(
  () => bookings.value.filter((b) => b.status === "completed").length,
);
const cancelledCount = computed(
  () => bookings.value.filter((b) => b.status === "cancelled").length,
);

// =========================================================
// TIMETABLE / WEEKLY SCHEDULE LOGIC
// =========================================================
function getStartOfWeek(date, offset = 0) {
  const d = new Date(date);
  const day = d.getDay();
  // Monday is 1, Sunday is 0 in JS. We want Monday as start of week.
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) + offset * 7;
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDateToLocalYMD(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const date = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

const weekDays = computed(() => {
  const start = getStartOfWeek(new Date(), currentWeekOffset.value);
  const days = [];
  const dayNames = [
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
    "Chủ Nhật",
  ];
  const todayStr = formatDateToLocalYMD(new Date());

  for (let i = 0; i < 7; i++) {
    const current = new Date(start);
    current.setDate(start.getDate() + i);
    const dateStr = formatDateToLocalYMD(current);
    const isToday = dateStr === todayStr;

    // Find all bookings for this day
    const dayBookings = bookings.value
      .filter((b) => {
        const bDate = formatDateToLocalYMD(new Date(b.start_time));
        return bDate === dateStr;
      })
      .sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
      );

    days.push({
      dayName: dayNames[i],
      dateNumber: current.getDate(),
      monthNumber: current.getMonth() + 1,
      fullDateStr: dateStr,
      displayDate: `${String(current.getDate()).padStart(2, "0")}/${String(current.getMonth() + 1).padStart(2, "0")}`,
      isToday,
      bookings: dayBookings,
    });
  }
  return days;
});

const weekRangeLabel = computed(() => {
  if (!weekDays.value.length) return "";
  const first = weekDays.value[0];
  const last = weekDays.value[6];
  return `Tuần từ ${first.displayDate} đến ${last.displayDate}`;
});

const activeDayData = computed(() => {
  if (!selectedDayTab.value) {
    return weekDays.value.find((d) => d.isToday) || weekDays.value[0];
  }
  return (
    weekDays.value.find((d) => d.fullDateStr === selectedDayTab.value) ||
    weekDays.value[0]
  );
});

function prevWeek() {
  currentWeekOffset.value--;
}

function nextWeek() {
  currentWeekOffset.value++;
}

function resetToCurrentWeek() {
  currentWeekOffset.value = 0;
}

// Tab filtered list (List View)
const filteredBookings = computed(() => {
  let list = bookings.value;

  if (selectedTab.value === "upcoming") {
    list = list.filter(
      (b) =>
        new Date(b.start_time).getTime() > nowTimestamp &&
        b.status !== "cancelled",
    );
  } else if (selectedTab.value === "pending") {
    list = list.filter((b) => b.status === "pending");
  } else if (selectedTab.value === "confirmed") {
    list = list.filter((b) => b.status === "confirmed");
  } else if (selectedTab.value === "completed") {
    list = list.filter((b) => b.status === "completed");
  } else if (selectedTab.value === "cancelled") {
    list = list.filter((b) => b.status === "cancelled");
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase();
    list = list.filter((b) => {
      const venueName = (b.venue?.name || "").toLowerCase();
      const province = (b.venue?.province || "").toLowerCase();
      const address = (b.venue?.address || "").toLowerCase();
      const refCode = String(b._id || "").toLowerCase();
      const courtNames = (
        b.courts?.map((c) => c.name).join(" ") || ""
      ).toLowerCase();
      return (
        venueName.includes(q) ||
        province.includes(q) ||
        address.includes(q) ||
        refCode.includes(q) ||
        courtNames.includes(q)
      );
    });
  }

  return list;
});

function getCountdownText(startTimeStr, status) {
  if (status === "cancelled") return "Đơn đã hủy";
  if (status === "completed") return "Đã hoàn thành";

  const startTime = new Date(startTimeStr).getTime();
  const diffMs = startTime - Date.now();

  if (diffMs < 0) {
    return "Đang diễn ra / Đã qua";
  }

  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 24) {
    if (diffHours <= 0) {
      const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
      return `Còn ${diffMins} phút nữa ra sân`;
    }
    return `Còn ${diffHours} giờ nữa ra sân`;
  }

  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Còn ${diffDays} ngày nữa`;
}

function openCancelModal(item) {
  cancelTarget.value = item;
  cancelReason.value = "";
  showCancelModal.value = true;
}

async function submitCancel() {
  if (!cancelTarget.value) return;
  if (cancelSubmitting.value) return;
  cancelSubmitting.value = true;
  try {
    const item = cancelTarget.value;
    if (item.bookings && item.bookings.length > 1) {
      for (const b of item.bookings) {
        try {
          await api.patch(`/bookings/${b._id}/cancel`, {
            reason: cancelReason.value,
          });
        } catch (e) {
          console.warn("Cancel failed for", b._id, e?.response?.data?.message);
        }
      }
    } else if (item.bookings && item.bookings.length === 1) {
      await api.patch(`/bookings/${item.bookings[0]._id}/cancel`, {
        reason: cancelReason.value,
      });
    } else {
      await api.patch(`/bookings/${item._id}/cancel`, {
        reason: cancelReason.value,
      });
    }
    await fetchBookings();
    showCancelModal.value = false;
    toastStore.show("Đã hủy đơn đặt sân thành công.", "info", 4000);
  } catch (err) {
    toastStore.show(
      err.response?.data?.message || "Không thể hủy đơn này.",
      "error",
      5000,
    );
  } finally {
    cancelSubmitting.value = false;
  }
}

function goToVenue(b) {
  if (b.venue?._id) {
    router.push({ name: "venue-detail", params: { id: b.venue.slug || b.venue._id } });
  }
}

onMounted(fetchBookings);
</script>

<template>
  <div
    class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20"
  >
    <!-- Hero Header Banner (Light + Soft Neon Glow) -->
    <header
      class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-8 pb-10 px-4 sm:px-6 lg:px-8"
    >
      <div
        class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"
      ></div>
      <div
        class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-emerald-200/30 blur-3xl"
      ></div>

      <div class="mx-auto max-w-7xl relative">
        <!-- Top Badge & Quick Actions Bar -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div
            class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm"
          >
            <font-awesome-icon
              icon="fa-solid fa-calendar-check"
              class="text-xs"
            />
            <span>Lịch sử thi đấu & Thời khóa biểu</span>
          </div>

          <div class="flex items-center gap-2">
            <RouterLink
              to="/search"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-[#BEEA4E] shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-magnifying-glass" />
              <span>Tìm & Đặt sân mới</span>
            </RouterLink>

            <RouterLink
              to="/profile"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-user-gear" />
              <span>Hồ sơ của tôi</span>
            </RouterLink>
          </div>
        </div>

        <!-- Title & Subtitle -->
        <div
          class="mt-2 flex flex-col md:flex-row md:items-end justify-between gap-4"
        >
          <div class="space-y-4 max-w-3xl mt-2 text-left">
            <h1
              class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-black leading-tight drop-shadow-md"
            >
              Theo dõi dễ dàng.<br />
              <span
                class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1"
              >
                Lịch đặt sân của tôi.
              </span>
            </h1>

            <p
              class="max-w-2xl text-sm sm:text-base text-black font-medium leading-relaxed drop-shadow"
            >
              Theo dõi thời khóa biểu thi đấu tuần, quản lý khung giờ ra sân tại
              từng cơ sở và kiểm tra trạng thái đơn đặt sân tiện lợi.
            </p>
          </div>
          <!-- View Mode Switcher Pills -->
          <div
            class="inline-flex rounded-2xl border-2 border-slate-900/10 bg-white p-1.5 shadow-sm shrink-0"
          >
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              :class="
                viewMode === 'timetable'
                  ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              "
              @click="viewMode = 'timetable'"
            >
              <font-awesome-icon icon="fa-solid fa-calendar-days" />
              <span>Thời khóa biểu</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              :class="
                viewMode === 'list'
                  ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              "
              @click="viewMode = 'list'"
            >
              <font-awesome-icon icon="fa-solid fa-list-check" />
              <span>Danh sách chi tiết</span>
            </button>
          </div>
        </div>

        <!-- Global Stats Matrix Cards -->
       <div class="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
  <!-- Tất cả đơn đặt -->
  <div
    class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
    :class="
      selectedTab === 'all' && viewMode === 'list'
        ? 'border-[#96c421] ring-1 ring-[#96c421]'
        : 'border-slate-200'
    "
    @click="
      selectedTab = 'all';
      viewMode = 'list';
    "
  >
    <!-- Icon lớn bên phải -->
    <font-awesome-icon
      icon="fa-solid fa-receipt"
      class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-blue-600/10"
    />

    <div class="relative z-10">
      <div class="flex items-center gap-1.5 mb-1">
        <span class="text-[10px] uppercase font-bold text-slate-500">
          Tất cả đơn đặt
        </span>
        <font-awesome-icon
          icon="fa-solid fa-receipt"
          class="text-xs text-blue-600"
        />
      </div>

      <strong class="block font-display text-2xl font-black text-slate-900">
        {{ bookings.length }}
      </strong>

      <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
        Tổng số giao dịch
      </span>
    </div>
  </div>

  <!-- Sắp diễn ra -->
  <div
    class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
    :class="
      selectedTab === 'upcoming' && viewMode === 'list'
        ? 'border-[#96c421] ring-1 ring-[#96c421]'
        : 'border-slate-200'
    "
    @click="
      selectedTab = 'upcoming';
      viewMode = 'list';
    "
  >
    <!-- Icon lớn bên phải -->
    <font-awesome-icon
      icon="fa-solid fa-clock"
      class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-emerald-600/10"
    />

    <div class="relative z-10">
      <div class="flex items-center gap-1.5 mb-1">
        <span class="text-[10px] uppercase font-bold text-slate-500">
          Sắp diễn ra
        </span>
        <font-awesome-icon
          icon="fa-solid fa-clock"
          class="text-xs text-emerald-600"
        />
      </div>

      <strong class="block font-display text-2xl font-black text-emerald-700">
        {{ upcomingBookings.length }}
      </strong>

      <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
        Trận đấu sắp tới
      </span>
    </div>
  </div>

  <!-- Chờ xác nhận -->
  <div
    class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
    :class="
      selectedTab === 'pending' && viewMode === 'list'
        ? 'border-[#96c421] ring-1 ring-[#96c421]'
        : 'border-slate-200'
    "
    @click="
      selectedTab = 'pending';
      viewMode = 'list';
    "
  >
    <!-- Icon lớn bên phải -->
    <font-awesome-icon 
      icon="fa-solid fa-hourglass-start"
      class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-orange-500/10"
    />

    <div class="relative z-10">
      <div class="flex items-center gap-1.5 mb-1">
        <span class="text-[10px] uppercase font-bold text-slate-500">
          Chờ xác nhận
        </span>
        <font-awesome-icon
          icon="fa-solid fa-hourglass-half"
          class="text-xs text-orange-500"
        />
      </div>

      <strong class="block font-display text-2xl font-black text-amber-600">
        {{ pendingCount }}
      </strong>

      <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
        Chờ chủ sân duyệt
      </span>
    </div>
  </div>

  <!-- Đã hoàn thành -->
  <div
    class="relative overflow-hidden rounded-2xl border bg-white p-4 shadow-sm transition cursor-pointer hover:border-[#BEEA4E]"
    :class="
      selectedTab === 'completed' && viewMode === 'list'
        ? 'border-[#96c421] ring-1 ring-[#96c421]'
        : 'border-slate-200'
    "
    @click="
      selectedTab = 'completed';
      viewMode = 'list';
    "
  >
    <!-- Icon lớn bên phải -->
    <font-awesome-icon
      icon="fa-solid fa-circle-check"
      class="absolute -right-8 top-1/2 -translate-y-1/2 text-[100px] text-slate-600/10"
    />

    <div class="relative z-10">
      <div class="flex items-center gap-1.5 mb-1">
        <span class="text-[10px] uppercase font-bold text-slate-500">
          Đã hoàn thành
        </span>
        <font-awesome-icon
          icon="fa-solid fa-circle-check"
          class="text-xs text-slate-600"
        />
      </div>

      <strong class="block font-display text-2xl font-black text-slate-900">
        {{ completedCount }}
      </strong>

      <span class="block text-[10px] font-semibold text-slate-500 mt-0.5">
        Đã hoàn tất thi đấu
      </span>
    </div>
  </div>
</div>
      </div>
    </header>

    <!-- Main Content Section -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
      <!-- ========================================================= -->
      <!-- VIEW 1: THỜI KHÓA BIỂU / LỊCH THI ĐẤU (TIMETABLE VIEW)    -->
      <!-- ========================================================= -->
      <section v-if="viewMode === 'timetable'" class="space-y-6">
        <!-- Weekly Navigation Toolbar Card -->
        <div
          class="rounded-3xl border-2 border-slate-900/10 bg-white p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4"
        >
          <div class="flex items-center gap-3">
            <div
              class="h-10 w-10 rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 flex items-center justify-center"
            >
              <font-awesome-icon
                icon="fa-solid fa-calendar-week"
                class="text-sm"
              />
            </div>
            <div>
              <span
                class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block"
                >Thời khóa biểu tuần</span
              >
              <h2
                class="font-display text-base sm:text-lg font-extrabold text-slate-900 uppercase"
              >
                {{ weekRangeLabel }}
              </h2>
            </div>
          </div>

          <!-- Week Navigation Buttons -->
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition cursor-pointer flex items-center gap-1.5"
              @click="prevWeek"
            >
              <font-awesome-icon
                icon="fa-solid fa-chevron-left"
                class="text-[10px]"
              />
              <span>Tuần trước</span>
            </button>

            <button
              type="button"
              class="rounded-xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              :class="
                currentWeekOffset === 0
                  ? 'bg-[#BEEA4E] text-slate-950 border border-slate-900/10 shadow-sm'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              "
              @click="resetToCurrentWeek"
            >
              Tuần hiện tại
            </button>

            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition cursor-pointer flex items-center gap-1.5"
              @click="nextWeek"
            >
              <span>Tuần sau</span>
              <font-awesome-icon
                icon="fa-solid fa-chevron-right"
                class="text-[10px]"
              />
            </button>
          </div>
        </div>

        <!-- 7-Day Timetable Grid Container -->
        <div class="grid grid-cols-1 md:grid-cols-7 gap-3">
          <div
            v-for="day in weekDays"
            :key="day.fullDateStr"
            class="rounded-3xl border-2 transition flex flex-col bg-white shadow-sm overflow-hidden"
            :class="
              day.isToday
                ? 'border-[#96c421] ring-2 ring-[#BEEA4E]/50'
                : 'border-slate-900/10'
            "
          >
            <!-- Day Column Header -->
            <div
              class="p-3 text-center border-b"
              :class="
                day.isToday
                  ? 'bg-[#F3FCE0] border-[#96c421]/30'
                  : 'bg-slate-50 border-slate-100'
              "
            >
              <div class="flex items-center justify-center gap-1.5">
                <span
                  class="text-xs font-black uppercase tracking-wider"
                  :class="day.isToday ? 'text-slate-950' : 'text-slate-600'"
                >
                  {{ day.dayName }}
                </span>
                <span
                  v-if="day.isToday"
                  class="rounded-full bg-slate-900 text-[#BEEA4E] px-2 py-0.2 text-[9px] font-black uppercase"
                >
                  Hôm nay
                </span>
              </div>

              <div
                class="font-display text-xl font-black mt-0.5"
                :class="day.isToday ? 'text-slate-950' : 'text-slate-900'"
              >
                {{ day.displayDate }}
              </div>

              <span
                class="text-[10px] font-bold block mt-0.5"
                :class="
                  day.bookings.length ? 'text-[#76933d]' : 'text-slate-400'
                "
              >
                {{
                  day.bookings.length
                    ? `${day.bookings.length} trận đấu`
                    : "Trống lịch"
                }}
              </span>
            </div>

            <!-- Day Matches List -->
            <div
              class="p-2.5 space-y-2.5 flex-1 min-h-[220px] bg-white flex flex-col"
            >
              <!-- Slot Cards -->
              <template v-if="day.bookings.length">
                <div
                  v-for="b in day.bookings"
                  :key="b._id"
                  class="rounded-2xl border p-2.5 transition relative overflow-hidden group hover:shadow-md cursor-pointer"
                  :class="
                    b.status === 'confirmed'
                      ? 'border-emerald-200 bg-emerald-50/40 hover:border-[#96c421]'
                      : b.status === 'pending'
                        ? 'border-amber-200 bg-amber-50/40 hover:border-amber-400'
                        : b.status === 'cancelled'
                          ? 'border-rose-200 bg-rose-50/30 opacity-70'
                          : 'border-slate-200 bg-slate-50'
                  "
                  @click="goToVenue(b)"
                >
                  <!-- Status Indicator Bar -->
                  <div
                    class="absolute left-0 inset-y-0 w-1"
                    :class="
                      b.status === 'confirmed'
                        ? 'bg-[#BEEA4E]'
                        : b.status === 'pending'
                          ? 'bg-amber-400'
                          : b.status === 'cancelled'
                            ? 'bg-rose-500'
                            : 'bg-slate-300'
                    "
                  ></div>

                  <!-- Sport & Status -->
                  <div
                    class="flex items-center justify-between gap-1 mb-1 pl-1"
                  >
                    <span
                      class="inline-flex items-center gap-1 text-[10px] font-extrabold text-slate-800 uppercase truncate"
                    >
                      <font-awesome-icon
                        :icon="getSportIcon(b.venue?.sports)"
                        class="text-[9px] text-[#76933d]"
                      />
                      <span>{{ b.venue?.sports || "Thể thao" }}</span>
                    </span>

                    <span
                      class="text-[9px] font-black uppercase px-1.5 py-0.2 rounded"
                      :class="
                        b.status === 'confirmed'
                          ? 'bg-[#BEEA4E] text-slate-950'
                          : b.status === 'pending'
                            ? 'bg-amber-100 text-amber-900'
                            : b.status === 'cancelled'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-200 text-slate-700'
                      "
                    >
                      {{
                        b.status === "confirmed"
                          ? "Đã duyệt"
                          : b.status === "pending"
                            ? "Chờ duyệt"
                            : b.status === "cancelled"
                              ? "Hủy"
                              : "Xong"
                      }}
                    </span>
                  </div>

                  <!-- Time Range -->
                  <div
                    class="pl-1 font-mono text-xs font-black text-slate-900 flex items-center gap-1"
                  >
                    <font-awesome-icon
                      icon="fa-solid fa-clock"
                      class="text-[10px] text-slate-400 font-sans"
                    />
                    <span>
                      {{
                        new Date(b.start_time).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      }}
                      -
                      {{
                        new Date(b.end_time).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      }}
                    </span>
                  </div>

                  <!-- Venue & Court -->
                  <div class="pl-1 mt-1 text-left">
                    <h4
                      class="font-display text-xs font-extrabold uppercase text-slate-900 line-clamp-1 group-hover:text-[#76933d] transition"
                    >
                      {{ b.venue?.name || "Sân thể thao" }}
                    </h4>
                    <span
                      class="text-[10px] text-slate-500 font-semibold block truncate"
                    >
                      {{ b.courts?.map((c) => c.name).join(", ") || "Sân 1" }}
                    </span>
                  </div>

                  <!-- Price -->
                  <div
                    class="pl-1 mt-1.5 pt-1 border-t border-slate-200/60 flex items-center justify-between text-[10px]"
                  >
                    <span class="font-bold text-slate-500">Giá:</span>
                    <strong class="font-mono font-extrabold text-slate-900">{{
                      formatVND(b.total_price)
                    }}</strong>
                  </div>
                </div>
              </template>

              <!-- Empty State for Day -->
              <div
                v-else
                class="flex-1 flex flex-col items-center justify-center py-6 text-center text-slate-300"
              >
                <font-awesome-icon
                  icon="fa-solid fa-calendar-xmark"
                  class="text-xl mb-1 text-slate-200"
                />
                <span class="text-[11px] font-semibold text-slate-400"
                  >Không có lịch</span
                >
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ========================================================= -->
      <!-- VIEW 2: DANH SÁCH CHI TIẾT ĐƠN ĐẶT (LIST VIEW)           -->
      <!-- ========================================================= -->
      <section v-else class="space-y-6">
        <!-- Filter & Search Toolbar Card -->
        <div
          class="rounded-3xl border-2 border-slate-900/10 bg-white p-4 sm:p-5 shadow-sm"
        >
          <div
            class="flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <!-- Filter Tabs -->
            <div
              class="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none"
            >
              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'all'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'all'"
              >
                Tất cả ({{ bookings.length }})
              </button>

              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'upcoming'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'upcoming'"
              >
                Sắp tới ({{ upcomingBookings.length }})
              </button>

              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'pending'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'pending'"
              >
                Chờ duyệt ({{ pendingCount }})
              </button>

              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'confirmed'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'confirmed'"
              >
                Đã duyệt ({{ confirmedCount }})
              </button>

              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'completed'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'completed'"
              >
                Hoàn thành ({{ completedCount }})
              </button>

              <button
                type="button"
                class="rounded-xl px-3.5 py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                :class="
                  selectedTab === 'cancelled'
                    ? 'bg-slate-950 text-[#BEEA4E] shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                "
                @click="selectedTab = 'cancelled'"
              >
                Đã hủy ({{ cancelledCount }})
              </button>
            </div>

            <!-- Search Input -->
            <div class="relative min-w-[260px] sm:w-72">
              <input
                v-model="searchQuery"
                type="text"
                placeholder="Tìm theo tên sân, cơ sở, mã..."
                class="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-4 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
              />
              <font-awesome-icon
                icon="fa-solid fa-magnifying-glass"
                class="absolute left-3 top-2.5 text-xs text-slate-400"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-600"
                @click="searchQuery = ''"
              >
                <font-awesome-icon icon="fa-solid fa-xmark" />
              </button>
            </div>
          </div>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="py-20 text-center">
          <div
            class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#76933d]"
          ></div>
          <p class="mt-2 text-xs font-extrabold uppercase text-slate-500">
            Đang tải danh sách đặt sân...
          </p>
        </div>

        <!-- Error State -->
        <div
          v-else-if="errorMsg"
          class="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center shadow-sm"
        >
          <font-awesome-icon
            icon="fa-solid fa-triangle-exclamation"
            class="text-3xl text-rose-600 mb-2"
          />
          <h3
            class="font-display text-base font-extrabold text-rose-900 uppercase"
          >
            Có lỗi xảy ra
          </h3>
          <p class="mt-1 text-xs text-rose-700 font-medium">{{ errorMsg }}</p>
          <button
            type="button"
            class="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
            @click="fetchBookings"
          >
            Thử lại
          </button>
        </div>

        <!-- Empty State -->
        <div
          v-else-if="!filteredBookings.length"
          class="rounded-3xl border-2 border-slate-900/10 bg-white p-12 text-center shadow-sm"
        >
          <div
            class="h-16 w-16 mx-auto rounded-full bg-[#F3FCE0] text-slate-900 flex items-center justify-center mb-3"
          >
            <font-awesome-icon
              icon="fa-solid fa-calendar-xmark"
              class="text-2xl text-slate-800"
            />
          </div>
          <h3
            class="font-display text-lg font-extrabold uppercase text-slate-900"
          >
            {{
              searchQuery
                ? "Không tìm thấy đơn đặt sân phù hợp"
                : "Chưa có đơn đặt sân nào trong mục này"
            }}
          </h3>
          <p class="mt-1 text-xs text-slate-500 font-medium max-w-md mx-auto">
            {{
              searchQuery
                ? "Hãy thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc tìm kiếm hiện tại."
                : "Khám phá ngay hàng trăm sân thể thao chất lượng cao trên PlayNEX và lên lịch trận đấu."
            }}
          </p>
          <div class="mt-5 flex justify-center gap-3">
            <button
              v-if="searchQuery || selectedTab !== 'all'"
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              @click="
                searchQuery = '';
                selectedTab = 'all';
              "
            >
              Xem tất cả đơn
            </button>
            <RouterLink
              to="/search"
              class="inline-flex items-center gap-1.5 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-5 py-2 text-xs font-extrabold uppercase text-slate-950 shadow-md border border-slate-900/10 transition"
            >
              <font-awesome-icon
                icon="fa-solid fa-magnifying-glass"
                class="text-[11px]"
              />
              <span>Tìm sân thể thao ngay</span>
            </RouterLink>
          </div>
        </div>

        <!-- Booking Cards List -->
        <div v-else class="space-y-4">
          <div
            v-for="b in filteredBookings"
            :key="b._id"
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-5 sm:p-6 shadow-md hover:shadow-xl hover:border-[#BEEA4E] transition relative overflow-hidden"
          >
            <!-- Top Accent Line based on status -->
            <div
              class="absolute inset-x-0 top-0 h-1.5"
              :class="
                b.status === 'confirmed'
                  ? 'bg-[#BEEA4E]'
                  : b.status === 'pending'
                    ? 'bg-amber-400'
                    : b.status === 'cancelled'
                      ? 'bg-rose-500'
                      : 'bg-slate-300'
              "
            ></div>

            <!-- Header of Card: Ref & Status -->
            <div
              class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100"
            >
              <div class="flex items-center gap-2 flex-wrap">
                <span
                  class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-[#BEEA4E] px-2.5 py-1 text-[11px] font-mono font-bold tracking-wider"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-ticket"
                    class="text-[10px]"
                  />
                  <span>#{{ String(b._id).slice(-8).toUpperCase() }}</span>
                </span>

                <span class="text-xs font-semibold text-slate-500">
                  Ngày đặt:
                  {{ new Date(b.start_time).toLocaleDateString("vi-VN") }}
                </span>
              </div>

              <!-- Status Pill Badge -->
              <div class="flex items-center gap-2">
                <span
                  v-if="b.status === 'pending'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-900 px-3 py-1 text-xs font-extrabold uppercase"
                >
                  <span
                    class="h-2 w-2 rounded-full bg-amber-500 animate-pulse"
                  ></span>
                  <span>Chờ xác nhận</span>
                </span>

                <span
                  v-else-if="b.status === 'confirmed'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-[#BEEA4E] text-slate-950 px-3 py-1 text-xs font-extrabold uppercase border border-slate-900/10 shadow-sm"
                >
                  <font-awesome-icon icon="fa-solid fa-check" class="text-xs" />
                  <span>Đã xác nhận</span>
                </span>

                <span
                  v-else-if="b.status === 'completed'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-800 px-3 py-1 text-xs font-extrabold uppercase border border-slate-200"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-check-double"
                    class="text-xs text-slate-600"
                  />
                  <span>Hoàn thành</span>
                </span>

                <span
                  v-else-if="b.status === 'cancelled'"
                  class="inline-flex items-center gap-1.5 rounded-full bg-rose-100 text-rose-800 px-3 py-1 text-xs font-extrabold uppercase"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-ban"
                    class="text-xs text-rose-600"
                  />
                  <span>Đã hủy đơn</span>
                </span>
              </div>
            </div>

            <!-- Main Content Body -->
            <div
              class="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
            >
              <!-- Left Info: Venue Name & Address (5 cols) -->
              <div class="lg:col-span-5">
                <div class="flex items-start gap-3">
                  <div
                    class="h-12 w-12 rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 flex items-center justify-center shrink-0"
                  >
                    <font-awesome-icon
                      :icon="getSportIcon(b.venue?.sports)"
                      class="text-lg text-slate-900"
                    />
                  </div>

                  <div class="min-w-0 flex-1">
                    <h3
                      class="font-display text-base sm:text-lg font-extrabold uppercase text-slate-900 hover:text-[#76933d] transition cursor-pointer"
                      @click="goToVenue(b)"
                    >
                      {{ b.venue?.name || "Cơ sở thể thao PlayNEX" }}
                    </h3>
                    <p
                      class="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5 truncate"
                    >
                      <span>{{
                        b.venue?.address ||
                        b.venue?.detailed_address ||
                        "Địa chỉ đang cập nhật"
                      }}</span>
                      <span
                        v-if="b.venue?.province"
                        class="font-bold text-slate-700"
                        >· {{ b.venue.province }}</span
                      >
                    </p>

                    <!-- Courts Tag List -->
                    <div class="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      <span class="text-[11px] font-bold text-slate-500"
                        >Sân đặt:</span
                      >
                      <template v-if="b.courts && b.courts.length">
                        <span
                          v-for="c in b.courts"
                          :key="c._id || c.name"
                          class="rounded-lg bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-extrabold text-slate-800"
                        >
                          {{ c.name || "Sân tiêu chuẩn" }}
                        </span>
                      </template>
                      <span
                        v-else
                        class="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
                      >
                        Sân số 1
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Middle Info: Date, Time & Countdown (4 cols) -->
              <div
                class="lg:col-span-4 bg-slate-50/90 rounded-2xl border border-slate-200/80 p-3.5"
              >
                <div class="flex items-center justify-between text-xs mb-1.5">
                  <div
                    class="flex items-center gap-1.5 font-extrabold text-slate-900"
                  >
                    <font-awesome-icon
                      icon="fa-solid fa-calendar-day"
                      class="text-slate-500 text-xs"
                    />
                    <span>{{
                      new Date(b.start_time).toLocaleDateString("vi-VN", {
                        weekday: "short",
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })
                    }}</span>
                  </div>

                  <span
                    class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                    :class="
                      b.status === 'confirmed'
                        ? 'bg-[#F3FCE0] text-slate-950 font-extrabold'
                        : 'bg-slate-200 text-slate-700'
                    "
                  >
                    {{ getCountdownText(b.start_time, b.status) }}
                  </span>
                </div>

                <div
                  class="flex items-center gap-2 font-mono text-sm font-black text-slate-900"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-clock"
                    class="text-xs text-slate-400 font-sans"
                  />
                  <span>
                    {{
                      new Date(b.start_time).toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    }}
                    →
                    {{
                      new Date(b.end_time).toLocaleTimeString("vi-VN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    }}
                  </span>
                </div>
              </div>

              <!-- Right Info: Price & Action Buttons (3 cols) -->
              <div
                class="lg:col-span-3 flex flex-col items-start lg:items-end justify-between gap-3"
              >
                <div class="text-left lg:text-right">
                  <span
                    class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                    >Tổng thanh toán</span
                  >
                  <strong
                    class="font-display text-xl sm:text-2xl font-black text-slate-900"
                  >
                    {{ formatVND(b.total_price) }}
                  </strong>

                  <!-- VNPay Deposit Status Badge -->
                  <div class="mt-1">
                    <div
                      v-if="b.deposit_paid"
                      class="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
                    >
                      <i class="fa-solid fa-circle-check text-emerald-600"></i>
                      <span>Đã cọc: {{ formatVND(b.deposit_amount) }}</span>
                    </div>
                    <div
                      v-else-if="b.payment_method === 'vnpay' && b.status === 'pending'"
                      class="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1"
                    >
                      <i class="fa-solid fa-clock text-amber-600"></i>
                      <span>Chưa cọc VNPay</span>
                    </div>
                    <div
                      v-else-if="b.payment_method === 'cash'"
                      class="text-[10px] font-semibold text-slate-500"
                    >
                      Tiền mặt tại sân
                    </div>

                    <div
                      v-if="b.deposit_paid && b.total_price > b.deposit_amount"
                      class="text-[10px] text-slate-500 font-medium mt-0.5"
                    >
                      Còn lại: {{ formatVND(b.total_price - b.deposit_amount) }}
                    </div>

                    <div
                      v-if="b.dispute_status === 'reported'"
                      class="mt-1 text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg inline-block"
                    >
                      ⚠️ Đang chờ Admin xử lý khiếu nại
                    </div>
                    <div
                      v-else-if="b.dispute_status === 'refunded'"
                      class="mt-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg inline-block"
                    >
                      ✓ Đã được chấp thuận hoàn cọc
                    </div>
                    <div
                      v-else-if="b.dispute_status === 'rejected'"
                      class="mt-1 text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-lg inline-block"
                      :title="b.dispute_resolved_note"
                    >
                      Đã phản hồi khiếu nại
                    </div>
                  </div>
                </div>

                <!-- Action Buttons -->
                <div class="flex items-center gap-2 flex-wrap">
                  <button
                    v-if="(!b.dispute_status || b.dispute_status === 'none') && (b.deposit_paid || ['confirmed', 'cancelled'].includes(b.status))"
                    type="button"
                    class="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition cursor-pointer"
                    @click="handleReportDispute(b)"
                  >
                    Khiếu nại / Hoàn cọc
                  </button>
                  <!-- Pay Deposit button if pending and not yet paid -->
                  <button
                    v-if="b.status === 'pending' && !b.deposit_paid"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-xs font-bold shadow-sm transition cursor-pointer"
                    :disabled="payingDepositId === (b._id || b.bookings?.[0]?._id)"
                    @click="payDepositVNPay(b)"
                  >
                    <i class="fa-solid fa-credit-card text-[11px]"></i>
                    <span>{{ payingDepositId === (b._id || b.bookings?.[0]?._id) ? 'Đang tạo link...' : 'Cọc VNPay ngay' }}</span>
                  </button>

                  <button
                    v-if="['confirmed', 'completed'].includes(b.status)"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-[#BEEA4E] px-3.5 py-1.5 text-xs font-extrabold uppercase shadow-sm transition cursor-pointer"
                    @click="openTicketModal(b)"
                  >
                    <font-awesome-icon icon="fa-solid fa-qrcode" class="text-[11px]" />
                    <span>{{ b.checked_in ? 'Vé (Đã Check-in)' : 'Vé QR & Hóa đơn' }}</span>
                  </button>

                  <button
                    type="button"
                    class="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition cursor-pointer"
                    @click="goToVenue(b)"
                  >
                    Chi tiết sân
                  </button>

                  <button
                    v-if="b.canRate"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-3.5 py-1.5 text-xs font-extrabold uppercase text-slate-950 shadow-sm border border-slate-900/10 transition cursor-pointer"
                    @click="goToVenue(b)"
                  >
                    <font-awesome-icon
                      icon="fa-solid fa-star"
                      class="text-[10px]"
                    />
                    <span>Đánh giá</span>
                  </button>

                  <button
                    v-if="['pending', 'confirmed'].includes(b.status)"
                    type="button"
                    class="rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition cursor-pointer"
                    @click="openCancelModal(b)"
                  >
                    Hủy đặt
                  </button>
                </div>
              </div>
            </div>

            <!-- Cancellation Reason Alert (if present) -->
            <div
              v-if="
                b.status === 'cancelled' &&
                (b.cancel_reason || b.bookings?.[0]?.cancel_reason)
              "
              class="mt-3.5 pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-rose-700 font-medium"
            >
              <font-awesome-icon
                icon="fa-solid fa-circle-info"
                class="text-rose-500 shrink-0"
              />
              <span
                >Lý do hủy:
                <strong>{{
                  b.cancel_reason || b.bookings?.[0]?.cancel_reason
                }}</strong></span
              >
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Modal Hủy đặt sân (Teleport to body, z-[9999], non-clipping) -->
    <Teleport to="body">
      <div
        v-if="showCancelModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showCancelModal = false"
      >
        <div
          class="w-full max-w-md max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden"
        >
          <!-- Modal Header -->
          <div
            class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0"
          >
            <div class="flex items-center gap-2">
              <div
                class="h-8 w-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center"
              >
                <font-awesome-icon
                  icon="fa-solid fa-triangle-exclamation"
                  class="text-xs"
                />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Xác nhận hủy đặt sân
              </h3>
            </div>

            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="showCancelModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <!-- Modal Body -->
          <div class="overflow-y-auto flex-1 p-6 space-y-3">
            <p class="text-xs text-slate-600 font-medium leading-relaxed">
              Bạn có chắc chắn muốn hủy đơn đặt tại
              <strong>{{ cancelTarget?.venue?.name || "cơ sở sân này" }}</strong
              >? Vui lòng cho biết lý do hủy để thông báo đến chủ sân.
            </p>

            <div>
              <label
                class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
              >
                Lý do hủy đơn
              </label>
              <textarea
                v-model="cancelReason"
                rows="3"
                placeholder="Ví dụ: Bận việc đột xuất, đổi thời gian thi đấu, thời tiết..."
                class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
              ></textarea>
            </div>
          </div>

          <!-- Modal Footer -->
          <div
            class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0"
          >
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              :disabled="cancelSubmitting"
              @click="showCancelModal = false"
            >
              Giữ lại đơn
            </button>

            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-extrabold uppercase text-white shadow-sm transition cursor-pointer"
              :disabled="cancelSubmitting"
              @click="submitCancel"
            >
              {{ cancelSubmitting ? "Đang xử lý..." : "Xác nhận hủy" }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Vé Điện Tử QR Check-in & Xuất Hóa Đơn PDF -->
    <BookingTicketModal v-model="showTicketModal" :booking-id="activeTicketBookingId" />
  </div>
</template>
