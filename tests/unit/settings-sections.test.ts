import { describe, expect, it } from 'vitest'
import { SETTING_SECTIONS, filterSettingSections, hasSettingHit } from '@/ui/dashboard/settings-sections'

describe('filterSettingSections', () => {
  it('空关键词返回全部分节', () => {
    expect(filterSettingSections('   ')).toHaveLength(SETTING_SECTIONS.length)
  })

  it('支持中英文混合关键词', () => {
    expect(filterSettingSections('主题').map((section) => section.id)).toEqual(['sec-appearance'])
    expect(filterSettingSections('SOUND').map((section) => section.id)).toEqual(['sec-fx'])
  })

  it('未命中时返回空列表', () => {
    expect(filterSettingSections('不存在的设置')).toEqual([])
    expect(hasSettingHit('不存在的设置')).toBe(false)
    expect(hasSettingHit('回收站')).toBe(true)
  })
})
