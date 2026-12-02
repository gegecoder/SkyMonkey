import { APP_VERSION, PORT_GM_PREFIX } from '../shared/constants'
import { compileUrlRules } from '../shared/match'
import { isGrantNone } from '../shared/metadata'
import type { Capabilities, ScriptMeta, ScriptRecord, Settings } from '../shared/types'
import { getCapabilities } from './caps'
import { skyPrelude, type PreludeConfig, type PreludeResource } from './prelude'
import { getRequireText, getResourceData } from './resources'
import { listScripts } from './scripts-repo'
import { getSettings } from './settings-store'
import { listValues } from './values'

const HASH_KEY = 'skymonkey.regHashes'

export interface SyncReport {
  ok: boolean
  registered: number
  updated: number
  removed: number
  skipped: number
  errors: string[]
  detail?: string
  at?: number
}

let lastSyncReport: SyncReport = { ok: true, registered: 0, updated: 0, removed: 0, skipped: 0, errors: [] }

export function getLastSyncReport(): SyncReport {
  return lastSyncReport
}

function remember(report: SyncReport): SyncReport {
  lastSyncReport = { ...report, at: Date.now() }
  return lastSyncReport
}

function fnv1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

function metaStr(meta: ScriptMeta): string {
  const lines: string[] = ['// ==UserScript==']
  for (const [key, values] of Object.entries(meta.raw)) {
    for (const value of values) lines.push(`// @${key}${value ? ' ' + value : ''}`)
  }
  lines.push('// ==/UserScript==')
  return lines.join('\n')
}

function runAtOf(meta: ScriptMeta): 'document_start' | 'document_end' | 'document_idle' {
  switch (meta.runAt) {
    case 'document-start':
      return 'document_start'
    case 'document-body':
      return 'document_end'
    case 'document-end':
      return 'document_end'
    default:
      return 'document_idle'
  }
}

export interface BuiltRegistration {
  id: string
  registration: chrome.userScripts.RegisteredUserScript
  hash: string
  /** MAIN world 注册失败时可回退到 USER_SCRIPT */
  canFallback: boolean
}

function wrapUserCode(preludeJson: string, requires: string, source: string, uuid: string): string {
  const preludeSource = `(${skyPrelude.toString()})(${preludeJson});`
  return [
    `/* SkyMonkey ${APP_VERSION} | 注入实例 ${uuid} */`,
    preludeSource,
    '(function () {',
    'try {',
    requires,
    source,
    '} catch (__skErr) {',
    '  try { if (typeof __skReportError === "function") __skReportError(__skErr) } catch (e) {}',
    '}',
    '})();',
    `//# sourceURL=skymonkey://${uuid}/script.user.js`,
  ].join('\n')
}

async function buildRegistration(
  record: ScriptRecord,
  settings: Settings,
  caps: Capabilities,
): Promise<BuiltRegistration | null> {
  const rules = compileUrlRules(record.meta)
  if (rules.include.length === 0) return null

  const matches = rules.chromeMatches.length > 0 ? rules.chromeMatches : ['<all_urls>']
  const runAt = runAtOf(record.meta)
  const allFrames = settings.injection.allFrames && !record.meta.noFrames

  const requireParts: string[] = []
  for (const item of record.meta.requires) {
    try {
      requireParts.push(await getRequireText(record.uuid, item.url, item.sri))
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : String(err))
    }
  }
  const requires = requireParts.join('\n')

  const grantNone = isGrantNone(record.meta)

  if (grantNone) {
    const code = `${requires}\n${record.source}\n//# sourceURL=skymonkey://${record.uuid}/script.user.js`
    return {
      id: `sk-${record.uuid}`,
      canFallback: true,
      hash: fnv1a(`${code}|${matches.join(',')}|${runAt}|${allFrames}|main`),
      registration: {
        id: `sk-${record.uuid}`,
        matches,
        excludeMatches: rules.excludeMatches.length > 0 ? rules.excludeMatches : undefined,
        js: [{ code }],
        runAt,
        allFrames,
        world: 'MAIN',
      },
    }
  }

  const resourceMap: Record<string, PreludeResource> = {}
  for (const item of record.meta.resources) {
    try {
      const data = await getResourceData(record.uuid, item.name, item.url)
      resourceMap[item.name] = data
    } catch {
      resourceMap[item.name] = { url: item.url, mime: 'text/plain', dataUrl: '', text: '' }
    }
  }

  const values = await listValues(record.uuid)
  const info = {
    name: record.meta.name,
    namespace: record.meta.namespace,
    version: record.meta.version,
    description: record.meta.description,
    author: record.meta.author,
    matches: record.meta.matches,
    includes: record.meta.includes,
    grants: record.meta.grants,
    runAt: record.meta.runAt,
    uuid: record.uuid,
    scriptMetaStr: metaStr(record.meta),
    icon: record.meta.icon,
  }

  const cfg: PreludeConfig = {
    uuid: record.uuid,
    info,
    includeRes: rules.include.map((re) => re.source),
    excludeRes: rules.exclude.map((re) => re.source),
    values,
    resources: resourceMap,
    bridgePrefix: PORT_GM_PREFIX,
    appVersion: APP_VERSION,
  }

  const json = JSON.stringify(cfg).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
  const code = wrapUserCode(json, requires, record.source, record.uuid)

  const worldId = caps.worlds ? `skw-${record.uuid}` : undefined
  return {
    id: `sk-${record.uuid}`,
    canFallback: false,
    hash: fnv1a(`${code}|${matches.join(',')}|${runAt}|${allFrames}|${worldId ?? 'shared'}`),
    registration: {
      id: `sk-${record.uuid}`,
      matches,
      excludeMatches: rules.excludeMatches.length > 0 ? rules.excludeMatches : undefined,
      js: [{ code }],
      runAt,
      allFrames,
      worldId,
    },
  }
}

/** 值快照按 key 排序后参与签名，避免对象遍历顺序导致误判 */
function valuesSig(values: Record<string, unknown>): string {
  const keys = Object.keys(values).sort()
  const parts: string[] = []
  for (const key of keys) {
    let raw = ''
    try {
      raw = JSON.stringify(values[key]) ?? ''
    } catch {
      raw = String(values[key])
    }
    parts.push(`${key}=${raw}`)
  }
  return parts.join('\n')
}

interface BuildCacheEntry {
  sig: string
  built: BuiltRegistration | null
}

/** 最近一次构建结果：来源与值都未变时直接复用，省去重复拼接预置环境与源码 */
const buildCache = new Map<string, BuildCacheEntry>()
const BUILD_CACHE_LIMIT = 40

/** 带缓存的构建；含 @require / @resource 的脚本不走缓存，避免外部资源更新后拿到旧快照 */
async function buildWithCache(
  record: ScriptRecord,
  settings: Settings,
  caps: Capabilities,
): Promise<BuiltRegistration | null> {
  const cacheable = record.meta.requires.length === 0 && record.meta.resources.length === 0
  if (!cacheable) {
    buildCache.delete(record.uuid)
    return buildRegistration(record, settings, caps)
  }

  const values = await listValues(record.uuid)
  const sig = [
    APP_VERSION,
    fnv1a(record.source),
    metaStr(record.meta),
    settings.injection.allFrames ? '1' : '0',
    caps.worlds ? '1' : '0',
    valuesSig(values),
  ].join('|')

  const hit = buildCache.get(record.uuid)
  if (hit && hit.sig === sig) return hit.built

  const built = await buildRegistration(record, settings, caps)
  if (buildCache.size >= BUILD_CACHE_LIMIT) buildCache.clear()
  buildCache.set(record.uuid, { sig, built })
  return built
}

async function readHashes(): Promise<Record<string, string>> {  try {
    const data = await chrome.storage.local.get(HASH_KEY)
    const raw = data[HASH_KEY]
    return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {}
  } catch {
    return {}
  }
}

async function writeHashes(hashes: Record<string, string>): Promise<void> {
  try {
    await chrome.storage.local.set({ [HASH_KEY]: hashes })
  } catch {
    /* 忽略 */
  }
}

async function doSync(): Promise<SyncReport> {
  const report: SyncReport = { ok: true, registered: 0, updated: 0, removed: 0, skipped: 0, errors: [] }
  const caps = getCapabilities()
  if (!caps.userScripts) {
    return remember({
      ...report,
      ok: false,
      detail: 'chrome.userScripts 不可用：请在扩展详情页开启「允许用户脚本」（Chrome 138+）或开发者模式',
    })
  }

  const settings = await getSettings()
  const scripts = (await listScripts()).filter((s) => s.enabled)

  // 并发构建（保序）：脚本多时把“逐个等待”变成“分批并行”，显著缩短同步耗时
  const desired: BuiltRegistration[] = []
  const builtSlots: Array<BuiltRegistration | null | undefined> = new Array(scripts.length)
  let cursor = 0
  const workerCount = Math.min(4, Math.max(1, scripts.length))
  const runWorker = async (): Promise<void> => {
    while (cursor < scripts.length) {
      const index = cursor++
      const record = scripts[index]
      try {
        builtSlots[index] = await buildWithCache(record, settings, caps)
      } catch (err) {
        builtSlots[index] = undefined
        report.errors.push(`${record.meta.name}：${err instanceof Error ? err.message : String(err)}`)
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, runWorker))

  for (const slot of builtSlots) {
    if (slot) desired.push(slot)
    else if (slot === null) report.skipped++
  }

  // 清理已删除脚本的构建缓存
  if (buildCache.size > 0) {
    const alive = new Set(scripts.map((s) => s.uuid))
    for (const uuid of [...buildCache.keys()]) {
      if (!alive.has(uuid)) buildCache.delete(uuid)
    }
  }

  if (caps.worlds) {
    for (const item of desired) {
      const worldId = item.registration.worldId
      if (!worldId) continue
      try {
        await chrome.userScripts.configureWorld({ worldId, messaging: true })
      } catch (err) {
        report.errors.push(`配置 world 失败：${err instanceof Error ? err.message : String(err)}`)
      }
    }
  } else {
    try {
      await chrome.userScripts.configureWorld({ messaging: true })
    } catch (err) {
      report.errors.push(`启用消息通道失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const existing = await chrome.userScripts.getScripts()
  const existingIds = new Set(existing.map((item) => item.id))
  const desiredIds = new Set(desired.map((item) => item.id))
  const hashes = await readHashes()
  const nextHashes: Record<string, string> = {}

  const stale = [...existingIds].filter((id) => !desiredIds.has(id))
  if (stale.length > 0) {
    try {
      await chrome.userScripts.unregister({ ids: stale })
      report.removed = stale.length
      for (const id of stale) delete hashes[id]
    } catch (err) {
      report.errors.push(`移除注册失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  for (const item of desired) {
    const unchanged = existingIds.has(item.id) && hashes[item.id] === item.hash
    if (unchanged) {
      report.skipped++
      nextHashes[item.id] = item.hash
      continue
    }
    try {
      if (existingIds.has(item.id)) {
        await chrome.userScripts.update([item.registration])
        report.updated++
      } else {
        await chrome.userScripts.register([item.registration])
        report.registered++
      }
      nextHashes[item.id] = item.hash
    } catch (err) {
      if (item.canFallback) {
        const fallback: chrome.userScripts.RegisteredUserScript = {
          ...item.registration,
          world: 'USER_SCRIPT',
        }
        try {
          if (existingIds.has(item.id)) await chrome.userScripts.update([fallback])
          else await chrome.userScripts.register([fallback])
          report.registered++
          nextHashes[item.id] = `${item.hash}-fallback`
          report.errors.push(`${item.id}：MAIN world 不可用，已回退到隔离环境`)
          continue
        } catch {
          /* 继续走统一错误上报 */
        }
      }
      report.errors.push(`${item.id}：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  await writeHashes(nextHashes)
  return remember(report)
}

let chain: Promise<SyncReport> = Promise.resolve({
  ok: true,
  registered: 0,
  updated: 0,
  removed: 0,
  skipped: 0,
  errors: [],
})

/** 串行化注册同步，避免并发注册抖动 */
export function syncRegistrations(): Promise<SyncReport> {
  chain = chain.then(doSync, doSync)
  return chain
}

/** 在指定标签页立即注入（Chrome 135+），失败返回 false 由调用方提示刷新 */
export async function injectInto(tabId: number, uuid: string): Promise<boolean> {
  const caps = getCapabilities()
  if (!caps.userScripts || !caps.execute) return false

  const record = (await listScripts()).find((s) => s.uuid === uuid)
  if (!record || !record.enabled) return false
  const settings = await getSettings()
  const built = await buildRegistration(record, settings, caps)
  if (!built) return false

  try {
    if (built.registration.worldId) {
      await chrome.userScripts.configureWorld({ worldId: built.registration.worldId, messaging: true })
    }
    await chrome.userScripts.execute({
      js: built.registration.js ?? [],
      target: { tabId },
      world: built.registration.world,
      worldId: built.registration.worldId,
      injectImmediately: true,
    })
    return true
  } catch {
    return false
  }
}
