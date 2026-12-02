/** 数据模型版本：设置与脚本记录同源升级时递增 */
export const SCHEMA_VERSION = 2

/** 回收站保留期预设（天），0 表示永久保留 */
export const TRASH_RETENTION_PRESETS = [7, 30, 90, 0] as const

const DAY_MS = 86_400_000

/** 判断回收站条目是否超过保留期；0 或负数表示永久保留 */
export function isTrashExpired(deletedAt: number | undefined, now: number, retentionDays: number): boolean {
  if (!deletedAt || !Number.isFinite(deletedAt)) return false
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) return false
  return now - deletedAt > retentionDays * DAY_MS
}
