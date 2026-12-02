<template>
  <div class="overlay" @click.self="requestClose">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="t('editor.title')">
      <header class="modal-head">
        <div class="title">
          <BrandMark :size="20" />
          <span>{{ t('editor.title') }}</span>
          <span v-if="syntaxCount > 0" class="badge error">{{ t('editor.syntaxErrors', { count: syntaxCount }) }}</span>
          <span v-else-if="warningsAll.length > 0" class="badge warn">{{ t('editor.warnings', { count: warningsAll.length }) }}</span>
        </div>
        <button type="button" class="sk-btn ghost" @click="requestClose">{{ t('common.close') }}</button>
      </header>

      <p class="hint">{{ t('editor.hint') }}</p>

      <div v-if="draftNotice" class="panel info">
        <span>{{ t('editor.draftRestored') }}</span>
        <span class="panel-actions">
          <button type="button" class="sk-btn small" @click="discardDraft">{{ t('editor.draftDiscard') }}</button>
          <button type="button" class="sk-btn small primary" @click="restoreDraft">{{ t('editor.restoreDraft') }}</button>
        </span>
      </div>

      <div class="workspace">
        <div ref="host" class="editor-host" />
        <MetadataForm :meta="currentMeta" @patch="applyPatch" />
      </div>

      <div v-if="syntaxCount > 0" class="panel error">
        <strong>{{ t('editor.syntaxTitle') }}</strong>
        <p>{{ t('editor.syntaxDesc', { count: syntaxCount }) }}</p>
      </div>

      <div v-if="warningsAll.length" class="panel warn">
        <strong>{{ t('editor.metaTitle') }}</strong>
        <ul>
          <li v-for="(item, index) in warningsAll" :key="index">{{ item }}</li>
        </ul>
      </div>

      <footer class="modal-foot">
        <span class="spacer" />
        <button type="button" class="sk-btn" @click="requestClose">{{ t('common.cancel') }}</button>
        <button type="button" class="sk-btn primary" :disabled="saving" @click="save">
          {{ saving ? t('common.saving') : t('common.save') }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import BrandMark from '../components/BrandMark.vue'
import MetadataForm from './MetadataForm.vue'
import { createSkyEditor, type SkyEditor } from '../lib/editor'
import { clearDraft, loadDraft, saveDraft, type Draft } from '../lib/draft'
import { useI18n } from '../lib/i18n'
import { analyzeMetadataIssues, countSyntaxIssues } from '@/shared/syntax'
import { parseMetadata } from '@/shared/metadata'
import type { ScriptMeta } from '@/shared/types'

const props = defineProps<{
  uuid: string | null
  source: string
  saving: boolean
  warnings: string[]
}>()

const emit = defineEmits<{
  close: []
  save: [source: string]
}>()

const { t } = useI18n()

/** 新建脚本尚未落库，草稿使用固定键位 */
const draftKey = computed(() => props.uuid ?? '__new__')

const host = ref<HTMLElement | null>(null)
const code = ref(props.source)
const syntaxCount = ref(0)
const metaWarnings = ref<string[]>([])
const draftNotice = ref<Draft | null>(null)
let editor: SkyEditor | null = null
let lintTimer = 0
let draftTimer = 0

const warningsAll = computed(() => [...new Set([...metaWarnings.value, ...props.warnings])])
const currentMeta = computed<ScriptMeta>(() => parseMetadata(code.value))

function lintNow(): void {
  syntaxCount.value = countSyntaxIssues(code.value)
  try {
    metaWarnings.value = analyzeMetadataIssues(code.value)
  } catch {
    metaWarnings.value = []
  }
}

function scheduleLint(): void {
  window.clearTimeout(lintTimer)
  lintTimer = window.setTimeout(lintNow, 260)
}

function scheduleDraft(): void {
  window.clearTimeout(draftTimer)
  draftTimer = window.setTimeout(() => {
    if (code.value !== props.source) saveDraft(draftKey.value, code.value, props.source.length)
  }, 900)
}

function setCode(next: string): void {
  code.value = next
  if (editor && editor.getValue() !== next) editor.setValue(next)
  scheduleLint()
  scheduleDraft()
}

const PATCH_KEYS: Record<string, string> = {
  name: 'name',
  version: 'version',
  description: 'description',
  author: 'author',
  icon: 'icon',
  runAt: 'run-at',
  matches: 'match',
  grants: 'grant',
  connects: 'connect',
  tags: 'tag',
}

function patchHeader(text: string, patch: Record<string, unknown>): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let start = -1
  let end = -1
  for (let i = 0; i < lines.length; i++) {
    if (start < 0 && /^\/\/\s*==UserScript==\s*$/i.test(lines[i].trim())) start = i
    if (start >= 0 && /^\/\/\s*==\/UserScript==\s*$/i.test(lines[i].trim())) {
      end = i
      break
    }
  }

  const replacements = new Map<string, string[] | null>()
  for (const [field, value] of Object.entries(patch)) {
    const key = PATCH_KEYS[field]
    if (!key) continue
    if (Array.isArray(value)) {
      const list = value.map((item) => String(item).trim()).filter(Boolean)
      replacements.set(key, list.length ? list : null)
    } else {
      const scalar = String(value ?? '').trim()
      replacements.set(key, scalar ? [scalar] : null)
    }
  }

  if (start < 0) {
    const header = ['// ==UserScript==']
    for (const [key, values] of replacements) {
      if (!values) continue
      for (const value of values) header.push(`// @${key} ${value}`)
    }
    header.push('// ==/UserScript==')
    return `${header.join('\n')}\n\n${text}`
  }

  const headerEnd = end >= 0 ? end : lines.length
  const body = lines.slice(headerEnd + 1)
  const handled = new Set<string>()
  const header: string[] = []
  for (const line of lines.slice(start + 1, headerEnd)) {
    const match = /^\s*\/\/\s*@([A-Za-z0-9_:.-]+)(?:\s+(.*))?$/.exec(line)
    if (!match) {
      header.push(line)
      continue
    }
    const key = match[1].toLowerCase()
    if (!replacements.has(key)) {
      header.push(line)
      continue
    }
    if (handled.has(key)) continue
    handled.add(key)
    const values = replacements.get(key)
    if (!values) continue
    for (const value of values) header.push(`// @${key} ${value}`)
  }
  for (const [key, values] of replacements) {
    if (handled.has(key) || !values) continue
    for (const value of values) header.push(`// @${key} ${value}`)
  }

  const rebuilt = ['// ==UserScript==', ...header, '// ==/UserScript==']
  return [...rebuilt, ...body].join('\n')
}

function applyPatch(patch: Record<string, unknown>): void {
  const next = patchHeader(editor ? editor.getValue() : code.value, patch)
  setCode(next)
}

function save(): void {
  const value = editor ? editor.getValue() : code.value
  clearDraft(draftKey.value)
  emit('save', value)
}

function requestClose(): void {
  if (code.value !== props.source && !window.confirm(t('editor.unsaved'))) return
  emit('close')
}

function restoreDraft(): void {
  if (!draftNotice.value) return
  setCode(draftNotice.value.source)
  draftNotice.value = null
}

function discardDraft(): void {
  clearDraft(draftKey.value)
  draftNotice.value = null
}

onMounted(() => {
  if (!host.value) return
  editor = createSkyEditor({
    doc: props.source,
    parent: host.value,
    onChange: (doc) => {
      code.value = doc
      scheduleLint()
      scheduleDraft()
    },
    onSave: save,
  })
  lintNow()
  const draft = loadDraft(draftKey.value)
  if (draft && draft.source !== props.source) draftNotice.value = draft
})

onBeforeUnmount(() => {
  window.clearTimeout(lintTimer)
  window.clearTimeout(draftTimer)
  editor?.destroy()
  editor = null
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
  padding: 24px;
  background: rgba(6, 4, 14, 0.72);
  backdrop-filter: blur(4px);
}

.modal {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(1180px, 100%);
  max-height: 92vh;
  padding: 18px 20px;
  border-radius: var(--sk-radius-l);
  border: 1px solid var(--sk-border);
  background: var(--sk-surface);
  box-shadow: var(--sk-shadow-2);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
}

.badge {
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 20px;
}

.badge.error {
  background: rgba(255, 77, 94, 0.14);
  color: var(--sk-danger);
}

.badge.warn {
  background: rgba(255, 176, 32, 0.14);
  color: var(--sk-warning);
}

.hint {
  margin: 0;
  font-size: 12px;
  color: var(--sk-text-2);
}

.workspace {
  flex: 1;
  min-height: 420px;
  display: flex;
  gap: 12px;
  overflow: hidden;
}

.editor-host {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border-radius: var(--sk-radius-m);
  border: 1px solid var(--sk-border);
  background: var(--sk-bg);
}

.editor-host:focus-within {
  border-color: var(--sk-brand);
}

.panel {
  padding: 10px 12px;
  border-radius: var(--sk-radius-s);
  font-size: 12px;
}

.panel strong {
  display: block;
  margin-bottom: 4px;
}

.panel p {
  margin: 0;
  color: var(--sk-text-2);
}

.panel.info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border: 1px solid var(--sk-border-strong);
  background: var(--sk-bg-2);
}

.panel-actions {
  display: flex;
  gap: 6px;
  flex: none;
}

.panel.warn {
  border: 1px solid rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
  color: var(--sk-warning);
}

.panel.error {
  border: 1px solid rgba(255, 77, 94, 0.35);
  background: rgba(255, 77, 94, 0.08);
  color: var(--sk-danger);
}

.panel.error p {
  color: var(--sk-text-2);
}

.panel ul {
  margin: 4px 0 0;
  padding-left: 18px;
}

.modal-foot {
  display: flex;
  align-items: center;
  gap: 8px;
}

.spacer {
  flex: 1;
}
</style>
