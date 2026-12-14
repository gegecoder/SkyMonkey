import { describe, expect, it } from 'vitest'
import { applyHtmlVersion } from '../../scripts/sync-version.mjs'

const html = [
  '<span id="hero-version">v1.0.0</span>',
  '<span id="release-version">v1.0.0</span>',
  '<span data-i18n="foot.copy">© 2026 SkyMonkey · 当前版本 v1.0.0</span>',
  "<script>var APP_VERSION = '1.0.0';</script>",
  '<span>v1.0.0</span>',
].join('\n')

describe('applyHtmlVersion', () => {
  it('只替换版本占位位置', () => {
    const next = applyHtmlVersion(html, '1.2.3')
    expect(next).toContain('<span id="hero-version">v1.2.3</span>')
    expect(next).toContain('<span id="release-version">v1.2.3</span>')
    expect(next).toContain('当前版本 v1.2.3')
    expect(next).toContain("var APP_VERSION = '1.2.3';")
  })

  it('不改动示意界面里演示脚本的版本号', () => {
    const next = applyHtmlVersion(html, '1.2.3')
    expect(next).toContain('<span>v1.0.0</span>')
  })

  it('重复执行结果稳定', () => {
    const once = applyHtmlVersion(html, '1.2.3')
    expect(applyHtmlVersion(once, '1.2.3')).toBe(once)
  })
})
