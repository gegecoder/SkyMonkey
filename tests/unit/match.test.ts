import { describe, expect, it } from 'vitest'
import { compileMatchPattern, compileUrlRules, isSupportedUrl, matchUrl, scriptMatches } from '@/shared/match'

describe('compileMatchPattern', () => {
  it('解析通配 scheme 与子域通配 host', () => {
    const compiled = compileMatchPattern('*://*.example.com/*')
    expect(compiled).not.toBeNull()
    expect(compiled!.chrome).toBe('*://*.example.com/*')
    expect(compiled!.regex.test('https://example.com/a')).toBe(true)
    expect(compiled!.regex.test('https://www.example.com/a')).toBe(true)
    expect(compiled!.regex.test('https://deep.www.example.com/a')).toBe(true)
    expect(compiled!.regex.test('https://evilexample.com/a')).toBe(false)
    expect(compiled!.regex.test('http://example.com:8080/a')).toBe(true)
  })

  it('保留路径通配', () => {
    const compiled = compileMatchPattern('https://example.com/path/*')
    expect(compiled!.regex.test('https://example.com/path/a/b')).toBe(true)
    expect(compiled!.regex.test('https://example.com/other')).toBe(false)
  })

  it('支持 <all_urls> 与 file 协议', () => {
    const all = compileMatchPattern('<all_urls>')
    expect(all!.chrome).toBe('<all_urls>')
    expect(all!.regex.test('ftp://example.com/x')).toBe(true)

    const file = compileMatchPattern('file:///*')
    expect(file!.regex.test('file:///C:/a.html')).toBe(true)
    expect(file!.regex.test('https://example.com')).toBe(false)
  })

  it('非法模式返回 null', () => {
    expect(compileMatchPattern('example.com/*')).toBeNull()
    expect(compileMatchPattern('')).toBeNull()
  })
})

describe('compileUrlRules', () => {
  it('@match 与 @include 共同构成包含规则', () => {
    const rules = compileUrlRules({
      matches: ['https://a.example/*'],
      includes: ['*://b.example/*'],
      excludes: ['https://a.example/private/*'],
    })
    expect(rules.chromeMatches).toEqual(['https://a.example/*'])
    expect(rules.include).toHaveLength(2)
    expect(rules.exclude).toHaveLength(1)
  })

  it('仅 @include 时推断 match pattern', () => {
    const rules = compileUrlRules({
      matches: [],
      includes: ['*://*.foo.com/*'],
      excludes: [],
    })
    expect(rules.chromeMatches).toEqual(['*://*.foo.com/*'])
  })

  it('无法推断时回退到 <all_urls>', () => {
    const rules = compileUrlRules({
      matches: [],
      includes: ['/^https:\\/\\/x\\.com\\/.*$/'],
      excludes: [],
    })
    expect(rules.chromeMatches).toEqual(['<all_urls>'])
    expect(matchUrl(rules, 'https://x.com/a')).toBe(true)
    expect(matchUrl(rules, 'https://y.com/a')).toBe(false)
  })
})

describe('matchUrl', () => {
  it('exclude 优先于 include', () => {
    const rules = compileUrlRules({
      matches: ['*://*/*'],
      includes: [],
      excludes: ['*://*.blocked.com/*'],
    })
    expect(matchUrl(rules, 'https://ok.com/a')).toBe(true)
    expect(matchUrl(rules, 'https://sub.blocked.com/a')).toBe(false)
  })

  it('忽略浏览器内部页面', () => {
    const rules = compileUrlRules({ matches: ['<all_urls>'], includes: [], excludes: [] })
    expect(isSupportedUrl('about:blank')).toBe(false)
    expect(matchUrl(rules, 'about:blank')).toBe(false)
    expect(matchUrl(rules, 'chrome://extensions')).toBe(false)
    expect(matchUrl(rules, 'https://example.com')).toBe(true)
  })

  it('scriptMatches 支持正则 include', () => {
    expect(
      scriptMatches(
        { matches: [], includes: ['/^https:\\/\\/example\\.com\\/watch\\?v=\\d+$/'], excludes: [] },
        'https://example.com/watch?v=123',
      ),
    ).toBe(true)
    expect(
      scriptMatches(
        { matches: [], includes: ['/^https:\\/\\/example\\.com\\/watch\\?v=\\d+$/'], excludes: [] },
        'https://example.com/watch?v=abc',
      ),
    ).toBe(false)
  })
})
