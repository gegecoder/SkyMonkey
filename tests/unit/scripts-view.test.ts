import { describe, expect, it } from 'vitest'
import { compareVersion, selectScripts, type ScriptsViewOptions } from '@/ui/dashboard/use-scripts-view'
import type { ScriptSummary } from '@/shared/types'

function script(patch: Partial<ScriptSummary> & { uuid: string }): ScriptSummary {
  return {
    name: patch.uuid,
    version: '1.0.0',
    enabled: true,
    state: 'enabled',
    runAt: 'document-end',
    matched: false,
    tags: [],
    matches: [],
    updatedAt: 0,
    ...patch,
  } as ScriptSummary
}

const defaults: ScriptsViewOptions = {
  filter: 'all',
  stateFilter: '',
  search: '',
  sortKey: 'updatedAt',
  sortDir: 'desc',
  locale: 'zh-CN',
}

describe('selectScripts', () => {
  const list = [
    script({ uuid: 'a', name: 'Alpha', version: '1.2.0', updatedAt: 10, matches: ['*://a.com/*'] }),
    script({ uuid: 'b', name: 'Beta', version: '1.10.0', updatedAt: 30, enabled: false, state: 'disabled' }),
    script({ uuid: 'c', name: 'Gamma', updatedAt: 20, deletedAt: 123 }),
  ]

  it('默认视图排除回收站脚本', () => {
    expect(selectScripts(list, defaults).map((item) => item.uuid)).toEqual(['b', 'a'])
  })

  it('回收站视图只保留已删除脚本', () => {
    const result = selectScripts(list, { ...defaults, filter: 'deleted' })
    expect(result.map((item) => item.uuid)).toEqual(['c'])
  })

  it('启用状态过滤只作用一次且结果正确', () => {
    const enabled = selectScripts(list, { ...defaults, stateFilter: 'enabled' })
    expect(enabled.map((item) => item.uuid)).toEqual(['a'])
    const disabled = selectScripts(list, { ...defaults, stateFilter: 'disabled' })
    expect(disabled.map((item) => item.uuid)).toEqual(['b'])
  })

  it('关键词命中名称与匹配站点', () => {
    expect(selectScripts(list, { ...defaults, search: 'a.com' }).map((item) => item.uuid)).toEqual(['a'])
    expect(selectScripts(list, { ...defaults, search: 'BET' }).map((item) => item.uuid)).toEqual(['b'])
  })

  it('按版本号数值排序而非字典序', () => {
    const result = selectScripts(list, { ...defaults, sortKey: 'version', sortDir: 'asc' })
    expect(result.map((item) => item.version)).toEqual(['1.2.0', '1.10.0'])
  })

  it('更新时间为默认排序键，desc 时新的在前', () => {
    expect(selectScripts(list, defaults).map((item) => item.updatedAt)).toEqual([30, 10])
  })
})

describe('compareVersion', () => {
  it('逐段比较并补零', () => {
    expect(compareVersion('1.2.0', '1.10.0')).toBe(-1)
    expect(compareVersion('2.0', '2.0.0')).toBe(0)
    expect(compareVersion('1.0.1-beta', '1.0.1')).toBe(0)
  })
})
