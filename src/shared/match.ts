import type { ScriptMeta } from './types'

export interface CompiledRules {
  include: RegExp[]
  exclude: RegExp[]
  /** 可交给 chrome.userScripts.register 的 match pattern 列表 */
  chromeMatches: string[]
  excludeMatches: string[]
  /** 无法转换为 match pattern 的原始规则 */
  unsupported: string[]
}

const SUPPORTED_SCHEMES = new Set(['http:', 'https:', 'file:', 'ftp:'])
const MATCH_RE = /^(\*|https?|file|ftp):\/\/([^/]*)(\/.*)$/

const regexCache = new Map<string, RegExp | null>()

/** 规则编译结果缓存：列表 / 面板 / 热注入会反复对同一批脚本求匹配 */
const rulesCache = new Map<string, CompiledRules>()
const RULES_CACHE_LIMIT = 200

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function globToRegex(glob: string): RegExp {
  const source = escapeRegex(glob).replace(/\\\*/g, '.*')
  return new RegExp(`^${source}$`)
}

function cachedRegex(key: string, build: () => RegExp | null): RegExp | null {
  if (regexCache.has(key)) return regexCache.get(key) ?? null
  let value: RegExp | null = null
  try {
    value = build()
  } catch {
    value = null
  }
  regexCache.set(key, value)
  return value
}

export function isSupportedUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return SUPPORTED_SCHEMES.has(parsed.protocol)
  } catch {
    return false
  }
}

/** @match 模式 → 运行时正则 + Chrome match pattern */
export function compileMatchPattern(pattern: string): { regex: RegExp; chrome: string } | null {
  const trimmed = pattern.trim()
  if (!trimmed) return null
  if (trimmed === '<all_urls>') {
    return { regex: /^(?:https?|file|ftp):\/\//, chrome: '<all_urls>' }
  }

  const m = MATCH_RE.exec(trimmed)
  if (!m) return null
  const [, schemeRaw, hostRaw, pathRaw] = m

  if (schemeRaw === 'file') {
    if (hostRaw !== '' && hostRaw !== '*') return null
    const pathRegex = escapeRegex(pathRaw).replace(/\\\*/g, '.*')
    // Chrome 的 match pattern 不比较 hash，运行时同样忽略
    const regex = new RegExp(`^file:\\/\\/${pathRegex}(?:#.*)?$`)
    return { regex, chrome: `file://${pathRaw}` }
  }

  const schemeRegex = schemeRaw === '*' ? 'https?' : escapeRegex(schemeRaw)

  let hostRegex: string
  let chromeHost: string | null
  if (hostRaw === '*' || hostRaw === '') {
    hostRegex = '[^/]+'
    chromeHost = '*'
  } else if (hostRaw.startsWith('*.')) {
    const domain = escapeRegex(hostRaw.slice(2))
    hostRegex = `(?:[^./]+\\.)*${domain}`
    chromeHost = hostRaw
  } else if (hostRaw.includes('*')) {
    hostRegex = escapeRegex(hostRaw).replace(/\\\*/g, '[^/]*')
    chromeHost = null
  } else {
    hostRegex = escapeRegex(hostRaw)
    chromeHost = hostRaw
  }

  const pathRegex = escapeRegex(pathRaw).replace(/\\\*/g, '.*')
  const regex = new RegExp(`^${schemeRegex}:\\/\\/${hostRegex}(?::\\d+)?${pathRegex}(?:#.*)?$`)

  // Chrome 的 match pattern 不支持端口，带端口的规则剥离端口后注册，端口约束交由运行时正则
  const chrome =
    chromeHost && !pathRaw.includes('?')
      ? `${schemeRaw === '*' ? '*' : schemeRaw}://${chromeHost.replace(/:\d+$/, '')}${pathRaw}`
      : ''
  return { regex, chrome }
}

/** 把 @include / @exclude 规则编译为正则（支持 glob 与 /regex/flags） */
export function compileIncludeRule(pattern: string): RegExp | null {
  const trimmed = pattern.trim()
  if (!trimmed) return null

  if (trimmed.length > 2 && trimmed.startsWith('/') && trimmed.lastIndexOf('/') > 0) {
    const last = trimmed.lastIndexOf('/')
    const body = trimmed.slice(1, last)
    const flags = trimmed.slice(last + 1)
    return cachedRegex(`re:${trimmed}`, () => new RegExp(body, flags.replace(/[gy]/g, '')))
  }

  if (trimmed.includes('://') || trimmed.startsWith('*:')) {
    return cachedRegex(`glob:${trimmed}`, () => globToRegex(trimmed))
  }

  if (trimmed.startsWith('//')) {
    const full = `*:${trimmed}`
    return cachedRegex(`glob:${full}`, () => globToRegex(full))
  }

  const full = `*://${trimmed}`
  return cachedRegex(`glob:${full}`, () => globToRegex(full))
}

function inferChromeMatches(includes: string[]): string[] {
  const out: string[] = []
  for (const raw of includes) {
    const pattern = raw.trim()
    if (!pattern || pattern.startsWith('/')) continue
    const withScheme = pattern.includes('://') ? pattern : `*://${pattern.replace(/^\/\//, '')}`
    const m = MATCH_RE.exec(withScheme)
    if (!m) continue
    const [, scheme, host] = m
    if (!host) continue
    const chromeHost = host.startsWith('*.') ? host : host.includes('*') ? null : host
    if (!chromeHost) continue
    out.push(`${scheme === '*' ? '*' : scheme}://${chromeHost.replace(/:\d+$/, '')}/*`)
  }
  return out
}

export function compileUrlRules(meta: Pick<ScriptMeta, 'matches' | 'includes' | 'excludes'>): CompiledRules {
  const cacheKey = [meta.matches.join('\u0001'), meta.includes.join('\u0001'), meta.excludes.join('\u0001')].join('\u0002')
  const cached = rulesCache.get(cacheKey)
  if (cached) {
    // 命中即前移，保持近似的 LRU 顺序
    rulesCache.delete(cacheKey)
    rulesCache.set(cacheKey, cached)
    return cached
  }

  const include: RegExp[] = []
  const exclude: RegExp[] = []
  const chromeMatches: string[] = []
  const excludeMatches: string[] = []
  const unsupported: string[] = []

  for (const pattern of meta.matches) {
    const compiled = compileMatchPattern(pattern)
    if (!compiled) {
      unsupported.push(pattern)
      continue
    }
    include.push(compiled.regex)
    if (compiled.chrome && !chromeMatches.includes(compiled.chrome)) {
      chromeMatches.push(compiled.chrome)
    }
  }

  for (const pattern of meta.includes) {
    const re = compileIncludeRule(pattern)
    if (re) include.push(re)
    else unsupported.push(pattern)
  }

  for (const pattern of meta.excludes) {
    const compiled = compileMatchPattern(pattern)
    if (compiled) {
      exclude.push(compiled.regex)
      if (compiled.chrome) excludeMatches.push(compiled.chrome)
      continue
    }
    const re = compileIncludeRule(pattern)
    if (re) exclude.push(re)
    else unsupported.push(pattern)
  }

  if (chromeMatches.length === 0 && include.length > 0) {
    const inferred = inferChromeMatches(meta.includes)
    if (inferred.length > 0) chromeMatches.push(...inferred)
    else chromeMatches.push('<all_urls>')
  }

  const rules: CompiledRules = { include, exclude, chromeMatches, excludeMatches, unsupported }
  if (rulesCache.size >= RULES_CACHE_LIMIT) {
    const oldest = rulesCache.keys().next()
    if (!oldest.done) rulesCache.delete(oldest.value)
  }
  rulesCache.set(cacheKey, rules)
  return rules
}

export function matchUrl(rules: Pick<CompiledRules, 'include' | 'exclude'>, url: string): boolean {
  if (!isSupportedUrl(url)) return false
  if (rules.exclude.some((re) => re.test(url))) return false
  return rules.include.some((re) => re.test(url))
}

export function scriptMatches(meta: Pick<ScriptMeta, 'matches' | 'includes' | 'excludes'>, url: string): boolean {
  return matchUrl(compileUrlRules(meta), url)
}

/** 判断 URL 是否命中 Chrome match pattern 列表（无法解析的模式一律忽略） */
export function matchesChromePatterns(patterns: string[], url: string): boolean {
  for (const pattern of patterns) {
    const compiled = compileMatchPattern(pattern)
    if (compiled && compiled.regex.test(url)) return true
  }
  return false
}
