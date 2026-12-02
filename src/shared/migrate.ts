import { SCHEMA_VERSION } from './trash'
import type { RunAt, ScriptMeta, ScriptRecord } from './types'

const RUN_AT_VALUES: RunAt[] = ['document-start', 'document-end', 'document-body', 'document-idle']

/** 旧版本记录可能缺少字段，迁移时统一补齐为当前结构 */
function normalizeMeta(meta: Partial<ScriptMeta> | undefined): ScriptMeta {
  const raw = meta ?? {}
  const asArray = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : [])
  const runAt = RUN_AT_VALUES.includes(raw.runAt as RunAt) ? (raw.runAt as RunAt) : 'document-idle'
  return {
    name: raw.name || '未命名脚本',
    namespace: raw.namespace,
    version: raw.version || '0.0.0',
    description: raw.description,
    author: raw.author,
    icon: raw.icon,
    icon64: raw.icon64,
    matches: asArray(raw.matches),
    includes: asArray(raw.includes),
    excludes: asArray(raw.excludes),
    requires: asArray(raw.requires),
    resources: asArray(raw.resources),
    grants: asArray(raw.grants)
      .map((grant) => String(grant).trim())
      .filter(Boolean),
    connects: asArray(raw.connects),
    runAt,
    noFrames: raw.noFrames === true,
    unwrap: raw.unwrap === true,
    sandbox: raw.sandbox,
    updateURL: raw.updateURL,
    downloadURL: raw.downloadURL,
    supportURL: raw.supportURL,
    homepage: raw.homepage,
    antifeatures: asArray(raw.antifeatures),
    tags: asArray(raw.tags),
    raw: raw.raw && typeof raw.raw === 'object' ? raw.raw : {},
    warnings: asArray(raw.warnings),
  }
}

export interface ScriptMigration {
  record: ScriptRecord
  migrated: boolean
}

/** 将任意版本的脚本记录升级到当前 schema（纯函数，便于测试） */
export function migrateScriptRecord(input: ScriptRecord): ScriptMigration {
  const version = Number(input.schemaVersion) || 1
  if (version >= SCHEMA_VERSION) {
    return { record: input, migrated: false }
  }
  const record: ScriptRecord = {
    ...input,
    meta: normalizeMeta(input.meta),
    enabled: input.enabled !== false,
    order: Number.isFinite(input.order) ? input.order : 0,
    createdAt: input.createdAt || Date.now(),
    updatedAt: input.updatedAt || input.createdAt || Date.now(),
    schemaVersion: SCHEMA_VERSION,
  }
  return { record, migrated: true }
}
