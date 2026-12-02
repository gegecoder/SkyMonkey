<template>
  <button
    type="button"
    class="sk-switch"
    :class="{ on: modelValue }"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    @click="$emit('change', !modelValue)"
  >
    <span class="knob" />
  </button>
</template>

<script setup lang="ts">
defineProps<{
  modelValue: boolean
  disabled?: boolean
  label?: string
}>()

defineEmits<{ change: [value: boolean] }>()
</script>

<style scoped>
.sk-switch {
  position: relative;
  width: 36px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--sk-border-strong);
  border-radius: 999px;
  background: var(--sk-surface-3);
  transition:
    background 0.18s var(--sk-ease-standard),
    border-color 0.18s var(--sk-ease-standard);
  flex: none;
}

.sk-switch .knob {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--sk-text-2);
  transition:
    transform 0.18s var(--sk-ease-standard),
    background 0.18s var(--sk-ease-standard);
}

.sk-switch.on {
  background: var(--sk-brand);
  border-color: var(--sk-brand);
}

.sk-switch.on .knob {
  background: #fff7f1;
  transform: translateX(16px);
}

.sk-switch:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
