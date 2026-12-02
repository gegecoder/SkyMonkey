<template>
  <aside class="meta" :aria-label="t('editor.metadata')">
    <h3>{{ t('editor.metadata') }}</h3>

    <label class="row">
      <span>@name（{{ t('install.name') }}）</span>
      <input :value="meta.name" class="sk-input" type="text" @change="emitText('name', $event)" />
    </label>

    <label class="row">
      <span>@version（{{ t('install.version') }}）</span>
      <input :value="meta.version" class="sk-input" type="text" @change="emitText('version', $event)" />
    </label>

    <label class="row">
      <span>@author（{{ t('detail.author') }}）</span>
      <input :value="meta.author ?? ''" class="sk-input" type="text" @change="emitText('author', $event)" />
    </label>

    <label class="row">
      <span>@description（{{ t('install.description') }}）</span>
      <input :value="meta.description ?? ''" class="sk-input" type="text" @change="emitText('description', $event)" />
    </label>

    <label class="row">
      <span>@run-at（{{ t('detail.runAt') }}）</span>
      <select :value="meta.runAt" class="sk-select" @change="emitRunAt">
        <option value="document-start">{{ t('editor.runAtStart') }}</option>
        <option value="document-body">{{ t('editor.runAtBody') }}</option>
        <option value="document-end">{{ t('editor.runAtEnd') }}</option>
        <option value="document-idle">{{ t('editor.runAtIdle') }}</option>
      </select>
    </label>

    <div class="row column">
      <div class="row-head">
        <span>@match（{{ t('detail.matches') }}）</span>
        <button
          ref="helpTrigger"
          class="help"
          type="button"
          :aria-label="t('meta.matchHelpTitle')"
          :aria-expanded="helpOpen"
          @mouseenter="openHelp"
          @mouseleave="scheduleClose"
          @focus="openHelp"
          @blur="scheduleClose"
          @click.stop="openHelp"
        >
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
            <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.3" />
            <path d="M8 7.2v4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            <circle cx="8" cy="4.9" r="0.85" fill="currentColor" />
          </svg>
        </button>
      </div>
      <textarea :value="meta.matches.join('\n')" class="sk-input area" rows="3" @change="emitList('matches', $event)" />
    </div>

    <Teleport to="body">
      <div
        v-if="helpOpen"
        class="match-help"
        role="tooltip"
        :style="helpStyle"
        @mouseenter="cancelClose"
        @mouseleave="scheduleClose"
      >
        <div class="match-help-head">
          <strong>{{ t('meta.matchHelpTitle') }}</strong>
          <span>{{ t('meta.matchHelpHint') }}</span>
        </div>
        <div class="match-help-list">
          <div v-for="item in MATCH_EXAMPLES" :key="item.pattern" class="match-help-item">
            <div class="match-help-text">
              <code>{{ item.pattern }}</code>
              <span>{{ t(item.desc) }}</span>
            </div>
            <button
              class="match-copy"
              type="button"
              :title="copied === item.pattern ? t('meta.copied') : t('meta.copy')"
              :aria-label="t('meta.copy')"
              @click="copy(item.pattern)"
            >
              <svg v-if="copied === item.pattern" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                <path d="M3.4 8.4l3 3 6.2-6.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              <svg v-else viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                <rect x="5.5" y="5.5" width="8" height="8" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.2" />
                <path d="M10.5 3.9V3a1 1 0 0 0-1-1H3.9a1 1 0 0 0-1 1v5.6a1 1 0 0 0 1 1h.9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <label class="row column">
      <span>@grant（{{ t('meta.grant') }}）</span>
      <textarea :value="meta.grants.join('\n')" class="sk-input area" rows="3" @change="emitList('grants', $event)" />
    </label>

    <label class="row column">
      <span>@connect（{{ t('meta.connect') }}）</span>
      <textarea :value="meta.connects.join('\n')" class="sk-input area" rows="2" @change="emitList('connects', $event)" />
    </label>

    <label class="row column">
      <span>@tag（{{ t('scripts.colTags') }}）</span>
      <input :value="meta.tags.join(', ')" class="sk-input" type="text" @change="emitTags" />
    </label>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from '../lib/i18n'
import type { ScriptMeta } from '@/shared/types'

defineProps<{ meta: ScriptMeta }>()
const emit = defineEmits<{ patch: [patch: Record<string, unknown>] }>()

const { t } = useI18n()

interface MatchExample {
  pattern: string
  desc: string
}

/** @match 常见写法示例（desc 为 i18n 键） */
const MATCH_EXAMPLES: MatchExample[] = [
  { pattern: '*://*/*', desc: 'meta.matchAll' },
  { pattern: 'https://example.com/*', desc: 'meta.matchSite' },
  { pattern: 'https://*.example.com/*', desc: 'meta.matchSub' },
  { pattern: 'https://example.com/path/*', desc: 'meta.matchPath' },
  { pattern: '*://example.com/*', desc: 'meta.matchBoth' },
]

const helpOpen = ref(false)
const helpTrigger = ref<HTMLButtonElement | null>(null)
const copied = ref('')
let closeTimer: ReturnType<typeof setTimeout> | null = null
let copyTimer: ReturnType<typeof setTimeout> | null = null

/** 浮层贴在图标下方，右对齐但不越出视口 */
const helpStyle = computed(() => {
  const rect = helpTrigger.value?.getBoundingClientRect()
  if (!rect) return {}
  const width = 300
  const right = Math.max(8, window.innerWidth - rect.right - 4)
  return {
    top: `${Math.round(rect.bottom + 6)}px`,
    right: `${Math.round(Math.min(right, window.innerWidth - width - 8))}px`,
  }
})

function openHelp(): void {
  cancelClose()
  helpOpen.value = true
}

function cancelClose(): void {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

/** 延迟关闭，给鼠标从图标移到浮层留出时间 */
function scheduleClose(): void {
  cancelClose()
  closeTimer = setTimeout(() => {
    helpOpen.value = false
    closeTimer = null
  }, 140)
}

async function copy(pattern: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(pattern)
  } catch {
    /* 剪贴板不可用时仍给出反馈 */
  }
  copied.value = pattern
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    if (copied.value === pattern) copied.value = ''
  }, 1400)
}

onBeforeUnmount(() => {
  cancelClose()
  if (copyTimer) clearTimeout(copyTimer)
})

function emitText(key: 'name' | 'version' | 'description' | 'author', event: Event): void {
  emit('patch', { [key]: (event.target as HTMLInputElement).value })
}

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function emitList(key: 'matches' | 'grants' | 'connects', event: Event): void {
  emit('patch', { [key]: splitLines((event.target as HTMLTextAreaElement).value) })
}

function emitTags(event: Event): void {
  const tags = (event.target as HTMLInputElement).value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
  emit('patch', { tags })
}

function emitRunAt(event: Event): void {
  emit('patch', { runAt: (event.target as HTMLSelectElement).value })
}
</script>

<style scoped>
.meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 260px;
  flex: none;
  overflow-y: auto;
  padding: 12px;
  border-radius: var(--sk-radius-m);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg-2);
}

.meta h3 {
  margin: 0 0 2px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: var(--sk-text-3);
  text-transform: uppercase;
}

.row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--sk-text-2);
}

.area {
  height: auto;
  padding: 6px 8px;
  resize: vertical;
  font-family: var(--sk-font-mono);
  font-size: 12px;
  line-height: 1.5;
}

.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.help {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--sk-text-3);
  cursor: help;
  transition: color 0.15s ease, background 0.15s ease;
}

.help:hover,
.help[aria-expanded='true'] {
  color: var(--sk-accent);
  background: var(--sk-surface-2);
}

.match-help {
  position: fixed;
  z-index: 1200;
  width: 300px;
  max-height: 320px;
  overflow-y: auto;
  padding: 10px;
  border-radius: var(--sk-radius-m);
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.28);
}

.match-help-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 2px 8px;
  border-bottom: 1px solid var(--sk-border);
}

.match-help-head strong {
  font-size: 12px;
  color: var(--sk-text);
}

.match-help-head span {
  font-size: 11px;
  color: var(--sk-text-3);
}

.match-help-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 8px;
}

.match-help-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 8px;
  border-radius: 8px;
}

.match-help-item:hover {
  background: var(--sk-bg-2);
}

.match-help-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.match-help-text code {
  font-family: var(--sk-font-mono);
  font-size: 11.5px;
  color: var(--sk-text);
  overflow-wrap: anywhere;
}

.match-help-text span {
  font-size: 11px;
  color: var(--sk-text-3);
}

.match-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--sk-text-3);
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
}

.match-copy:hover {
  color: var(--sk-accent);
  background: var(--sk-surface-2);
  border-color: var(--sk-border);
}
</style>
