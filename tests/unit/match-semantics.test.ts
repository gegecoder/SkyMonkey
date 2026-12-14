import { describe, expect, it } from 'vitest'
import { compileMatchPattern, compileUrlRules, matchUrl } from '@/shared/match'

function matches(pattern: string, url: string): boolean {
  return matchUrl(compileUrlRules({ matches: [pattern], includes: [], excludes: [] }), url)
}

describe('@match 匹配语义', () => {
  it('通配子域同时命中根域与多级子域', () => {
    expect(matches('*://*.example.com/*', 'https://example.com/')).toBe(true)
    expect(matches('*://*.example.com/*', 'https://a.b.example.com/x')).toBe(true)
    expect(matches('*://*.example.com/*', 'https://badexample.com/x')).toBe(false)
  })

  it('忽略 hash，SPA 路由仍能命中', () => {
    expect(matches('https://example.com/app', 'https://example.com/app#/route')).toBe(true)
    expect(matches('https://example.com/*', 'https://example.com/#/route')).toBe(true)
  })

  it('query 参与匹配，精确路径不吞掉查询串', () => {
    expect(matches('https://example.com/app', 'https://example.com/app?tab=1')).toBe(false)
    expect(matches('https://example.com/app*', 'https://example.com/app?tab=1')).toBe(true)
    expect(matches('https://example.com/*.js', 'https://example.com/a.js?v=1')).toBe(false)
  })

  it('scheme 与大小写敏感的路径一致', () => {
    expect(matches('https://example.com/*', 'http://example.com/x')).toBe(false)
    expect(matches('*://*/*', 'http://a.b/c')).toBe(true)
    expect(matches('https://example.com/*.js', 'https://example.com/a.js')).toBe(true)
  })
})

describe('@match 转 Chrome 注册模式', () => {
  it('带端口的规则剥离端口，避免 Chrome 注册失败', () => {
    expect(compileMatchPattern('http://localhost:3000/*')?.chrome).toBe('http://localhost/*')
    expect(matches('http://localhost:3000/*', 'http://localhost:3000/a')).toBe(true)
    expect(matches('http://localhost:3000/*', 'http://localhost:4000/a')).toBe(false)
  })

  it('保留可注册的通配 host', () => {
    expect(compileMatchPattern('*://*.example.com/*')?.chrome).toBe('*://*.example.com/*')
    expect(compileMatchPattern('<all_urls>')?.chrome).toBe('<all_urls>')
  })

  it('含 query 或无法表达为 match pattern 时不返回 chrome 模式', () => {
    expect(compileMatchPattern('https://example.com/app?x=1')?.chrome).toBe('')
  })
})
