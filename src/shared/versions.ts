export type InstallChange = 'install' | 'update' | 'downgrade' | 'reinstall'

/** 语义化版本比较：仅比较数字段，缺失段按 0 处理 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[.-]/).map((x) => Number.parseInt(x, 10))
  const pb = b.split(/[.-]/).map((x) => Number.parseInt(x, 10))
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const x = Number.isFinite(pa[i]) ? pa[i] : 0
    const y = Number.isFinite(pb[i]) ? pb[i] : 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

/** 根据已安装版本判定安装类型 */
export function classifyChange(next: string, current?: string): InstallChange {
  if (current === undefined) return 'install'
  const cmp = compareVersions(next, current)
  if (cmp > 0) return 'update'
  if (cmp < 0) return 'downgrade'
  return 'reinstall'
}
