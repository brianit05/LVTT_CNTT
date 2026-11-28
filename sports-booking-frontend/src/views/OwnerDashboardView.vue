<script setup>
import { ref, reactive, computed, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import api from "../services/api";
import { formatVND } from "../services/pricing";
import PageHero from "../components/PageHero.vue";
import { useToastStore } from "../stores/toast";
import BookingTicketModal from "../components/booking/BookingTicketModal.vue";
import OwnerQrCheckinModal from "../components/owner/OwnerQrCheckinModal.vue";
import OwnerCourtPricingModal from "../components/owner/OwnerCourtPricingModal.vue";
import OwnerWalkInModal from "../components/owner/OwnerWalkInModal.vue";

const router = useRouter();
const toastStore = useToastStore();

const showCourtPricingModal = ref(false);
const activeEditingCourt = ref(null);
const showWalkInModal = ref(false);

function openCourtPricingModal(court = null) {
  activeEditingCourt.value = court;
  showCourtPricingModal.value = true;
}

const venues = ref([]);
const selectedVenueId = ref("");
const courts = ref([]);
const bookings = ref([]);
const loading = ref(true);
const savingVenue = ref(false);
const savingCourt = ref(false);
const updatingVenue = ref(false);

// Revenue report & Commission settlement
const revenueReport = ref({
  venuesReport: [],
  totals: {
    grossRevenue: 0,
    totalBookings: 0,
    completedBookings: 0,
    unsettledCommission: 0,
    settledCommission: 0,
    netRevenue: 0,
  },
});
const showCommissionModal = ref(false);
const settlingCommission = ref(false);
const confirmingBookingId = ref(null);
const showQrCheckinModal = ref(false);
const showOwnerInvoiceModal = ref(false);
const activeOwnerInvoiceBookingId = ref("");

function openOwnerInvoice(row) {
  const id = row.type === "group" ? row.bookings[0]?._id : row.booking?._id;
  if (!id) return;
  activeOwnerInvoiceBookingId.value = String(id);
  showOwnerInvoiceModal.value = true;
}

const showVenueForm = ref(false);
const showCourtForm = ref(false);
const showEditVenueForm = ref(false);
const amenityOptions = [
  "Bãi đỗ xe máy",
  "Bãi đỗ xe ô tô",
  "Wi‑Fi miễn phí",
  "Phòng tắm",
  "Phòng thay đồ",
  "Nước uống",
  "Đồ ăn nhẹ",
  "Shop đồ thể thao",
  "Cho thuê dụng cụ",
  "Tủ khóa cá nhân",
  "Khu vực chờ",
  "Máy lạnh",
];

const sportOptions = [
  "Cầu lông",
  "Bóng đá",
  "Bóng chuyền",
  "Pickleball",
  "Tennis",
  "Bóng rổ",
];
const regions = ["Miền Bắc", "Miền Trung", "Miền Nam"];

const regionToProvinces = {
  "Miền Bắc": [
    "Hà Nội",
    "Hải Phòng",
    "Quảng Ninh",
    "Bắc Ninh",
    "Thái Nguyên",
    "Lào Cai",
    "Lai Châu",
    "Điện Biên",
    "Sơn La",
    "Hòa Bình",
    "Hà Giang",
    "Cao Bằng",
    "Bắc Kạn",
    "Lạng Sơn",
    "Tuyên Quang",
    "Yên Bái",
    "Phú Thọ",
    "Vĩnh Phúc",
    "Bắc Giang",
    "Hải Dương",
    "Hưng Yên",
    "Thái Bình",
    "Nam Định",
    "Ninh Bình",
    "Hà Nam",
  ],
  "Miền Trung": [
    "Quảng Bình",
    "Quảng Trị",
    "Thừa Thiên Huế",
    "Đà Nẵng",
    "Quảng Nam",
    "Quảng Ngãi",
    "Bình Định",
    "Phú Yên",
    "Khánh Hòa",
    "Ninh Thuận",
    "Bình Thuận",
    "Kon Tum",
    "Gia Lai",
    "Đắk Lắk",
    "Đắk Nông",
    "Lâm Đồng",
    "Thanh Hóa",
    "Nghệ An",
    "Hà Tĩnh",
  ],
  "Miền Nam": [
    "Hồ Chí Minh",
    "Cần Thơ",
    "Vĩnh Long",
    "Đồng Tháp",
    "An Giang",
    "Long An",
    "Bến Tre",
    "Tiền Giang",
    "Trà Vinh",
    "Sóc Trăng",
    "Bạc Liêu",
    "Cà Mau",
    "Kiên Giang",
    "Bình Dương",
    "Đồng Nai",
    "Tây Ninh",
    "Bình Phước",
  ],
};

const venueImagesFiles = ref([]);
const licenseFile = ref(null);

const onVenueImagesChange = (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || !target.files) return;
  venueImagesFiles.value = Array.from(target.files);
};

const onLicenseFileChange = (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || !target.files?.length) {
    licenseFile.value = null;
    return;
  }
  licenseFile.value = target.files[0];
};

const venueForm = reactive({
  name: "",
  description: "",
  detailed_address: "",
  region: "",
  province: "",
  price_per_hour: "",
  court_count: 1,
  quick_updates_text: "",
  amenities: [],
  sports: "Cầu lông",
});

const venueProvinceOptions = computed(() => {
  if (!venueForm.region) return [];
  return regionToProvinces[venueForm.region] || [];
});

const venueEditForm = reactive({
  name: "",
  description: "",
  detailed_address: "",
  region: "",
  province: "",
  latitude: null,
  longitude: null,
  open_time: "06:00",
  close_time: "23:00",
  isArchived: false,
  area: "",
  business_license_url: "",
  price_per_hour: 0,
  court_count: 1,
  amenities: [],
  sports: [],
});

const selectedEditSport = computed({
  get() {
    return (venueEditForm.sports && venueEditForm.sports[0]) || "";
  },
  set(val) {
    venueEditForm.sports = val ? [val] : [];
  },
});
const venueEditImageFiles = ref([]);
const venueEditLicenseFile = ref(null);
const courtForm = reactive({
  name: "",
  sport_type: "football",
  defaultPricePerHour: 150000,
  capacity: null,
});

const venuePendingCounts = ref({});

function getVenuePendingCount(venueId) {
  return venuePendingCounts.value[venueId] || 0;
}

const totalPendingRequestsCount = computed(() => {
  return Object.values(venuePendingCounts.value).reduce(
    (sum, count) => sum + count,
    0,
  );
});

const selectedVenue = computed(
  () => venues.value.find((v) => v._id === selectedVenueId.value) || null,
);
const activeVenues = computed(() =>
  (venues.value || []).filter((v) => v.status === "approved" || !v.status),
);
const pendingVenues = computed(() =>
  (venues.value || []).filter((v) => v.status === "pending"),
);
const venueImage = (venue) =>
  venue?.images?.[0] ||
  "https://images.unsplash.com/photo-1518605368461-929d1f6e1c28?auto=format&fit=crop&w=1000&q=85";
const venueAddress = (venue) =>
  [venue?.detailed_address, venue?.province].filter(Boolean).join(", ") ||
  "Chưa cập nhật địa chỉ";

function hydrateVenueEditForm(venue) {
  if (!venue) return;
  Object.assign(venueEditForm, {
    name: venue.name || "",
    description: venue.description || "",
    detailed_address: venue.detailed_address || "",
    region: venue.region || "",
    province: venue.province || "",
    area: venue.area || "",
    business_license_url: venue.business_license_url || "",
    latitude: typeof venue.latitude === "number" ? venue.latitude : null,
    longitude: typeof venue.longitude === "number" ? venue.longitude : null,
    open_time: venue.open_time || "06:00",
    close_time: venue.close_time || "23:00",
    isArchived: Boolean(venue.isArchived),
    price_per_hour: venue.price_per_hour || 0,
    court_count: venue.court_count || 1,
    amenities: Array.isArray(venue.amenities) ? [...venue.amenities] : [],
    sports: Array.isArray(venue.sports) ? [...venue.sports] : [],
  });
}

function fillEditVenueGps() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    toastStore.show("Trình duyệt không hỗ trợ định vị GPS.", "warning", 3500);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      venueEditForm.latitude = Number(pos.coords.latitude.toFixed(6));
      venueEditForm.longitude = Number(pos.coords.longitude.toFixed(6));
      toastStore.show("Đã điền tọa độ GPS hiện tại vào biểu mẫu!", "success", 3000);
    },
    () => {
      toastStore.show("Không thể lấy tọa độ GPS. Bạn có thể nhập thủ công.", "warning", 3500);
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

const stats = computed(() => {
  const now = new Date();
  const today = now.toDateString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  let todayCount = 0;
  let weekRevenue = 0;

  bookings.value.forEach((b) => {
    const bookingDate = new Date(b.start_time);
    if (bookingDate.toDateString() === today) {
      todayCount += 1;
    }
    if (bookingDate >= sevenDaysAgo && b.status !== "cancelled") {
      weekRevenue += Number(b.total_price || 0);
    }
  });

  return { todayCount, weekRevenue, total: bookings.value.length };
});

async function fetchRevenueReport() {
  try {
    const { data } = await api.get("/bookings/owner/revenue-report");
    if (data?.data) {
      revenueReport.value = data.data;
    }
  } catch (err) {
    console.error("Lỗi tải báo cáo doanh thu:", err);
  }
}

async function fetchPendingCountsForAllVenues() {
  if (!venues.value || !venues.value.length) return;
  const counts = {};

  await Promise.allSettled(
    venues.value.map(async (v) => {
      try {
        const { data } = await api.get(`/bookings/venue/${v._id}`, {
          params: { status: "pending" },
        });
        const pendingList = data.data.bookings || [];

        const seenGroups = new Set();
        let count = 0;
        for (const b of pendingList) {
          if (b.status !== "pending") continue;
          if (b.group_id) {
            const gid = String(b.group_id);
            if (seenGroups.has(gid)) continue;
            seenGroups.add(gid);
            count++;
          } else {
            count++;
          }
        }
        counts[v._id] = count;
      } catch {
        counts[v._id] = 0;
      }
    }),
  );

  venuePendingCounts.value = counts;
}

async function fetchVenues() {
  const { data } = await api.get("/venues/mine");
  venues.value = data.data.venues || [];
  if (venues.value.length && !selectedVenueId.value) {
    selectedVenueId.value = venues.value[0]._id;
  }
}

async function fetchCourts() {
  if (!selectedVenueId.value) {
    courts.value = [];
    return;
  }
  const { data } = await api.get(`/venues/${selectedVenueId.value}/courts`, {
    params: { includeInactive: "true" },
  });
  courts.value = data.data.courts || [];
}

async function fetchBookings() {
  if (!selectedVenueId.value) {
    bookings.value = [];
    return;
  }
  const { data } = await api.get(`/bookings/venue/${selectedVenueId.value}`);
  bookings.value = data.data.bookings || [];
}

async function uploadFiles(files, prefix = "") {
  if (!files.length) return [];
  const formData = new FormData();
  files.forEach((file) => {
    formData.append("files", file);
  });
  const { data } = await api.post("/uploads", formData, {
    params: { prefix },
  });
  return data.data.files || [];
}

async function refreshVenueData() {
  await Promise.all([
    fetchCourts(),
    fetchBookings(),
    fetchPendingCountsForAllVenues(),
    fetchRevenueReport(),
  ]);
}

async function handleCreateVenue() {
  savingVenue.value = true;
  try {
    if (!licenseFile.value) {
      toastStore.show("Vui lòng chọn file giấy phép kinh doanh sân.", "error", 5000);
      savingVenue.value = false;
      return;
    }

    const imageUrls = await uploadFiles(
      venueImagesFiles.value,
      `${venueForm.name || "venue"}-image`,
    );
    const licenseUrls = await uploadFiles(
      [licenseFile.value],
      `${venueForm.name || "license"}`,
    );
    const quickUpdates = (venueForm.quick_updates_text || "")
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

    await api.post("/venues", {
      name: venueForm.name,
      description: venueForm.description,
      detailed_address: venueForm.detailed_address,
      region: venueForm.region,
      province: venueForm.province,
      images: imageUrls,
      business_license_url: licenseUrls[0] || "",
      price_per_hour: Number(venueForm.price_per_hour || 0),
      court_count: Number(venueForm.court_count || 1),
      quick_updates: quickUpdates,
      amenities: venueForm.amenities,
      sports: Array.isArray(venueForm.sports) ? venueForm.sports : [venueForm.sports || "Cầu lông"],
    });

    showVenueForm.value = false;
    licenseFile.value = null;
    venueImagesFiles.value = [];
    Object.assign(venueForm, {
      name: "",
      description: "",
      detailed_address: "",
      region: "",
      province: "",
      price_per_hour: "",
      court_count: 1,
      quick_updates_text: "",
      amenities: [],
      sports: "Cầu lông",
    });
    toastStore.show("Đăng ký cơ sở sân thành công! Hồ sơ đang chờ Ban quản trị PlayNEX xét duyệt.", "success", 5000);
    await fetchVenues();
  } catch (err) {
    const errMsg =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      "Không thể tạo cơ sở.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    savingVenue.value = false;
  }
}

async function handleUpdateVenue() {
  updatingVenue.value = true;
  try {
    const updatedImageUrls = [];
    if (venueEditImageFiles.value.length) {
      const uploaded = await uploadFiles(
        venueEditImageFiles.value,
        `${venueEditForm.name || "venue"}-image`,
      );
      updatedImageUrls.push(...uploaded);
    }
    let uploadedLicenseUrl = "";
    if (venueEditLicenseFile.value) {
      const uploaded = await uploadFiles(
        [venueEditLicenseFile.value],
        `${venueEditForm.name || "venue"}-license`,
      );
      uploadedLicenseUrl = uploaded[0] || "";
    }

    const payload = {
      ...venueEditForm,
      latitude:
        venueEditForm.latitude === "" || venueEditForm.latitude === null || Number.isNaN(Number(venueEditForm.latitude))
          ? null
          : Number(venueEditForm.latitude),
      longitude:
        venueEditForm.longitude === "" || venueEditForm.longitude === null || Number.isNaN(Number(venueEditForm.longitude))
          ? null
          : Number(venueEditForm.longitude),
      price_per_hour: Number(venueEditForm.price_per_hour || 0),
      court_count: Number(venueEditForm.court_count || 1),
    };
    if (updatedImageUrls.length) {
      payload.images = updatedImageUrls;
    }
    if (uploadedLicenseUrl) {
      payload.business_license_url = uploadedLicenseUrl;
    }

    const { data } = await api.put(`/venues/${selectedVenueId.value}`, payload);
    const index = venues.value.findIndex(
      (v) => v._id === selectedVenueId.value,
    );
    if (index !== -1) {
      venues.value[index] = data.data.venue;
    }
    showEditVenueForm.value = false;
    venueEditImageFiles.value = [];
    venueEditLicenseFile.value = null;
    toastStore.show(
      data?.message || "Đã cập nhật thông tin cơ sở thành công.",
      data?.reApprovalRequired ? "warning" : "success",
      5500,
    );
  } catch (err) {
    const errMsg =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      "Không thể cập nhật cơ sở.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    updatingVenue.value = false;
  }
}

async function toggleCourtStatus(court) {
  try {
    const { data } = await api.patch(`/courts/${court._id}/toggle-status`);
    const index = courts.value.findIndex((c) => c._id === court._id);
    if (index !== -1) {
      courts.value[index] = data.data.court;
    }
    toastStore.show("Đã cập nhật trạng thái sân con.", "success", 4000);
  } catch (err) {
    const errMsg = err.response?.data?.message || "Không thể thay đổi trạng thái sân con.";
    toastStore.show(errMsg, "error", 5000);
  }
}

async function updateBookingStatus(bookingId, updates) {
  try {
    await api.patch(`/bookings/${bookingId}/status`, updates);
    toastStore.show("Cập nhật đơn đặt sân thành công!", "success", 4000);
    await refreshVenueData();
  } catch (err) {
    const errMsg = err.response?.data?.message || "Không thể cập nhật trạng thái đơn.";
    toastStore.show(errMsg, "error", 5000);
  }
}

// Kiểm tra xem đơn đặt sân đã đủ thời gian để xác nhận đã chơi chưa (sau start_time ít nhất 30 phút)
function isAllowedToConfirmPlay(row) {
  const b = row.type === 'group' ? row.bookings[0] : row.booking;
  if (!b || !b.start_time) return false;
  const startTimeMs = new Date(b.start_time).getTime();
  const allowedTimeMs = startTimeMs + 30 * 60 * 1000;
  return Date.now() >= allowedTimeMs;
}

function getConfirmPlayDisabledReason(row) {
  const b = row.type === 'group' ? row.bookings[0] : row.booking;
  if (!b || !b.start_time) return '';
  const startTimeMs = new Date(b.start_time).getTime();
  const allowedTimeMs = startTimeMs + 30 * 60 * 1000;
  const remainingMs = allowedTimeMs - Date.now();
  if (remainingMs <= 0) return '';
  const remainingMins = Math.ceil(remainingMs / (60 * 1000));
  if (remainingMins >= 60) {
    const hours = Math.floor(remainingMins / 60);
    const mins = remainingMins % 60;
    return `Chờ giờ chơi (+30p) · Còn ${hours}h${mins > 0 ? `${mins}p` : ''}`;
  }
  return `Chờ giờ chơi (+30p) · Còn ${remainingMins}p`;
}

// 1. Thao tác Chủ sân: Khách đã chơi xong và đã thu tiền
async function handleOwnerConfirmPlayed(bookingId) {
  confirmingBookingId.value = bookingId;
  try {
    const { data } = await api.patch(
      `/bookings/${bookingId}/owner-confirm-play`,
    );
    toastStore.show(
      data?.message || "Đã xác nhận khách hoàn thành buổi chơi và đã thu tiền.",
      "success",
      5000,
    );
    await refreshVenueData();
  } catch (err) {
    const errMsg = err.response?.data?.message || "Không thể xác nhận đơn.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    confirmingBookingId.value = null;
  }
}

// 2. Thao tác Chủ sân: Quyết toán nộp hoa hồng cho hệ thống PlayNEX qua Cổng VNPay ký số HMAC-SHA512
async function handleSettleCommission() {
  settlingCommission.value = true;
  try {
    const { data } = await api.post("/payment/create-commission-vnpay-url");
    if (data?.success && data?.data?.paymentUrl) {
      showCommissionModal.value = false;
      toastStore.show("Đang chuyển hướng sang cổng thanh toán VNPay để quyết toán hoa hồng...", "success", 3500);
      router.push({
        name: "vnpay-checkout",
        query: {
          booking_id: `COMM_${Date.now().toString().slice(-6)}`,
          amount: data.data.amount,
          orderInfo: data.data.orderInfo,
          txnRef: data.data.txnRef,
          paymentUrl: data.data.paymentUrl,
        },
      });
      return;
    }
  } catch (err) {
    const errMsg = err.response?.data?.message || "Không thể tạo giao dịch quyết toán hoa hồng VNPay.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    settlingCommission.value = false;
  }
}

onMounted(async () => {
  try {
    await fetchVenues();
    await refreshVenueData();
  } catch (err) {
    const errMsg = err.response?.data?.message || "Không thể tải dữ liệu chủ sân.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    loading.value = false;
  }
});

watch(selectedVenueId, async () => {
  if (selectedVenueId.value) {
    await Promise.all([fetchCourts(), fetchBookings()]);
  }
});

watch(selectedVenue, (venue) => {
  hydrateVenueEditForm(venue);
});

// Bookings UI
const bookingFilter = ref("all");
const showCustomerModal = ref(false);
const activeCustomer = ref(null);
const showCancelModal = ref(false);
const activeCancelBookingIds = ref([]);
const cancelReason = ref("");

const filteredBookings = computed(() => {
  const list = (bookings.value || [])
    .slice()
    .sort(
      (a, b) =>
        new Date(b.start_time).getTime() - new Date(a.start_time).getTime(),
    );
  if (bookingFilter.value === "all") return list;
  return list.filter((b) => b.status === bookingFilter.value);
});

const displayedBookingRows = computed(() => {
  const rows = [];
  const seenGroups = new Set();
  const list = filteredBookings.value.slice();
  for (const b of list) {
    if (b.group_id) {
      const gid = String(b.group_id);
      if (seenGroups.has(gid)) continue;
      const groupItems = list.filter((x) => String(x.group_id) === gid);
      rows.push({ type: "group", group_id: gid, bookings: groupItems });
      seenGroups.add(gid);
    } else {
      rows.push({ type: "single", booking: b });
    }
  }
  return rows;
});

function openCustomerModal(user) {
  activeCustomer.value = user;
  showCustomerModal.value = true;
}

function closeCustomerModal() {
  activeCustomer.value = null;
  showCustomerModal.value = false;
}

function openCancelModal(target) {
  cancelReason.value = "";
  if (typeof target === "string") {
    activeCancelBookingIds.value = [target];
  } else if (target && target.type === "group") {
    activeCancelBookingIds.value = target.bookings.map((b) => b._id);
  } else if (target && target.type === "single") {
    activeCancelBookingIds.value = [target.booking._id];
  } else {
    activeCancelBookingIds.value = [];
  }
  showCancelModal.value = true;
}

async function submitCancel() {
  if (!activeCancelBookingIds.value || !activeCancelBookingIds.value.length)
    return;
  try {
    for (const id of activeCancelBookingIds.value) {
      await updateBookingStatus(id, {
        status: "cancelled",
        reason: cancelReason.value,
      });
    }
    showCancelModal.value = false;
    activeCancelBookingIds.value = [];
    cancelReason.value = "";
  } catch (err) {
    alert("Không thể hủy đơn: " + (err.response?.data?.message || err.message));
  }
}

async function confirmRow(row) {
  const targets = row.type === "group" ? row.bookings : [row.booking];
  const pendingTargets = targets.filter(
    (booking) => booking.status !== "confirmed",
  );
  for (const booking of pendingTargets) {
    await updateBookingStatus(booking._id, { status: "confirmed" });
  }
}
</script>

<template>
  <div
    class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20"
  >
    <!-- Hero Header Banner -->
    <header
      class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-8 pb-10 px-4 sm:px-6 lg:px-8"
    >
      <div
        class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"
      ></div>
      <div
        class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"
      ></div>

      <div
        class="mx-auto max-w-7xl relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6"
      >
        <div>
          <div
            class="inline-flex items-center gap-2 rounded-full bg-[#BEEA4E]/80 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-emerald-900 border border-slate-950 shadow-sm mb-3"
          >
            <span
              class="h-2 w-2 rounded-full bg-slate-950 animate-pulse"
            ></span>
            <span>Trung tâm Quản lý Chủ sân</span>
          </div>

          <div class="space-y-4 max-w-3xl mt-2 text-left">
            <h1
              class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-black leading-tight drop-shadow-md"
            >
              <span
                class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1"
              >
                Hệ thống Quản lý Cơ sở Sân
              </span>
            </h1>

            <p
              class="max-w-2xl text-sm sm:text-base text-black font-medium leading-relaxed drop-shadow"
            >
              Theo dõi doanh thu toàn diện, duyệt lịch đặt, quản lý sân con và
              quyết toán hoa hồng 5% trực tuyến qua VNPay QR với sàn PlayNEX.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <button
            type="button"
            class="group inline-flex items-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 px-5 py-3 text-xs font-black uppercase tracking-wider text-[#BEEA4E] shadow-lg shadow-slate-900/10 border border-slate-900 transition duration-200 cursor-pointer"
            @click="showVenueForm = true"
          >
            <font-awesome-icon
              icon="fa-solid fa-plus"
              class="text-sm transition group-hover:rotate-90"
            />
            <span>Thêm cơ sở mới</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Main Content Shell -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-6">
      <div v-if="loading" class="text-center py-20">
        <div
          class="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[#BEEA4E] border-t-slate-900"
        ></div>
        <p
          class="mt-3 text-xs font-bold text-slate-500 uppercase tracking-wider"
        >
          Đang tải dữ liệu...
        </p>
      </div>

      <template v-else>
        <!-- =========================================================================
             SECTION: BẢNG THỐNG KÊ DOANH THU ĐA SÂN & NÚT QUYẾT TOÁN HOA HỒNG PLAYNEX (5%)
             ========================================================================= -->
        <section
          class="mb-10 rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80 relative overflow-hidden"
        >
          <div
            class="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-emerald-400 via-[#BEEA4E] to-cyan-400"
          ></div>

          <div
            class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-100"
          >
            <div>
              <span
                class="text-[11px] font-black uppercase tracking-wider text-emerald-700 block"
                >Tài chính & Doanh thu tổng hợp</span
              >
              <h2
                class="font-display text-xl sm:text-2xl font-extrabold uppercase text-slate-900 mt-0.5"
              >
                Bảng Thống Kê Doanh Thu & Quyết Toán Hoa Hồng Sàn
              </h2>
              <p class="text-xs text-slate-500 font-medium mt-1">
                Tổng hợp doanh thu tất cả các cơ sở sân bạn quản lý và nghĩa vụ
                hoa hồng 5% nền tảng PlayNEX.
              </p>
            </div>

            <!-- Nút Thanh toán Hoa hồng cho PlayNEX qua VNPay QR -->
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-rose-600 hover:from-blue-700 hover:to-rose-700 text-white font-black px-5 py-3 text-xs uppercase tracking-wider shadow-lg shadow-blue-600/25 border border-white/20 transition duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                :disabled="!revenueReport.totals.unsettledCommission"
                @click="showCommissionModal = true"
              >
                <font-awesome-icon icon="fa-solid fa-qrcode" class="text-sm" />
                <span>
                  {{
                    revenueReport.totals.unsettledCommission > 0
                      ? `Thanh toán VNPay QR (${formatVND(revenueReport.totals.unsettledCommission)})`
                      : "Đã quyết toán xong"
                  }}
                </span>
              </button>
            </div>
          </div>

          <!-- 4 KPI Cards Tài Chính -->
          <div
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6"
          >
            <!-- Tổng GMV -->
            <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <span
                class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block"
                >Tổng doanh thu từ khách</span
              >
              <strong
                class="font-display text-xl font-extrabold text-slate-900 mt-1 block font-mono"
              >
                {{ formatVND(revenueReport.totals.grossRevenue) }}
              </strong>
              <small class="text-[11px] text-slate-500"
                >{{ revenueReport.totals.totalBookings }} lượt đặt thành
                công</small
              >
            </div>

            <!-- Hoa hồng đã nộp -->
            <div
              class="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4"
            >
              <span
                class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block"
                >Hoa hồng 5% Đã nộp sàn</span
              >
              <strong
                class="font-display text-xl font-extrabold text-emerald-700 mt-1 block font-mono"
              >
                {{ formatVND(revenueReport.totals.settledCommission) }}
              </strong>
              <small class="text-[11px] text-emerald-600"
                >{{ revenueReport.totals.completedBookings }} đơn đã hoàn
                tất</small
              >
            </div>

            <!-- Hoa hồng CẦN NỘP -->
            <div
              class="rounded-2xl border-2 border-rose-300 bg-rose-50/80 p-4 shadow-sm"
            >
              <span
                class="text-[10px] font-black uppercase tracking-wider text-rose-800 block flex items-center gap-1.5"
              >
                <span
                  class="h-2 w-2 rounded-full bg-rose-500 animate-ping"
                ></span>
                Hoa hồng 5% Cần nộp qua VNPay
              </span>
              <strong
                class="font-display text-xl font-extrabold text-rose-700 mt-1 block font-mono"
              >
                {{ formatVND(revenueReport.totals.unsettledCommission) }}
              </strong>
              <small class="text-[11px] text-rose-800 font-bold"
                >Chờ thanh toán để hoàn tất đơn</small
              >
            </div>

            <!-- Thực nhận của chủ sân -->
            <div class="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-4">
              <span
                class="text-[10px] font-extrabold uppercase tracking-wider text-cyan-800 block"
                >Doanh thu thực nhận (95%)</span
              >
              <strong
                class="font-display text-xl font-extrabold text-cyan-900 mt-1 block font-mono"
              >
                {{ formatVND(revenueReport.totals.netRevenue) }}
              </strong>
              <small class="text-[11px] text-cyan-700"
                >Sau khi trừ 5% hoa hồng sàn</small
              >
            </div>
          </div>

          <!-- Bảng chi tiết từng cơ sở sân -->
          <div class="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="w-full text-left text-xs">
              <thead
                class="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase font-extrabold tracking-wider"
              >
                <tr>
                  <th class="py-3 px-4">Tên cơ sở sân</th>
                  <th class="py-3 px-4">Khu vực / Tỉnh</th>
                  <th class="py-3 px-4 text-center">Tổng đơn</th>
                  <th class="py-3 px-4 text-center">Đơn hoàn tất</th>
                  <th class="py-3 px-4 text-right">Tổng doanh thu (GMV)</th>
                  <th class="py-3 px-4 text-right">Hoa hồng 5% chưa nộp</th>
                  <th class="py-3 px-4 text-right">Hoa hồng 5% đã nộp</th>
                  <th class="py-3 px-4 text-right">Thực nhận (95%)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr
                  v-for="vr in revenueReport.venuesReport"
                  :key="vr._id"
                  class="hover:bg-slate-50/80 transition"
                >
                  <td class="py-3 px-4 font-bold text-slate-900">
                    {{ vr.name }}
                  </td>
                  <td class="py-3 px-4 text-slate-600">
                    {{ vr.province }} ({{ vr.region }})
                  </td>
                  <td class="py-3 px-4 text-center font-mono">
                    {{ vr.totalBookings }}
                  </td>
                  <td
                    class="py-3 px-4 text-center font-mono text-emerald-700 font-bold"
                  >
                    {{ vr.completedBookings }}
                  </td>
                  <td
                    class="py-3 px-4 text-right font-mono font-bold text-slate-900"
                  >
                    {{ formatVND(vr.grossRevenue) }}
                  </td>
                  <td
                    class="py-3 px-4 text-right font-mono font-extrabold text-rose-600"
                  >
                    {{ formatVND(vr.unsettledCommission) }}
                    <span
                      v-if="vr.unsettledCount > 0"
                      class="text-[10px] block font-normal"
                      >({{ vr.unsettledCount }} đơn chờ)</span
                    >
                  </td>
                  <td
                    class="py-3 px-4 text-right font-mono font-semibold text-emerald-600"
                  >
                    {{ formatVND(vr.settledCommission) }}
                  </td>
                  <td
                    class="py-3 px-4 text-right font-mono font-black text-cyan-900"
                  >
                    {{ formatVND(vr.netRevenue) }}
                  </td>
                </tr>
                <tr v-if="!revenueReport.venuesReport.length">
                  <td colspan="8" class="text-center py-6 text-slate-400">
                    Chưa có dữ liệu cơ sở sân nào.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- Main Grid: Venues Management & Bookings -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <!-- Left: Venues List -->
          <section class="lg:col-span-7 space-y-6">
            <div
              class="flex items-center justify-between pb-3 border-b border-slate-200"
            >
              <div class="flex items-center gap-2">
                <font-awesome-icon
                  icon="fa-solid fa-list-check"
                  class="text-slate-900 text-sm"
                />
                <h2
                  class="font-display text-lg font-extrabold uppercase text-slate-900"
                >
                  Danh sách cơ sở của bạn
                </h2>
              </div>
              <span
                class="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full"
              >
                {{ venues.length }} Cơ sở
              </span>
            </div>

            <!-- Active Venues -->
            <div v-if="activeVenues.length" class="space-y-3">
              <span
                class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 block"
                >Đang hoạt động ({{ activeVenues.length }})</span
              >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div
                  v-for="v in activeVenues"
                  :key="v._id"
                  class="group relative flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition duration-200 cursor-pointer"
                  :class="
                    selectedVenueId === v._id
                      ? 'border-[#BEEA4E] ring-2 ring-[#BEEA4E]/50 shadow-md'
                      : 'border-slate-200 hover:border-slate-300 hover:shadow'
                  "
                  @click="selectedVenueId = v._id"
                >
                  <div
                    v-if="getVenuePendingCount(v._id) > 0"
                    class="absolute -top-2.5 -right-2.5 z-20 flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-black text-white shadow-md ring-2 ring-white animate-bounce"
                    title="Có yêu cầu xác nhận đặt sân đang chờ duyệt"
                  >
                    <span>{{ getVenuePendingCount(v._id) }}</span>
                  </div>

                  <div class="flex gap-3">
                    <div class="relative h-16 w-16 shrink-0">
                      <img
                        :src="venueImage(v)"
                        :alt="v.name"
                        class="h-full w-full rounded-xl object-cover border border-slate-200"
                      />
                    </div>

                    <div class="min-w-0 flex-1">
                      <span
                        class="inline-block rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 uppercase"
                      >
                        Hoạt động
                      </span>
                      <h3
                        class="font-display text-sm font-extrabold uppercase text-slate-900 truncate mt-1 group-hover:text-emerald-700 transition"
                      >
                        {{ v.name }}
                      </h3>
                      <p
                        class="text-[11px] text-slate-500 truncate font-medium mt-0.5"
                      >
                        {{ venueAddress(v) }}
                      </p>
                    </div>
                  </div>

                  <div
                    class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs"
                  >
                    <span class="font-bold text-slate-900 font-mono"
                      >{{ formatVND(v.price_per_hour || 0) }}/h</span
                    >
                    <span
                      class="text-[11px] font-extrabold text-amber-600 flex items-center gap-1"
                    >
                      <font-awesome-icon
                        icon="fa-solid fa-star"
                        class="text-[10px]"
                      />
                      {{ v.rating?.toFixed(1) || "5.0" }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Pending Venues -->
            <div v-if="pendingVenues.length" class="space-y-3 pt-2">
              <span
                class="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 block"
                >Đang chờ Admin duyệt ({{ pendingVenues.length }})</span
              >
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div
                  v-for="v in pendingVenues"
                  :key="v._id"
                  class="group flex flex-col justify-between rounded-2xl border bg-amber-50/40 p-4 shadow-sm transition duration-200 cursor-pointer"
                  :class="
                    selectedVenueId === v._id
                      ? 'border-amber-400 ring-2 ring-amber-300'
                      : 'border-amber-200 hover:border-amber-300'
                  "
                  @click="selectedVenueId = v._id"
                >
                  <div class="flex gap-3">
                    <img
                      :src="venueImage(v)"
                      :alt="v.name"
                      class="h-16 w-16 rounded-xl object-cover border border-amber-200 shrink-0 opacity-80"
                    />
                    <div class="min-w-0">
                      <span
                        class="inline-block rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 uppercase"
                      >
                        Chờ duyệt
                      </span>
                      <h3
                        class="font-display text-sm font-extrabold uppercase text-slate-900 truncate mt-1"
                      >
                        {{ v.name }}
                      </h3>
                      <p
                        class="text-[11px] text-slate-500 truncate font-medium mt-0.5"
                      >
                        {{ venueAddress(v) }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Right: Selected Venue Control Panel -->
          <aside v-if="selectedVenue" class="lg:col-span-5">
            <div
              class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-7 shadow-xl shadow-slate-200/80 relative overflow-hidden"
            >
              <div class="absolute inset-x-0 top-0 h-2 bg-[#BEEA4E]"></div>

              <div
                class="flex items-start justify-between pb-4 border-b border-slate-100"
              >
                <div>
                  <span
                    class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block"
                    >Cơ sở đang chọn</span
                  >
                  <h2
                    class="font-display text-lg font-extrabold uppercase text-slate-900 truncate max-w-xs mt-0.5"
                  >
                    {{ selectedVenue.name }}
                  </h2>
                </div>

                <button
                  type="button"
                  class="rounded-xl bg-[#F3FCE0] hover:bg-[#BEEA4E] text-slate-950 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider border border-slate-900/10 transition shadow-sm cursor-pointer flex items-center gap-1.5"
                  @click="showEditVenueForm = true"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-pen-to-square"
                    class="text-[11px]"
                  />
                  <span>Sửa</span>
                </button>
              </div>

              <!-- Mini Stats -->
              <div class="mt-4 grid grid-cols-2 gap-3">
                <div
                  class="rounded-2xl bg-[#F3FCE0]/60 border border-slate-200/80 p-3 text-center"
                >
                  <span
                    class="text-[10px] uppercase font-bold text-slate-600 block"
                    >Đơn hôm nay</span
                  >
                  <strong
                    class="font-display text-xl font-extrabold text-slate-900"
                    >{{ stats.todayCount }}</strong
                  >
                </div>
                <div
                  class="rounded-2xl bg-[#F3FCE0]/60 border border-slate-200/80 p-3 text-center"
                >
                  <span
                    class="text-[10px] uppercase font-bold text-slate-600 block"
                    >Doanh thu 7 ngày</span
                  >
                  <strong
                    class="font-display text-sm font-extrabold text-emerald-700 font-mono"
                    >{{ formatVND(stats.weekRevenue) }}</strong
                  >
                </div>
              </div>

              <!-- Sân con -->
              <div class="mt-6 pt-4 border-t border-slate-100">
                <div class="flex items-center justify-between mb-3">
                  <h4
                    class="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900"
                  >
                    Sân con trực thuộc ({{ courts.length }})
                  </h4>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 rounded-lg bg-[#BEEA4E] hover:bg-[#b0df3c] px-2.5 py-1 text-[10px] font-extrabold uppercase text-slate-950 border border-slate-900/10 cursor-pointer"
                    @click="openCourtPricingModal(null)"
                  >
                    <font-awesome-icon icon="fa-solid fa-plus" class="text-[9px]" />
                    <span>Thêm sân con</span>
                  </button>
                </div>

                <div class="space-y-2 max-h-56 overflow-y-auto">
                  <div
                    v-for="court in courts"
                    :key="court._id"
                    class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
                  >
                    <div class="min-w-0">
                      <strong class="text-slate-900 block font-bold truncate">{{
                        court.name
                      }}</strong>
                      <span class="text-[10px] text-slate-500 font-mono">
                        {{ formatVND(court.defaultPricePerHour || 0) }}/h
                        <template v-if="court.pricingRules?.length">
                          · <span class="text-emerald-700 font-sans font-bold">{{ court.pricingRules.length }} khung giờ vàng</span>
                        </template>
                      </span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        class="px-2 py-1 rounded-lg text-[10px] font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 transition cursor-pointer"
                        @click="openCourtPricingModal(court)"
                      >
                        Giá / Sửa
                      </button>
                      <button
                        type="button"
                        class="px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer"
                        :class="
                          court.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        "
                        @click="toggleCourtStatus(court)"
                      >
                        {{ court.isActive ? "Hoạt động" : "Tạm dừng" }}
                      </button>
                    </div>
                  </div>
                  <div
                    v-if="!courts.length"
                    class="text-center py-4 text-slate-400 text-xs"
                  >
                    Chưa có sân con nào.
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <!-- =========================================================================
             SECTION: QUẢN LÝ ĐƠN ĐẶT SÂN VÀ XÁC NHẬN HOÀN THÀNH
             ========================================================================= -->
        <section
          class="mt-10 rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80"
        >
          <div
            class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100"
          >
            <div>
              <span
                class="text-[11px] font-black uppercase tracking-wider text-slate-500 block"
                >Quản lý Đơn đặt sân</span
              >
              <h2
                class="font-display text-xl font-extrabold uppercase text-slate-900"
              >
                Lịch Đặt & Xác Nhận Buổi Chơi
              </h2>
            </div>

            <!-- Status Filter + Walk-in POS + QR Check-in Gate -->
            <div class="flex items-center gap-2 flex-wrap">
              <button
                v-if="selectedVenue"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] text-slate-950 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider border border-slate-900/15 shadow-sm transition cursor-pointer"
                @click="showWalkInModal = true"
              >
                <font-awesome-icon icon="fa-solid fa-plus" />
                <span>Khóa lịch / Khách vãng lai</span>
              </button>

              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-[#BEEA4E] px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider shadow-sm transition cursor-pointer"
                @click="showQrCheckinModal = true"
              >
                <font-awesome-icon icon="fa-solid fa-qrcode" />
                <span>Soát vé Check-in QR</span>
              </button>

              <button
                v-for="tab in [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'pending', label: 'Chờ duyệt' },
                  { id: 'confirmed', label: 'Đã duyệt' },
                  { id: 'completed', label: 'Hoàn tất' },
                  { id: 'cancelled', label: 'Đã hủy' },
                ]"
                :key="tab.id"
                type="button"
                class="rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer"
                :class="
                  bookingFilter === tab.id
                    ? 'bg-[#BEEA4E] text-slate-950 shadow-sm border border-slate-900/10'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                "
                @click="bookingFilter = tab.id"
              >
                {{ tab.label }}
              </button>
            </div>
          </div>

          <!-- Bookings Table -->
          <div class="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table class="w-full text-left text-xs">
              <thead
                class="bg-slate-100/80 border-b border-slate-200 text-slate-600 uppercase font-extrabold tracking-wider"
              >
                <tr>
                  <th class="py-3 px-4">Mã đơn</th>
                  <th class="py-3 px-4">Khách hàng</th>
                  <th class="py-3 px-4">Sân con</th>
                  <th class="py-3 px-4">Khung giờ chơi</th>
                  <th class="py-3 px-4">Tổng tiền (VNĐ)</th>
                  <th class="py-3 px-4">Trạng thái</th>
                  <th class="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr
                  v-for="(row, rIdx) in displayedBookingRows"
                  :key="
                    row.type === 'group'
                      ? `group-${row.group_id}`
                      : `b-${row.booking._id}`
                  "
                  class="hover:bg-slate-50/80 transition"
                >
                  <!-- Mã đơn -->
                  <td class="py-3 px-4 font-mono font-bold text-slate-900">
                    #{{
                      String(
                        row.type === "group"
                          ? row.bookings[0]._id
                          : row.booking._id,
                      )
                        .slice(-6)
                        .toUpperCase()
                    }}
                  </td>

                  <!-- Khách hàng -->
                  <td class="py-3 px-4">
                    <template v-if="row.type === 'single' && row.booking.is_walk_in">
                      <span class="font-bold text-slate-900 block">
                        {{ row.booking.walk_in_customer_name || "Khách vãng lai tại quầy" }}
                      </span>
                      <span class="inline-block mt-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        Khách tại quầy {{ row.booking.walk_in_customer_phone ? `· ${row.booking.walk_in_customer_phone}` : "" }}
                      </span>
                    </template>
                    <button
                      v-else
                      type="button"
                      class="font-bold text-slate-900 hover:text-emerald-700 underline text-left cursor-pointer"
                      @click="
                        openCustomerModal(
                          row.type === 'group'
                            ? row.bookings[0].user_id
                            : row.booking.user_id,
                        )
                      "
                    >
                      {{
                        (row.type === "group"
                          ? row.bookings[0].user_id?.name
                          : row.booking.user_id?.name) || "Khách vãng lai"
                      }}
                    </button>
                  </td>

                  <!-- Sân con -->
                  <td class="py-3 px-4 font-medium text-slate-700">
                    {{
                      row.type === "group"
                        ? row.bookings
                            .map((b) => b.court_id?.name)
                            .filter(Boolean)
                            .join(", ")
                        : row.booking.court_id?.name || "Sân tiêu chuẩn"
                    }}
                  </td>

                  <!-- Khung giờ -->
                  <td class="py-3 px-4">
                    <div class="font-mono text-slate-900 font-bold">
                      {{
                        new Date(
                          row.type === "group"
                            ? row.bookings[0].start_time
                            : row.booking.start_time,
                        ).toLocaleDateString("vi-VN")
                      }}
                    </div>
                    <div class="text-[11px] text-slate-500 font-mono">
                      {{
                        new Date(
                          row.type === "group"
                            ? row.bookings[0].start_time
                            : row.booking.start_time,
                        ).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      }}
                      -
                      {{
                        new Date(
                          row.type === "group"
                            ? row.bookings[0].end_time
                            : row.booking.end_time,
                        ).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      }}
                    </div>
                  </td>

                  <!-- Tổng tiền -->
                  <td
                    class="py-3 px-4 font-mono text-sm"
                  >
                    <strong class="font-black text-slate-900 block">
                      {{
                        formatVND(
                          row.type === "group"
                            ? row.bookings.reduce(
                                (sum, item) => sum + (item.total_price || 0),
                                0,
                              )
                            : row.booking.total_price || 0,
                        )
                      }}
                    </strong>

                    <!-- VNPay Deposit info for Owner -->
                    <div
                      v-if="
                        (row.type === 'group'
                          ? row.bookings[0].deposit_paid
                          : row.booking.deposit_paid)
                      "
                      class="mt-1 space-y-0.5 font-sans"
                    >
                      <span
                        class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200"
                      >
                        <i class="fa-solid fa-circle-check text-emerald-600"></i>
                        Đã cọc:
                        {{
                          formatVND(
                            row.type === "group"
                              ? row.bookings.reduce(
                                  (sum, item) => sum + (item.deposit_amount || 0),
                                  0,
                                )
                              : row.booking.deposit_amount || 0,
                          )
                        }}
                      </span>
                      <span class="block text-[10px] text-slate-500 font-semibold">
                        Thu thêm:
                        {{
                          formatVND(
                            Math.max(
                              0,
                              (row.type === "group"
                                ? row.bookings.reduce(
                                    (sum, item) => sum + (item.total_price || 0),
                                    0,
                                  )
                                : row.booking.total_price || 0) -
                                (row.type === "group"
                                  ? row.bookings.reduce(
                                      (sum, item) =>
                                        sum + (item.deposit_amount || 0),
                                      0,
                                    )
                                  : row.booking.deposit_amount || 0),
                            ),
                          )
                        }}
                      </span>
                    </div>
                    <div
                      v-else-if="
                        (row.type === 'group'
                          ? row.bookings[0].payment_method
                          : row.booking.payment_method) === 'cash'
                      "
                      class="text-[10px] text-slate-500 font-semibold mt-0.5 font-sans"
                    >
                      Thu 100% tại sân
                    </div>
                  </td>

                  <!-- Trạng thái -->
                  <td class="py-3 px-4">
                    <!-- Pending -->
                    <span
                      v-if="
                        (row.type === 'group'
                          ? row.bookings[0].status
                          : row.booking.status) === 'pending'
                      "
                      class="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                    >
                      <span
                        class="h-1.5 w-1.5 rounded-full bg-amber-600 animate-pulse"
                      ></span>
                      Chờ duyệt
                    </span>

                    <!-- Confirmed -->
                    <span
                      v-else-if="
                        (row.type === 'group'
                          ? row.bookings[0].status
                          : row.booking.status) === 'confirmed'
                      "
                      class="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                    >
                      <font-awesome-icon
                        icon="fa-solid fa-check"
                        class="text-[9px] text-emerald-700"
                      />
                      {{
                        (
                          row.type === "group"
                            ? row.bookings[0].owner_confirmed_completed
                            : row.booking.owner_confirmed_completed
                        )
                          ? "Đã chơi (Chờ nộp 5%)"
                          : "Đã duyệt lịch"
                      }}
                    </span>

                    <!-- Completed -->
                    <span
                      v-else-if="
                        (row.type === 'group'
                          ? row.bookings[0].status
                          : row.booking.status) === 'completed'
                      "
                      class="inline-flex items-center gap-1 rounded-full bg-cyan-100 text-cyan-950 px-2.5 py-0.5 text-[10px] font-black uppercase"
                    >
                      <font-awesome-icon
                        icon="fa-solid fa-circle-check"
                        class="text-[9px] text-cyan-700"
                      />
                      Hoàn tất
                    </span>

                    <!-- Cancelled -->
                    <span
                      v-else
                      class="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[10px] font-extrabold uppercase"
                    >
                      <font-awesome-icon
                        icon="fa-solid fa-xmark"
                        class="text-[9px]"
                      />
                      Đã hủy
                    </span>
                  </td>

                  <!-- Thao tác -->
                  <td class="py-3 px-4 text-right">
                    <div
                      class="inline-flex items-center gap-1.5 flex-wrap justify-end"
                    >
                      <!-- 1. Nút Duyệt lịch khi Pending -->
                      <button
                        v-if="
                          row.type === 'group'
                            ? row.bookings.some((b) => b.status === 'pending')
                            : row.booking.status === 'pending'
                        "
                        type="button"
                        class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-3 py-1.5 text-xs font-black uppercase text-slate-950 shadow-sm border border-slate-900/10 transition cursor-pointer"
                        @click="confirmRow(row)"
                      >
                        Duyệt
                      </button>

                      <!-- 2. Nút Khách đã chơi & Thu tiền (chỉ bấm được khi confirmed, chưa confirm, và đã đến giờ chơi + 30p) -->
                      <template
                        v-if="
                          row.type === 'group'
                            ? row.bookings.some(
                                (b) =>
                                  b.status === 'confirmed' &&
                                  !b.owner_confirmed_completed,
                              )
                            : row.booking.status === 'confirmed' &&
                              !row.booking.owner_confirmed_completed
                        "
                      >
                        <button
                          v-if="isAllowedToConfirmPlay(row)"
                          type="button"
                          class="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-black uppercase shadow-sm transition cursor-pointer flex items-center gap-1.5"
                          :disabled="
                            confirmingBookingId ===
                            (row.type === 'group'
                              ? row.bookings[0]._id
                              : row.booking._id)
                          "
                          @click="
                            handleOwnerConfirmPlayed(
                              row.type === 'group'
                                ? row.bookings[0]._id
                                : row.booking._id,
                            )
                          "
                        >
                          <font-awesome-icon icon="fa-solid fa-circle-check" class="text-xs" />
                          <span>
                            {{
                              confirmingBookingId ===
                              (row.type === "group"
                                ? row.bookings[0]._id
                                : row.booking._id)
                                ? "Đang lưu..."
                                : "Khách đã chơi & Thu tiền"
                            }}
                          </span>
                        </button>

                        <button
                          v-else
                          type="button"
                          class="rounded-xl bg-slate-100 border border-slate-300 text-slate-500 px-3 py-1.5 text-xs font-bold shadow-none cursor-not-allowed flex items-center gap-1.5"
                          :title="'Chỉ được xác nhận sau khi giờ đặt sân bắt đầu ít nhất 30 phút. ' + getConfirmPlayDisabledReason(row)"
                          disabled
                        >
                          <font-awesome-icon icon="fa-solid fa-clock" class="text-xs text-amber-500" />
                          <span>{{ getConfirmPlayDisabledReason(row) || "Chờ giờ chơi (+30p)" }}</span>
                        </button>
                      </template>

                      <!-- Nút Xem Vé & Xuất Hóa Đơn PDF -->
                      <button
                        v-if="
                          ['confirmed', 'completed'].includes(
                            row.type === 'group'
                              ? row.bookings[0].status
                              : row.booking.status,
                          )
                        "
                        type="button"
                        class="rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-[#BEEA4E] px-2.5 py-1.5 text-xs font-bold text-slate-700 transition cursor-pointer inline-flex items-center gap-1"
                        title="Xem vé điện tử & Xuất Hóa đơn PDF"
                        @click="openOwnerInvoice(row)"
                      >
                        <font-awesome-icon icon="fa-solid fa-print" class="text-[11px]" />
                        <span>HĐ</span>
                      </button>

                      <!-- 3. Nút Hủy đơn -->
                      <button
                        v-if="
                          ['pending', 'confirmed'].includes(
                            row.type === 'group'
                              ? row.bookings[0].status
                              : row.booking.status,
                          )
                        "
                        type="button"
                        class="rounded-xl border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition cursor-pointer"
                        @click="() => openCancelModal(row)"
                      >
                        Hủy
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-if="!displayedBookingRows.length">
                  <td colspan="7" class="text-center py-8 text-slate-400">
                    Không tìm thấy đơn đặt sân nào.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </main>

    <!-- =========================================================================
         MODAL: THANH TOÁN HOA HỒNG QUA CỔNG VNPAY QR GIẢ LẬP
         ========================================================================= -->
    <Teleport to="body">
      <div
        v-if="showCommissionModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
        @click.self="showCommissionModal = false"
      >
        <div
          class="w-full max-w-md rounded-3xl border-2 border-blue-500/20 bg-white p-6 sm:p-7 shadow-2xl relative overflow-hidden flex flex-col items-center text-center"
        >
          <!-- Top VNPay Header Accent -->
          <div
            class="absolute inset-x-0 top-0 h-2.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-rose-600"
          ></div>

          <!-- Close Button -->
          <button
            type="button"
            class="absolute top-4 right-4 text-slate-400 hover:text-slate-950 text-base cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
            @click="showCommissionModal = false"
          >
            <font-awesome-icon icon="fa-solid fa-xmark" />
          </button>

          <!-- VNPay Brand & Badge -->
          <div class="mt-1 flex items-center justify-center gap-2 mb-1">
            <div
              class="flex items-center gap-1 font-black text-xl tracking-tight"
            >
              <span class="text-blue-600">VN</span
              ><span class="text-rose-600">PAY</span>
              <span
                class="text-xs bg-rose-600 text-white font-extrabold px-1.5 py-0.5 rounded ml-1 tracking-normal"
                >QR</span
              >
            </div>
          </div>
          <span
            class="text-[10px] font-bold text-slate-400 uppercase tracking-widest"
            >Cổng Thanh Toán Quốc Gia</span
          >

          <!-- Amount Card -->
          <div
            class="mt-4 w-full rounded-2xl bg-gradient-to-br from-blue-50/80 via-slate-50 to-indigo-50/80 border border-blue-200/80 p-3.5"
          >
            <span
              class="text-[11px] font-bold text-slate-500 uppercase tracking-wider block"
              >Số tiền thanh toán hoa hồng (5%):</span
            >
            <strong
              class="font-display text-2xl sm:text-3xl font-black text-blue-700 block my-1 font-mono tracking-tight"
            >
              {{ formatVND(revenueReport.totals.unsettledCommission) }}
            </strong>
            <span class="text-[11px] font-semibold text-slate-600">
              Đơn vị thụ hưởng:
              <strong class="text-slate-900">PLAYNEX PLATFORM</strong>
            </span>
          </div>

          <!-- Mock VNPay QR Code Canvas Display -->
          <div
            class="mt-4 relative p-4 rounded-2xl bg-white border-2 border-dashed border-blue-400 shadow-md"
          >
            <div
              class="relative w-48 h-48 mx-auto flex items-center justify-center bg-white p-2 rounded-xl"
            >
              <!-- Dynamic Canvas QR SVG Simulation -->
              <svg viewBox="0 0 100 100" class="w-full h-full text-slate-900">
                <!-- QR Finder Pattern Top-Left -->
                <rect
                  x="5"
                  y="5"
                  width="28"
                  height="28"
                  rx="4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="4"
                />
                <rect
                  x="11"
                  y="11"
                  width="16"
                  height="16"
                  fill="currentColor"
                />
                <!-- QR Finder Pattern Top-Right -->
                <rect
                  x="67"
                  y="5"
                  width="28"
                  height="28"
                  rx="4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="4"
                />
                <rect
                  x="73"
                  y="11"
                  width="16"
                  height="16"
                  fill="currentColor"
                />
                <!-- QR Finder Pattern Bottom-Left -->
                <rect
                  x="5"
                  y="67"
                  width="28"
                  height="28"
                  rx="4"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="4"
                />
                <rect
                  x="11"
                  y="73"
                  width="16"
                  height="16"
                  fill="currentColor"
                />
                <!-- Mock QR Data Matrix Dots -->
                <rect x="38" y="8" width="6" height="6" fill="currentColor" />
                <rect x="48" y="12" width="6" height="6" fill="currentColor" />
                <rect x="38" y="24" width="6" height="6" fill="currentColor" />
                <rect x="48" y="32" width="6" height="6" fill="currentColor" />
                <rect x="58" y="18" width="6" height="6" fill="currentColor" />
                <rect x="8" y="42" width="6" height="6" fill="currentColor" />
                <rect x="22" y="48" width="6" height="6" fill="currentColor" />
                <rect
                  x="38"
                  y="46"
                  width="24"
                  height="8"
                  rx="2"
                  fill="#0284c7"
                />
                <rect x="68" y="42" width="6" height="6" fill="currentColor" />
                <rect x="82" y="48" width="6" height="6" fill="currentColor" />
                <rect x="38" y="62" width="6" height="6" fill="currentColor" />
                <rect x="48" y="72" width="6" height="6" fill="currentColor" />
                <rect x="58" y="82" width="6" height="6" fill="currentColor" />
                <rect x="68" y="68" width="6" height="6" fill="currentColor" />
                <rect x="78" y="78" width="6" height="6" fill="currentColor" />
                <rect x="88" y="64" width="6" height="6" fill="currentColor" />
              </svg>

              <!-- Center VNPay Mini Badge -->
              <div
                class="absolute inset-0 m-auto w-10 h-10 rounded-lg bg-white border border-slate-200 shadow-sm flex items-center justify-center"
              >
                <span class="text-[9px] font-black text-rose-600">VNPAY</span>
              </div>
            </div>

            <div
              class="mt-2 flex items-center justify-center gap-1.5 text-[10px] font-bold text-slate-500"
            >
              <font-awesome-icon
                icon="fa-solid fa-camera"
                class="text-blue-600"
              />
              <span>Quét mã bằng ứng dụng Ngân hàng hoặc Ví VNPAY</span>
            </div>
          </div>

          <!-- Transaction details -->
          <div
            class="mt-4 w-full space-y-1.5 text-xs text-left bg-slate-50 p-3.5 rounded-xl border border-slate-200"
          >
            <div class="flex justify-between">
              <span class="text-slate-500">Mã giao dịch:</span>
              <span class="font-mono font-bold text-slate-800"
                >VNPAY_COMM_{{ Date.now().toString().slice(-6) }}</span
              >
            </div>
            <div class="flex justify-between">
              <span class="text-slate-500">Hạn thanh toán:</span>
              <span class="font-mono font-bold text-emerald-600"
                >14:59 (Đang chờ quét)</span
              >
            </div>
          </div>

          <!-- Actions -->
          <div class="mt-5 w-full space-y-2">
            <button
              type="button"
              class="w-full rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-rose-600 hover:from-blue-700 hover:to-rose-700 text-white py-3 px-4 text-xs font-black uppercase tracking-wider shadow-lg shadow-blue-600/30 transition cursor-pointer flex items-center justify-center gap-2"
              :disabled="settlingCommission"
              @click="handleSettleCommission"
            >
              <font-awesome-icon
                v-if="settlingCommission"
                icon="fa-solid fa-spinner"
                class="animate-spin"
              />
              <span>{{
                settlingCommission
                  ? "Đang xác thực giao dịch VNPay..."
                  : "Mô phỏng Quét mã VNPay QR thành công"
              }}</span>
            </button>

            <button
              type="button"
              class="w-full text-xs font-bold text-slate-500 hover:text-slate-800 py-1.5 cursor-pointer"
              @click="showCommissionModal = false"
            >
              Hủy bỏ giao dịch
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Thêm cơ sở sân mới (Đồng nhất với trang Register) -->
    <Teleport to="body">
      <div
        v-if="showVenueForm"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6"
        @click.self="showVenueForm = false"
      >
        <div
          class="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden"
        >
          <!-- Fixed Modal Header -->
          <div
            class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0"
          >
            <div class="flex items-center gap-2.5">
              <div
                class="h-9 w-9 rounded-xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 flex items-center justify-center"
              >
                <font-awesome-icon
                  icon="fa-solid fa-building-circle-check"
                  class="text-sm"
                />
              </div>
              <div>
                <span
                  class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block"
                  >Hồ sơ đối tác PlayNEX</span
                >
                <h2
                  class="font-display text-lg sm:text-xl font-extrabold uppercase text-slate-900"
                >
                  Đăng ký cơ sở sân mới
                </h2>
              </div>
            </div>

            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-base cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="showVenueForm = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <!-- Modal Scrollable Body Form -->
          <form
            class="overflow-y-auto flex-1 p-6 sm:p-8 space-y-5"
            @submit.prevent="handleCreateVenue"
          >
            <!-- Group 1: Thông tin cơ bản -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Tên cơ sở sân</label
                >
                <input
                  v-model="venueForm.name"
                  required
                  placeholder="Ví dụ: Sân Cầu Lông PlayNEX Tân Bình"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Môn thể thao chính</label
                >
                <select
                  v-model="venueForm.sports"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                >
                  <option
                    v-for="sport in sportOptions"
                    :key="sport"
                    :value="sport"
                  >
                    {{ sport }}
                  </option>
                </select>
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Số lượng sân con</label
                >
                <input
                  v-model.number="venueForm.court_count"
                  type="number"
                  min="1"
                  required
                  placeholder="Ví dụ: 4"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Giá thuê tham khảo (VNĐ/giờ)</label
                >
                <input
                  v-model="venueForm.price_per_hour"
                  type="number"
                  min="0"
                  required
                  placeholder="Ví dụ: 150000"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Miền / Khu vực</label
                >
                <select
                  v-model="venueForm.region"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                >
                  <option disabled value="">Chọn khu vực</option>
                  <option
                    v-for="region in regions"
                    :key="region"
                    :value="region"
                  >
                    {{ region }}
                  </option>
                </select>
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Tỉnh / Thành phố</label
                >
                <select
                  v-model="venueForm.province"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  :disabled="!venueForm.region"
                >
                  <option disabled value="">Chọn tỉnh/thành</option>
                  <option
                    v-for="province in venueProvinceOptions"
                    :key="province"
                    :value="province"
                  >
                    {{ province }}
                  </option>
                </select>
              </div>

              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Địa chỉ chi tiết cơ sở</label
                >
                <input
                  v-model="venueForm.detailed_address"
                  required
                  placeholder="Số nhà, tên đường, phường/xã, quận/huyện..."
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>
            </div>

            <!-- Group 2: Hồ sơ pháp lý & Ảnh -->
            <div
              class="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100"
            >
              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                >
                  Giấy phép kinh doanh sân (PDF/ảnh)
                  <span class="text-rose-500">*</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-extrabold file:bg-slate-900 file:text-[#BEEA4E] hover:file:bg-slate-800 cursor-pointer"
                  @change="onLicenseFileChange"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                >
                  Hình ảnh thực tế của sân (nhiều ảnh)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-extrabold file:bg-[#BEEA4E] file:text-slate-950 hover:file:bg-[#b0df3c] cursor-pointer"
                  @change="onVenueImagesChange"
                />
                <p
                  v-if="venueImagesFiles.length"
                  class="mt-1 text-[11px] font-bold text-emerald-700"
                >
                  Đã chọn {{ venueImagesFiles.length }} hình ảnh
                </p>
              </div>
            </div>

            <!-- Group 3: Tiện ích dịch vụ -->
            <div class="pt-3 border-t border-slate-100">
              <label
                class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-2"
                >Tiện ích dịch vụ tại sân</label
              >
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label
                  v-for="amenity in amenityOptions"
                  :key="amenity"
                  class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100 transition"
                >
                  <input
                    v-model="venueForm.amenities"
                    :value="amenity"
                    type="checkbox"
                    class="h-4 w-4 rounded border-slate-300 accent-[#76933d]"
                  />
                  <span>{{ amenity }}</span>
                </label>
              </div>
            </div>

            <!-- Group 4: Mô tả & Tin tức ưu đãi -->
            <div
              class="grid gap-4 sm:grid-cols-2 pt-3 border-t border-slate-100"
            >
              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Mô tả cơ sở</label
                >
                <textarea
                  v-model="venueForm.description"
                  rows="2"
                  placeholder="Mô tả chất lượng mặt sân, hệ thống chiếu sáng, quy định chung..."
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                ></textarea>
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Tin tức ưu đãi / Voucher (mỗi dòng 1 tin)</label
                >
                <textarea
                  v-model="venueForm.quick_updates_text"
                  rows="2"
                  placeholder="Giảm 20% khung giờ vàng 18h-20h&#10;Tặng voucher 50k cho khách mới"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                ></textarea>
              </div>
            </div>

            <!-- Hidden Submit for Enter Key -->
            <button type="submit" class="hidden"></button>
          </form>

          <!-- Fixed Modal Footer Action Buttons -->
          <div
            class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0"
          >
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              @click="showVenueForm = false"
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              :disabled="savingVenue"
              @click="handleCreateVenue"
            >
              {{
                savingVenue ? "Đang gửi hồ sơ..." : "Gửi hồ sơ đăng ký sân"
              }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Cập nhật cơ sở sân -->
    <Teleport to="body">
      <div
        v-if="showEditVenueForm"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6"
        @click.self="showEditVenueForm = false"
      >
        <div
          class="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border-2 border-slate-900/10 bg-white shadow-2xl relative overflow-hidden"
        >
          <div
            class="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0"
          >
            <div>
              <span
                class="text-[10px] uppercase font-extrabold tracking-wider text-[#76933d] block"
                >Chỉnh sửa thông tin</span
              >
              <h2
                class="font-display text-lg sm:text-xl font-extrabold uppercase text-slate-900"
              >
                Cập nhật cơ sở sân
              </h2>
            </div>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-base cursor-pointer p-1.5 rounded-xl hover:bg-slate-100 transition"
              @click="showEditVenueForm = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <form
            class="overflow-y-auto flex-1 p-6 sm:p-8 space-y-4"
            @submit.prevent="handleUpdateVenue"
          >
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Tên cơ sở</label
                >
                <input
                  v-model="venueEditForm.name"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Miền</label
                >
                <select
                  v-model="venueEditForm.region"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  required
                >
                  <option disabled value="">Chọn khu vực</option>
                  <option
                    v-for="region in regions"
                    :key="region"
                    :value="region"
                  >
                    {{ region }}
                  </option>
                </select>
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Tỉnh/Thành</label
                >
                <select
                  v-model="venueEditForm.province"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  :disabled="!venueEditForm.region"
                  required
                >
                  <option disabled value="">Chọn tỉnh/thành</option>
                  <option
                    v-for="province in regionToProvinces[
                      venueEditForm.region
                    ] || []"
                    :key="province"
                    :value="province"
                  >
                    {{ province }}
                  </option>
                </select>
              </div>

              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Địa chỉ chi tiết</label
                >
                <input
                  v-model="venueEditForm.detailed_address"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div class="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label class="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                    Tọa độ GPS Bản đồ (Tùy chọn)
                  </label>
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-[#BEEA4E] hover:bg-[#b0df3c] px-2.5 py-1 text-[11px] font-extrabold text-slate-950 transition cursor-pointer"
                    @click="fillEditVenueGps"
                  >
                    <font-awesome-icon icon="fa-solid fa-location-crosshairs" class="text-[10px]" />
                    <span>Lấy vị trí hiện tại</span>
                  </button>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <input
                    v-model.number="venueEditForm.latitude"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    placeholder="Vĩ độ (VD: 10.7769)"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:outline-none"
                  />
                  <input
                    v-model.number="venueEditForm.longitude"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    placeholder="Kinh độ (VD: 106.7009)"
                    class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Giờ mở cửa
                </label>
                <input
                  v-model="venueEditForm.open_time"
                  type="time"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900"
                />
              </div>

              <div>
                <label class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1">
                  Giờ đóng cửa
                </label>
                <input
                  v-model="venueEditForm.close_time"
                  type="time"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900"
                />
              </div>

              <div class="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <label class="inline-flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
                  <input v-model="venueEditForm.isArchived" type="checkbox" class="h-4 w-4 accent-amber-600" />
                  <span>Tạm ngưng nhận lịch đặt online cho cơ sở này (Bảo toàn toàn bộ lịch sử kế toán)</span>
                </label>
                <p class="mt-1 text-[11px] text-amber-800">
                  Lưu ý: Nếu sửa Tên cơ sở, Địa chỉ, Tỉnh/Thành hoặc Giấy phép kinh doanh, cơ sở sẽ tự động chuyển về chờ Admin hậu kiểm.
                </p>
              </div>

              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Mô tả cơ sở</label
                >
                <textarea
                  v-model="venueEditForm.description"
                  rows="2"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Giá sân/giờ (VNĐ)</label
                >
                <input
                  v-model.number="venueEditForm.price_per_hour"
                  type="number"
                  min="0"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div>
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Số lượng sân con</label
                >
                <input
                  v-model.number="venueEditForm.court_count"
                  type="number"
                  min="1"
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                  >Môn thể thao</label
                >
                <select
                  v-model="selectedEditSport"
                  required
                  class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                >
                  <option disabled value="">Chọn môn thể thao</option>
                  <option
                    v-for="sport in sportOptions"
                    :key="sport"
                    :value="sport"
                  >
                    {{ sport }}
                  </option>
                </select>
              </div>

              <div class="sm:col-span-2">
                <label
                  class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1.5"
                  >Tiện ích dịch vụ</label
                >
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label
                    v-for="amenity in amenityOptions"
                    :key="amenity"
                    class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100 transition"
                  >
                    <input
                      v-model="venueEditForm.amenities"
                      :value="amenity"
                      type="checkbox"
                      class="h-4 w-4 rounded border-slate-300 accent-[#76933d]"
                    />
                    <span>{{ amenity }}</span>
                  </label>
                </div>
              </div>
            </div>
          </form>

          <div
            class="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0"
          >
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              @click="showEditVenueForm = false"
            >
              Hủy
            </button>
            <button
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-2 text-xs font-extrabold uppercase text-slate-950 shadow-sm border border-slate-900/10 transition cursor-pointer"
              :disabled="updatingVenue"
              @click="handleUpdateVenue"
            >
              {{ updatingVenue ? "Đang lưu..." : "Lưu thay đổi cơ sở" }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Thông tin khách hàng -->
    <Teleport to="body">
      <div
        v-if="showCustomerModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="closeCustomerModal"
      >
        <div
          class="w-full max-w-sm rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-2xl relative"
        >
          <div
            class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4"
          >
            <h3
              class="font-display text-base font-extrabold uppercase text-slate-900"
            >
              Thông tin người đặt
            </h3>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              @click="closeCustomerModal"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <div class="space-y-2.5 text-xs">
            <div class="flex justify-between py-1 border-b border-slate-50">
              <span class="text-slate-500 font-bold">Họ và tên:</span>
              <strong class="text-slate-900">{{
                activeCustomer?.name || "—"
              }}</strong>
            </div>
            <div class="flex justify-between py-1 border-b border-slate-50">
              <span class="text-slate-500 font-bold">Số điện thoại:</span>
              <strong class="text-slate-900 font-mono">{{
                activeCustomer?.phone || "—"
              }}</strong>
            </div>
            <div class="flex justify-between py-1 border-b border-slate-50">
              <span class="text-slate-500 font-bold">Email:</span>
              <strong class="text-slate-900">{{
                activeCustomer?.email || "—"
              }}</strong>
            </div>
          </div>

          <div class="mt-5 flex justify-end">
            <button
              type="button"
              class="w-full rounded-xl bg-slate-900 text-[#BEEA4E] hover:bg-slate-800 py-2.5 text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
              @click="closeCustomerModal"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Hủy đơn đặt -->
    <Teleport to="body">
      <div
        v-if="showCancelModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
        @click.self="showCancelModal = false"
      >
        <div
          class="w-full max-w-md rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-2xl relative"
        >
          <div
            class="flex items-center justify-between pb-3 border-b border-slate-100 mb-4"
          >
            <h3
              class="font-display text-base font-extrabold uppercase text-slate-900"
            >
              Xác nhận hủy đơn đặt sân
            </h3>
            <button
              type="button"
              class="text-slate-400 hover:text-slate-950 text-sm cursor-pointer p-1 rounded-lg hover:bg-slate-100"
              @click="showCancelModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <p class="text-xs text-slate-600 font-medium mb-3">
            Vui lòng cung cấp lý do hủy để thông báo đến khách hàng.
          </p>

          <textarea
            v-model="cancelReason"
            rows="3"
            class="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
            placeholder="Nhập lý do hủy đơn..."
          ></textarea>

          <div
            class="mt-5 flex items-center justify-end gap-2 pt-3 border-t border-slate-100"
          >
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              @click="showCancelModal = false"
            >
              Quay lại
            </button>
            <button
              type="button"
              class="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold uppercase text-white shadow-sm transition cursor-pointer"
              @click="submitCancel"
            >
              Xác nhận hủy đơn
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Cổng Soát Vé Check-in QR, Khóa lịch khách vãng lai, Cấu hình Sân con & Xuất Hóa Đơn PDF dành cho Chủ sân -->
    <OwnerQrCheckinModal v-model="showQrCheckinModal" @checked-in="fetchBookings" />
    <BookingTicketModal v-model="showOwnerInvoiceModal" :booking-id="activeOwnerInvoiceBookingId" />
    <OwnerCourtPricingModal
      v-model="showCourtPricingModal"
      :venue-id="selectedVenueId"
      :court="activeEditingCourt"
      @saved="fetchCourts"
    />
    <OwnerWalkInModal
      v-model="showWalkInModal"
      :venue="selectedVenue"
      :courts="courts"
      @created="refreshVenueData"
    />
  </div>
</template>
