import { SCHEMA_VERSION } from '../shared/trash'
import { APP_VERSION } from '../shared/constants'
import type { Settings, SyncConflict, SyncReport } from '../shared/types'
import { parseBackup } from '../shared/backup'
import { parseMetadata } from '../shared/metadata'
import { getSettings, patchSettings } from './settings-store'
import { importScript, listScripts } from './scripts-repo'

const SYNC_PREFIX = 'sk:sync:'
const SYNC_SETTINGS = 'sk:sync:settings'
const SYNC_STATE = 'skymonkey.syncState'
const CHUNK_SIZE = 7000
const REMOTE_FILE = 'skymonkey-sync.json'

interface RemoteMeta {
  uuid: string
  name: string
  version: string
  enabled: boolean
  updatedAt: number
  sourceUrl?: string
  chunks: number
}

interface SyncState {
  lastSyncAt?: number
  lastReport?: SyncReport
}

export interface SyncStatus {
  browser: { enabled: boolean; lastSyncAt?: number }
  webdav: { enabled: boolean; url: string; auto: boolean; intervalMinutes: number; lastSyncAt?: number }
  lastReport?: SyncReport
  schemaVersion: number
}

async function readState(): Promise<SyncState> {
  try {
    const data = await chrome.storage.local.get(SYNC_STATE)
    const raw = data[SYNC_STATE]
    if (raw && typeof raw === 'object') return raw as SyncState
  } catch {
    /* 忽略 */
  }
  return {}
}

async function writeState(state: SyncState): Promise<void> {
  try {
    await chrome.storage.local.set({ [SYNC_STATE]: state })
  } catch {
    /* 忽略 */
  }
}

function chunk(source: string): string[] {
  const out: string[] = []
  for (let i = 0; i < source.length; i += CHUNK_SIZE) out.push(source.slice(i, i + CHUNK_SIZE))
  return out.length > 0 ? out : ['']
}

/** 脚本变短后遗留的分块键：不清理会一直占用 storage.sync 配额 */
export function staleChunkKeys(uuid: string, prevChunks: number, nextChunks: number): string[] {
  const stale: string[] = []
  for (let i = Math.max(0, nextChunks); i < Math.max(0, prevChunks); i++) stale.push(`${SYNC_PREFIX}${uuid}:${i}`)
  return stale
}

async function readRemoteScripts(): Promise<Map<string, { meta: RemoteMeta; source: string }>> {
  const out = new Map<string, { meta: RemoteMeta; source: string }>()
  let all: Record<string, unknown>
  try {
    all = await chrome.storage.sync.get(null)
  } catch {
    return out
  }
  for (const [key, value] of Object.entries(all)) {
    if (!key.startsWith(`${SYNC_PREFIX}`) || key === SYNC_SETTINGS) continue
    if (!key.endsWith(':meta')) continue
    const meta = value as RemoteMeta
    if (!meta || !meta.uuid) continue
    let source = ''
    for (let i = 0; i < (meta.chunks || 0); i++) {
      const part = all[`${SYNC_PREFIX}${meta.uuid}:${i}`]
      if (typeof part === 'string') source += part
    }
    out.set(meta.uuid, { meta, source })
  }
  return out
}

async function writeRemoteScript(
  record: {
    uuid: string
    source: string
    enabled: boolean
    updatedAt: number
    sourceUrl?: string
    meta: { name: string; version: string }
  },
  prevChunks = 0,
): Promise<void> {
  const parts = chunk(record.source)
  const items: Record<string, unknown> = {}
  parts.forEach((part, index) => {
    items[`${SYNC_PREFIX}${record.uuid}:${index}`] = part
  })
  const meta: RemoteMeta = {
    uuid: record.uuid,
    name: record.meta.name,
    version: record.meta.version,
    enabled: record.enabled,
    updatedAt: record.updatedAt,
    sourceUrl: record.sourceUrl,
    chunks: parts.length,
  }
  items[`${SYNC_PREFIX}${record.uuid}:meta`] = meta
  try {
    await chrome.storage.sync.set(items)
  } catch (err) {
    throw new Error(
      `浏览器同步写入失败：${err instanceof Error ? err.message : String(err)}（chrome.storage.sync 单项上限 8KB、总量 100KB，较大的脚本请改用 WebDAV 同步）`,
    )
  }
  const stale = staleChunkKeys(record.uuid, prevChunks, parts.length)
  if (stale.length > 0) {
    try {
      await chrome.storage.sync.remove(stale)
    } catch {
      /* 清理失败不影响本次同步结果 */
    }
  }
}

function conflictOf(local: { uuid: string; meta: { name: string }; updatedAt: number }, remote: RemoteMeta): SyncConflict {
  return {
    uuid: local.uuid,
    name: local.meta.name,
    localUpdatedAt: local.updatedAt,
    remoteUpdatedAt: remote.updatedAt,
  }
}

/** 浏览器同步：远端较新则拉取，本地较新则推送，双方都超出上次同步时间视为冲突 */
export async function syncBrowserNow(): Promise<SyncReport> {
  const state = await readState()
  const remote = await readRemoteScripts()
  const local = await listScripts()
  const conflicts: SyncConflict[] = []
  let pushed = 0
  let pulled = 0

  for (const record of local) {
    const item = remote.get(record.uuid)
    if (!item) {
      await writeRemoteScript(record)
      pushed++
      continue
    }
    const localNewer = record.updatedAt > item.meta.updatedAt
    const remoteNewer = item.meta.updatedAt > record.updatedAt
    const bothChanged =
      !!state.lastSyncAt && record.updatedAt > state.lastSyncAt && item.meta.updatedAt > state.lastSyncAt
    if (bothChanged && localNewer) {
      conflicts.push(conflictOf(record, item.meta))
      continue
    }
    if (remoteNewer && item.source) {
      await importScript(item.source, {
        uuid: record.uuid,
        enabled: item.meta.enabled,
        sourceUrl: item.meta.sourceUrl,
      })
      pulled++
    } else if (localNewer) {
      await writeRemoteScript(record, item.meta.chunks)
      pushed++
    }
  }

  for (const [uuid, item] of remote) {
    if (local.some((record) => record.uuid === uuid)) continue
    if (!item.source) continue
    await importScript(item.source, { uuid, enabled: item.meta.enabled, sourceUrl: item.meta.sourceUrl })
    pulled++
  }

  const report: SyncReport = {
    ok: true,
    direction: 'both',
    at: Date.now(),
    pushed,
    pulled,
    conflicts,
  }
  await writeState({ lastSyncAt: report.at, lastReport: report })
  return report
}

/** 解决冲突：local 表示把本地覆盖到远端，remote 表示用远端覆盖本地 */
export async function resolveBrowserConflict(uuids: string[], choice: 'local' | 'remote'): Promise<number> {
  const remote = await readRemoteScripts()
  const local = await listScripts()
  let count = 0
  for (const uuid of uuids) {
    const record = local.find((item) => item.uuid === uuid)
    const item = remote.get(uuid)
    if (choice === 'local') {
      if (!record) continue
      await writeRemoteScript(record, item?.meta.chunks ?? 0)
      count++
    } else {
      if (!item || !item.source) continue
      await importScript(item.source, { uuid, enabled: item.meta.enabled, sourceUrl: item.meta.sourceUrl })
      count++
    }
  }
  return count
}

function endpoint(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '')
  if (/\.json$/i.test(trimmed)) return trimmed
  return `${trimmed}/${REMOTE_FILE}`
}

function authHeader(username: string, password: string): Record<string, string> {
  if (!username && !password) return {}
  try {
    return { Authorization: `Basic ${btoa(unescape(encodeURIComponent(`${username}:${password}`)))}` }
  } catch {
    return {}
  }
}

async function fetchWithRetry(url: string, init: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, init)
      if (response.status >= 500 && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
        continue
      }
      return response
    } catch (err) {
      lastError = err
      if (attempt < retries) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

async function buildPayload(): Promise<unknown> {
  const records = await listScripts()
  return {
    format: 'skymonkey-backup',
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: Date.now(),
    settings: await getSettings(),
    scripts: records.map((record) => ({
      source: record.source,
      enabled: record.enabled,
      order: record.order,
      sourceUrl: record.sourceUrl,
      updatedAt: record.updatedAt,
      uuid: record.uuid,
    })),
  }
}

export async function testWebdav(): Promise<{ ok: boolean; error?: string; status?: number }> {
  const settings = await getSettings()
  const wd = settings.sync.webdav
  if (!wd.url) return { ok: false, error: '未填写 WebDAV 地址' }
  try {
    const response = await fetchWithRetry(endpoint(wd.url), {
      method: 'GET',
      headers: authHeader(wd.username, wd.password),
    })
    if (response.status === 401 || response.status === 403) {
      return { ok: false, status: response.status, error: '账号或密码不正确' }
    }
    // 404 表示目录可访问但文件尚未创建，视为连接成功
    return { ok: response.status < 500, status: response.status }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** WebDAV 同步：下载远端备份合并，再上传合并后的完整备份 */
export async function syncWebdavNow(): Promise<SyncReport> {
  const settings = await getSettings()
  const wd = settings.sync.webdav
  if (!wd.url) {
    return { ok: false, direction: 'both', at: Date.now(), pushed: 0, pulled: 0, conflicts: [], error: '未填写 WebDAV 地址' }
  }
  const conflicts: SyncConflict[] = []
  let pulled = 0
  try {
    const response = await fetchWithRetry(endpoint(wd.url), {
      method: 'GET',
      headers: authHeader(wd.username, wd.password),
    })
    if (response.ok) {
      const text = await response.text()
      const backup = parseBackup(text)
      if (backup) {
        const local = await listScripts()
        for (const item of backup.scripts) {
          const remoteUpdatedAt = Number((item as { updatedAt?: number }).updatedAt) || 0
          const remoteUuid = typeof item.uuid === 'string' ? item.uuid : ''
          const remoteMeta = parseMetadata(String(item.source))
          // 优先按 uuid 认定同一脚本，其次回退到 @name/@namespace，避免本地改动后被当成新脚本重复导入
          const existing =
            (remoteUuid ? local.find((record) => record.uuid === remoteUuid) : undefined) ??
            local.find(
              (record) =>
                record.meta.namespace === remoteMeta.namespace && record.meta.name === remoteMeta.name,
            )
          if (existing) {
            if (remoteUpdatedAt > existing.updatedAt + 1000) {
              await importScript(String(item.source), {
                uuid: existing.uuid,
                enabled: item.enabled,
                sourceUrl: item.sourceUrl,
              })
              pulled++
            } else if (existing.updatedAt > remoteUpdatedAt + 1000) {
              conflicts.push({
                uuid: existing.uuid,
                name: existing.meta.name,
                localUpdatedAt: existing.updatedAt,
                remoteUpdatedAt,
              })
            }
          } else {
            await importScript(String(item.source), { enabled: item.enabled, sourceUrl: item.sourceUrl })
            pulled++
          }
        }
        if (backup.settings) await patchSettings(backup.settings as Partial<Settings>)
      }
    } else if (response.status !== 404) {
      throw new Error(`读取失败：HTTP ${response.status}`)
    }

    const payload = await buildPayload()
    const put = await fetchWithRetry(endpoint(wd.url), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader(wd.username, wd.password),
      },
      body: JSON.stringify(payload, null, 2),
    })
    if (!put.ok) throw new Error(`上传失败：HTTP ${put.status}`)

    const report: SyncReport = {
      ok: true,
      direction: 'both',
      at: Date.now(),
      pushed: (payload as { scripts: unknown[] }).scripts.length,
      pulled,
      conflicts,
    }
    const state = await readState()
    await writeState({ ...state, lastSyncAt: report.at, lastReport: report })
    return report
  } catch (err) {
    const report: SyncReport = {
      ok: false,
      direction: 'both',
      at: Date.now(),
      pushed: 0,
      pulled,
      conflicts,
      error: err instanceof Error ? err.message : String(err),
    }
    const state = await readState()
    await writeState({ ...state, lastReport: report })
    return report
  }
}

export async function syncStatus(): Promise<SyncStatus> {
  const settings = await getSettings()
  const state = await readState()
  return {
    browser: { enabled: settings.sync.browser, lastSyncAt: state.lastSyncAt },
    webdav: {
      enabled: settings.sync.webdav.enabled,
      url: settings.sync.webdav.url,
      auto: settings.sync.webdav.auto,
      intervalMinutes: settings.sync.webdav.intervalMinutes,
      lastSyncAt: state.lastSyncAt,
    },
    lastReport: state.lastReport,
    schemaVersion: SCHEMA_VERSION,
  }
}

/** 定时同步（由 alarms 触发） */
export async function runScheduledSync(): Promise<void> {
  const settings = await getSettings()
  if (settings.sync.browser) {
    try {
      await syncBrowserNow()
    } catch {
      /* 定时任务失败不抛出 */
    }
  }
  const wd = settings.sync.webdav
  if (wd.enabled && wd.auto && wd.url) {
    try {
      await syncWebdavNow()
    } catch {
      /* 同上 */
    }
  }
}

/** 供调试与测试：清空浏览器同步数据 */
export async function clearBrowserSync(): Promise<void> {
  try {
    const all = await chrome.storage.sync.get(null)
    const keys = Object.keys(all).filter((key) => key.startsWith(SYNC_PREFIX))
    if (keys.length > 0) await chrome.storage.sync.remove(keys)
  } catch {
    /* 忽略 */
  }
}
