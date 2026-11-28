<template>
  <div class="min-h-screen flex flex-col bg-slate-50 text-slate-800 antialiased font-sans">
    <slot name="header">
      <Navbar />
    </slot>
    <main class="flex-1 w-full">
      <slot />
    </main>
    <FloatingChatButton />
  </div>
</template>

<script setup>
import Navbar from '../components/Navbar.vue'
import FloatingChatButton from '../components/FloatingChatButton.vue'
</script>
