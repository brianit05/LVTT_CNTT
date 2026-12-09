<script setup>
import { useRoute } from 'vue-router'
import Navbar from '../components/Navbar.vue'
import FloatingChatButton from '../components/FloatingChatButton.vue'
import PlaynexAiChatWidget from '../components/common/PlaynexAiChatWidget.vue'

const route = useRoute()
</script>

<template>
  <div class="flex min-h-screen flex-col bg-pitch text-slate-100">
    <Navbar />
    <main class="flex-1">
      <slot />
    </main>
    <FloatingChatButton v-if="route.name !== 'messages'" />
    <PlaynexAiChatWidget />
    <footer
      v-if="route.name !== 'messages'"
      class="bg-[#071a1d] px-5 py-14 text-white sm:px-8 lg:px-10"
    >
      <div class="mx-auto max-w-[1200px]">
        <div class="grid grid-cols-1 gap-10 md:grid-cols-[1.4fr_1fr_1fr] md:gap-12">
          <!-- BRAND -->
          <div>
            <RouterLink to="/" class="inline-flex items-center transition hover:opacity-90">
              <img src="../assets/logo.png" alt="PlayNEX" class="w-[250px] h-auto object-contain" />
            </RouterLink>
            <p class="mt-5 max-w-[380px] text-sm leading-7 text-white/45">
              PlayNEX giúp bạn đặt sân dễ dàng, tìm đồng đội nhanh chóng và kết nối cộng đồng thể thao theo cách tiện lợi, hiện đại hơn.
            </p>
          </div>

          <!-- QUICK LINKS -->
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.2em] text-[#c7f36b]">Truy cập nhanh</p>
            <div class="mt-5 space-y-3 text-sm">
              <RouterLink to="/" class="block text-white/60 transition duration-300 hover:text-[#c7f36b]">Trang chủ</RouterLink>
              <RouterLink to="/search" class="block text-white/60 transition duration-300 hover:text-[#c7f36b]">Tìm sân</RouterLink>
              <RouterLink to="/community" class="block text-white/60 transition duration-300 hover:text-[#c7f36b]">Cộng đồng</RouterLink>
              <RouterLink to="/owner/register" class="block text-white/60 transition duration-300 hover:text-[#c7f36b]">Trở thành đối tác</RouterLink>
            </div>
          </div>

          <!-- CONTACT -->
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.2em] text-[#c7f36b]">Liên hệ với chúng tôi</p>
            <div class="mt-5 space-y-3 text-sm">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]">
                <span class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-xs font-bold">f</span>
                Facebook
              </a>
              <a href="https://zalo.me/0792862523" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]">
                <span class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[10px] font-bold">Z</span>
                Zalo
              </a>
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="flex items-center gap-3 text-white/60 transition duration-300 hover:text-[#c7f36b]">
                <span class="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-[10px] font-bold">IG</span>
                Instagram
              </a>
              <a href="tel:0792862523" class="block pt-2 text-white/60 transition duration-300 hover:text-[#c7f36b]">☎ 079 286 2523</a>
              <a href="mailto:support@playnex.vn" class="block text-white/60 transition duration-300 hover:text-[#c7f36b]">✉ support@playnex.vn</a>
            </div>
          </div>
        </div>

        <div class="mt-12 border-t border-white/10 pt-6">
          <div class="flex flex-col justify-between gap-3 text-xs text-white/30 sm:flex-row">
            <p>© {{ new Date().getFullYear() }} PLAYNEX. All rights reserved.</p>
            <p class="text-white/40">Built with passion for sports.</p>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>
