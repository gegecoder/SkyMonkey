import { migrateScriptRecord } from '../shared/migrate'
import { SCHEMA_VERSION } from '../shared/trash'
import { listScripts, putScript } from './scripts-repo'
import { getSettings, saveSettings } from './settings-store'

export interface MigrationReport {
  /** 升级的脚本数量 */
  scripts: number
  /** 设置是否被写回为当前版本 */
  settings: boolean
}

/** 同源升级：把旧版本的脚本记录与设置原地迁移到当前 schema */
export async function runMigrations(): Promise<MigrationReport> {
  let scripts = 0
  const all = await listScripts({ includeDeleted: true })
  for (const record of all) {
    const { record: next, migrated } = migrateScriptRecord(record)
    if (!migrated) continue
    await putScript(next)
    scripts++
  }

  let settingsDone = false
  try {
    const raw = await chrome.storage.local.get('skymonkey.settings')
    const stored = raw['skymonkey.settings'] as { schemaVersion?: number } | undefined
    if (!stored || Number(stored.schemaVersion) !== SCHEMA_VERSION) {
      await saveSettings(await getSettings())
      settingsDone = true
    }
  } catch {
    /* storage 不可用时忽略，下次启动再试 */
  }

  return { scripts, settings: settingsDone }
}
