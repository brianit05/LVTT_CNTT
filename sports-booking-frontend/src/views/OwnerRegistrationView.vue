<script setup>
import { onMounted, reactive, ref, computed } from "vue";
import { RouterLink, useRouter } from "vue-router";
import api from "../services/api";
import { useAuthStore } from "../stores/auth";
import { useToastStore } from "../stores/toast";

const auth = useAuthStore();
const toastStore = useToastStore();
const router = useRouter();
const loading = ref(true);
const submittingOwner = ref(false);
const submittingVenue = ref(false);
const isOwnerFromApi = ref(false);
const myRequests = ref([]);

// Chỉ tài khoản có vai trò 'owner' mới được phép đăng ký cơ sở sân mới
const isOwner = computed(
  () => auth.user?.role === "owner" || isOwnerFromApi.value,
);
const isAdminAccount = computed(() => auth.user?.role === "admin");

const pendingBecomeOwnerRequest = computed(() =>
  myRequests.value.find(
    (r) => r.type === "become_owner" && r.status === "pending",
  ) || null,
);

const latestRejectedBecomeOwnerRequest = computed(() =>
  myRequests.value.find(
    (r) => r.type === "become_owner" && r.status === "rejected",
  ) || null,
);

// Modal State
const showVenueModal = ref(false);

function openVenueModal() {
  if (!isOwner.value) {
    toastStore.show(
      isAdminAccount.value
        ? "Tài khoản Quản trị viên chỉ dùng để xét duyệt hồ sơ, không trực tiếp đăng ký cơ sở sân."
        : "Bạn phải hoàn thành Bước 01 (được duyệt trở thành Chủ sân) trước khi đăng ký cơ sở sân mới!",
      "warning",
      5000,
    );
    document.getElementById("register-section")?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  showVenueModal.value = true;
}

const venueImagesFiles = ref([]);
const licenseFile = ref(null);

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

const requestForm = reactive({
  title: "Đăng ký làm chủ sân đối tác",
  description: "",
});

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

async function fetchMyOwnerRequests() {
  try {
    const { data } = await api.get("/owner-requests/mine");
    myRequests.value = data?.data?.requests || [];
  } catch {
    myRequests.value = [];
  }
}

async function checkOwnerStatus() {
  loading.value = true;
  try {
    const [user] = await Promise.all([
      auth.refreshUser(),
      fetchMyOwnerRequests(),
    ]);
    isOwnerFromApi.value = user?.role === "owner";
  } catch (err) {
    console.error(err);
  } finally {
    loading.value = false;
  }
}

async function submitOwnerRequest() {
  if (isOwner.value || isAdminAccount.value) {
    toastStore.show("Tài khoản của bạn không cần gửi lại yêu cầu làm Chủ sân.", "warning", 4000);
    return;
  }
  submittingOwner.value = true;
  try {
    await api.post("/owner-requests", {
      type: "become_owner",
      title: requestForm.title || "Đăng ký làm chủ sân đối tác",
      description: requestForm.description,
    });
    await fetchMyOwnerRequests();
    window.scrollTo({ top: 0, behavior: "smooth" });
    toastStore.show(
      "Yêu cầu làm chủ sân đã được gửi thành công! Ban quản trị PlayNEX sẽ xét duyệt trong vòng 24h.",
      "success",
      6000,
    );
    requestForm.description = "";
  } catch (err) {
    const errMsg =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      "Không thể gửi yêu cầu.";
    window.scrollTo({ top: 0, behavior: "smooth" });
    toastStore.show(errMsg, "error", 5000);
  } finally {
    submittingOwner.value = false;
  }
}

async function submitVenueRequest() {
  if (!isOwner.value) {
    showVenueModal.value = false;
    toastStore.show(
      "Chỉ tài khoản đã được duyệt làm Chủ sân mới được phép đăng ký cơ sở sân mới!",
      "error",
      5000,
    );
    return;
  }

  submittingVenue.value = true;
  try {
    if (!licenseFile.value) {
      toastStore.show(
        "Vui lòng chọn file giấy phép kinh doanh sân.",
        "error",
        5000,
      );
      submittingVenue.value = false;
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
    const quickUpdates = venueForm.quick_updates_text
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
      sports: venueForm.sports ? [venueForm.sports] : ["Cầu lông"],
    });

    showVenueModal.value = false;
    toastStore.show(
      "Đăng ký cơ sở sân thành công! Hồ sơ đang chờ Ban quản trị PlayNEX xét duyệt.",
      "success",
      6000,
    );

    await router.push({ name: "owner-dashboard" });
  } catch (err) {
    const errMsg =
      err.response?.data?.errors?.[0]?.msg ||
      err.response?.data?.message ||
      "Không thể gửi yêu cầu đăng ký sân.";
    toastStore.show(errMsg, "error", 5000);
  } finally {
    submittingVenue.value = false;
  }
}

onMounted(checkOwnerStatus);
</script>

<template>
  <div
    class="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#BEEA4E] selection:text-slate-950 pb-20"
  >
    <!-- Hero Header Banner (Light + Soft Neon Glow) -->
    <header
      class="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F3FCE0] via-white to-slate-50 pt-10 pb-12 px-4 sm:px-6 lg:px-8"
    >
      <div
        class="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-[#BEEA4E]/25 blur-3xl"
      ></div>
      <div
        class="pointer-events-none absolute -right-40 top-0 h-96 w-96 rounded-full bg-cyan-200/30 blur-3xl"
      ></div>

      <div class="mx-auto max-w-7xl relative">
        <!-- Status & Navigation Top Bar -->
        <div class="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div
            class="inline-flex items-center gap-2 rounded-full border border-slate-900/15 bg-[#BEEA4E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-sm"
          >
            <font-awesome-icon
              icon="fa-solid fa-handshake-angle"
              class="text-xs"
            />
            <span>Đối tác chiến lược PlayNEX</span>
          </div>

          <div class="flex items-center gap-2.5">
            <span
              v-if="isOwner"
              class="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-xs font-extrabold text-emerald-800"
            >
              <font-awesome-icon
                icon="fa-solid fa-circle-check"
                class="text-[11px]"
              />
              <span>Đã là Chủ sân PlayNEX</span>
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 border border-slate-300 px-3 py-1 text-xs font-bold text-slate-700"
            >
              <font-awesome-icon icon="fa-solid fa-user" class="text-[11px]" />
              <span>Tài khoản người chơi</span>
            </span>

            <RouterLink
              v-if="isOwner"
              to="/dashboard"
              class="inline-flex items-center gap-2 rounded-xl bg-slate-950 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-[#BEEA4E] shadow-sm transition"
            >
              <font-awesome-icon icon="fa-solid fa-house" />
              <span>Vào Bảng quản lý sân</span>
            </RouterLink>
          </div>
        </div>

        <!-- Main Title & Description -->
        <div class="max-w-3xl">
          <div class="space-y-4 max-w-3xl mt-2 text-left">
            <h1
              class="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-black leading-tight drop-shadow-md"
            >
              Hợp tác phát triển và<br />
              <span
                class="inline-block bg-[#BEEA4E] px-3.5 py-1 text-slate-950 rounded-2xl transform -rotate-1 shadow-lg shadow-[#BEEA4E]/20 mt-1"
              >
                Khai thác sân thể thao.
              </span>
            </h1>

            <p
              class="max-w-2xl text-sm sm:text-base text-black font-medium leading-relaxed drop-shadow"
            >
              Đưa cơ sở sân của bạn tiếp cận hàng chục ngàn người chơi thể thao
              sôi động, tối ưu công suất lấp đầy slot và tự động hóa quy trình
              quản lý lịch đặt sân thông minh 24/7.
            </p>
          </div>
          <!-- Quick Action Buttons in Hero -->
          <div class="mt-6 flex flex-wrap items-center gap-3">
            <button
              v-if="isOwner"
              type="button"
              class="inline-flex items-center gap-2.5 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              @click="openVenueModal"
            >
              <font-awesome-icon
                icon="fa-solid fa-file-circle-plus"
                class="text-sm"
              />
              <span>Đăng ký cơ sở sân mới</span>
            </button>

            <a
              v-else
              href="#register-section"
              class="inline-flex items-center gap-2.5 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-3 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
            >
              <font-awesome-icon
                icon="fa-solid fa-user-check"
                class="text-sm"
              />
              <span>{{ pendingBecomeOwnerRequest ? "Xem trạng thái hồ sơ Chủ sân" : "Đăng ký làm Chủ sân ngay" }}</span>
            </a>

            <a
              href="#register-section"
              class="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-3 text-xs sm:text-sm font-bold text-slate-700 shadow-sm transition"
            >
              <font-awesome-icon
                icon="fa-solid fa-arrow-down"
                class="text-xs text-slate-500"
              />
              <span>Xem hồ sơ đối tác</span>
            </a>
          </div>
        </div>
      </div>
    </header>

    <!-- Main Content Container -->
    <main class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 space-y-12">
      <!-- ========================================================= -->
      <!-- SECTION 1: LỢI ÍCH KHI TRỞ THÀNH CHỦ SÂN (ĐỐI TÁC PLAYNEX) -->
      <!-- ========================================================= -->
      <section class="space-y-6">
        <div class="text-center max-w-2xl mx-auto">
          <span
            class="text-xs font-extrabold uppercase tracking-widest text-[#76933d] block mb-1"
            >Đặc quyền đối tác</span
          >
          <h2
            class="font-display text-2xl sm:text-3xl font-extrabold uppercase text-slate-900"
          >
            Tại sao nên hợp tác cùng PlayNEX?
          </h2>
          <p class="mt-2 text-xs sm:text-sm text-slate-600 font-medium">
            Chúng tôi cung cấp giải pháp công nghệ toàn diện giúp bạn tối ưu
            doanh thu và vận hành sân bãi chuyên nghiệp.
          </p>
        </div>

        <!-- 6 Bento Value Propositions Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <!-- Benefit 1 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon
                  icon="fa-solid fa-arrow-trend-up"
                  class="text-lg"
                />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Tăng trưởng doanh thu 35% - 50%
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Tối đa hóa công suất lấp đầy sân bằng cách đón khách đặt vào các
                khung giờ thấp điểm (giờ hành chính) và giờ cao điểm qua mạng
                lưới đặt sân trực tuyến 24/7.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon icon="fa-solid fa-bolt" class="text-[10px]" />
              <span>Tăng hiệu suất khai thác slot</span>
            </div>
          </div>

          <!-- Benefit 2 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon icon="fa-solid fa-users" class="text-lg" />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Tiếp cận 50.000+ người chơi
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Cơ sở của bạn xuất hiện ngay trên trang tìm sân, trang chủ và
                bản đồ khu vực, tiếp cận trực tiếp tệp khách hàng yêu thích Cầu
                lông, Bóng đá, Pickleball, Tennis.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon
                icon="fa-solid fa-magnifying-glass-location"
                class="text-[10px]"
              />
              <span>Quảng bá thương hiệu miễn phí</span>
            </div>
          </div>

          <!-- Benefit 3 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon
                  icon="fa-solid fa-table-columns"
                  class="text-lg"
                />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Phần mềm quản lý sân thông minh
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Bảng điều khiển trực quan giúp theo dõi lịch đặt theo thời gian
                thực, có chấm đỏ thông báo đơn mới, duyệt và hủy đơn linh hoạt
                chỉ với 1 cú click.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon icon="fa-solid fa-bell" class="text-[10px]" />
              <span>Chấm đỏ cảnh báo đơn chờ duyệt</span>
            </div>
          </div>

          <!-- Benefit 4 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon icon="fa-solid fa-ticket-simple"
                  class="text-lg"
                />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Chủ động tạo ưu đãi & voucher
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Chủ sân có thể tự thiết lập các bản tin cập nhật nhanh, voucher
                giảm giá giờ vàng, thu hút khách quen đặt lịch cố định theo tuần
                hoặc tháng.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon
                icon="fa-solid fa-ticket"
                class="text-[10px]"
              />
              <span>Marketing tương tác trực tiếp</span>
            </div>
          </div>

          <!-- Benefit 5 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon
                  icon="fa-solid fa-shield-halved"
                  class="text-lg"
                />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Chống trùng lịch &amp; Minh bạch 100%
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Hệ thống tự động khóa slot khi có khách đặt thành công, loại bỏ
                hoàn toàn tình trạng nhầm lẫn lịch ghi sổ, sai sót giờ chơi hoặc
                trùng sân.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon icon="fa-solid fa-lock" class="text-[10px]" />
              <span>Khóa slot chính xác từng phút</span>
            </div>
          </div>

          <!-- Benefit 6 -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 shadow-sm hover:border-[#BEEA4E] hover:shadow-xl transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3FCE0] text-slate-900 border border-slate-900/10 mb-4"
              >
                <font-awesome-icon icon="fa-solid fa-headset" class="text-lg" />
              </div>
              <h3
                class="font-display text-base font-extrabold uppercase text-slate-900"
              >
                Xét duyệt &amp; Hỗ trợ kỹ thuật 24/7
              </h3>
              <p
                class="mt-2 text-xs text-slate-600 font-medium leading-relaxed"
              >
                Đội ngũ PlayNEX đồng hành cùng đối tác trong toàn bộ quá trình:
                Thẩm định hồ sơ trong 24 giờ, hỗ trợ tải ảnh và hướng dẫn cấu
                hình sân bãi chi tiết.
              </p>
            </div>
            <div
              class="mt-4 pt-3 border-t border-slate-100 text-[11px] font-bold text-[#76933d] flex items-center gap-1.5"
            >
              <font-awesome-icon icon="fa-solid fa-clock" class="text-[10px]" />
              <span>Thẩm định trong 24 giờ</span>
            </div>
          </div>
        </div>
      </section>

      <!-- ========================================================= -->
      <!-- SECTION 2: 2 ACTION CARDS (ĐĂNG KÝ CHỦ SÂN + ĐĂNG KÝ SÂN) -->
      <!-- ========================================================= -->
      <section id="register-section" class="pt-6 border-t border-slate-200">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <!-- Card 1: Đăng ký làm chủ sân (become_owner request) -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80 relative overflow-hidden flex flex-col justify-between h-full"
          >
            <div class="absolute inset-x-0 top-0 h-2 bg-slate-950"></div>

            <div>
              <div class="flex items-center justify-between mb-4">
                <span
                  class="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-[#BEEA4E] text-xs font-black"
                >
                  01
                </span>
                <span
                  class="text-xs font-extrabold uppercase text-slate-500 tracking-wider"
                  >Bước đầu tiên</span
                >
              </div>

              <h2
                class="font-display text-xl font-extrabold uppercase text-slate-900"
              >
                Đăng ký trở thành Chủ sân
              </h2>
              <p
                class="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed"
              >
                Dành cho cá nhân hoặc đơn vị muốn nâng cấp tài khoản người chơi
                thành tài khoản Chủ sân đối tác trên hệ thống PlayNEX.
              </p>

              <!-- State when already Owner -->
              <div
                v-if="isOwner"
                class="mt-6 rounded-2xl bg-[#F3FCE0] border border-slate-900/10 p-5 text-slate-900 space-y-3"
              >
                <div
                  class="flex items-center gap-2.5 font-extrabold text-xs uppercase tracking-wider text-[#76933d]"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-circle-check"
                    class="text-sm"
                  />
                  <span>Bạn đã là Chủ sân đối tác chính thức</span>
                </div>
                <p class="text-xs text-slate-700 font-medium">
                  Tài khoản của bạn đã được Admin cấp quyền quản lý cơ sở sân
                  bãi. Bạn có thể bấm nút bên dưới để vào trang quản trị hoặc
                  đăng ký thêm cơ sở mới.
                </p>
                <div class="pt-2 flex flex-wrap gap-2">
                  <RouterLink
                    to="/dashboard"
                    class="rounded-xl bg-slate-950 text-[#BEEA4E] px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-slate-800 transition"
                  >
                    Vào Bảng quản lý sân
                  </RouterLink>
                  <button
                    type="button"
                    class="rounded-xl bg-[#BEEA4E] text-slate-950 px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-[#b0df3c] border border-slate-900/10 transition cursor-pointer"
                    @click="openVenueModal"
                  >
                    + Đăng ký cơ sở sân mới
                  </button>
                </div>
              </div>

              <!-- State when Admin visits this page -->
              <div
                v-else-if="isAdminAccount"
                class="mt-6 rounded-2xl bg-slate-100 border border-slate-200 p-5 text-slate-800 space-y-2.5"
              >
                <p class="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Tài khoản Quản trị viên Hệ thống
                </p>
                <p class="text-xs text-slate-600 font-medium">
                  Bạn đang đăng nhập với quyền Quản trị viên. Vui lòng truy cập trang Quản trị để xét duyệt hồ sơ đăng ký Chủ sân và Cơ sở sân của đối tác.
                </p>
                <RouterLink
                  to="/admin/requests"
                  class="inline-flex items-center gap-2 rounded-xl bg-slate-950 text-[#BEEA4E] px-4 py-2 text-xs font-extrabold uppercase tracking-wider hover:bg-slate-800 transition"
                >
                  <span>Đi tới trang Duyệt hồ sơ</span>
                </RouterLink>
              </div>

              <!-- State when Player has a PENDING become_owner request -->
              <div
                v-else-if="pendingBecomeOwnerRequest"
                class="mt-6 rounded-2xl bg-amber-50 border border-amber-200 p-5 text-slate-900 space-y-3"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 font-extrabold text-xs uppercase tracking-wider text-amber-800">
                    <font-awesome-icon icon="fa-solid fa-clock" class="text-sm" />
                    <span>Hồ sơ Chủ sân đang chờ xét duyệt</span>
                  </div>
                  <span class="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-950">
                    Pending
                  </span>
                </div>
                <p class="text-xs text-slate-700 font-medium leading-relaxed">
                  Bạn đã gửi yêu cầu <strong>"{{ pendingBecomeOwnerRequest.title || 'Đăng ký làm chủ sân đối tác' }}"</strong>.
                  Ngay sau khi Ban quản trị PlayNEX phê duyệt, Bước 02 (Đăng ký cơ sở sân mới) sẽ tự động mở khóa!
                </p>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 bg-white hover:bg-amber-100/60 px-3.5 py-2 text-xs font-bold text-amber-900 transition cursor-pointer"
                  :disabled="loading"
                  @click="checkOwnerStatus"
                >
                  <font-awesome-icon icon="fa-solid fa-rotate-right" class="text-[11px]" :class="{ 'animate-spin': loading }" />
                  <span>Làm mới trạng thái duyệt</span>
                </button>
              </div>

              <!-- Form for Regular Player -->
              <form
                v-else
                class="mt-6 space-y-4"
                @submit.prevent="submitOwnerRequest"
              >
                <div
                  v-if="latestRejectedBecomeOwnerRequest"
                  class="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 space-y-1"
                >
                  <strong class="block font-extrabold uppercase tracking-wider text-[11px]">
                    Hồ sơ trước đó chưa được duyệt
                  </strong>
                  <p class="font-medium whitespace-pre-line">
                    {{ latestRejectedBecomeOwnerRequest.description }}
                  </p>
                  <p class="text-[11px] text-rose-600 font-semibold">
                    Bạn có thể bổ sung đầy đủ thông tin liên hệ / kinh nghiệm quản lý và gửi lại hồ sơ bên dưới.
                  </p>
                </div>

                <div>
                  <label
                    class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                    >Tiêu đề yêu cầu</label
                  >
                  <input
                    v-model="requestForm.title"
                    required
                    placeholder="Ví dụ: Đăng ký làm chủ sân đối tác PlayNEX"
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  />
                </div>

                <div>
                  <label
                    class="block text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-1"
                    >Thông tin giới thiệu &amp; Kinh nghiệm quản lý</label
                  >
                  <textarea
                    v-model="requestForm.description"
                    required
                    rows="4"
                    placeholder="Cho biết tên đơn vị, số điện thoại liên hệ/Zalo, vị trí và loại hình sân bạn đang kinh doanh..."
                    class="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-900 focus:border-[#96c421] focus:bg-white focus:outline-none transition"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  class="w-full rounded-xl bg-slate-950 hover:bg-slate-800 py-3 text-xs font-extrabold uppercase tracking-wider text-[#BEEA4E] shadow-sm transition cursor-pointer"
                  :disabled="submittingOwner"
                >
                  {{
                    submittingOwner
                      ? "Đang gửi yêu cầu..."
                      : "Gửi yêu cầu trở thành Chủ sân"
                  }}
                </button>
              </form>
            </div>
          </div>

          <!-- Card 2: Đăng ký Cơ sở sân mới (Chỉ mở khóa khi đã là Chủ sân) -->
          <div
            class="rounded-3xl border-2 border-slate-900/10 bg-white p-6 sm:p-8 shadow-xl shadow-slate-200/80 relative overflow-hidden flex flex-col justify-between h-full"
          >
            <div class="absolute inset-x-0 top-0 h-2" :class="isOwner ? 'bg-[#BEEA4E]' : 'bg-slate-300'"></div>

            <div>
              <div class="flex items-center justify-between mb-4">
                <span
                  class="inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-black border border-slate-900/10"
                  :class="isOwner ? 'bg-[#BEEA4E] text-slate-950' : 'bg-slate-200 text-slate-600'"
                >
                  02
                </span>
                <span
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                  :class="isOwner ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'"
                >
                  <font-awesome-icon :icon="isOwner ? 'fa-solid fa-circle-check' : 'fa-solid fa-lock'" class="text-[9px]" />
                  <span>{{ isOwner ? "Đã mở khóa" : "Yêu cầu quyền Chủ sân" }}</span>
                </span>
              </div>

              <h2
                class="font-display text-xl font-extrabold uppercase text-slate-900"
              >
                Đăng ký Cơ sở sân mới
              </h2>
              <p
                class="mt-2 text-xs sm:text-sm text-slate-600 font-medium leading-relaxed"
              >
                Đăng tải thông tin cơ sở thể thao, tải lên giấy phép kinh doanh
                và hình ảnh thực tế để đưa sân lên sàn PlayNEX.
              </p>

              <!-- Process overview -->
              <div
                class="mt-6 space-y-3.5 bg-slate-50 p-5 rounded-2xl border border-slate-200"
              >
                <div class="flex items-start gap-3 text-xs">
                  <div
                    class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0"
                  >
                    1
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block"
                      >Khai báo hồ sơ sân
                    </strong>
                    <span class="text-slate-500"
                      >Điền tên sân, địa chỉ, chọn môn thể thao, đơn giá thuê và
                      các tiện ích.</span
                    >
                  </div>
                </div>

                <div class="flex items-start gap-3 text-xs">
                  <div
                    class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0"
                  >
                    2
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block"
                      >Tải ảnh &amp; Giấy phép kinh doanh</strong
                    >
                    <span class="text-slate-500"
                      >Tải lên tài liệu chứng minh và hình ảnh thực tế để đảm
                      bảo uy tín.</span
                    >
                  </div>
                </div>

                <div class="flex items-start gap-3 text-xs">
                  <div
                    class="h-6 w-6 rounded-lg bg-[#BEEA4E] text-slate-950 flex items-center justify-center font-bold text-[11px] shrink-0"
                  >
                    3
                  </div>
                  <div class="min-w-0">
                    <strong class="text-slate-900 block"
                      >Xét duyệt trong 24 giờ</strong
                    >
                    <span class="text-slate-500"
                      >Ban quản trị thẩm định nhanh và kích hoạt sân nhận lịch
                      đặt tức thì.</span
                    >
                  </div>
                </div>
              </div>

              <!-- Action Button or Locked Requirement Notice -->
              <div class="mt-6">
                <button
                  v-if="isOwner"
                  type="button"
                  class="w-full flex items-center justify-center gap-2 rounded-2xl bg-[#BEEA4E] hover:bg-[#b0df3c] py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
                  @click="openVenueModal"
                >
                  <font-awesome-icon
                    icon="fa-solid fa-file-circle-plus"
                    class="text-sm"
                  />
                  <span>Mở Form Đăng ký Sân mới</span>
                </button>

                <div
                  v-else
                  class="rounded-2xl border border-slate-200 bg-slate-100 p-4 text-center space-y-2"
                >
                  <p class="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center justify-center gap-1.5">
                    <font-awesome-icon icon="fa-solid fa-lock" class="text-slate-500 text-xs" />
                    <span>Chỉ Chủ sân đã được duyệt mới được đăng ký sân mới</span>
                  </p>
                  <p class="text-[11px] text-slate-500 font-medium">
                    Vui lòng gửi yêu cầu tại <strong>Bước 01</strong> và chờ Quản trị viên phê duyệt tài khoản Chủ sân trước khi thêm cơ sở sân.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- ========================================================= -->
    <!-- POPUP MODAL: ĐĂNG KÝ CƠ SỞ SÂN MỚI (Teleport to body)      -->
    <!-- ========================================================= -->
    <Teleport to="body">
      <div
        v-if="showVenueModal"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-6"
        @click.self="showVenueModal = false"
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
              @click="showVenueModal = false"
            >
              <font-awesome-icon icon="fa-solid fa-xmark" />
            </button>
          </div>

          <!-- Modal Scrollable Body Form -->
          <form
            class="overflow-y-auto flex-1 p-6 sm:p-8 space-y-5"
            @submit.prevent="submitVenueRequest"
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
              @click="showVenueModal = false"
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              class="rounded-xl bg-[#BEEA4E] hover:bg-[#b0df3c] px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 shadow-md border border-slate-900/10 transition cursor-pointer"
              :disabled="submittingVenue"
              @click="submitVenueRequest"
            >
              {{
                submittingVenue ? "Đang gửi hồ sơ..." : "Gửi hồ sơ đăng ký sân"
              }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
