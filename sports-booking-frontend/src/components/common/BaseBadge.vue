<template>
  <span
    :class="[
      'inline-flex items-center font-medium rounded-full',
      sizeClasses[size] || sizeClasses.sm,
      variantClasses[variant] || variantClasses.default
    ]"
  >
    <slot />
  </span>
</template>

<script setup>
defineProps({
  variant: { type: String, default: 'default' },
  size: { type: String, default: 'sm' },
})

const sizeClasses = {
  sm: 'px-2.5 py-0.5 text-xs',
  md: 'px-3 py-1 text-sm',
}

const variantClasses = {
  default: 'bg-slate-100 text-slate-800',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-rose-100 text-rose-800',
  info: 'bg-blue-100 text-blue-800',
}
</script>
