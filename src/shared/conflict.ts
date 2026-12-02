import type { ScriptRecord } from './types'

export type ConflictKind = 'match' | 'requires' | 'global' | 'selector'

export interface ScriptConflict {
  uuid: string
  name: string
  kinds: ConflictKind[]
  /** 具体冲突项：域名模式 / 依赖地址 / 全局名 / 选择器 */
  details: string[]
}

/** 粗略提取脚本写入的全局变量名（window.x = / unsafeWindow.x = / globalThis.x =） */
export function collectGlobals(source: string): Set<string> {
  const out = new Set<string>()
  const re = /(?:^|[^\w$.])(?:window|unsafeWindow|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g
  let match: RegExpExecArray | null
  while ((match = re.exec(source)) !== null) out.add(match[1])
  return out
}

/** 粗略提取脚本使用的 DOM 选择器字面量 */
export function collectSelectors(source: string): Set<string> {
  const out = new Set<string>()
  const re = /document\.querySelector(?:All)?\(\s*(['"`])([^'"`\n]+)\1\s*\)/g
  let match: RegExpExecArray | null
  while ((match = re.exec(source)) !== null) out.add(match[2].trim())
  return out
}

interface PatternParts {
  scheme: string
  host: string
  path: string
}

const PATTERN_RE = /^(\*|https?|ftp|file):\/\/([^/]*)(\/.*)?$/i

function parsePattern(raw: string): PatternParts | null {
  const value = raw.trim().toLowerCase()
  if (value === '<all_urls>') return { scheme: '*', host: '*', path: '/*' }
  const match = PATTERN_RE.exec(value)
  if (!match) return null
  return { scheme: match[1], host: match[2], path: match[3] || '/' }
}

function hostOverlap(a: string, b: string): boolean {
  if (a === b) return true
  if (a === '*' || b === '*' || a === '*.' || b === '*.') return true
  const strip = (host: string): string => host.replace(/^\*\./, '')
  const ah = strip(a)
  const bh = strip(b)
  // Chrome 的 *.example.com 同时覆盖 example.com 本身与任意子域
  if (a.startsWith('*.') && (bh === ah || bh.endsWith(`.${ah}`))) return true
  if (b.startsWith('*.') && (ah === bh || ah.endsWith(`.${bh}`))) return true
  return false
}

function pathOverlap(a: string, b: string): boolean {
  if (a === b) return true
  if (a === '/*' || b === '/*' || a === '/' || b === '/') return true
  const literal = (path: string): string => path.split('*')[0]
  const la = literal(a)
  const lb = literal(b)
  return la.startsWith(lb) || lb.startsWith(la)
}

/** 两条 URL 匹配模式是否可能命中同一地址 */
export function patternsOverlap(a: string, b: string): boolean {
  const pa = parsePattern(a)
  const pb = parsePattern(b)
  if (!pa || !pb) return false
  if (!(pa.scheme === '*' || pb.scheme === '*' || pa.scheme === pb.scheme)) return false
  if (!hostOverlap(pa.host, pb.host)) return false
  return pathOverlap(pa.path, pb.path)
}

function normalizeUrl(url: string): string {
  return url.trim().toLowerCase()
}

function patternsOf(record: ScriptRecord): string[] {
  return [...record.meta.matches, ...record.meta.includes]
}

/** 计算目标脚本与其余脚本的静态冲突（不执行代码，纯文本分析） */
export function findConflicts(target: ScriptRecord, others: ScriptRecord[]): ScriptConflict[] {
  const targetPatterns = patternsOf(target)
  const targetGlobals = collectGlobals(target.source)
  const targetSelectors = collectSelectors(target.source)
  const targetRequires = new Set(target.meta.requires.map((item) => normalizeUrl(item.url)))

  const conflicts: ScriptConflict[] = []

  for (const other of others) {
    if (other.uuid === target.uuid || other.deletedAt) continue

    const kinds = new Set<ConflictKind>()
    const details: string[] = []

    const overlaps: string[] = []
    for (const a of targetPatterns) {
      for (const b of patternsOf(other)) {
        if (patternsOverlap(a, b) && !overlaps.includes(a)) overlaps.push(a)
      }
    }
    if (overlaps.length > 0) {
      kinds.add('match')
      details.push(...overlaps.slice(0, 3))
    }

    const sharedRequires = other.meta.requires
      .filter((item) => targetRequires.has(normalizeUrl(item.url)))
      .map((item) => item.url)
    if (sharedRequires.length > 0) {
      kinds.add('requires')
      details.push(...sharedRequires.slice(0, 2))
    }

    if (targetGlobals.size > 0) {
      const shared = [...collectGlobals(other.source)].filter((name) => targetGlobals.has(name))
      if (shared.length > 0) {
        kinds.add('global')
        details.push(...shared.slice(0, 3))
      }
    }

    if (targetSelectors.size > 0) {
      const shared = [...collectSelectors(other.source)].filter((selector) => targetSelectors.has(selector))
      if (shared.length > 0) {
        kinds.add('selector')
        details.push(...shared.slice(0, 2))
      }
    }

    if (kinds.size === 0) continue
    conflicts.push({
      uuid: other.uuid,
      name: other.meta.name,
      kinds: [...kinds],
      details: [...new Set(details)].slice(0, 5),
    })
  }

  return conflicts.sort((a, b) => b.kinds.length - a.kinds.length).slice(0, 20)
}
