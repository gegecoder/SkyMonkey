import { describe, expect, it } from 'vitest'
import { compileUrlRules, matchesChromePatterns } from '@/shared/match'

describe('compileUrlRules 缓存', () => {
  it('相同规则返回同一份编译结果', () => {
    const meta = { matches: ['*://cache.example/*'], includes: [], excludes: [] }
    const first = compileUrlRules(meta)
    const second = compileUrlRules({ ...meta, matches: [...meta.matches] })
    expect(second).toBe(first)
  })

  it('规则变化后不会串用缓存', () => {
    const a = compileUrlRules({ matches: ['*://a.example/*'], includes: [], excludes: [] })
    const b = compileUrlRules({ matches: ['*://b.example/*'], includes: [], excludes: [] })
    expect(b).not.toBe(a)
    expect(a.include[0].test('https://b.example/x')).toBe(false)
    expect(b.include[0].test('https://b.example/x')).toBe(true)
  })
})

describe('matchesChromePatterns', () => {
  it('命中任一模式即通过', () => {
    expect(matchesChromePatterns(['*://*.example.com/*'], 'https://www.example.com/a')).toBe(true)
    expect(matchesChromePatterns(['<all_urls>'], 'http://any.test/')).toBe(true)
  })

  it('不匹配或模式非法时返回 false', () => {
    expect(matchesChromePatterns(['*://*.example.com/*'], 'https://other.test/a')).toBe(false)
    expect(matchesChromePatterns(['非法模式'], 'https://example.com/')).toBe(false)
  })
})
