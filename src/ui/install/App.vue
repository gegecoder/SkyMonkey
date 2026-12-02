<template>
  <div class="page">
    <header class="top">
      <BrandMark :size="26" />
      <span class="brand">SkyMonkey</span>
      <span class="spacer" />
      <span v-if="preview" class="chip" :class="preview.change">{{ changeText }}</span>
    </header>

    <main class="wrap">
      <p v-if="loading" class="state">{{ t('install.installing') }}</p>
      <p v-else-if="error" class="state danger">{{ error }}</p>

      <template v-else-if="preview">
        <section class="hero">
          <span class="icon">{{ initial }}</span>
          <div class="hero-text">
            <h1>{{ preview.meta.name }}</h1>
            <p class="meta">
              v{{ preview.meta.version }}
              <span v-if="preview.meta.author"> · {{ preview.meta.author }}</span>
              <span v-if="preview.existing"> · {{ preview.change === 'downgrade' ? `v${preview.existing.version} → v${preview.meta.version}` : `v${preview.existing.version} → v${preview.meta.version}` }}</span>
            </p>
            <p class="desc">{{ preview.meta.description || t('scripts.noDescription') }}</p>
          </div>
        </section>

        <section class="card">
          <h2>{{ t('install.matches') }}</h2>
          <ul class="code">
            <li v-for="item in [...preview.meta.matches, ...preview.meta.includes]" :key="item">{{ item }}</li>
            <li v-if="preview.meta.matches.length === 0 && preview.meta.includes.length === 0" class="muted">—</li>
          </ul>
        </section>

        <section class="card">
          <h2>{{ t('install.permissions') }}</h2>
          <ul class="risks">
            <li v-for="risk in preview.risks" :key="risk.name" :class="risk.level">
              <span class="risk-name">{{ risk.name }}</span>
              <span class="risk-level">{{ t(`common.${risk.level}`) }}</span>
              <span class="risk-reason">{{ risk.reason }}</span>
            </li>
            <li v-if="preview.risks.length === 0" class="muted">{{ t('install.noRisk') }}</li>
          </ul>
        </section>

        <section v-if="preview.meta.connects.length" class="card">
          <h2>{{ t('install.connects') }}</h2>
          <ul class="code">
            <li v-for="item in preview.meta.connects" :key="item">{{ item }}</li>
          </ul>
        </section>

        <section v-if="deps.length" class="card">
          <h2>{{ t('install.requires') }}</h2>
          <ul class="code">
            <li v-for="dep in deps" :key="dep.url">
              <span>{{ dep.url }}</span>
              <span class="chip" :class="dep.sri === 'ok' ? 'ok' : 'warn'">
                {{ dep.sri === 'ok' ? t('detail.sriOk') : t('detail.sriMissing') }}
              </span>
            </li>
          </ul>
        </section>

        <section v-if="preview.change !== 'install'" class="card">
          <h2>{{ t('install.changes') }}</h2>
          <p v-if="preview.addedGrants.length" class="change danger">
            {{ t('install.addedGrants', { list: preview.addedGrants.join(', ') }) }}
          </p>
          <p v-if="preview.addedConnects.length" class="change warn">
            {{ t('install.addedConnects', { list: preview.addedConnects.join(', ') }) }}
          </p>
          <p v-if="preview.addedMatches.length" class="change warn">
            {{ t('install.addedMatches', { list: preview.addedMatches.slice(0, 6).join(', ') }) }}
          </p>
          <p v-if="preview.compat.level !== 'L1'" class="change warn">
            {{ t('install.risk') }} · {{ preview.compat.level }}：{{ preview.compat.issues.join('；') }}
          </p>

          <h3>{{ t('install.diff') }}</h3>
          <p v-if="preview.diff.added === 0 && preview.diff.removed === 0" class="muted">{{ t('install.diffEmpty') }}</p>
          <div v-else class="diff">
            <div v-for="(line, index) in diffLines" :key="index" :class="line.kind">
              <span class="ln">{{ line.left ?? '' }}</span>
              <span class="ln">{{ line.right ?? '' }}</span>
              <span class="txt">{{ line.text }}</span>
            </div>
            <p v-if="preview.diff.truncated" class="muted">{{ t('install.truncated') }}</p>
          </div>
        </section>

        <section v-if="preview.undeclaredConnect.length" class="card warn-card">
          <h2>{{ t('install.risk') }}</h2>
          <p class="change warn">{{ t('install.connectWarn') }}</p>
          <ul class="code">
            <li v-for="domain in preview.undeclaredConnect" :key="domain">{{ domain }}</li>
          </ul>
        </section>

        <footer class="actions">
          <button type="button" class="sk-btn" @click="cancel">{{ t('install.cancel') }}</button>
          <button type="button" class="sk-btn primary" :disabled="installing" @click="install">
            {{ installing ? t('common.saving') : t('install.confirm') }}
          </button>
        </footer>
      </template>

      <template v-else-if="!loading">
        <section class="card">
          <h2>{{ t('install.title') }}</h2>
          <p class="muted">{{ t('install.urlPrompt') }}</p>
          <textarea v-model="manualSource" class="sk-input source" rows="10" placeholder="// ==UserScript== ..." />
          <div class="actions inline">
            <button type="button" class="sk-btn primary" @click="inspectManual">{{ t('common.confirm') }}</button>
          </div>
        </section>
      </template>
    </main>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import BrandMark from '../components/BrandMark.vue'
import { useAppStore } from '../lib/store'
import { useI18n } from '../lib/i18n'
import { rpc } from '../lib/rpc'
import { iconInitial } from '../lib/format'
import { remoteDependencies } from '@/shared/compat'
import type { InstallPreview } from '@/shared/types'

const store = useAppStore()
const { t } = useI18n()

const url = ref('')
const manualSource = ref('')
const preview = ref<InstallPreview | null>(null)
const loading = ref(true)
const installing = ref(false)
const error = ref('')
const toast = ref('')

const initial = computed(() => iconInitial(preview.value?.meta.name ?? '?'))
const deps = computed(() => (preview.value ? remoteDependencies(preview.value.meta) : []))
const diffLines = computed(() => {
  const lines = preview.value?.diff.lines ?? []
  return lines.filter((line) => line.kind !== 'same' || lines.length < 240).slice(0, 400)
})

const changeText = computed(() => {
  if (!preview.value) return ''
  const map: Record<InstallPreview['change'], string> = {
    install: t('install.new'),
    update: t('install.update'),
    downgrade: t('install.downgrade'),
    reinstall: t('install.reinstall'),
  }
  return map[preview.value.change]
})

function showToast(text: string): void {
  toast.value = text
  window.setTimeout(() => {
    toast.value = ''
  }, 3000)
}

async function inspectUrl(): Promise<void> {
  loading.value = true
  try {
    const result = await rpc.request<InstallPreview>('scripts.inspect', { url: url.value })
    preview.value = result
    error.value = ''
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('install.invalid')
  } finally {
    loading.value = false
  }
}

async function inspectManual(): Promise<void> {
  if (!manualSource.value.trim()) return
  loading.value = true
  try {
    preview.value = await rpc.request<InstallPreview>('scripts.inspect', { source: manualSource.value })
    error.value = ''
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('install.invalid')
  } finally {
    loading.value = false
  }
}

async function install(): Promise<void> {
  if (!preview.value) return
  if (preview.value.undeclaredConnect.length > 0) {
    const domains = preview.value.undeclaredConnect.join(', ')
    if (!window.confirm(`${t('install.connectWarn')}\n${domains}`)) return
  }
  installing.value = true
  try {
    await rpc.request('scripts.install', {
      source: preview.value.source,
      sourceUrl: url.value || undefined,
      enabled: true,
    })
    showToast(t('install.done'))
    window.setTimeout(() => window.close(), 600)
  } catch (err) {
    showToast(t('install.failed', { error: err instanceof Error ? err.message : String(err) }))
  } finally {
    installing.value = false
  }
}

function cancel(): void {
  window.close()
}

onMounted(async () => {
  await store.load()
  const params = new URLSearchParams(location.search)
  url.value = params.get('url') ?? ''
  if (!url.value) {
    loading.value = false
    return
  }
  await inspectUrl()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--sk-bg);
}

.top {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 56px;
  padding: 0 24px;
  border-bottom: 1px solid var(--sk-border);
  background: var(--sk-bg-2);
}

.brand {
  font-size: 14px;
  font-weight: 600;
}

.spacer {
  flex: 1;
}

.wrap {
  max-width: 720px;
  margin: 0 auto;
  padding: 28px 24px 60px;
}

.state {
  padding: 40px 0;
  text-align: center;
  color: var(--sk-text-2);
}

.state.danger {
  color: var(--sk-danger);
}

.hero {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 18px;
}

.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  flex: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #ff6b2c, #b93f0f);
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.hero-text h1 {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 600;
}

.meta {
  margin: 0 0 4px;
  font-size: 12px;
  color: var(--sk-text-2);
}

.desc {
  margin: 0;
  font-size: 13px;
  color: var(--sk-text-2);
  line-height: 1.6;
}

.card {
  margin-bottom: 14px;
  padding: 16px 18px;
  border-radius: var(--sk-radius-l);
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
}

.card h2 {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}

.card h3 {
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--sk-text-2);
}

.warn-card {
  border-color: rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.06);
}

.code {
  margin: 0;
  padding: 10px 12px;
  list-style: none;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg);
  font-family: var(--sk-font-mono);
  font-size: 12px;
  line-height: 1.9;
  color: var(--sk-text-2);
  word-break: break-all;
}

.code li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.risks {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.risks li {
  display: grid;
  grid-template-columns: minmax(120px, auto) 46px minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  font-size: 12px;
}

.risks li.danger {
  border-color: rgba(255, 77, 94, 0.4);
  background: rgba(255, 77, 94, 0.08);
  color: var(--sk-danger);
}

.risks li.warn {
  border-color: rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
  color: var(--sk-warning);
}

.risk-name {
  font-family: var(--sk-font-mono);
}

.risk-level {
  font-size: 11px;
}

.risk-reason {
  color: var(--sk-text-2);
  text-align: right;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  background: var(--sk-surface-3);
  color: var(--sk-text-2);
}

.chip.install {
  background: rgba(53, 208, 127, 0.14);
  color: var(--sk-success);
}

.chip.update {
  background: rgba(77, 155, 255, 0.14);
  color: var(--sk-info);
}

.chip.downgrade,
.chip.reinstall {
  background: rgba(255, 176, 32, 0.14);
  color: var(--sk-warning);
}

.chip.ok {
  background: rgba(53, 208, 127, 0.14);
  color: var(--sk-success);
}

.chip.warn {
  background: rgba(255, 176, 32, 0.14);
  color: var(--sk-warning);
}

.change {
  margin: 6px 0;
  font-size: 12px;
}

.change.danger {
  color: var(--sk-danger);
}

.change.warn {
  color: var(--sk-warning);
}

.diff {
  max-height: 340px;
  overflow: auto;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg);
  font-family: var(--sk-font-mono);
  font-size: 12px;
}

.diff > div {
  display: grid;
  grid-template-columns: 44px 44px minmax(0, 1fr);
  gap: 8px;
  padding: 1px 8px;
  white-space: pre-wrap;
  word-break: break-all;
}

.diff .add {
  background: rgba(53, 208, 127, 0.12);
}

.diff .del {
  background: rgba(255, 77, 94, 0.12);
}

.diff .ln {
  color: var(--sk-text-3);
  text-align: right;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 18px;
}

.actions.inline {
  margin-top: 10px;
}

.source {
  height: auto;
  margin-top: 10px;
  padding: 10px;
  font-family: var(--sk-font-mono);
  font-size: 12px;
}

.muted {
  color: var(--sk-text-3);
}

.danger {
  color: var(--sk-danger);
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  padding: 9px 16px;
  border-radius: 999px;
  border: 1px solid var(--sk-border);
  background: var(--sk-surface-2);
  box-shadow: var(--sk-shadow-2);
  font-size: 12px;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.18s var(--sk-ease-standard);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}
</style>
