import { APP_VERSION, MSG_PREFIX } from '../shared/constants'
import { compileUrlRules, scriptMatches } from '../shared/match'
import { parseBackup } from '../shared/backup'
import { SCHEMA_VERSION } from '../shared/trash'
import type { MatchedScript, ScriptRecord, ScriptSummary, Settings, TabScriptsResult } from '../shared/types'
import { translate } from '../shared/i18n'
import { findConflicts } from '../shared/conflict'
import { getCapabilities } from './caps'
import { clearValues, deleteValue, listValues, setValue } from './values'
import { addLog, clearLogs, exportLogs, listLogs } from './logs'
import {
  resolveBrowserConflict,
  syncBrowserNow,
  syncStatus,
  syncWebdavNow,
  testWebdav,
} from './sync'
import {
  getLastSyncReport,
  injectRecord,
  syncRegistrations,
} from './inject'
import {
  batchOperate,
  getScript,
  importScript,
  inspectSource,
  installSource,
  listScripts,
  purgeExpiredTrash,
  purgeScript,
  removeScript,
  restoreScript,
  restoreVersion,
  saveScriptSource,
  setEnabled,
  setOrder,
  setTags,
  templateSource,
  updateScriptMeta,
  type BatchAction,
} from './scripts-repo'
import { getSettings, patchSettings, resetSettings } from './settings-store'

export interface DispatchContext {
  tabId?: number
  frameId?: number
  senderUrl?: string
}

function summarize(record: ScriptRecord, matched: boolean): ScriptSummary {  let state: ScriptSummary['state'] = 'enabled'
  if (!record.enabled) state = 'disabled'
  else if (record.lastError) state = 'error'
  else if (matched) state = 'running'

  return {
    uuid: record.uuid,
    name: record.meta.name,
    version: record.meta.version,
    description: record.meta.description,
    author: record.meta.author,
    enabled: record.enabled,
    state,
    runAt: record.meta.runAt,
    matched,
    tags: record.meta.tags,
    icon: record.meta.icon,
    updatedAt: record.updatedAt,
    lastRunAt: record.lastRunAt,
    lastError: record.lastError,
    deletedAt: record.deletedAt,
    grants: record.meta.grants,
    connects: record.meta.connects,
    matches: [...record.meta.matches, ...record.meta.includes],
  }
}

async function resolveTab(tabId?: number): Promise<chrome.tabs.Tab | undefined> {
  if (tabId !== undefined) {
    try {
      return await chrome.tabs.get(tabId)
    } catch {
      return undefined
    }
  }
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    return tabs[0]
  } catch {
    return undefined
  }
}

/** 热启用：向已打开的匹配页面即时注入；不支持时对这些页面回落刷新 */
async function enableRecordsHot(records: ScriptRecord[]): Promise<{ injected: number; reloaded: number }> {
  let injected = 0
  let reloaded = 0
  if (records.length === 0) return { injected, reloaded }
  try {
    const tabs = await chrome.tabs.query({})
    for (const tab of tabs) {
      if (tab.id === undefined || !isSiteUrl(tab.url)) continue
      const url = tab.url as string
      const matched = records.filter((record) => scriptMatches(record.meta, url))
      if (matched.length === 0) continue
      let needReload = false
      for (const record of matched) {
        if (await injectRecord(tab.id, record)) injected++
        else needReload = true
      }
      if (needReload) {
        try {
          await chrome.tabs.reload(tab.id)
          reloaded++
        } catch {
          /* 忽略 */
        }
      }
    }
  } catch {
    /* 忽略 */
  }
  return { injected, reloaded }
}

/** 启用状态变更后重载所有匹配该脚本的网页，让开关立即生效 */
async function reloadMatchedTabs(records: ScriptRecord[]): Promise<number> {
  if (records.length === 0) return 0
  let reloaded = 0
  try {
    const tabs = await chrome.tabs.query({})
    for (const tab of tabs) {
      if (tab.id === undefined || !isSiteUrl(tab.url)) continue
      const url = tab.url as string
      if (!records.some((record) => scriptMatches(record.meta, url))) continue
      try {
        await chrome.tabs.reload(tab.id)
        reloaded++
      } catch {
        /* 标签页可能已关闭 */
      }
    }
  } catch {
    /* 忽略 */
  }
  return reloaded
}

/** 通知所有网页刷新「本页脚本」浮层（设置开关变更时立即生效） */
async function broadcastPanelRefresh(): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({})
    for (const tab of tabs) {
      if (tab.id === undefined || !isSiteUrl(tab.url)) continue
      try {
        chrome.tabs.sendMessage(tab.id, { __sk: `${MSG_PREFIX}panel.refresh` })
      } catch {
        /* 页面可能没有内容脚本 */
      }
    }
  } catch {
    /* 忽略 */
  }
}

function isSiteUrl(url?: string): boolean {
  return !!url && /^https?:\/\//i.test(url)
}

/** 从扩展页面发起热重载时，优先取真正承载网页的标签页（跳过控制台本身） */
async function resolveSiteTab(): Promise<chrome.tabs.Tab | undefined> {
  try {
    const active = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    const hit = active.find((tab) => isSiteUrl(tab.url))
    if (hit) return hit
    const anyActive = await chrome.tabs.query({ active: true })
    const other = anyActive.find((tab) => isSiteUrl(tab.url))
    if (other) return other
    const all = await chrome.tabs.query({})
    return all.filter((tab) => isSiteUrl(tab.url)).pop()
  } catch {
    return undefined
  }
}

function updateBadge(tabId: number | undefined, count: number, executable: boolean): void {
  if (tabId === undefined) return
  try {
    const text = executable && count > 0 ? String(count) : ''
    void chrome.action.setBadgeText({ tabId, text })
    if (text) void chrome.action.setBadgeBackgroundColor({ tabId, color: '#FF6B2C' })
  } catch {
    /* 标签页可能已关闭 */
  }
}

function toMatched(record: ScriptRecord): MatchedScript {
  return {
    uuid: record.uuid,
    name: record.meta.name,
    version: record.meta.version,
    runAt: record.meta.runAt,
    grants: record.meta.grants,
    matched: true,
    enabled: record.enabled,
  }
}

async function tabScripts(payload: any, ctx: DispatchContext): Promise<TabScriptsResult> {
  const url = String(payload?.url ?? ctx.senderUrl ?? '')
  const top = !!payload?.top
  const settings = await getSettings()
  const caps = getCapabilities()
  const all = await listScripts()
  const enabled = all.filter((s) => s.enabled)
  const matched = url ? enabled.filter((s) => scriptMatches(s.meta, url)) : []
  const panel = settings.pagePanel && url ? all.filter((s) => scriptMatches(s.meta, url)).map(toMatched) : []

  if (top) updateBadge(ctx.tabId, matched.length, caps.userScripts)

  const locale = settings.locale
  return {
    url,
    top,
    scripts: matched.map(toMatched),
    matchedCount: matched.length,
    fxStyle: settings.fx.style,
    fxEnabled: settings.fx.enabled,
    ignitePosition: settings.fx.ignitePosition,
    sound: { kind: settings.fx.sound.kind, name: settings.fx.sound.name },
    combo: settings.fx.combo,
    executable: caps.userScripts,
    panel,
    panelText: {
      title: translate(locale, 'panel.title'),
      hint: translate(locale, 'panel.hint'),
      on: translate(locale, 'panel.on'),
      off: translate(locale, 'panel.off'),
    },
  }
}

export async function dispatch(method: string, payload: any, ctx: DispatchContext): Promise<unknown> {
  switch (method) {
    case 'app.ping':
      return { pong: true, at: Date.now() }

    case 'app.state': {
      return {
        caps: getCapabilities(),
        settings: await getSettings(),
        sync: getLastSyncReport(),
        version: APP_VERSION,
      }
    }

    case 'tab.scripts':
      return tabScripts(payload, ctx)

    case 'tab.reload': {
      const tab = await resolveTab(payload?.tabId ?? ctx.tabId)
      if (tab?.id !== undefined) await chrome.tabs.reload(tab.id)
      return { ok: true }
    }

    case 'scripts.list': {
      const tab = await resolveTab(payload?.tabId ?? ctx.tabId)
      const url = tab?.url ?? ''
      const settings = await getSettings()
      const all = await listScripts({ includeDeleted: !!payload?.includeDeleted })
      const summaries = all.map((record) => summarize(record, !!url && scriptMatches(record.meta, url)))
      return {
        scripts: summaries,
        tabUrl: url,
        matchedCount: summaries.filter((s) => s.state === 'running').length,
        caps: getCapabilities(),
        settings,
        sync: getLastSyncReport(),
      }
    }

    case 'scripts.detail': {
      const record = await getScript(String(payload?.uuid))
      if (!record) throw new Error('脚本不存在')
      return { record, rules: compileUrlRules(record.meta) }
    }

    case 'scripts.save': {
      const record = await saveScriptSource(payload?.uuid ?? null, String(payload?.source ?? ''), {
        skipCache: payload?.skipCache === true,
      })
      const sync = await syncRegistrations()
      await addLog('info', `保存脚本 ${record.meta.name} v${record.meta.version}`, { uuid: record.uuid })
      return { uuid: record.uuid, meta: record.meta, warnings: record.meta.warnings, sync }
    }

    case 'scripts.inspect': {
      let source = String(payload?.source ?? '')
      if (!source.trim() && payload?.url) {
        const url = String(payload.url)
        if (!/^https?:\/\//i.test(url)) throw new Error('仅支持 http(s) 地址')
        const response = await fetch(url, { credentials: 'omit' })
        if (!response.ok) throw new Error(`下载失败：HTTP ${response.status}`)
        source = await response.text()
      }
      if (!source.trim()) throw new Error('脚本内容为空')
      return inspectSource(source)
    }

    case 'scripts.install': {
      const source = String(payload?.source ?? '')
      if (!source.trim()) throw new Error('脚本内容为空')
      const result = await installSource(source, {
        enabled: payload?.enabled !== false,
        sourceUrl: payload?.sourceUrl,
        force: !!payload?.force,
      })
      await syncRegistrations()
      await addLog('info', `安装脚本 ${result.record.meta.name}（${result.change}）`, { uuid: result.record.uuid })
      return {
        mode: result.mode,
        change: result.change,
        uuid: result.record.uuid,
        meta: result.record.meta,
        warnings: result.record.meta.warnings,
      }
    }

    case 'scripts.batch': {
      const uuids = Array.isArray(payload?.uuids) ? payload.uuids.map((item: unknown) => String(item)) : []
      const action = String(payload?.action ?? '') as BatchAction
      if (!['enable', 'disable', 'remove', 'addTag', 'removeTag'].includes(action)) {
        throw new Error('不支持的批量操作')
      }
      const tags = Array.isArray(payload?.tags) ? payload.tags.map((item: unknown) => String(item)) : []
      const count = await batchOperate(uuids, action, { tags })
      if (action === 'enable' || action === 'disable' || action === 'remove' || action === 'addTag' || action === 'removeTag') {
        await syncRegistrations()
      }
      if (action === 'enable' || action === 'disable') {
        const all = await listScripts({ includeDeleted: true })
        const affected = all.filter((item) => uuids.includes(item.uuid))
        if (action === 'enable') await enableRecordsHot(affected)
        else await reloadMatchedTabs(affected)
      }
      await addLog('info', `批量${action}：${count} 个脚本`)
      return { count }
    }

    case 'scripts.setTags': {
      const record = await setTags(String(payload?.uuid), Array.isArray(payload?.tags) ? payload.tags : [])
      await syncRegistrations()
      return { record }
    }

    case 'scripts.setMeta': {
      const record = await updateScriptMeta(String(payload?.uuid), payload?.patch ?? {})
      await syncRegistrations()
      return { record }
    }

    case 'scripts.setOrder': {
      const record = await setOrder(String(payload?.uuid), Number(payload?.order) || 0)
      return { record }
    }

    case 'scripts.history.restore': {
      const record = await restoreVersion(String(payload?.uuid), Number(payload?.index) || 0)
      await syncRegistrations()
      return { record }
    }

    case 'scripts.template': {
      const name = String(payload?.name || '新建脚本')
      return { source: templateSource(name) }
    }

    case 'scripts.setEnabled': {
      const uuid = String(payload?.uuid)
      const enabled = !!payload?.enabled
      const record = await setEnabled(uuid, enabled)
      await syncRegistrations()
      let injected = false
      let reloaded = 0
      if (enabled) {
        const hot = await enableRecordsHot([record])
        injected = hot.injected > 0
        reloaded = hot.reloaded
      } else {
        reloaded = await reloadMatchedTabs([record])
      }
      const tab = await resolveTab(payload?.tabId ?? ctx.tabId)
      return {
        record: summarize(record, !!tab?.url && record.enabled && scriptMatches(record.meta, tab.url)),
        injected,
        needsReload: false,
        reloaded,
      }
    }

    case 'scripts.conflicts': {
      const uuid = String(payload?.uuid)
      const target = await getScript(uuid)
      if (!target) throw new Error('脚本不存在')
      const others = await listScripts()
      return { conflicts: findConflicts(target, others) }
    }
    case 'scripts.hotReload': {
      const uuid = String(payload?.uuid)
      const record = await getScript(uuid)
      if (!record) throw new Error('脚本不存在')
      if (!record.enabled) return { applied: false, reason: 'disabled' as const }
      const caps = getCapabilities()
      if (!caps.userScripts) return { applied: false, reason: 'unsupported' as const }
      const tab = payload?.tabId !== undefined ? await resolveTab(payload.tabId) : await resolveSiteTab()
      if (!tab?.id || !tab.url || !scriptMatches(record.meta, tab.url)) {
        return { applied: false, reason: 'nomatch' as const }
      }
      const applied = await injectRecord(tab.id, record)
      return { applied, reason: applied ? undefined : ('failed' as const) }
    }

    case 'scripts.remove': {      await removeScript(String(payload?.uuid))
      await syncRegistrations()
      return { ok: true }
    }

    case 'scripts.restore': {
      const record = await restoreScript(String(payload?.uuid))
      await syncRegistrations()
      return { record: record ? summarize(record, false) : null }
    }

    case 'scripts.purge': {
      const uuid = String(payload?.uuid)
      await purgeScript(uuid)
      await clearValues(uuid)
      return { ok: true }
    }

    case 'trash.purgeExpired': {
      const settings = await getSettings()
      const days = payload?.days !== undefined ? Number(payload.days) : settings.advanced.trashRetentionDays
      const removed = await purgeExpiredTrash(days)
      if (removed > 0) await syncRegistrations()
      return { removed }
    }

    case 'data.values.list': {
      const values = await listValues(String(payload?.uuid))
      return { values }
    }

    case 'data.values.set': {
      const uuid = String(payload?.uuid)
      const key = String(payload?.key ?? '')
      if (!key) throw new Error('存储键不能为空')
      const oldValue = await setValue(uuid, key, payload?.value)
      return { oldValue }
    }

    case 'data.values.delete': {
      const oldValue = await deleteValue(String(payload?.uuid), String(payload?.key ?? ''))
      return { oldValue }
    }

    case 'data.values.clear': {
      const removed = await clearValues(String(payload?.uuid))
      return { removed }
    }

    case 'logs.list':
      return {
        logs: await listLogs({
          uuid: payload?.uuid ? String(payload.uuid) : undefined,
          limit: Number(payload?.limit) || 500,
        }),
      }

    case 'logs.clear':
      return { removed: await clearLogs() }

    case 'logs.export':
      return exportLogs()

    case 'sync.status':
      return syncStatus()

    case 'sync.now': {
      const target = String(payload?.target ?? 'all')
      const result: Record<string, unknown> = {}
      if (target === 'browser' || target === 'all') result.browser = await syncBrowserNow()
      if (target === 'webdav' || target === 'all') result.webdav = await syncWebdavNow()
      await syncRegistrations()
      return result
    }

    case 'sync.testWebdav':
      return testWebdav()

    case 'sync.resolve': {
      const uuids = Array.isArray(payload?.uuids) ? payload.uuids.map((item: unknown) => String(item)) : []
      const choice = payload?.choice === 'remote' ? 'remote' : 'local'
      const count = await resolveBrowserConflict(uuids, choice)
      await syncRegistrations()
      return { count }
    }

    case 'scripts.import': {
      const text = String(payload?.text ?? '')
      const backup = parseBackup(text)
      if (backup) {
        let imported = 0
        const errors: string[] = []
        for (const item of backup.scripts) {
          try {
            await importScript(String(item.source), {
              sourceUrl: item.sourceUrl,
              enabled: item.enabled,
              order: item.order,
            })
            imported++
          } catch (err) {
            errors.push(err instanceof Error ? err.message : String(err))
          }
        }
        if (backup.settings) await patchSettings(backup.settings as Partial<Settings>)
        await syncRegistrations()
        return { mode: 'backup', imported, errors }
      }
      const result = await importScript(text, { sourceUrl: payload?.sourceUrl })
      await syncRegistrations()
      return { mode: result.mode, uuid: result.record.uuid, warnings: result.record.meta.warnings }
    }

    case 'settings.get':
      return getSettings()

    case 'settings.patch': {
      const before = await getSettings()
      const next = await patchSettings(payload ?? {})
      if (payload?.injection || before.injection.mode !== next.injection.mode) {
        await syncRegistrations()
      }
      if (before.pagePanel !== next.pagePanel) await broadcastPanelRefresh()
      // 效果类型或开关变更后通知已打开页面同步，下一次点火立即生效
      if (before.fx.style !== next.fx.style || before.fx.enabled !== next.fx.enabled) await broadcastPanelRefresh()
      return next
    }

    case 'settings.reset': {
      const next = await resetSettings()
      await syncRegistrations()
      await broadcastPanelRefresh()
      return next
    }

    case 'settings.export': {
      return {
        filename: `skymonkey-config-${new Date().toISOString().slice(0, 10)}.json`,
        payload: {
          format: 'skymonkey-config',
          schemaVersion: SCHEMA_VERSION,
          appVersion: APP_VERSION,
          exportedAt: Date.now(),
          settings: await getSettings(),
        },
      }
    }

    case 'settings.import': {
      let raw: unknown = payload?.settings
      if (!raw && typeof payload?.text === 'string') {
        try {
          raw = JSON.parse(payload.text)
        } catch {
          throw new Error('配置文件不是合法 JSON')
        }
      }
      if (raw && typeof raw === 'object' && 'settings' in (raw as Record<string, unknown>)) {
        raw = (raw as Record<string, unknown>).settings
      }
      if (!raw || typeof raw !== 'object') throw new Error('配置文件格式不正确')
      const next = await patchSettings(raw as Partial<Settings>)
      await syncRegistrations()
      return next
    }

    case 'app.openInstall': {
      const url = String(payload?.url ?? '')
      if (!/^https?:\/\//i.test(url)) throw new Error('仅支持 http(s) 地址')
      await chrome.tabs.create({
        url: chrome.runtime.getURL('ui/install.html') + `?url=${encodeURIComponent(url)}`,
        active: true,
      })
      return { ok: true }
    }

    case 'fx.replay': {
      const tab = await resolveTab(payload?.tabId ?? ctx.tabId)
      const tabId = tab?.id
      if (tabId !== undefined) {
        try {
          chrome.tabs.sendMessage(tabId, { __sk: 'sk:fx.play', payload: { count: 1, replay: true } })
        } catch {
          /* 页面可能未注入内容脚本 */
        }
      }
      return { ok: true }
    }

    case 'data.export': {
      const includeDeleted = !!payload?.includeDeleted
      const only = Array.isArray(payload?.uuids) ? new Set(payload.uuids.map((item: unknown) => String(item))) : null
      const records = (await listScripts({ includeDeleted })).filter((record) => !only || only.has(record.uuid))
      return {
        filename: `skymonkey-backup-${new Date().toISOString().slice(0, 10)}.json`,
        payload: {
          format: 'skymonkey-backup',
          schemaVersion: SCHEMA_VERSION,
          appVersion: APP_VERSION,
          exportedAt: Date.now(),
          settings: await getSettings(),
          scripts: records.map((s) => ({
            source: s.source,
            enabled: s.enabled,
            order: s.order,
            sourceUrl: s.sourceUrl,
            uuid: s.uuid,
            updatedAt: s.updatedAt,
          })),
        },
      }
    }

    case 'debug.sync':
      return syncRegistrations()

    case 'ui.openDashboard': {
      const params = new URLSearchParams()
      if (payload?.uuid) params.set('uuid', String(payload.uuid))
      if (payload?.view) params.set('view', String(payload.view))
      if (payload?.new) params.set('new', '1')
      const query = params.toString()
      const url = chrome.runtime.getURL('ui/dashboard.html') + (query ? `?${query}` : '')
      await chrome.tabs.create({ url, active: true })
      return { ok: true }
    }

    case 'ui.openExtensions':
      await chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}`, active: true })
      return { ok: true }

    default:
      throw new Error(`未知方法：${method}`)
  }
}
