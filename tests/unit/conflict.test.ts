import { describe, expect, it } from 'vitest'
import { collectGlobals, collectSelectors, findConflicts, patternsOverlap } from '../../src/shared/conflict'
import { parseMetadata } from '../../src/shared/metadata'
import type { ScriptRecord } from '../../src/shared/types'

function makeRecord(source: string, overrides: Partial<ScriptRecord> = {}): ScriptRecord {
  return {
    uuid: overrides.uuid ?? Math.random().toString(36).slice(2),
    meta: parseMetadata(source),
    source,
    enabled: true,
    order: 0,
    createdAt: 1,
    updatedAt: 1,
    schemaVersion: 1,
    ...overrides,
  }
}

function script(name: string, match: string, body = '', extra = ''): string {
  return `// ==UserScript==
// @name         ${name}
// @version      1.0.0
// @match        ${match}
${extra}// ==/UserScript==

${body}
`
}

describe('patternsOverlap', () => {
  it('识别相同域名与通配域名', () => {
    expect(patternsOverlap('*://example.com/*', 'https://example.com/path')).toBe(true)
    expect(patternsOverlap('*://*.example.com/*', '*://example.com/*')).toBe(true)
    expect(patternsOverlap('*://*.a.com/*', '*://*.b.com/*')).toBe(false)
  })

  it('识别路径前缀重叠', () => {
    expect(patternsOverlap('*://a.com/docs/*', '*://a.com/docs/api/*')).toBe(true)
    expect(patternsOverlap('*://a.com/news/*', '*://a.com/docs/*')).toBe(false)
  })
})

describe('冲突检测', () => {
  it('检测匹配范围重叠与全局变量同名', () => {
    const target = makeRecord(script('A', '*://example.com/*', 'window.skA = 1'))
    const other = makeRecord(script('B', '*://*.example.com/*', 'window.skA = 2'))
    const conflicts = findConflicts(target, [other])
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0].kinds).toContain('match')
    expect(conflicts[0].kinds).toContain('global')
    expect(conflicts[0].details).toContain('skA')
  })

  it('检测重复依赖与相同选择器', () => {
    const dep = '// @require      https://cdn.example.com/lib.js'
    const target = makeRecord(script('A', '*://a.com/*', "document.querySelector('#app')", `${dep}\n`))
    const other = makeRecord(script('B', '*://b.com/*', "document.querySelector('#app')", `${dep}\n`))
    const conflicts = findConflicts(target, [other])
    expect(conflicts[0].kinds).toContain('requires')
    expect(conflicts[0].kinds).toContain('selector')
  })

  it('无交集时返回空', () => {
    const target = makeRecord(script('A', '*://a.com/*'))
    const other = makeRecord(script('B', '*://b.com/*'))
    expect(findConflicts(target, [other])).toHaveLength(0)
  })

  it('忽略自身与回收站脚本', () => {
    const target = makeRecord(script('A', '*://a.com/*'), { uuid: 'same' })
    const deleted = makeRecord(script('A', '*://a.com/*'), { uuid: 'gone', deletedAt: Date.now() })
    expect(findConflicts(target, [target, deleted])).toHaveLength(0)
  })
})

describe('静态提取', () => {
  it('提取全局变量名', () => {
    const globals = collectGlobals('window.foo = 1; unsafeWindow.bar = 2; globalThis.baz = 3; window.x == 1')
    expect([...globals].sort()).toEqual(['bar', 'baz', 'foo'])
  })

  it('提取选择器字面量', () => {
    const selectors = collectSelectors("document.querySelector('.a'); document.querySelectorAll('#b')")
    expect([...selectors].sort()).toEqual(['#b', '.a'])
  })
})
