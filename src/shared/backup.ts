import type { PartialDeep, Settings } from './types'

export interface BackupScript {
  source: string
  enabled?: boolean
  order?: number
  sourceUrl?: string
  /** 用于同步冲突判定 */
  updatedAt?: number
  uuid?: string
}

export interface BackupPayload {
  format: 'skymonkey-backup'
  schemaVersion?: number
  appVersion?: string
  exportedAt?: number
  settings?: PartialDeep<Settings>
  scripts: BackupScript[]
}

/** 识别并解析 SkyMonkey 备份文件；非备份格式返回 null */
export function parseBackup(text: string): BackupPayload | null {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{')) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const obj = parsed as Record<string, unknown>
  if (obj.format !== 'skymonkey-backup' || !Array.isArray(obj.scripts)) return null
  const scripts: BackupScript[] = []
  for (const item of obj.scripts) {
    if (!item || typeof item !== 'object') continue
    const source = (item as Record<string, unknown>).source
    if (typeof source !== 'string' || !source) continue
    scripts.push({
      source,
      enabled: !!(item as Record<string, unknown>).enabled,
      order: Number((item as Record<string, unknown>).order) || 0,
      sourceUrl: (item as Record<string, unknown>).sourceUrl as string | undefined,
      updatedAt: Number((item as Record<string, unknown>).updatedAt) || undefined,
      uuid: (item as Record<string, unknown>).uuid as string | undefined,
    })
  }
  return {
    format: 'skymonkey-backup',
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
    appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : undefined,
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : undefined,
    settings: (obj.settings as PartialDeep<Settings>) ?? undefined,
    scripts,
  }
}
