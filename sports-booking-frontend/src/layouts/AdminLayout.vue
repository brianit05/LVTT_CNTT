<template>
  <div class="min-h-screen flex flex-col bg-slate-100 text-slate-800 antialiased font-sans">
    <Navbar />
    <div class="flex-1 max-w-7xl mx-auto w-full px-4 py-6">
      <slot />
    </div>
  </div>
</template>

<script setup>
import Navbar from '../components/Navbar.vue'
</script>
