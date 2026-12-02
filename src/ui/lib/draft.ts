const PREFIX = 'skymonkey.draft.'

export interface Draft {
  source: string
  /** 草稿对应的原始内容哈希，用于判断是否真的修改过 */
  baseLength: number
  at: number
}

export function saveDraft(uuid: string, source: string, baseLength: number): void {
  try {
    localStorage.setItem(PREFIX + uuid, JSON.stringify({ source, baseLength, at: Date.now() } satisfies Draft))
  } catch {
    /* 配额不足时忽略 */
  }
}

export function loadDraft(uuid: string): Draft | null {
  try {
    const raw = localStorage.getItem(PREFIX + uuid)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Draft
    if (!parsed || typeof parsed.source !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

export function clearDraft(uuid: string): void {
  try {
    localStorage.removeItem(PREFIX + uuid)
  } catch {
    /* 忽略 */
  }
}
