import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { rpc } from './rpc'
import { applyAppearance } from './theme'
import type { Capabilities, ScriptSummary, Settings } from '@/shared/types'

interface ScriptsListResult {
  scripts: ScriptSummary[]
  tabUrl: string
  matchedCount: number
  caps: Capabilities
  settings: Settings
}

export const useAppStore = defineStore('app', () => {
  const scripts = ref<ScriptSummary[]>([])
  const settings = ref<Settings | null>(null)
  const caps = ref<Capabilities | null>(null)
  const tabUrl = ref('')
  const loading = ref(true)
  const error = ref('')

  const runningCount = computed(() => scripts.value.filter((s) => s.state === 'running').length)
  const enabledCount = computed(() => scripts.value.filter((s) => s.enabled).length)

  async function load(tabId?: number): Promise<void> {
    try {
      const result = await rpc.request<ScriptsListResult>('scripts.list', { tabId })
      scripts.value = result.scripts
      settings.value = result.settings
      caps.value = result.caps
      tabUrl.value = result.tabUrl
      error.value = ''
      applyAppearance(result.settings)
    } catch (err) {
      error.value = err instanceof Error ? err.message : String(err)
    } finally {
      loading.value = false
    }
  }

  async function setEnabled(
    uuid: string,
    enabled: boolean,
  ): Promise<{ needsReload: boolean; injected: boolean; reloaded?: number }> {
    const target = scripts.value.find((s) => s.uuid === uuid)
    if (target) {
      target.enabled = enabled
      target.state = enabled ? 'enabled' : 'disabled'
    }
    try {
      const result = await rpc.request<{ needsReload: boolean; injected: boolean; reloaded?: number }>(
        'scripts.setEnabled',
        { uuid, enabled },
      )
      await load()
      return result
    } catch (err) {
      if (target) {
        target.enabled = !enabled
        target.state = !enabled ? 'running' : 'disabled'
      }
      throw err
    }
  }

  async function patchSettings(patch: Partial<Settings>): Promise<void> {
    const next = await rpc.request<Settings>('settings.patch', patch)
    settings.value = next
    applyAppearance(next)
  }

  return {
    scripts,
    settings,
    caps,
    tabUrl,
    loading,
    error,
    runningCount,
    enabledCount,
    load,
    setEnabled,
    patchSettings,
  }
})
