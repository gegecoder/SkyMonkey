import type { LogEntry } from './db'
import { getDb } from './db'
import type { LogView } from '../shared/types'
import { getScript } from './scripts-repo'

/** 环状缓冲上限：仅保留最近 500 条 */
export const MAX_LOGS = 500

/** 内存中的条数缓存：避免每次写日志都全量扫描 key */
let knownCount: number | null = null

async function countOf(db: Awaited<ReturnType<typeof getDb>>): Promise<number> {
  if (knownCount === null) knownCount = await db.count('logs')
  return knownCount
}

export async function addLog(
  level: LogEntry['level'],
  message: string,
  options: { uuid?: string; detail?: unknown } = {},
): Promise<void> {
  const entry: LogEntry = {
    time: Date.now(),
    level,
    message: String(message).slice(0, 4000),
    uuid: options.uuid,
    detail: options.detail,
  }
  try {
    const db = await getDb()
    await db.add('logs', entry)
    knownCount = (await countOf(db)) + 1
    if (knownCount > MAX_LOGS) {
      // 按时间索引删最旧的一批，避免 getAllKeys 全量读取
      const overflow = knownCount - MAX_LOGS
      let removed = 0
      const tx = db.transaction('logs', 'readwrite')
      let cursor = await tx.store.index('by-time').openCursor()
      while (cursor && removed < overflow) {
        await cursor.delete()
        removed++
        cursor = await cursor.continue()
      }
      await tx.done
      knownCount -= removed
    }
  } catch {
    knownCount = null
    /* 日志失败不影响主流程 */
  }
  try {
    const label = `[SkyMonkey][${level}]`
    if (level === 'error') console.error(label, message)
    else if (level === 'warn') console.warn(label, message)
    else console.log(label, message)
  } catch {
    /* 忽略 */
  }
}

export async function listLogs(options: { limit?: number; uuid?: string } = {}): Promise<LogView[]> {
  const db = await getDb()
  const limit = Math.min(MAX_LOGS, Math.max(1, Number(options.limit) || MAX_LOGS))
  const entries = await db.getAll('logs')
  const names = new Map<string, string>()
  const out: LogView[] = []
  for (const entry of entries) {
    if (options.uuid && entry.uuid !== options.uuid) continue
    let scriptName: string | undefined
    if (entry.uuid) {
      if (!names.has(entry.uuid)) {
        const record = await getScript(entry.uuid)
        names.set(entry.uuid, record?.meta.name ?? '')
      }
      scriptName = names.get(entry.uuid) || undefined
    }
    out.push({
      id: entry.id,
      time: entry.time,
      level: entry.level,
      uuid: entry.uuid,
      scriptName,
      message: entry.message,
      detail: entry.detail,
    })
  }
  out.sort((a, b) => b.time - a.time)
  return out.slice(0, limit)
}

export async function clearLogs(): Promise<number> {
  const db = await getDb()
  const count = await db.count('logs')
  await db.clear('logs')
  knownCount = 0
  return count
}

export async function exportLogs(): Promise<{ filename: string; payload: unknown }> {
  const entries = await listLogs({ limit: MAX_LOGS })
  return {
    filename: `skymonkey-logs-${new Date().toISOString().slice(0, 10)}.json`,
    payload: {
      format: 'skymonkey-logs',
      exportedAt: Date.now(),
      count: entries.length,
      logs: entries,
    },
  }
}
