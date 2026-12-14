import { describe, expect, it } from 'vitest'
import { staleChunkKeys } from '@/kernel/sync'

describe('staleChunkKeys', () => {
  it('脚本变短时列出多余分块', () => {
    expect(staleChunkKeys('u1', 4, 2)).toEqual(['sk:sync:u1:2', 'sk:sync:u1:3'])
  })

  it('脚本不变长时无需清理', () => {
    expect(staleChunkKeys('u1', 2, 2)).toEqual([])
    expect(staleChunkKeys('u1', 1, 3)).toEqual([])
  })

  it('首次写入（无历史分块）不产生清理项', () => {
    expect(staleChunkKeys('u1', 0, 1)).toEqual([])
  })
})
