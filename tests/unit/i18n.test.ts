import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALE,
  LOCALES,
  MESSAGE_KEYS,
  SUPPORTED_LOCALES,
  detectLocale,
  hasMessage,
  localeMeta,
  translate,
} from '@/shared/i18n'

describe('i18n', () => {
  it('提供中英文文案', () => {
    expect(translate('zh-CN', 'common.cancel')).toBe('取消')
    expect(translate('en', 'common.cancel')).toBe('Cancel')
  })

  it('支持参数插值', () => {
    expect(translate('zh-CN', 'popup.statusLoaded', { loaded: 3, active: 2 })).toContain('3')
    expect(translate('en', 'common.days', { days: 7 })).toContain('7')
  })

  it('缺失键回退为键名', () => {
    expect(translate('zh-CN', 'not.exists')).toBe('not.exists')
    expect(hasMessage('common.save')).toBe(true)
    expect(hasMessage('not.exists')).toBe(false)
  })

  it('语言注册表与默认语言一致', () => {
    expect(SUPPORTED_LOCALES).toContain(DEFAULT_LOCALE)
    expect(LOCALES).toHaveLength(SUPPORTED_LOCALES.length)
    for (const item of LOCALES) {
      expect(item.label.length).toBeGreaterThan(0)
      expect(item.htmlLang.length).toBeGreaterThan(0)
    }
    expect(localeMeta('en').htmlLang).toBe('en')
  })

  it('每条文案都覆盖全部已登记语言', () => {
    const missing: string[] = []
    for (const key of MESSAGE_KEYS) {
      for (const locale of SUPPORTED_LOCALES) {
        if (translate(locale, key) === key) missing.push(`${key}@${locale}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('按浏览器语言推断界面语言', () => {
    expect(detectLocale('zh-CN')).toBe('zh-CN')
    expect(detectLocale('zh-TW')).toBe('zh-CN')
    expect(detectLocale('en-US')).toBe('en')
    expect(detectLocale('ja-JP')).toBe('en')
    expect(detectLocale('')).toBe('en')
  })

  it('关键界面文案均有英文', () => {
    const keys = [
      'nav.scripts',
      'nav.settings',
      'nav.tools',
      'scripts.title',
      'settings.title',
      'install.title',
      'editor.title',
      'detail.overview',
      'cmd.placeholder',
    ]
    for (const key of keys) {
      expect(hasMessage(key)).toBe(true)
      expect(translate('en', key)).not.toBe(key)
    }
  })
})
