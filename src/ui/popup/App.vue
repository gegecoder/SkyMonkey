<template>
  <div class="popup">
    <header class="head">
      <div class="brand-row">
        <div class="brand">
          <BrandMark :size="22" />
          <span class="brand-name">SkyMonkey</span>
          <span class="brand-ver">v{{ version }}</span>
        </div>
      </div>
      <div class="search-row">
        <label class="search">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" stroke-linecap="round" />
          </svg>
          <input v-model="query" type="text" :placeholder="t('popup.searchPlaceholder')" @keydown.esc="query = ''" />
        </label>
        <button class="icon-btn" type="button" :title="t('popup.newScript')" :aria-label="t('popup.newScript')" @click="createScript">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 5v14M5 12h14" stroke-linecap="round" />
          </svg>
        </button>
        <button
          class="icon-btn"
          type="button"
          :title="t('nav.scripts')"
          :aria-label="t('nav.scripts')"
          @click="openDashboard()"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <rect x="3" y="4" width="18" height="6" rx="2" />
            <rect x="3" y="14" width="18" height="6" rx="2" />
            <path d="M7 7h.01M7 17h.01" stroke-linecap="round" />
          </svg>
        </button>
        <button
          class="icon-btn"
          type="button"
          :title="t('popup.settings')"
          :aria-label="t('popup.settings')"
          @click="openDashboard({ view: 'settings' })"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="3" />
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </header>

    <div class="statusbar">
      <div class="status-left">
        <button
          class="icon-btn reload"
          type="button"
          :title="t('popup.reload')"
          :aria-label="t('popup.reload')"
          @click="reloadPage"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 12a9 9 0 1 0 3-6.7" stroke-linecap="round" />
            <path d="M3 4v5h5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <span class="statusline">
          <i class="sk-dot" :class="warn ? 'error' : store.runningCount > 0 ? 'running' : 'disabled'" />
          <span v-if="warn">{{ t('popup.kernelWarn') }}</span>
          <span v-else>
            {{ t('popup.statusLoaded', { loaded: store.scripts.length, active: store.runningCount }) }}
          </span>
        </span>
      </div>
      <div class="seg" role="tablist" aria-label="脚本筛选">
        <button
          type="button"
          role="tab"
          :aria-selected="filter === 'all'"
          :class="{ active: filter === 'all' }"
          @click="filter = 'all'"
        >
          {{ t('popup.tabAll') }}
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="filter === 'running'"
          :class="{ active: filter === 'running' }"
          @click="filter = 'running'"
        >
          {{ t('popup.tabRunning') }}
        </button>
      </div>
    </div>

    <div v-if="warn" class="banner">
      <span>{{ t('popup.kernelBanner') }}</span>
      <button type="button" class="link" @click="openExtensions">{{ t('popup.openKernel') }}</button>
    </div>

    <main class="list" aria-live="polite">
      <template v-if="store.loading">
        <div v-for="n in 3" :key="n" class="skeleton">
          <span class="sk-icon" />
          <span class="sk-lines"><b /><i /></span>
        </div>
      </template>

      <div v-else-if="store.error" class="empty">
        <BrandMark :size="48" />
        <p>{{ store.error }}</p>
        <button type="button" class="sk-btn" @click="store.load()">{{ t('common.retry') }}</button>
      </div>

      <div v-else-if="visible.length === 0" class="empty">
        <BrandMark :size="56" />
        <template v-if="discovering && !query">
          <p>{{ t('install.urlPrompt') }}</p>
          <form class="discover-form" @submit.prevent="submitDiscover">
            <input
              v-model="discoverUrl"
              class="sk-input"
              type="url"
              placeholder="https://example.com/demo.user.js"
              spellcheck="false"
            />
            <div class="discover-actions">
              <button type="submit" class="sk-btn primary" :disabled="!discoverUrl.trim()">
                {{ t('popup.discoverGo') }}
              </button>
              <button type="button" class="sk-btn ghost" @click="cancelDiscover">{{ t('common.cancel') }}</button>
            </div>
          </form>
        </template>
        <template v-else>
          <p>{{ query ? t('popup.emptyNoMatch') : filter === 'running' ? t('popup.emptyNoRunning') : t('popup.emptyNoScripts') }}</p>
          <div class="empty-actions">
            <button v-if="query" type="button" class="sk-btn" @click="query = ''">{{ t('popup.clearSearch') }}</button>
            <template v-else>
              <button type="button" class="sk-btn" @click="discover">{{ t('popup.discover') }}</button>
              <button type="button" class="sk-btn primary" @click="createScript">{{ t('popup.newScript') }}</button>
            </template>
          </div>
        </template>
      </div>

      <template v-else>
        <div
          v-for="s in visible"
          :key="s.uuid"
          class="row"
          :class="{ off: !s.enabled }"
          role="button"
          tabindex="0"
          @click="openDetail(s)"
          @keydown.enter="openDetail(s)"
          @keydown.space.prevent="onToggle(s, !s.enabled)"
        >
        <span class="sk-icon" :style="iconStyle(s.uuid)">{{ iconInitial(s.name) }}</span>
        <span class="meta">
          <span class="line1">
            <span class="name">{{ s.name }}</span>
            <span class="ver">v{{ s.version }}</span>
          </span>
          <span class="line2">
            <i class="sk-dot" :class="s.state" />
            <span>{{ stateText(s.state) }}</span>
            <span class="sep">·</span>
            <span>{{ s.runAt }}</span>
            <span v-if="s.state === 'error'" class="err">· {{ t('common.error') }}</span>
            <span class="match" :class="{ on: s.matched }">
              {{ s.matched ? t('popup.matchOn') : t('popup.matchOff') }}
            </span>
          </span>
        </span>
        <span class="actions" @click.stop>
          <ToggleSwitch :model-value="s.enabled" :label="`${t('common.enabled')} ${s.name}`" @change="onToggle(s, $event)" />
          <SparkBurst v-if="fxRow === s.uuid" @done="fxRow = null" />
        </span>
        </div>
      </template>
    </main>

    <SparkBurst v-if="cornerSpark > 0" :key="cornerSpark" corner @done="cornerSpark = 0" />

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import BrandMark from '../components/BrandMark.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import SparkBurst from '../components/SparkBurst.vue'
import { useAppStore } from '../lib/store'
import { useI18n } from '../lib/i18n'
import { rpc } from '../lib/rpc'
import { iconInitial, iconStyle } from '../lib/format'
import { playIgniteSound } from '../lib/sound'
import { APP_VERSION } from '@/shared/constants'
import type { ScriptState, ScriptSummary } from '@/shared/types'

const store = useAppStore()
const { t } = useI18n()

const query = ref('')
const filter = ref<'all' | 'running'>('all')
const discovering = ref(false)
const discoverUrl = ref('')
const fxRow = ref<string | null>(null)
const cornerSpark = ref(0)
const toast = ref('')
let toastTimer = 0

const version = computed(() => store.caps?.version ?? APP_VERSION)
const warn = computed(() => !!store.caps && !store.caps.userScripts)

const visible = computed(() =>
  store.scripts.filter((script) => {
    if (filter.value === 'running' && script.state !== 'running') return false
    const keyword = query.value.trim().toLowerCase()
    if (!keyword) return true
    const haystack = [script.name, script.description ?? '', script.author ?? '', ...script.matches, ...script.tags]
    return haystack.some((item) => item.toLowerCase().includes(keyword))
  }),
)

const STATE_KEY: Record<ScriptState, string> = {
  running: 'common.running',
  enabled: 'common.enabled',
  disabled: 'common.disabled',
  error: 'common.error',
}

function stateText(state: ScriptState): string {
  return t(STATE_KEY[state])
}

function showToast(text: string): void {
  toast.value = text
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, 2400)
}

async function onToggle(script: ScriptSummary, next: boolean): Promise<void> {
  const fx = store.settings?.fx
  if (fx && fx.enabled) {
    playIgniteSound(fx.sound)
    if (fx.ignitePosition === 'corner') cornerSpark.value++
    else fxRow.value = script.uuid
  }
  try {
    const result = await store.setEnabled(script.uuid, next)
    if (result.reloaded && result.reloaded > 0) {
      showToast(t('popup.appliedReload'))
    } else if (result.needsReload) {
      showToast(next ? t('popup.ignitedReload') : t('popup.closedReload'))
    } else if (next) {
      showToast(t('popup.injected'))
    }
  } catch {
    showToast(t('popup.actionFailed'))
  }
}

function openDashboard(params: Record<string, string> = {}): void {
  void rpc.request('ui.openDashboard', params).catch(() => showToast(t('popup.openFailed')))
}

function openDetail(script: ScriptSummary): void {
  openDashboard({ uuid: script.uuid })
}

function openExtensions(): void {
  void rpc.request('ui.openExtensions', {}).catch(() => undefined)
}

function createScript(): void {
  openDashboard({ new: '1' })
}

async function discover(): Promise<void> {
  discoverUrl.value = ''
  discovering.value = true
}

function cancelDiscover(): void {
  discovering.value = false
}

async function submitDiscover(): Promise<void> {
  const url = discoverUrl.value.trim()
  if (!/^https?:\/\//i.test(url)) {
    showToast(t('install.urlInvalid'))
    return
  }
  try {
    await rpc.request('app.openInstall', { url })
    window.close()
  } catch {
    showToast(t('install.failed', { error: '' }))
  }
}

async function reloadPage(): Promise<void> {
  try {
    await rpc.request('tab.reload', {})
    window.close()
  } catch {
    showToast(t('popup.reloadFail'))
  }
}

onMounted(() => {
  void store.load()
})
</script>

<style scoped>
.popup {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 392px;
  height: 600px;
  overflow: hidden;
  background: var(--sk-bg);
}

.head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--sk-border);
}

.brand-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.brand-name {
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

.brand-ver {
  font-size: 11px;
  color: var(--sk-text-3);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--sk-text-2);
  transition: background 0.12s var(--sk-ease-standard);
}

.icon-btn:hover {
  background: var(--sk-surface-2);
  color: var(--sk-brand);
}

.search-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.search {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface-2);
  color: var(--sk-text-3);
}

.search:focus-within {
  border-color: var(--sk-brand);
}

.search input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 12px;
  color: var(--sk-text);
}

.statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 12px;
  border-bottom: 1px solid var(--sk-border);
}

.status-left {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.reload {
  width: 24px;
  height: 24px;
  flex: none;
}

.statusline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  color: var(--sk-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--sk-surface-2);
}

.seg button {
  height: 24px;
  padding: 0 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 12px;
  color: var(--sk-text-2);
  transition: background 0.12s var(--sk-ease-standard);
}

.seg button.active {
  background: var(--sk-surface-3);
  color: var(--sk-text);
}

.banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 8px 12px 0;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.1);
  font-size: 12px;
  color: var(--sk-warning);
}

.banner .link {
  border: none;
  background: transparent;
  color: var(--sk-warning);
  font-weight: 600;
  text-decoration: underline;
}

.list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
  cursor: pointer;
  transition:
    background 0.12s var(--sk-ease-standard),
    border-color 0.12s var(--sk-ease-standard);
}

.row:hover {
  background: var(--sk-surface-2);
  border-color: var(--sk-border-strong);
}

.row.off {
  opacity: 0.78;
}

.sk-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 8px;
  background: var(--sk-surface-3);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.4px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.line1 {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ver {
  font-size: 11px;
  color: var(--sk-text-3);
  flex: none;
}

.line2 {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--sk-text-2);
}

.sep {
  color: var(--sk-text-3);
}

.err {
  color: var(--sk-danger);
}

.match {
  margin-left: auto;
  flex: none;
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--sk-surface-2);
  color: var(--sk-text-3);
  font-size: 10px;
  line-height: 1.5;
}

.match.on {
  background: rgba(53, 208, 127, 0.16);
  color: var(--sk-success);
}

.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  position: relative;
  flex: none;
}

.skeleton {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
}

.skeleton .sk-icon {
  background: var(--sk-surface-3);
  animation: pulse 1.2s ease-in-out infinite;
}

.sk-lines {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
}

.sk-lines b,
.sk-lines i {
  display: block;
  height: 10px;
  border-radius: 4px;
  background: var(--sk-surface-3);
  animation: pulse 1.2s ease-in-out infinite;
}

.sk-lines b {
  width: 46%;
}

.sk-lines i {
  width: 68%;
  height: 8px;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 0.95;
  }
}

.empty {
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 24px 12px;
  text-align: center;
  color: var(--sk-text-2);
  font-size: 13px;
}

.empty-actions {
  display: flex;
  gap: 8px;
}

.discover-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 300px;
}

.discover-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.toast {
  position: absolute;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  max-width: 320px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface-2);
  box-shadow: var(--sk-shadow-2);
  font-size: 12px;
  color: var(--sk-text);
  white-space: nowrap;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.18s var(--sk-ease-standard),
    transform 0.18s var(--sk-ease-standard);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}
</style>
