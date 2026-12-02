import { describe, expect, it } from 'vitest'
import { classifyChange, compareVersions } from '@/shared/versions'

describe('compareVersions', () => {
  it('按数字段比较', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBe(1)
    expect(compareVersions('2.0', '2.0.0')).toBe(0)
    expect(compareVersions('0.9', '1.0.0')).toBe(-1)
  })

  it('忽略非法段并按 0 处理', () => {
    expect(compareVersions('1.x.3', '1.0.3')).toBe(0)
  })
})

describe('classifyChange', () => {
  it('区分安装 / 更新 / 降级 / 重装', () => {
    expect(classifyChange('1.0.0')).toBe('install')
    expect(classifyChange('1.2.0', '1.1.9')).toBe('update')
    expect(classifyChange('1.0.0', '1.2.0')).toBe('downgrade')
    expect(classifyChange('1.0.0', '1.0.0')).toBe('reinstall')
  })
})
