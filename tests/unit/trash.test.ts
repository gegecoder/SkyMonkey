import { describe, expect, it } from 'vitest'
import { isTrashExpired } from '@/shared/trash'

const DAY = 86_400_000

describe('isTrashExpired', () => {
  it('未删除或永久保留时不过期', () => {
    expect(isTrashExpired(undefined, Date.now(), 30)).toBe(false)
    expect(isTrashExpired(Date.now() - 400 * DAY, Date.now(), 0)).toBe(false)
  })

  it('按保留天数判断', () => {
    const now = Date.now()
    expect(isTrashExpired(now - 29 * DAY, now, 30)).toBe(false)
    expect(isTrashExpired(now - 31 * DAY, now, 30)).toBe(true)
    expect(isTrashExpired(now - 8 * DAY, now, 7)).toBe(true)
  })

  it('非法保留值视为永久保留', () => {
    const now = Date.now()
    expect(isTrashExpired(now - 400 * DAY, now, Number.NaN)).toBe(false)
    expect(isTrashExpired(now - 400 * DAY, now, -7)).toBe(false)
  })
})
