import { computed, type Ref } from 'vue'
import type { ScriptSummary } from '@/shared/types'

export type ScriptsFilter = 'all' | 'deleted'
export type ScriptsStateFilter = '' | 'enabled' | 'disabled'
export type ScriptsSortKey = 'name' | 'version' | 'updatedAt' | 'state'
export type ScriptsSortDir = 'asc' | 'desc'

export interface ScriptsViewOptions {
  filter: ScriptsFilter
  stateFilter: ScriptsStateFilter
  search: string
  sortKey: ScriptsSortKey
  sortDir: ScriptsSortDir
  locale: string
}

/** 状态排序权重：异常优先，其次运行中 / 已启用 / 已禁用 */
export function stateWeight(state: string): number {
  const weights: Record<string, number> = { error: 0, running: 1, enabled: 2, disabled: 3 }
  return weights[state] ?? 4
}

export function compareVersion(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0
    const y = pb[i] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

/** 按回收站状态、启用状态、关键词过滤，再按当前列排序 */
export function selectScripts(list: ScriptSummary[], options: ScriptsViewOptions): ScriptSummary[] {
  const keyword = options.search.trim().toLowerCase()
  const filtered = list.filter((script) => {
    const inTrash = !!script.deletedAt
    if (options.filter === 'deleted' ? !inTrash : inTrash) return false
    if (options.stateFilter && script.enabled !== (options.stateFilter === 'enabled')) return false
    if (!keyword) return true
    const haystack = [script.name, script.description ?? '', script.author ?? '', ...script.matches, ...script.tags]
    return haystack.some((item) => item.toLowerCase().includes(keyword))
  })

  const dir = options.sortDir === 'asc' ? 1 : -1
  return filtered.sort((a, b) => {
    let result = 0
    if (options.sortKey === 'name') result = a.name.localeCompare(b.name, options.locale)
    else if (options.sortKey === 'version') result = compareVersion(a.version, b.version)
    else if (options.sortKey === 'state') result = stateWeight(a.state) - stateWeight(b.state)
    else result = a.updatedAt - b.updatedAt
    return result * dir
  })
}

/** 控制台脚本列表的响应式视图 */
export function useScriptsView(
  source: Ref<ScriptSummary[]>,
  filter: Ref<ScriptsFilter>,
  stateFilter: Ref<ScriptsStateFilter>,
  search: Ref<string>,
  sortKey: Ref<ScriptsSortKey>,
  sortDir: Ref<ScriptsSortDir>,
  locale: Ref<string>,
) {
  return computed(() =>
    selectScripts(source.value, {
      filter: filter.value,
      stateFilter: stateFilter.value,
      search: search.value,
      sortKey: sortKey.value,
      sortDir: sortDir.value,
      locale: locale.value,
    }),
  )
}
