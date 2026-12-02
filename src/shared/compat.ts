import type { CompatReport, PermissionRisk, RiskLevel, ScriptMeta } from './types'

interface GrantRisk {
  level: RiskLevel
  reason: string
}

/** 已实现的 GM API 风险画像（未列出的按低风险处理） */
const GRANT_RISKS: Record<string, GrantRisk> = {
  GM_xmlhttpRequest: { level: 'danger', reason: '可向任意域名发起请求并读取响应内容' },
  GM_xmlhttprequest: { level: 'danger', reason: '可向任意域名发起请求并读取响应内容' },
  GM_download: { level: 'danger', reason: '可把远程文件下载到本机磁盘' },
  GM_cookie: { level: 'danger', reason: '可读取与修改站点 Cookie' },
  unsafeWindow: { level: 'danger', reason: '可直接访问页面上下文，可能被站点脚本影响' },
  GM_setClipboard: { level: 'warn', reason: '可静默写入系统剪贴板' },
  GM_openInTab: { level: 'warn', reason: '可在后台打开新标签页' },
  GM_notification: { level: 'info', reason: '可发送系统通知' },
  GM_addStyle: { level: 'info', reason: '可向页面注入样式' },
  GM_addElement: { level: 'info', reason: '可向页面注入任意元素' },
  GM_registerMenuCommand: { level: 'info', reason: '可在扩展菜单中注册命令' },
  GM_unregisterMenuCommand: { level: 'info', reason: '可移除菜单命令' },
  GM_setValue: { level: 'info', reason: '可读写脚本自身的持久化存储' },
  GM_getValue: { level: 'info', reason: '可读写脚本自身的持久化存储' },
  GM_deleteValue: { level: 'info', reason: '可删除脚本自身的持久化存储' },
  GM_listValues: { level: 'info', reason: '可枚举脚本自身的存储键' },
  GM_addValueChangeListener: { level: 'info', reason: '可监听存储值变化' },
  GM_removeValueChangeListener: { level: 'info', reason: '可移除存储值监听' },
  GM_getResourceText: { level: 'info', reason: '可读取 @resource 文本资源' },
  GM_getResourceURL: { level: 'info', reason: '可读取 @resource 资源地址' },
  GM_getResourceUrl: { level: 'info', reason: '可读取 @resource 资源地址' },
  GM_getTab: { level: 'info', reason: '可读取本脚本的标签页数据' },
  GM_saveTab: { level: 'info', reason: '可保存本脚本的标签页数据' },
  GM_getTabs: { level: 'info', reason: '可枚举本脚本的标签页数据' },
  GM_log: { level: 'info', reason: '可向控制台输出日志' },
  GM_info: { level: 'info', reason: '可读取脚本元信息' },
  none: { level: 'info', reason: '不申请任何 GM API' },
}

/** 明确不支持或行为受限的 API / 元数据 */
const KNOWN_INCOMPAT: Record<string, string> = {
  GM_webRequest: 'MV3 不提供阻塞式网络请求拦截能力',
  GM_addStyle: '',
  '@unwrap': '未实现 @unwrap 的页面上下文解包',
  '@sandbox': '沙箱模式仅保留 @grant 语义，不等价于旧版沙箱',
}

const LEVEL_WEIGHT: Record<RiskLevel, number> = { info: 0, warn: 1, danger: 2 }

export function grantRisk(grant: string): GrantRisk {
  const key = Object.keys(GRANT_RISKS).find((item) => item.toLowerCase() === grant.toLowerCase())
  if (key) return GRANT_RISKS[key]
  return { level: 'warn', reason: '未识别的权限，可能无法生效' }
}

/** 汇总脚本权限风险，按危险程度降序 */
export function permissionRisks(meta: Pick<ScriptMeta, 'grants' | 'connects' | 'requires' | 'resources'>): PermissionRisk[] {
  const risks: PermissionRisk[] = []
  for (const grant of meta.grants) {
    const risk = grantRisk(grant)
    risks.push({ name: grant, level: risk.level, reason: risk.reason })
  }
  if (meta.connects.includes('*')) {
    risks.push({ name: '@connect *', level: 'danger', reason: '允许脚本访问任意域名' })
  }
  for (const item of meta.requires) {
    if (!item.sri) {
      risks.push({ name: `@require ${hostOf(item.url) || item.url}`, level: 'warn', reason: '远程依赖未提供 SRI 校验' })
    }
    if (/^http:\/\//i.test(item.url)) {
      risks.push({ name: `@require ${hostOf(item.url) || item.url}`, level: 'warn', reason: '依赖使用明文 HTTP 加载' })
    }
  }
  for (const item of meta.resources) {
    if (/^http:\/\//i.test(item.url)) {
      risks.push({ name: `@resource ${item.name}`, level: 'warn', reason: '资源使用明文 HTTP 加载' })
    }
  }
  return risks.sort((a, b) => LEVEL_WEIGHT[b.level] - LEVEL_WEIGHT[a.level])
}

/** 远程依赖与 SRI 状态 */
export function remoteDependencies(meta: Pick<ScriptMeta, 'requires' | 'resources'>): {
  kind: 'require' | 'resource'
  name: string
  url: string
  host: string
  sri: 'ok' | 'missing'
}[] {
  const out: {
    kind: 'require' | 'resource'
    name: string
    url: string
    host: string
    sri: 'ok' | 'missing'
  }[] = []
  for (const item of meta.requires) {
    out.push({ kind: 'require', name: hostOf(item.url) || item.url, url: item.url, host: hostOf(item.url), sri: item.sri ? 'ok' : 'missing' })
  }
  for (const item of meta.resources) {
    out.push({ kind: 'resource', name: item.name, url: item.url, host: hostOf(item.url), sri: 'missing' })
  }
  return out
}

export function hostOf(url: string): string {
  try {
    return new URL(url, 'https://example.invalid').host
  } catch {
    return ''
  }
}

function connectAllows(host: string, pattern: string): boolean {
  const p = pattern.trim().toLowerCase()
  if (!p) return false
  if (p === '*') return true
  const h = host.toLowerCase()
  if (p === 'self') return true
  if (p.startsWith('*.')) return h === p.slice(2) || h.endsWith(p.slice(1))
  if (p.startsWith('.')) return h === p.slice(1) || h.endsWith(p)
  return h === p || h.endsWith(`.${p}`)
}

/** 粗略扫描源码中的 http(s) 链接，找出未被 @connect 覆盖的域名 */
export function detectUndeclaredDomains(source: string, meta: Pick<ScriptMeta, 'grants' | 'connects'>): string[] {
  const hasXhr = meta.grants.some((g) => g.toLowerCase() === 'gm_xmlhttprequest')
  if (!hasXhr) return []
  if (meta.connects.includes('*')) return []
  const hosts = new Set<string>()
  const re = /https?:\/\/([a-z0-9.-]+)/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(source)) && hosts.size < 32) {
    const host = match[1].toLowerCase()
    if (host) hosts.add(host)
  }
  if (hosts.size === 0) {
    return meta.connects.length === 0 ? ['*'] : []
  }
  const undeclared = [...hosts].filter((host) => !meta.connects.some((pattern) => connectAllows(host, pattern)))
  return undeclared.slice(0, 10)
}

/** 兼容等级判定：L1 直接可用 / L2 部分限制 / L3 已知不支持 */
export function compatReport(meta: ScriptMeta): CompatReport {
  const issues: string[] = []
  let level: CompatReport['level'] = 'L1'

  for (const grant of meta.grants) {
    const known = Object.keys(GRANT_RISKS).some((key) => key.toLowerCase() === grant.toLowerCase())
    if (KNOWN_INCOMPAT[grant]) {
      issues.push(`@grant ${grant}：${KNOWN_INCOMPAT[grant]}`)
      level = 'L3'
    } else if (!known) {
      issues.push(`@grant ${grant}：未实现，运行时可能报错`)
      if (level !== 'L3') level = 'L2'
    }
  }

  if (meta.unwrap) {
    issues.push('@unwrap：未实现，脚本按普通环境运行')
    if (level !== 'L3') level = 'L2'
  }
  if (meta.sandbox && meta.sandbox !== 'default') {
    issues.push(`@sandbox ${meta.sandbox}：仅保留 @grant 语义`)
    if (level !== 'L3') level = 'L2'
  }
  if (meta.requires.some((item) => !item.sri)) {
    issues.push('@require 缺少 SRI 校验')
    if (level === 'L1') level = 'L2'
  }
  if (meta.grants.some((g) => g.toLowerCase() === 'gm_xmlhttprequest') && meta.connects.length === 0) {
    issues.push('GM_xmlhttpRequest 未声明 @connect，跨域请求可能被拦截')
    if (level === 'L1') level = 'L2'
  }
  return { level, issues }
}

export { KNOWN_INCOMPAT }
