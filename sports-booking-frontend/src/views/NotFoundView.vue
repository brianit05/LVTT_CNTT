<template>
  <div class="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-5 py-20 text-center">
    <div class="rounded-3xl border border-white/10 bg-white/5 px-8 py-12 shadow-2xl backdrop-blur-xl">
      <span class="mx-auto inline-flex items-center justify-center rounded-full bg-[#c7f36b]/15 px-4 py-1.5 text-xs font-extrabold tracking-[0.2em] text-[#c7f36b] ring-1 ring-[#c7f36b]/30">
        LỖI 404
      </span>
      <h1 class="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Không tìm thấy trang
      </h1>
      <p class="mt-3 text-sm leading-relaxed text-slate-300">
        Trang bạn đang tìm kiếm không tồn tại, đã hết hạn hoặc đã được di chuyển sang địa chỉ khác.
      </p>
      <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
        <RouterLink to="/" class="btn-primary">
          Về trang chủ
        </RouterLink>
        <RouterLink
          to="/search"
          class="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          Tìm sân thể thao
        </RouterLink>
      </div>
    </div>
  </div>
</template>
