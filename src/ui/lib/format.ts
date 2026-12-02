export function iconHue(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 360
  return hash
}

export function iconInitial(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return Array.from(trimmed)[0].toUpperCase()
}

export function iconStyle(seed: string): Record<string, string> {
  const hue = iconHue(seed)
  return {
    background: `linear-gradient(135deg, hsl(${hue} 62% 46%), hsl(${(hue + 42) % 360} 58% 32%))`,
  }
}

export function relativeTime(timestamp?: number, locale: 'zh-CN' | 'en' = 'zh-CN'): string {
  if (!timestamp) return '—'
  const diff = Date.now() - timestamp
  const en = locale === 'en'
  if (diff < 60_000) return en ? 'just now' : '刚刚'
  if (diff < 3_600_000) {
    const n = Math.floor(diff / 60_000)
    return en ? `${n} min ago` : `${n} 分钟前`
  }
  if (diff < 86_400_000) {
    const n = Math.floor(diff / 3_600_000)
    return en ? `${n} h ago` : `${n} 小时前`
  }
  if (diff < 30 * 86_400_000) {
    const n = Math.floor(diff / 86_400_000)
    return en ? `${n} d ago` : `${n} 天前`
  }
  return new Date(timestamp).toLocaleDateString(locale)
}

export function urlHosts(matches: string[], locale: 'zh-CN' | 'en' = 'zh-CN'): string {
  const hosts = new Set<string>()
  for (const pattern of matches) {
    const m = /^[^:]+:\/\/([^/]+)/.exec(pattern)
    if (m) hosts.add(m[1])
  }
  if (hosts.size === 0) return '—'
  const list = [...hosts]
  if (list.length <= 2) return list.join(locale === 'en' ? ', ' : '、')
  return locale === 'en'
    ? `${list.slice(0, 2).join(', ')} +${list.length - 2} more`
    : `${list.slice(0, 2).join('、')} 等 ${list.length} 个站点`
}
