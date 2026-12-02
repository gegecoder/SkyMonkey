<template>
  <img
    class="brand-mark"
    :src="src"
    :width="size"
    :height="size"
    :style="{ width: `${size}px`, height: `${size}px` }"
    alt=""
    aria-hidden="true"
    draggable="false"
  />
</template>

<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 24 })

/** 直接复用构建产物中的品牌图标，避免 UI 里再维护一份手绘 SVG */
const src =
  typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function'
    ? chrome.runtime.getURL('icons/icon-normal-128.png')
    : ''
</script>

<style scoped>
.brand-mark {
  display: block;
  flex: none;
  border-radius: 22%;
  object-fit: contain;
}
</style>
