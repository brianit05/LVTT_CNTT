<script setup>
import playnexLogo from '../../../assets/logo.png'

defineProps({
  navSections: {
    type: Array,
    required: true,
  },
  activeSection: {
    type: String,
    required: true,
  },
})

defineEmits(['update:activeSection'])
</script>

<template>
  <aside class="admin-sidebar">
    <div class="brand-wrap">
      <div class="brand-badge">
        <img
          :src="playnexLogo"
          alt="PlayNEX Logo"
          class="playnex-logo-image"
        />
      </div>
      <div class="brand-text">
        <span class="brand-name">PlayNEX</span>
        <small class="brand-sub">Hệ thống Quản trị</small>
      </div>
    </div>

    <nav class="sidebar-menu">
      <button
        v-for="item in navSections"
        :key="item.id"
        type="button"
        class="sidebar-item"
        :class="{ active: activeSection === item.id }"
        @click="$emit('update:activeSection', item.id)"
      >
        <span class="menu-icon">
          <font-awesome-icon :icon="item.faIcon" />
        </span>
        <span class="menu-label">{{ item.label }}</span>
        <span v-if="item.badgeCount" class="sidebar-badge">{{ item.badgeCount }}</span>
      </button>
    </nav>
  </aside>
</template>
