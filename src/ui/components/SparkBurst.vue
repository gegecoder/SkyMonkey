<template>
  <span class="sk-spark" :class="{ corner }" aria-hidden="true">
    <i v-for="n in 10" :key="n" :style="{ '--angle': `${n * 36}deg`, '--delay': `${(n % 3) * 18}ms` }" />
    <b class="core" />
  </span>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'

withDefaults(defineProps<{ corner?: boolean }>(), { corner: false })

const emit = defineEmits<{ done: [] }>()

onMounted(() => {
  window.setTimeout(() => emit('done'), 380)
})
</script>

<style scoped>
.sk-spark {
  position: absolute;
  right: 44px;
  top: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 30;
}

.sk-spark.corner {
  position: fixed;
  left: 24px;
  bottom: 24px;
  right: auto;
  top: auto;
}

.sk-spark i {
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--sk-accent);
  box-shadow: 0 0 8px var(--sk-brand);
  animation: sk-spark-out 360ms var(--sk-ease-out) var(--delay) forwards;
}

.sk-spark .core {
  position: absolute;
  left: -6px;
  top: -6px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--sk-accent) 0%, rgba(255, 107, 44, 0.5) 50%, rgba(255, 107, 44, 0) 72%);
  animation: sk-spark-core 360ms var(--sk-ease-out) forwards;
}

@keyframes sk-spark-out {
  0% {
    opacity: 1;
    transform: rotate(var(--angle)) translateX(2px) scale(1);
  }
  70% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: rotate(var(--angle)) translateX(26px) scale(0.4);
  }
}

@keyframes sk-spark-core {
  0% {
    opacity: 1;
    transform: scale(0.6);
  }
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}
</style>
