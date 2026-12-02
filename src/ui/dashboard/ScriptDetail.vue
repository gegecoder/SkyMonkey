<template>
  <div class="overlay" @click.self="$emit('close')">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="record?.meta.name ?? t('detail.overview')">
      <header class="head">
        <div class="title">
          <span class="sk-icon" :style="iconStyle(props.uuid)">{{ iconInitial(record?.meta.name ?? '?') }}</span>
          <span class="title-text">
            <span class="name">{{ record?.meta.name ?? '…' }}</span>
            <span class="sub">
              v{{ record?.meta.version }} · {{ record?.meta.author || t('common.none') }} ·
              {{ stateText(record?.lastError ? 'error' : record?.enabled ? 'enabled' : 'disabled') }}
            </span>
          </span>
          <span v-if="compat.level !== 'L1'" class="chip" :class="compat.level === 'L3' ? 'danger' : 'warn'">
            {{ compat.level }}
          </span>
        </div>
        <div class="head-actions">
          <button type="button" class="sk-btn small" @click="$emit('edit', props.uuid)">{{ t('common.edit') }}</button>
          <button type="button" class="sk-btn ghost small" @click="$emit('close')">{{ t('common.close') }}</button>
        </div>
      </header>

      <nav class="tabs" role="tablist">
        <button
          v-for="item in tabs"
          :key="item.id"
          type="button"
          role="tab"
          :aria-selected="tab === item.id"
          :class="{ active: tab === item.id }"
          @click="tab = item.id"
        >
          {{ t(item.label) }}
        </button>
      </nav>

      <div class="body">
        <p v-if="loading" class="empty">{{ t('common.search') }}…</p>
        <p v-else-if="error" class="empty danger">{{ error }}</p>

        <template v-else-if="record">
          <section v-if="tab === 'overview'" class="pane">
            <dl class="kv">
              <div><dt>{{ t('install.name') }}</dt><dd>{{ record.meta.name }}</dd></div>
              <div><dt>{{ t('install.version') }}</dt><dd>v{{ record.meta.version }}</dd></div>
              <div><dt>{{ t('detail.author') }}</dt><dd>{{ record.meta.author || t('common.none') }}</dd></div>
              <div><dt>{{ t('detail.runAt') }}</dt><dd>{{ record.meta.runAt }}</dd></div>
              <div><dt>{{ t('detail.state') }}</dt><dd>{{ stateText(record.lastError ? 'error' : record.enabled ? 'enabled' : 'disabled') }}</dd></div>
              <div><dt>{{ t('detail.updated') }}</dt><dd>{{ relativeTime(record.updatedAt, locale) }}</dd></div>
              <div class="full">
                <dt>{{ t('detail.overview') }}</dt>
                <dd :title="record.meta.description || '—'">{{ record.meta.description || '—' }}</dd>
              </div>
            </dl>
            <h3>{{ t('detail.matches') }}</h3>
            <ul class="code-list">
              <li v-for="item in [...record.meta.matches, ...record.meta.includes]" :key="item">{{ item }}</li>
              <li v-if="record.meta.matches.length === 0 && record.meta.includes.length === 0" class="muted">—</li>
            </ul>
            <p v-if="record.meta.warnings.length" class="panel warn">
              <strong>{{ t('editor.metaTitle') }}</strong>
              <span v-for="(w, i) in record.meta.warnings" :key="i">{{ w }}</span>
            </p>
          </section>

          <section v-else-if="tab === 'permissions'" class="pane">
            <h3>{{ t('detail.grants') }}</h3>
            <ul class="risk-list">
              <li v-for="risk in risks" :key="risk.name" :class="risk.level">
                <span class="risk-name">{{ risk.name }}</span>
                <span class="risk-reason">{{ risk.reason }}</span>
              </li>
              <li v-if="risks.length === 0" class="muted">{{ t('detail.noGrants') }}</li>
            </ul>
            <h3>{{ t('detail.connects') }}</h3>
            <ul class="code-list">
              <li v-for="item in record.meta.connects" :key="item">{{ item }}</li>
              <li v-if="record.meta.connects.length === 0" class="muted">{{ t('detail.noConnects') }}</li>
            </ul>
            <h3>{{ t('detail.requires') }}</h3>
            <ul class="code-list">
              <li v-for="dep in deps" :key="dep.url">
                <span>{{ dep.name }}</span>
                <span class="chip" :class="dep.sri === 'ok' ? 'ok' : 'warn'">
                  {{ dep.sri === 'ok' ? t('detail.sriOk') : t('detail.sriMissing') }}
                </span>
              </li>
              <li v-if="deps.length === 0" class="muted">—</li>
            </ul>
            <p v-if="compat.issues.length" class="panel warn">
              <strong>{{ t('install.risk') }} · {{ compat.level }}</strong>
              <span v-for="(issue, i) in compat.issues" :key="i">{{ issue }}</span>
            </p>
            <h3>{{ t('detail.conflicts') }}</h3>
            <ul class="conflict-list">
              <li v-for="item in conflicts" :key="item.uuid">
                <span class="conflict-name">{{ item.name }}</span>
                <span class="conflict-kinds">{{ item.kinds.map((kind) => t('conflict.' + kind)).join(' · ') }}</span>
                <span class="conflict-detail mono">{{ item.details.join('  ') }}</span>
              </li>
              <li v-if="conflicts.length === 0" class="muted">{{ t('detail.noConflicts') }}</li>
            </ul>
          </section>

          <section v-else-if="tab === 'storage'" class="pane">
            <div class="pane-head">
              <h3>{{ t('detail.storage') }}</h3>
              <div class="row-actions">
                <button type="button" class="sk-btn small" @click="addValue">{{ t('detail.addValue') }}</button>
                <button type="button" class="sk-btn small danger" :disabled="!hasValues" @click="clearAll">
                  {{ t('detail.clearStorage') }}
                </button>
              </div>
            </div>
            <table v-if="hasValues" class="values">
              <thead>
                <tr><th>{{ t('detail.valueKey') }}</th><th>{{ t('detail.value') }}</th><th /></tr>
              </thead>
              <tbody>
                <tr v-for="entry in valueEntries" :key="entry.key">
                  <td class="mono">{{ entry.key }}</td>
                  <td class="mono">{{ entry.json }}</td>
                  <td class="ops">
                    <button type="button" class="sk-btn ghost small" @click="editValue(entry.key, entry.json)">{{ t('common.edit') }}</button>
                    <button type="button" class="sk-btn ghost small danger-text" @click="removeValue(entry.key)">{{ t('common.delete') }}</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <p v-else class="empty">{{ t('detail.noStorage') }}</p>
          </section>

          <section v-else-if="tab === 'logs'" class="pane">
            <div class="pane-head">
              <h3>{{ t('detail.logs') }}</h3>
              <button type="button" class="sk-btn small" @click="loadLogs">{{ t('common.retry') }}</button>
            </div>
            <ul class="logs">
              <li v-for="(log, index) in logs" :key="log.id ?? index" :class="log.level">
                <span class="time">{{ new Date(log.time).toLocaleString(locale) }}</span>
                <span class="level">{{ t(`log.${log.level}`) }}</span>
                <span class="msg">{{ log.message }}</span>
              </li>
              <li v-if="logs.length === 0" class="muted">{{ t('detail.noLogs') }}</li>
            </ul>
          </section>

          <section v-else class="pane">
            <h3>{{ t('detail.history') }}</h3>
            <ul class="history">
              <li v-for="(item, index) in history" :key="`${item.at}-${index}`">
                <span class="ver">v{{ item.version }}</span>
                <span class="time">{{ new Date(item.at).toLocaleString(locale) }}</span>
                <button type="button" class="sk-btn ghost small" @click="restore(item.index)">{{ t('detail.restoreVersion') }}</button>
              </li>
              <li v-if="history.length === 0" class="muted">{{ t('detail.noHistory') }}</li>
            </ul>
          </section>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { rpc } from '../lib/rpc'
import { useI18n } from '../lib/i18n'
import { iconInitial, iconStyle, relativeTime } from '../lib/format'
import { compatReport, permissionRisks, remoteDependencies } from '@/shared/compat'
import type { ScriptConflict } from '@/shared/conflict'
import type { LogView, ScriptRecord } from '@/shared/types'

const props = defineProps<{ uuid: string }>()
const emit = defineEmits<{ close: []; edit: [uuid: string]; changed: [] }>()

const { t, locale } = useI18n()

const tab = ref<'overview' | 'permissions' | 'storage' | 'logs' | 'history'>('overview')
const record = ref<ScriptRecord | null>(null)
const values = ref<Record<string, unknown>>({})
const logs = ref<LogView[]>([])
const conflicts = ref<ScriptConflict[]>([])
const loading = ref(true)
const error = ref('')

const tabs = [
  { id: 'overview' as const, label: 'detail.overview' },
  { id: 'permissions' as const, label: 'detail.permissions' },
  { id: 'storage' as const, label: 'detail.storage' },
  { id: 'logs' as const, label: 'detail.logs' },
  { id: 'history' as const, label: 'detail.history' },
]

const risks = computed(() => (record.value ? permissionRisks(record.value.meta) : []))
const deps = computed(() => (record.value ? remoteDependencies(record.value.meta) : []))
const compat = computed(() => (record.value ? compatReport(record.value.meta) : { level: 'L1' as const, issues: [] }))

const hasValues = computed(() => Object.keys(values.value).length > 0)
const valueEntries = computed(() =>
  Object.entries(values.value).map(([key, value]) => ({
    key,
    json: JSON.stringify(value, null, 0) ?? 'undefined',
  })),
)

const history = computed(() => {
  const list = record.value?.history ?? []
  return list
    .map((item, index) => ({ ...item, index }))
    .reverse()
})

function stateText(state: string): string {
  if (state === 'error') return t('common.error')
  if (state === 'running') return t('common.running')
  if (state === 'enabled') return t('common.enabled')
  return t('common.disabled')
}

async function loadLogs(): Promise<void> {
  const result = await rpc.request<{ logs: LogView[] }>('logs.list', { uuid: props.uuid, limit: 200 })
  logs.value = result.logs
}

async function loadConflicts(): Promise<void> {
  try {
    const result = await rpc.request<{ conflicts: ScriptConflict[] }>('scripts.conflicts', { uuid: props.uuid })
    conflicts.value = result.conflicts
  } catch {
    conflicts.value = []
  }
}

async function load(): Promise<void> {
  loading.value = true
  try {
    const detail = await rpc.request<{ record: ScriptRecord }>('scripts.detail', { uuid: props.uuid })
    record.value = detail.record
    const valueResult = await rpc.request<{ values: Record<string, unknown> }>('data.values.list', { uuid: props.uuid })
    values.value = valueResult.values
    await Promise.all([loadLogs(), loadConflicts()])
    error.value = ''
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    loading.value = false
  }
}

async function addValue(): Promise<void> {
  const key = window.prompt(t('detail.valueKeyPrompt'))
  if (!key) return
  const text = window.prompt(t('detail.valueJsonPrompt'), 'null')
  if (text === null) return
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    window.alert(t('detail.invalidJson'))
    return
  }
  await rpc.request('data.values.set', { uuid: props.uuid, key, value })
  await load()
  emit('changed')
}

async function editValue(key: string, json: string): Promise<void> {
  const text = window.prompt(t('detail.valueJsonPrompt'), json)
  if (text === null) return
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    window.alert(t('detail.invalidJson'))
    return
  }
  await rpc.request('data.values.set', { uuid: props.uuid, key, value })
  await load()
  emit('changed')
}

async function removeValue(key: string): Promise<void> {
  await rpc.request('data.values.delete', { uuid: props.uuid, key })
  await load()
  emit('changed')
}

async function clearAll(): Promise<void> {
  const name = record.value?.meta.name ?? props.uuid
  if (!window.confirm(t('detail.clearConfirm', { name }))) return
  await rpc.request('data.values.clear', { uuid: props.uuid })
  await load()
  emit('changed')
}

async function restore(index: number): Promise<void> {
  if (!window.confirm(t('detail.restoreConfirm'))) return
  await rpc.request('scripts.history.restore', { uuid: props.uuid, index })
  await load()
  emit('changed')
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  background: rgba(6, 4, 14, 0.72);
  backdrop-filter: blur(4px);
}

.modal {
  display: flex;
  flex-direction: column;
  width: min(860px, 100%);
  max-height: 88vh;
  border-radius: var(--sk-radius-l);
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
  box-shadow: var(--sk-shadow-2);
  overflow: hidden;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 12px;
}

.title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sk-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 10px;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
}

.title-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.name {
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub {
  font-size: 12px;
  color: var(--sk-text-2);
}

.head-actions {
  display: flex;
  gap: 6px;
}

.tabs {
  display: flex;
  gap: 2px;
  padding: 0 16px;
  border-bottom: 1px solid var(--sk-border);
}

.tabs button {
  height: 36px;
  padding: 0 12px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--sk-text-2);
  font-size: 13px;
}

.tabs button.active {
  color: var(--sk-text);
  border-bottom-color: var(--sk-brand);
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 22px;
}

.pane h3 {
  margin: 18px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--sk-text-2);
}

.pane h3:first-child {
  margin-top: 0;
}

.kv {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 8px 24px;
  margin: 0;
}

.kv div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px dashed var(--sk-border);
}

.kv div.full {
  grid-column: 1 / -1;
  justify-content: flex-start;
  gap: 16px;
}

.kv dt {
  flex: none;
  font-size: 12px;
  color: var(--sk-text-2);
  white-space: nowrap;
}

.kv dd {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  text-align: right;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.kv div.full dd {
  flex: 1;
  text-align: left;
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  overflow-wrap: anywhere;
  line-height: 1.6;
}

.code-list {
  margin: 0;
  padding: 10px 12px;
  list-style: none;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg);
  font-family: var(--sk-font-mono);
  font-size: 12px;
  line-height: 1.8;
  color: var(--sk-text-2);
}

.code-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.risk-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.risk-list li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  font-size: 12px;
}

.risk-list li.danger {
  border-color: rgba(255, 77, 94, 0.4);
  background: rgba(255, 77, 94, 0.08);
  color: var(--sk-danger);
}

.risk-list li.warn {
  border-color: rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
  color: var(--sk-warning);
}

.conflict-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.conflict-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  font-size: 12px;
}

.conflict-name {
  font-weight: 600;
}

.conflict-kinds {
  color: var(--sk-warning);
}

.conflict-detail {
  color: var(--sk-text-2);
  word-break: break-all;
}

.risk-name {
  font-family: var(--sk-font-mono);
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

.chip.warn {
  background: rgba(255, 176, 32, 0.14);
  color: var(--sk-warning);
}

.chip.danger {
  background: rgba(255, 77, 94, 0.14);
  color: var(--sk-danger);
}

.chip.ok {
  background: rgba(53, 208, 127, 0.14);
  color: var(--sk-success);
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 14px 0 0;
  padding: 10px 12px;
  border-radius: var(--sk-radius-s);
  font-size: 12px;
}

.panel.warn {
  border: 1px solid rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
  color: var(--sk-warning);
}

.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.row-actions {
  display: flex;
  gap: 6px;
}

.values {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.values th,
.values td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--sk-border);
  text-align: left;
}

.values th {
  color: var(--sk-text-3);
  font-weight: 500;
}

.values td.mono {
  font-family: var(--sk-font-mono);
  word-break: break-all;
}

.values .ops {
  text-align: right;
  white-space: nowrap;
}

.logs,
.history {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.logs li {
  display: grid;
  grid-template-columns: 150px 56px minmax(0, 1fr);
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--sk-radius-s);
  font-size: 12px;
  background: var(--sk-bg-2);
}

.logs li.error .level {
  color: var(--sk-danger);
}

.logs li.warn .level {
  color: var(--sk-warning);
}

.logs .time {
  color: var(--sk-text-3);
}

.logs .msg {
  white-space: pre-wrap;
  word-break: break-all;
}

.history li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: var(--sk-radius-s);
  border: 1px solid var(--sk-border);
  font-size: 12px;
}

.history .ver {
  font-family: var(--sk-font-mono);
}

.history .time {
  color: var(--sk-text-2);
  flex: 1;
}

.empty {
  padding: 28px 0;
  text-align: center;
  color: var(--sk-text-2);
  font-size: 13px;
}

.muted {
  color: var(--sk-text-3);
}

.danger {
  color: var(--sk-danger);
}

.danger-text {
  color: var(--sk-danger);
}
</style>
