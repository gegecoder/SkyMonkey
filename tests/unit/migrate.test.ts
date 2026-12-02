import { describe, expect, it } from 'vitest'
import { migrateScriptRecord } from '@/shared/migrate'
import { SCHEMA_VERSION } from '@/shared/trash'
import type { ScriptRecord } from '@/shared/types'

const legacyRecord = {
  uuid: 'u-1',
  source: 'console.log(1)',
  enabled: undefined,
  order: 'oops',
  createdAt: 0,
  updatedAt: 0,
  schemaVersion: 1,
  meta: {
    name: '',
    matches: undefined,
    grants: [' GM_addStyle ', ''],
    runAt: 'whenever',
  },
} as unknown as ScriptRecord

describe('migrateScriptRecord', () => {
  it('把 v1 记录补齐为当前 schema', () => {
    const { record, migrated } = migrateScriptRecord(legacyRecord)
    expect(migrated).toBe(true)
    expect(record.schemaVersion).toBe(SCHEMA_VERSION)
    expect(record.meta.name).toBe('未命名脚本')
    expect(record.meta.matches).toEqual([])
    expect(record.meta.grants).toEqual(['GM_addStyle'])
    expect(record.meta.runAt).toBe('document-idle')
    expect(record.enabled).toBe(true)
    expect(record.order).toBe(0)
    expect(record.meta.warnings).toEqual([])
  })

  it('重复迁移是幂等的', () => {
    const first = migrateScriptRecord(legacyRecord).record
    const second = migrateScriptRecord(first)
    expect(second.migrated).toBe(false)
    expect(second.record).toBe(first)
  })

  it('已是当前版本时不改写记录', () => {
    const current: ScriptRecord = {
      ...legacyRecord,
      schemaVersion: SCHEMA_VERSION,
      meta: { ...legacyRecord.meta, matches: [], grants: [], runAt: 'document-idle' },
    }
    expect(migrateScriptRecord(current).migrated).toBe(false)
  })
})
