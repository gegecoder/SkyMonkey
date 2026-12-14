import { PORT_GM_PREFIX } from '../shared/constants'
import type { RpcRequest } from '../shared/rpc'
import { fail, isRequest, makeError, ok, toSkError } from '../shared/rpc'
import { matchesChromePatterns } from '../shared/match'
import { emitEvent } from './events'
import { addLog } from './logs'
import { getSettings } from './settings-store'
import { abortXhr, performXhr, type XhrRequest } from './net'
import { registerMenuCommand, unregisterMenuCommand } from './menus'
import { getScript, recordRunState } from './scripts-repo'
import { deleteValue, getValue, listValues, setValue } from './values'

interface GmConnection {
  port: chrome.Port
  uuid: string
  tabId?: number
  frameId?: number
  /** 发起连接的文档地址，用于校验 uuid 与页面是否匹配 */
  url?: string
  /** 校验结果缓存，每个连接只算一次 */
  verified?: Promise<boolean>
}

const connections = new Set<GmConnection>()
const lastReady = new Map<string, number>()
const lastErrorNotify = new Map<string, number>()

async function notifyScriptError(uuid: string, name: string, message: string): Promise<void> {
  const settings = await getSettings()
  if (!settings.notifications.onError) return
  const now = Date.now()
  if (now - (lastErrorNotify.get(uuid) ?? 0) < 5 * 60 * 1000) return
  lastErrorNotify.set(uuid, now)
  try {
    await chrome.notifications.create(`sk-error-${uuid}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon-normal-128.png'),
      title: `SkyMonkey · ${name}`,
      message: message.split('\n')[0].slice(0, 160),
      silent: true,
    })
  } catch {
    /* 通知失败不影响脚本 */
  }
}

function playDud(tabId: number | undefined): void {
  if (tabId === undefined) return
  try {
    chrome.tabs.sendMessage(tabId, { __sk: 'sk:fx.dud', payload: {} })
  } catch {
    /* 内容脚本可能未就绪 */
  }
}

const TAB_STORE = 'skymonkey.gmTabs'

async function readTabStore(): Promise<Record<string, Record<string, unknown>>> {
  try {
    const data = await chrome.storage.session.get(TAB_STORE)
    const raw = data[TAB_STORE]
    return raw && typeof raw === 'object' ? (raw as Record<string, Record<string, unknown>>) : {}
  } catch {
    return {}
  }
}

async function writeTabStore(store: Record<string, Record<string, unknown>>): Promise<void> {
  await chrome.storage.session.set({ [TAB_STORE]: store })
}

function requireTab(uuid: string, tabId?: number): number {
  if (tabId === undefined) throw makeError('NO_PERMISSION', `脚本 ${uuid} 无法获取标签页上下文`)
  return tabId
}

/** 已注册脚本的匹配规则缓存：getScripts() 会带上源码，按秒级缓存避免每页重复拉取 */
let registrationCache: { at: number; map: Map<string, { matches: string[]; excludeMatches: string[] }> } | null = null

async function registrationOf(uuid: string): Promise<{ matches: string[]; excludeMatches: string[] } | null> {
  const now = Date.now()
  if (!registrationCache || now - registrationCache.at > 5000) {
    try {
      const list = await chrome.userScripts.getScripts()
      const map = new Map<string, { matches: string[]; excludeMatches: string[] }>()
      for (const item of list) {
        map.set(item.id, { matches: item.matches ?? [], excludeMatches: item.excludeMatches ?? [] })
      }
      registrationCache = { at: now, map }
    } catch {
      registrationCache = null
      return null
    }
  }
  return registrationCache.map.get(`sk-${uuid}`) ?? null
}

/**
 * 校验调用方声明的 uuid 是否真的属于当前页面：
 * 任意注入脚本都能自造端口名，不校验就能读写其他脚本的 GM 值。
 * 无法判定时（无 userScripts、无地址、未注册）一律放行，避免误伤合法脚本。
 */
async function verifySender(uuid: string, url?: string): Promise<boolean> {
  if (!url) return true
  const registration = await registrationOf(uuid)
  if (!registration || registration.matches.length === 0) return true
  if (!matchesChromePatterns(registration.matches, url)) return false
  return !matchesChromePatterns(registration.excludeMatches, url)
}

/** 连接级校验：每个端口只计算一次 */
async function verifyConnection(conn: GmConnection): Promise<boolean> {
  if (!conn.verified) conn.verified = verifySender(conn.uuid, conn.url)
  return conn.verified
}

async function dispatchGm(
  uuid: string,
  tabId: number | undefined,
  method: string,
  payload: any,
): Promise<unknown> {
  switch (method) {
    case 'values.get':
      return getValue(uuid, String(payload?.key))
    case 'values.list':
      return listValues(uuid)
    case 'values.set':
      return setValue(uuid, String(payload?.key), payload?.value)
    case 'values.delete':
      return deleteValue(uuid, String(payload?.key))
    case 'net.xhr':
      return performXhr(payload as XhrRequest)
    case 'net.xhr.abort':
      abortXhr(String(payload?.requestId))
      return true
    case 'gm.openInTab':
      return chrome.tabs.create({ url: String(payload?.url), active: payload?.options?.active !== false })
    case 'gm.notification':
      return chrome.notifications.create(undefined, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon-normal-128.png'),
        title: String(payload?.title || 'SkyMonkey'),
        message: String(payload?.text || ''),
        silent: !!payload?.silent,
      })
    case 'gm.download':
      return chrome.downloads.download({
        url: String(payload?.url),
        filename: payload?.filename ? String(payload.filename) : payload?.name ? String(payload.name) : undefined,
        saveAs: !!payload?.saveAs,
        conflictAction: 'uniquify',
      })
    case 'gm.cookie': {
      const details = (payload ?? {}) as Record<string, unknown>
      const action = String(details.action || 'list')
      if (action === 'list' || action === 'get') {
        const filter: Record<string, unknown> = {}
        if (details.url) filter.url = details.url
        if (details.domain) filter.domain = details.domain
        if (details.name) filter.name = details.name
        if (details.path) filter.path = details.path
        if (details.secure !== undefined) filter.secure = details.secure
        if (!filter.url && !filter.domain) throw makeError('INVALID_ARGUMENT', 'GM_cookie 需要 url 或 domain')
        return chrome.cookies.getAll(filter)
      }
      if (action === 'set') {
        return chrome.cookies.set({
          url: String(details.url),
          name: String(details.name),
          value: String(details.value ?? ''),
          domain: details.domain ? String(details.domain) : undefined,
          path: details.path ? String(details.path) : undefined,
          secure: details.secure === undefined ? undefined : !!details.secure,
          httpOnly: details.httpOnly === undefined ? undefined : !!details.httpOnly,
          sameSite: details.sameSite ? String(details.sameSite) : undefined,
          expirationDate: typeof details.expirationDate === 'number' ? details.expirationDate : undefined,
        })
      }
      if (action === 'delete' || action === 'remove') {
        return chrome.cookies.remove({ url: String(details.url), name: String(details.name) })
      }
      throw makeError('UNSUPPORTED', `不支持的 GM_cookie action：${action}`)
    }
    case 'tabs.getTab': {
      const id = requireTab(uuid, tabId)
      const store = await readTabStore()
      return (store[String(id)] && store[String(id)][uuid]) || {}
    }
    case 'tabs.saveTab': {
      const id = requireTab(uuid, tabId)
      const store = await readTabStore()
      const key = String(id)
      store[key] = { ...(store[key] ?? {}), [uuid]: payload?.data ?? {} }
      await writeTabStore(store)
      return true
    }
    case 'tabs.getTabs': {
      const store = await readTabStore()
      const out: Record<string, unknown> = {}
      for (const [id, perScript] of Object.entries(store)) {
        if (perScript[uuid] !== undefined) out[id] = perScript[uuid]
      }
      return out
    }
    case 'menus.register':
      registerMenuCommand(uuid, String(payload?.id), String(payload?.name ?? '菜单命令'))
      return true
    case 'menus.unregister':
      unregisterMenuCommand(uuid, String(payload?.id))
      return true
    case 'gm.log':
      console.log(`[SkyMonkey][${uuid}]`, String(payload?.message ?? ''))
      return true
    case 'gm.error': {
      const message = String(payload?.message ?? '未知错误')
      console.error(`[SkyMonkey][${uuid}]`, message)
      const record = await getScript(uuid)
      if (record) {
        await recordRunState(uuid, message.slice(0, 2000))
        emitEvent('script.state', { uuid, state: 'error', error: message })
        await addLog('error', message.slice(0, 4000), { uuid })
        await notifyScriptError(uuid, record.meta.name, message)
        playDud(tabId)
      }
      return true
    }
    case 'gm.ready': {
      const now = Date.now()
      if (now - (lastReady.get(uuid) ?? 0) > 3000) {
        lastReady.set(uuid, now)
        await recordRunState(uuid)
        const record = await getScript(uuid)
        await addLog('info', `脚本开始运行：${record?.meta.name ?? uuid}`, { uuid })
      }
      emitEvent('script.state', { uuid, state: 'running', runAt: payload?.runAt })
      return true
    }
    default:
      throw makeError('UNSUPPORTED', `未实现的内核方法：${method}`)
  }
}

function notifyValueChange(
  uuid: string,
  payload: { key: string; oldValue?: unknown; newValue?: unknown },
  except?: GmConnection,
): void {
  for (const conn of connections) {
    if (conn === except || conn.uuid !== uuid) continue
    try {
      conn.port.postMessage({
        kind: 'evt',
        topic: 'values.changed',
        payload: { ...payload, uuid, remote: true },
      })
    } catch {
      /* 连接可能已失效 */
    }
  }
}

export function handleUserScriptConnect(port: chrome.Port): void {
  if (!port.name.startsWith(PORT_GM_PREFIX)) {
    port.disconnect()
    return
  }
  const uuid = port.name.slice(PORT_GM_PREFIX.length)
  const conn: GmConnection = {
    port,
    uuid,
    tabId: port.sender?.tab?.id,
    frameId: port.sender?.frameId,
    url: port.sender?.url,
  }
  connections.add(conn)

  port.onMessage.addListener((message) => {
    if (!isRequest(message)) return
    void handleBridgeRequest(conn, message)
  })
  port.onDisconnect.addListener(() => connections.delete(conn))
}

async function handleBridgeRequest(conn: GmConnection, message: RpcRequest): Promise<void> {
  try {
    if (!(await verifyConnection(conn))) {
      throw makeError('NO_PERMISSION', `脚本 ${conn.uuid} 与当前页面不匹配，已拒绝 GM 调用`)
    }
    const data = await dispatchGm(conn.uuid, conn.tabId, message.method, message.payload)
    if (message.method === 'values.set' || message.method === 'values.delete') {
      notifyValueChange(
        conn.uuid,
        {
          key: String((message.payload as any)?.key),
          oldValue: data,
          newValue: (message.payload as any)?.value,
        },
        conn,
      )
    }
    try {
      conn.port.postMessage(ok(message.id, data))
    } catch {
      /* 页面可能已关闭 */
    }
  } catch (err) {
    try {
      conn.port.postMessage(fail(message.id, toSkError(err)))
    } catch {
      /* 页面可能已关闭 */
    }
  }
}

/** 一次性消息回退（端口不可用时） */
export function handleUserScriptMessage(
  message: unknown,
  sender: chrome.MessageSender,
  sendResponse: (response: unknown) => void,
): boolean {
  if (!message || typeof message !== 'object') return false
  const req = message as RpcRequest & { uuid?: string }
  if (req.kind !== 'req' || !req.uuid) return false
  void (async () => {
    try {
      if (!(await verifySender(req.uuid as string, sender.url))) {
        throw makeError('NO_PERMISSION', `脚本 ${req.uuid} 与当前页面不匹配，已拒绝 GM 调用`)
      }
      const data = await dispatchGm(req.uuid as string, sender.tab?.id, req.method, req.payload)
      sendResponse({ kind: 'res', id: req.id, ok: true, data })
    } catch (err) {
      sendResponse({ kind: 'res', id: req.id, ok: false, error: toSkError(err) })
    }
  })()
  return true
}

/** 触发某个标签页中指定脚本的菜单命令 */
export function invokeMenu(tabId: number | undefined, uuid: string, commandId: string): void {
  for (const conn of connections) {
    if (conn.uuid !== uuid) continue
    if (tabId !== undefined && conn.tabId !== tabId) continue
    try {
      conn.port.postMessage({ kind: 'evt', topic: 'menu.invoke', payload: { id: commandId } })
    } catch {
      /* 忽略 */
    }
  }
}
