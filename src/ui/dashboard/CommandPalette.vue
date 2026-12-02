<template>
  <div class="overlay" @click.self="$emit('close')">
    <div class="palette" role="dialog" aria-modal="true" :aria-label="t('cmd.placeholder')">
      <input
        ref="inputEl"
        v-model="query"
        class="query"
        type="text"
        :placeholder="t('cmd.placeholder')"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="runActive"
        @keydown.esc.prevent="$emit('close')"
      />

      <div class="results" role="listbox">
        <template v-if="filteredScripts.length">
          <p class="group">{{ t('cmd.scripts') }}</p>
          <button
            v-for="item in filteredScripts"
            :key="item.key"
            type="button"
            class="item"
            :class="{ active: cursor === item.index }"
            role="option"
            :aria-selected="cursor === item.index"
            @mouseenter="cursor = item.index"
            @click="choose(item)"
          >
            <span class="ic">{{ iconInitial(item.script?.name ?? '?') }}</span>
            <span class="text">
              <span class="name">{{ item.script?.name }}</span>
              <span class="meta">v{{ item.script?.version }} · {{ item.action === 'edit' ? t('common.edit') : t('cmd.open') }}</span>
            </span>
          </button>
        </template>

        <template v-if="filteredCommands.length">
          <p class="group">{{ t('cmd.commands') }}</p>
          <button
            v-for="item in filteredCommands"
            :key="item.key"
            type="button"
            class="item"
            :class="{ active: cursor === item.index }"
            role="option"
            :aria-selected="cursor === item.index"
            @mouseenter="cursor = item.index"
            @click="choose(item)"
          >
            <span class="ic cmd">⌘</span>
            <span class="text"><span class="name">{{ t(item.label || '') }}</span></span>
          </button>
        </template>

        <p v-if="filteredScripts.length === 0 && filteredCommands.length === 0" class="empty">{{ t('cmd.noResult') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from '../lib/i18n'
import { iconInitial } from '../lib/format'
import type { ScriptSummary } from '@/shared/types'

interface PaletteAction {
  type: 'script' | 'command'
  value: string
}

const props = defineProps<{ scripts: ScriptSummary[] }>()
const emit = defineEmits<{ close: []; run: [action: PaletteAction] }>()

const { t } = useI18n()
const query = ref('')
const cursor = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)

const COMMANDS: { id: string; label: string }[] = [
  { id: 'new', label: 'cmd.new' },
  { id: 'import', label: 'cmd.import' },
  { id: 'export', label: 'cmd.export' },
  { id: 'sync', label: 'cmd.sync' },
  { id: 'settings', label: 'cmd.settings' },
  { id: 'tools', label: 'cmd.tools' },
]

interface BaseItem {
  key: string
  index: number
  value: string
}

interface ScriptItem extends BaseItem {
  type: 'script'
  action: 'open' | 'edit'
  script: ScriptSummary
}

interface CommandItem extends BaseItem {
  type: 'command'
  label: string
}

type Item = ScriptItem | CommandItem

const filteredScripts = computed<ScriptItem[]>(() => {
  const keyword = query.value.trim().toLowerCase()
  const out: ScriptItem[] = []
  let index = 0
  for (const script of props.scripts.filter((s) => !s.deletedAt)) {
    const haystack = [script.name, script.description ?? '', script.author ?? '', ...script.matches, ...script.tags]
    if (keyword && !haystack.some((item) => item.toLowerCase().includes(keyword))) continue
    out.push({ key: `${script.uuid}-open`, index: index++, type: 'script', value: script.uuid, action: 'open', script })
    out.push({ key: `${script.uuid}-edit`, index: index++, type: 'script', value: script.uuid, action: 'edit', script })
    if (out.length >= 14) break
  }
  return out
})

const filteredCommands = computed<CommandItem[]>(() => {
  const keyword = query.value.trim().toLowerCase()
  const start = filteredScripts.value.length
  return COMMANDS.filter((item) => !keyword || t(item.label).toLowerCase().includes(keyword) || item.id.includes(keyword))
    .slice(0, 8)
    .map((item, offset) => ({
      key: `cmd-${item.id}`,
      index: start + offset,
      type: 'command' as const,
      value: item.id,
      label: item.label,
    }))
})

const allItems = computed<Item[]>(() => [...filteredScripts.value, ...filteredCommands.value])

function move(delta: number): void {
  if (allItems.value.length === 0) return
  cursor.value = (cursor.value + delta + allItems.value.length) % allItems.value.length
}

function choose(item: Item): void {
  if (item.type === 'script') {
    emit('run', { type: 'script', value: item.action === 'edit' ? `edit:${item.value}` : item.value })
  } else {
    emit('run', { type: 'command', value: item.value })
  }
}

function runActive(): void {
  const item = allItems.value[cursor.value]
  if (item) choose(item)
}

watch(query, () => {
  cursor.value = 0
})

onMounted(() => {
  void nextTick(() => inputEl.value?.focus())
})
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh 24px 24px;
  background: rgba(6, 4, 14, 0.6);
  backdrop-filter: blur(3px);
}

.palette {
  width: min(560px, 100%);
  border-radius: var(--sk-radius-l);
  border: 1px solid var(--sk-border-strong);
  background: var(--sk-surface);
  box-shadow: var(--sk-shadow-2);
  overflow: hidden;
}

.query {
  width: 100%;
  height: 48px;
  padding: 0 16px;
  border: none;
  border-bottom: 1px solid var(--sk-border);
  background: transparent;
  color: var(--sk-text);
  font-size: 14px;
  outline: none;
}

.results {
  max-height: 380px;
  overflow-y: auto;
  padding: 6px;
}

.group {
  margin: 8px 10px 4px;
  font-size: 11px;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: var(--sk-text-3);
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--sk-text);
  text-align: left;
}

.item.active {
  background: var(--sk-surface-3);
}

.ic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 7px;
  background: var(--sk-surface-3);
  color: var(--sk-text-2);
  font-size: 12px;
  font-weight: 600;
}

.ic.cmd {
  color: var(--sk-brand);
}

.text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.name {
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  font-size: 11px;
  color: var(--sk-text-3);
}

.empty {
  margin: 0;
  padding: 28px 0;
  text-align: center;
  font-size: 13px;
  color: var(--sk-text-2);
}
</style>
