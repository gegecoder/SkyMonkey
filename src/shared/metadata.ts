import type { RequireItem, ResourceItem, RunAt, SandboxMode, ScriptMeta } from './types'

const HEADER_START = /^\/\/\s*==UserScript==\s*$/i
const HEADER_END = /^\/\/\s*==\/UserScript==\s*$/i
const META_LINE = /^\s*\/\/\s*@([A-Za-z0-9_:.-]+)(?:\s+(.*))?$/

const RUN_AT_ALIASES: Record<string, RunAt> = {
  'document-start': 'document-start',
  'document-end': 'document-end',
  'document-body': 'document-body',
  'document-idle': 'document-idle',
  'start': 'document-start',
  'end': 'document-end',
  'idle': 'document-idle',
}

const SANDBOX_MODES: SandboxMode[] = ['default', 'raw', 'raw+', 'js', '-js', 'js+', 'dom']

function normalizeSandbox(value: string): SandboxMode | undefined {
  const v = value.trim().toLowerCase()
  return (SANDBOX_MODES as string[]).includes(v) ? (v as SandboxMode) : undefined
}

function extractHeaderLines(source: string, warnings: string[]): string[] {
  const lines = source.split(/\r?\n/)
  let start = -1
  let end = -1
  const scanLimit = Math.min(lines.length, 500)

  for (let i = 0; i < scanLimit; i++) {
    const line = lines[i].trim()
    if (start < 0 && HEADER_START.test(line)) {
      start = i
      continue
    }
    if (start >= 0 && HEADER_END.test(line)) {
      end = i
      break
    }
  }

  if (start < 0) {
    // 兼容缺少 ==UserScript== 起始标记的文件，仅扫描文件头部的 @ 行
    const fallback: string[] = []
    for (let i = 0; i < Math.min(lines.length, 60); i++) {
      if (META_LINE.test(lines[i])) fallback.push(lines[i])
      else if (fallback.length > 0 && lines[i].trim() !== '') break
    }
    if (fallback.length > 0) {
      warnings.push('未找到 ==UserScript== 头部块，已按文件头 @ 行尽力解析')
      return fallback
    }
    warnings.push('未找到元数据头部块，脚本可能无法正确匹配站点')
    return []
  }

  if (end < 0) {
    warnings.push('元数据头部缺少 ==/UserScript== 结束标记')
    end = lines.length
  }

  return lines.slice(start + 1, end).filter((l) => META_LINE.test(l))
}

/** 解析 .user.js 源码中的元数据；不抛异常，问题进入 warnings */
export function parseMetadata(source: string): ScriptMeta {
  const warnings: string[] = []
  const raw: Record<string, string[]> = {}

  const matches: string[] = []
  const includes: string[] = []
  const excludes: string[] = []
  const requires: RequireItem[] = []
  const resources: ResourceItem[] = []
  const grants: string[] = []
  const connects: string[] = []
  const tags: string[] = []
  const antifeatures: string[] = []

  let name = ''
  let namespace: string | undefined
  let version = '0.0.0'
  let description: string | undefined
  let author: string | undefined
  let icon: string | undefined
  let icon64: string | undefined
  let runAt: RunAt = 'document-idle'
  let noFrames = false
  let unwrap = false
  let sandbox: SandboxMode | undefined
  let updateURL: string | undefined
  let downloadURL: string | undefined
  let supportURL: string | undefined
  let homepage: string | undefined
  let sawRunAt = false

  const headerLines = extractHeaderLines(source, warnings)

  for (const line of headerLines) {
    const m = META_LINE.exec(line)
    if (!m) continue
    const key = m[1].toLowerCase()
    const value = (m[2] ?? '').trim()
    if (!raw[key]) raw[key] = []
    raw[key].push(value)

    switch (key) {
      case 'name':
        if (value) name = value
        break
      case 'namespace':
        namespace = value || undefined
        break
      case 'version':
        if (value) version = value
        break
      case 'description':
        description = value || undefined
        break
      case 'author':
        author = value || undefined
        break
      case 'icon':
      case 'iconurl':
        icon = value || undefined
        break
      case 'icon64':
      case 'icon64url':
        icon64 = value || undefined
        break
      case 'match':
        if (value) matches.push(value)
        break
      case 'include':
        if (value) includes.push(value)
        break
      case 'exclude':
        if (value) excludes.push(value)
        break
      case 'require': {
        if (!value) break
        const [url, sri] = value.split(/\s+/)
        if (url) requires.push({ url, sri })
        break
      }
      case 'resource': {
        if (!value) break
        const [rname, ...rest] = value.split(/\s+/)
        const url = rest.join(' ')
        if (rname && url) resources.push({ name: rname, url })
        break
      }
      case 'grant': {
        if (!value) break
        const g = value.trim()
        if (!grants.some((x) => x.toLowerCase() === g.toLowerCase())) grants.push(g)
        break
      }
      case 'connect':
      case 'connect-src':
        if (value) connects.push(value)
        break
      case 'run-at': {
        const v = RUN_AT_ALIASES[value.trim().toLowerCase()]
        if (v) {
          runAt = v
          sawRunAt = true
        } else if (value) {
          warnings.push(`无法识别的 @run-at 取值：${value}`)
        }
        break
      }
      case 'noframes':
      case 'noframe':
        noFrames = value.trim().toLowerCase() !== 'false'
        break
      case 'unwrap':
        unwrap = value.trim().toLowerCase() !== 'false'
        break
      case 'sandbox':
      case 'inject-into': {
        const mode = normalizeSandbox(value)
        if (mode) sandbox = mode
        else if (value) warnings.push(`无法识别的沙箱模式：${value}`)
        break
      }
      case 'updateurl':
        updateURL = value || undefined
        break
      case 'downloadurl':
      case 'installurl':
        downloadURL = value || undefined
        break
      case 'supporturl':
        supportURL = value || undefined
        break
      case 'homepage':
      case 'homepageurl':
      case 'website':
        homepage = value || undefined
        break
      case 'antifeature':
        if (value) antifeatures.push(value)
        break
      case 'tag':
        if (value) tags.push(value)
        break
      default:
        break
    }
  }

  if (!name) {
    name = '未命名脚本'
    warnings.push('缺少 @name')
  }
  if (!raw['version']) warnings.push('缺少 @version，已回退为 0.0.0')
  if (matches.length === 0 && includes.length === 0) {
    warnings.push('缺少 @match / @include，脚本不会在任何页面运行')
  }
  if (!sawRunAt) runAt = 'document-idle'

  return {
    name,
    namespace,
    version,
    description,
    author,
    icon,
    icon64,
    matches,
    includes,
    excludes,
    requires,
    resources,
    grants,
    connects,
    runAt,
    noFrames,
    unwrap,
    sandbox,
    updateURL,
    downloadURL,
    supportURL,
    homepage,
    antifeatures,
    tags,
    raw,
    warnings,
  }
}

/** 判断脚本是否声明了某个 GM API（未声明任何 @grant 时按自动授权处理） */
export function isGranted(meta: Pick<ScriptMeta, 'grants'>, api: string): boolean {
  const grants = meta.grants.map((g) => g.toLowerCase())
  if (grants.length === 0) return true
  if (grants.includes('none')) return false
  return grants.includes(api.toLowerCase())
}

/** 显式 @grant none：脚本应运行在页面主世界且不注入任何 GM API */
export function isGrantNone(meta: Pick<ScriptMeta, 'grants'>): boolean {
  return meta.grants.some((g) => g.toLowerCase() === 'none')
}
