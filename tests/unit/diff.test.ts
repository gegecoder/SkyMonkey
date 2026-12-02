import { describe, expect, it } from 'vitest'
import { diffLines } from '@/shared/diff'

describe('diffLines', () => {
  it('识别新增与删除行', () => {
    const result = diffLines('a\nb\nc', 'a\nc\nd')
    expect(result.removed).toBe(1)
    expect(result.added).toBe(1)
    const kinds = result.lines.map((line) => line.kind)
    expect(kinds).toContain('del')
    expect(kinds).toContain('add')
    expect(kinds.filter((kind) => kind === 'same').length).toBe(2)
  })

  it('相同内容没有差异', () => {
    const result = diffLines('x\ny', 'x\ny')
    expect(result.added).toBe(0)
    expect(result.removed).toBe(0)
    expect(result.truncated).toBe(false)
  })

  it('超大文件截断并标记', () => {
    const before = Array.from({ length: 600 }, (_, i) => `line-${i}`).join('\n')
    const after = `${before}\ntail`
    const result = diffLines(before, after)
    expect(result.truncated).toBe(true)
    expect(result.lines.length).toBeLessThanOrEqual(600)
  })
})
