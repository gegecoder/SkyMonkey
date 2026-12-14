/**
 * 用户脚本预置环境（Prelude）。
 *
 * 该函数在构建期通过 Function.prototype.toString 序列化，注入到
 * chrome.userScripts 的 USER_SCRIPT world 中执行，因此：
 * 1. 不得引用模块作用域的任何变量或导入；
 * 2. 只能依赖参数 cfg 与全局对象。
 */
export interface PreludeInfo {
  name: string
  namespace?: string
  version: string
  description?: string
  author?: string
  matches: string[]
  includes: string[]
  grants: string[]
  runAt: string
  uuid: string
  scriptMetaStr: string
  icon?: string
}

export interface PreludeResource {
  url: string
  mime: string
  dataUrl: string
  text: string
}

export interface PreludeConfig {
  uuid: string
  info: PreludeInfo
  /** URL 守卫：编译好的正则 source */
  includeRes: string[]
  excludeRes: string[]
  values: Record<string, unknown>
  resources: Record<string, PreludeResource>
  bridgePrefix: string
  appVersion: string
  /** 试运行场景可跳过 URL 守卫 */
  skipGuard?: boolean
}

export function skyPrelude(cfg: PreludeConfig): void {
  const g = globalThis as any
  const href = typeof g.location !== 'undefined' ? String(g.location.href) : ''

  const matchesAny = (list: string[]): boolean => {
    for (const src of list) {
      try {
        if (new RegExp(src).test(href)) return true
      } catch {
        /* 忽略非法正则 */
      }
    }
    return false
  }

  if (!cfg.skipGuard && !matchesAny(cfg.includeRes)) return
  if (matchesAny(cfg.excludeRes)) return

  const doc: any = g.document
  const nav: any = g.navigator
  const chromeRt: any = (() => {
    try {
      return g.chrome && g.chrome.runtime ? g.chrome.runtime : null
    } catch {
      return null
    }
  })()

  let seq = 0
  let listenerSeq = 0
  const pending = new Map<string, { resolve: (v: any) => void; reject: (e: any) => void; timer: any }>()
  const valueListeners = new Map<number, { cb: any; key?: string }>()
  const menuHandlers = new Map<string, any>()
  let port: any = null

  /** 热重载支持：同一脚本再次注入前先清理上一次创建的节点与连接，避免重复叠加 */
  const registry: Record<string, () => void> =
    g.__skymonkeyInstances || (g.__skymonkeyInstances = Object.create(null))
  const previousRun = registry[cfg.uuid]
  if (typeof previousRun === 'function') {
    try {
      previousRun()
    } catch {
      /* 忽略旧实例清理失败 */
    }
  }
  const createdNodes: any[] = []
  const track = <T>(node: T): T => {
    if (node) createdNodes.push(node)
    return node
  }

  const values: Record<string, any> = Object.create(null)
  const valueKeys = new Set<string>()
  /** 本页已写入、尚未确认同步到内核的键：读取时以本地为准 */
  const dirtyKeys = new Set<string>()
  /** 本页已删除、但可能尚未同步到内核的键，避免异步读回旧值 */
  const deletedKeys = new Set<string>()
  if (cfg.values) {
    for (const key of Object.keys(cfg.values)) {
      values[key] = cfg.values[key]
      valueKeys.add(key)
    }
  }

  function safeStringify(value: any): any {
    try {
      if (value === undefined) return undefined
      return JSON.parse(JSON.stringify(value))
    } catch {
      return String(value)
    }
  }

  function reportError(err: any): void {
    const message = err && err.stack ? String(err.stack) : String(err)
    try {
      console.error('[SkyMonkey][' + cfg.info.name + ']', err)
    } catch {
      /* 忽略 */
    }
    request('gm.error', { message }).catch(() => {
      /* 内核不可用时静默 */
    })
  }

  function dispatchChange(key: string, oldValue: any, newValue: any, remote: boolean): void {
    valueListeners.forEach((entry) => {
      if (entry.key !== undefined && entry.key !== key) return
      try {
        entry.cb(key, oldValue, newValue, remote)
      } catch (err) {
        reportError(err)
      }
    })
  }

  function applyRemoteValue(payload: any): void {
    const key = String(payload.key)
    deletedKeys.delete(key)
    dirtyKeys.delete(key)
    const had = valueKeys.has(key)
    const oldValue = had ? values[key] : undefined
    if (payload.newValue === undefined) {
      delete values[key]
      valueKeys.delete(key)
    } else {
      values[key] = payload.newValue
      valueKeys.add(key)
    }
    dispatchChange(key, oldValue, payload.newValue, true)
  }

  function ensurePort(): any {
    if (port) return port
    if (!chromeRt || typeof chromeRt.connect !== 'function') return null
    try {
      port = chromeRt.connect({ name: cfg.bridgePrefix + cfg.uuid })
    } catch {
      port = null
      return null
    }
    port.onMessage.addListener((msg: any) => {
      if (!msg || typeof msg !== 'object') return
      if (msg.kind === 'res') {
        const entry = pending.get(msg.id)
        if (!entry) return
        pending.delete(msg.id)
        clearTimeout(entry.timer)
        if (msg.ok) entry.resolve(msg.data)
        else entry.reject(new Error((msg.error && msg.error.message) || 'SkyMonkey 调用失败'))
        return
      }
      if (msg.kind === 'evt') {
        if (msg.topic === 'values.changed') applyRemoteValue(msg.payload || {})
        else if (msg.topic === 'menu.invoke') {
          const handler = menuHandlers.get(String(msg.payload && msg.payload.id))
          if (handler) {
            try {
              handler()
            } catch (err) {
              reportError(err)
            }
          }
        }
      }
    })
    port.onDisconnect.addListener(() => {
      port = null
      pending.forEach((entry) => {
        clearTimeout(entry.timer)
        entry.reject(new Error('SkyMonkey 内核连接已断开'))
      })
      pending.clear()
    })
    return port
  }

  function request(method: string, payload?: any, timeoutMs?: number): Promise<any> {
    const limit = timeoutMs && timeoutMs > 0 ? timeoutMs : 15000
    return new Promise((resolve, reject) => {
      const p = ensurePort()
      if (!p) {
        // 回退：一次性消息（部分 Chrome 版本不支持端口时）
        if (chromeRt && typeof chromeRt.sendMessage === 'function') {
          try {
            chromeRt.sendMessage({ kind: 'req', method, payload, uuid: cfg.uuid }, (res: any) => {
              const lastError = chromeRt.lastError
              if (lastError) reject(new Error(lastError.message || '内核不可用'))
              else if (res && res.ok) resolve(res.data)
              else reject(new Error((res && res.error && res.error.message) || '内核不可用'))
            })
            return
          } catch (err) {
            reject(err)
            return
          }
        }
        reject(new Error('SkyMonkey：用户脚本消息通道不可用，请在扩展详情页开启「允许用户脚本」'))
        return
      }

      const id = 'r' + ++seq + '-' + Math.random().toString(36).slice(2, 8)
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error('SkyMonkey 调用超时：' + method))
      }, limit)
      pending.set(id, { resolve, reject, timer })
      try {
        p.postMessage({ kind: 'req', id, method, payload })
      } catch (err) {
        pending.delete(id)
        clearTimeout(timer)
        reject(err)
      }
    })
  }

  function base64ToBytes(b64: string): Uint8Array {
    const bin = g.atob(b64 || '')
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }

  function readLocalValue(key: string, defaultValue?: any): any {
    return valueKeys.has(key) ? values[key] : defaultValue
  }

  /** 异步读：本页未落库的写入/删除优先，其余回源内核并刷新缓存 */
  function readValueAsync(key: string): Promise<any> {
    if (dirtyKeys.has(key)) return Promise.resolve(values[key])
    if (deletedKeys.has(key)) return Promise.resolve(undefined)
    return request('values.get', { key }).then((value: any) => {
      if (dirtyKeys.has(key) || deletedKeys.has(key)) return values[key]
      if (value === undefined) {
        delete values[key]
        valueKeys.delete(key)
      } else {
        values[key] = value
        valueKeys.add(key)
      }
      return value
    })
  }

  function writeLocalValue(key: string, value: any): Promise<void> {
    const had = valueKeys.has(key)
    const oldValue = had ? values[key] : undefined
    deletedKeys.delete(key)
    if (value === undefined) {
      delete values[key]
      valueKeys.delete(key)
      deletedKeys.add(key)
      dirtyKeys.delete(key)
    } else {
      values[key] = value
      valueKeys.add(key)
      dirtyKeys.add(key)
    }
    dispatchChange(key, oldValue, value, false)
    // 返回落库结果：GM.setValue 需要等内核确认写入后再 resolve（与 Tampermonkey 语义一致）
    return request('values.set', { key, value: safeStringify(value) }).then(() => undefined)
  }

  function deleteLocalValue(key: string): Promise<void> {
    const had = valueKeys.has(key)
    const oldValue = had ? values[key] : undefined
    delete values[key]
    valueKeys.delete(key)
    dirtyKeys.delete(key)
    deletedKeys.add(key)
    if (had) dispatchChange(key, oldValue, undefined, false)
    return request('values.delete', { key }).then(() => undefined)
  }

  function addStyle(css: string): HTMLStyleElement {
    const style = doc.createElement('style')
    style.textContent = css
    const parent = doc.head || doc.documentElement
    parent.appendChild(style)
    return track(style)
  }

  function addElement(a: any, b?: any, c?: any): any {
    let parent: any = null
    let tag: string
    let attrs: any
    if (typeof a === 'string') {
      tag = a
      attrs = b || {}
    } else {
      parent = a
      tag = String(b)
      attrs = c || {}
    }
    const el = doc.createElement(tag)
    for (const key of Object.keys(attrs || {})) {
      if (key === 'textContent') el.textContent = attrs[key]
      else if (key === 'innerHTML') el.innerHTML = attrs[key]
      else el.setAttribute(key, String(attrs[key]))
    }
    // head 内的元素不会被渲染：仅元信息类标签挂 head，其余默认挂 body
    const headTag =
      tag === 'style' || tag === 'link' || tag === 'meta' || tag === 'title' || tag === 'base' || tag === 'script' || tag === 'template'
    const target = parent || (headTag ? doc.head || doc.documentElement : doc.body || doc.documentElement) || doc.documentElement
    target.appendChild(el)
    return track(el)
  }

  function xmlHttpRequest(details: any): any {
    const requestId = 'x' + ++seq
    let aborted = false
    let finished = false
    const timeout = typeof details.timeout === 'number' ? details.timeout : 0

    const emit = (name: string, payload: any): void => {
      const cb = details[name]
      if (typeof cb === 'function') {
        try {
          cb(payload)
        } catch (err) {
          reportError(err)
        }
      }
    }

    emit('onreadystatechange', { readyState: 1, context: details.context })
    request(
      'net.xhr',
      {
        requestId,
        method: details.method || 'GET',
        url: details.url,
        headers: details.headers || {},
        data: details.data,
        timeout,
        responseType: details.responseType || '',
        anonymous: !!details.anonymous,
        withCredentials: details.withCredentials !== false,
      },
      timeout > 0 ? timeout + 3000 : 30000,
    )
      .then((res: any) => {
        if (aborted || finished) return
        finished = true
        let response: any = res.responseText
        if (details.responseType === 'json') {
          try {
            response = JSON.parse(res.responseText || 'null')
          } catch {
            response = null
          }
        } else if (details.responseType === 'arraybuffer') {
          response = new Uint8Array(base64ToBytes(res.responseBase64 || '')).buffer
        } else if (details.responseType === 'blob') {
          response = new Blob([new Uint8Array(base64ToBytes(res.responseBase64 || ''))], {
            type: res.mime || 'application/octet-stream',
          })
        }
        const payload = {
          readyState: 4,
          status: res.status,
          statusText: res.statusText,
          responseHeaders: res.responseHeaders || '',
          finalUrl: res.finalUrl || details.url,
          responseText: res.responseText,
          response,
          context: details.context,
        }
        emit('onreadystatechange', payload)
        emit('onload', payload)
      })
      .catch((err: any) => {
        if (aborted || finished) return
        finished = true
        const message = String((err && err.message) || err)
        emit(/timeout/i.test(message) ? 'ontimeout' : 'onerror', {
          readyState: 4,
          status: 0,
          statusText: message,
          error: message,
          context: details.context,
        })
      })

    return {
      abort(): void {
        if (aborted || finished) return
        aborted = true
        request('net.xhr.abort', { requestId }).catch(() => {
          /* 忽略 */
        })
        emit('onabort', { readyState: 4, status: 0, statusText: 'abort', context: details.context })
      },
    }
  }

  function cookieCall(details: any, ondone?: any): Promise<any> {
    return request('gm.cookie', details || {}).then((res: any) => {
      if (typeof ondone === 'function') {
        try {
          ondone(res)
        } catch (err) {
          reportError(err)
        }
      }
      return res
    })
  }

  function downloadCall(details: any, onload?: any, onerror?: any): Promise<any> {
    return request('gm.download', {
      url: details.url,
      name: details.name,
      filename: details.filename,
      saveAs: details.saveAs,
    }).then(
      (res: any) => {
        if (typeof onload === 'function') {
          try {
            onload(res)
          } catch (err) {
            reportError(err)
          }
        }
        return res
      },
      (err: any) => {
        if (typeof onerror === 'function') {
          try {
            onerror(err)
          } catch (e) {
            reportError(e)
          }
        }
        throw err
      },
    )
  }

  function notificationCall(details: any, ondone?: any): Promise<any> {
    return request('gm.notification', {
      id: details && details.id,
      title: (details && details.title) || cfg.info.name,
      text: (details && (details.text || details.body)) || '',
      silent: !!(details && details.silent),
    }).then((res: any) => {
      if (typeof ondone === 'function') {
        try {
          ondone()
        } catch (err) {
          reportError(err)
        }
      }
      return res
    })
  }

  function openInTab(url: string, options?: any): Promise<any> {
    return request('gm.openInTab', { url, options: options || {} })
  }

  function setClipboard(data: any, _info?: any): Promise<void> {
    const text = typeof data === 'string' ? data : JSON.stringify(data)
    return (async () => {
      try {
        if (nav && nav.clipboard && nav.clipboard.writeText) {
          await nav.clipboard.writeText(text)
          return
        }
      } catch {
        /* 回退 */
      }
      const area = doc.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      doc.body ? doc.body.appendChild(area) : doc.documentElement.appendChild(area)
      area.select()
      try {
        doc.execCommand('copy')
      } finally {
        area.remove()
      }
    })()
  }

  function registerMenuCommand(name: string, fn: any, options?: any): string {
    const id = 'menu-' + ++seq
    menuHandlers.set(id, fn)
    request('menus.register', { id, name, options: options || {} }).catch(reportError)
    return id
  }

  function unregisterMenuCommand(id: string): void {
    menuHandlers.delete(id)
    request('menus.unregister', { id }).catch(() => {
      /* 忽略 */
    })
  }

  const resources: Record<string, PreludeResource> = cfg.resources || {}

  const info = {
    script: {
      name: cfg.info.name,
      namespace: cfg.info.namespace,
      version: cfg.info.version,
      description: cfg.info.description,
      author: cfg.info.author,
      icon: cfg.info.icon,
      matches: cfg.info.matches,
      includes: cfg.info.includes,
      excludes: [],
      grant: cfg.info.grants,
      'run-at': cfg.info.runAt,
      uuid: cfg.info.uuid,
    },
    scriptMetaStr: cfg.info.scriptMetaStr,
    scriptHandler: 'SkyMonkey',
    version: cfg.appVersion,
    scriptWillUpdate: false,
    sandboxMode: 'default',
    scriptUpdateURL: undefined,
  }

  const GM: any = {
    info,
    getValue(key: string, defaultValue?: any): Promise<any> {
      return readValueAsync(key).then((v) => (v === undefined ? defaultValue : v))
    },
    getValues(keys?: string[] | string): Promise<Record<string, any>> {
      return request('values.list', {}).then((stored: any) => {
        const all: Record<string, any> = Object.assign({}, stored)
        dirtyKeys.forEach((key) => {
          if (valueKeys.has(key)) all[key] = values[key]
          else delete all[key]
        })
        for (const key of deletedKeys) delete all[key]
        if (keys === undefined) return all
        const wanted = Array.isArray(keys) ? keys : [keys]
        const out: Record<string, any> = {}
        for (const key of wanted) if (key in all) out[key] = all[key]
        return out
      })
    },
    setValue(key: string, value: any): Promise<void> {
      return writeLocalValue(key, value)
    },
    setValues(entries: Record<string, any>): Promise<void> {
      const jobs: Promise<void>[] = []
      for (const key of Object.keys(entries || {})) jobs.push(writeLocalValue(key, entries[key]))
      return Promise.all(jobs).then(() => undefined)
    },
    deleteValue(key: string): Promise<void> {
      return deleteLocalValue(key)
    },
    deleteValues(keys: string[]): Promise<void> {
      const jobs: Promise<void>[] = []
      for (const key of keys || []) jobs.push(deleteLocalValue(key))
      return Promise.all(jobs).then(() => undefined)
    },
    listValues(): Promise<string[]> {
      return request('values.list', {}).then((stored: any) => {
        const keys = new Set<string>(Object.keys(stored || {}))
        dirtyKeys.forEach((key) => keys.add(key))
        for (const key of deletedKeys) keys.delete(key)
        return Array.from(keys)
      })
    },
    addValueChangeListener(cb: any, key?: string): number {
      const id = ++listenerSeq
      valueListeners.set(id, { cb, key })
      return id
    },
    removeValueChangeListener(id: number): void {
      valueListeners.delete(id)
    },
    xmlHttpRequest,
    cookie: cookieCall,
    download: downloadCall,
    notification: notificationCall,
    openInTab,
    getTab(cb?: any): void {
      request('tabs.getTab')
        .then((data) => cb && cb(data))
        .catch(reportError)
    },
    getTabs(cb?: any): void {
      request('tabs.getTabs')
        .then((data) => cb && cb(data))
        .catch(reportError)
    },
    saveTab(data: any, cb?: any): void {
      request('tabs.saveTab', { data })
        .then(() => cb && cb())
        .catch(reportError)
    },
    setClipboard,
    registerMenuCommand,
    unregisterMenuCommand,
    addStyle,
    addElement,
    log(...args: any[]): void {
      try {
        console.log('[SkyMonkey][' + cfg.info.name + ']', ...args)
      } catch {
        /* 忽略 */
      }
      request('gm.log', { message: args.map((a) => String(a)).join(' ') }).catch(() => {
        /* 忽略 */
      })
    },
    getResourceText(name: string): string {
      return resources[name] ? resources[name].text : ''
    },
    getResourceUrl(name: string): string {
      return resources[name] ? resources[name].dataUrl : ''
    },
  }

  /** 有 GM 权限时提前建链，接收其他页面的值变更推送 */
  if (cfg.info.grants && cfg.info.grants.length > 0) {
    try {
      ensurePort()
    } catch {
      /* 通道不可用时静默，后续调用会再尝试 */
    }
  }

  g.GM = GM
  g.GM_info = info
  g.unsafeWindow = g

  g.GM_getValue = (key: string, defaultValue?: any): any => readLocalValue(key, defaultValue)
  g.GM_setValue = (key: string, value: any): void => {
    void writeLocalValue(key, value).catch(reportError)
  }
  g.GM_deleteValue = (key: string): void => {
    void deleteLocalValue(key).catch(reportError)
  }
  g.GM_listValues = (): string[] => Array.from(valueKeys)
  g.GM_addValueChangeListener = (cb: any): number => GM.addValueChangeListener(cb)
  g.GM_removeValueChangeListener = (id: number): void => GM.removeValueChangeListener(id)
  g.GM_xmlHttpRequest = xmlHttpRequest
  g.GM_xmlhttpRequest = xmlHttpRequest
  g.GM_cookie = cookieCall
  g.GM_download = downloadCall
  g.GM_notification = notificationCall
  g.GM_openInTab = openInTab
  g.GM_setClipboard = setClipboard
  g.GM_registerMenuCommand = registerMenuCommand
  g.GM_unregisterMenuCommand = unregisterMenuCommand
  g.GM_addStyle = addStyle
  g.GM_addElement = addElement
  g.GM_log = GM.log
  g.GM_getResourceText = GM.getResourceText
  g.GM_getResourceURL = GM.getResourceUrl
  g.GM_getResourceUrl = GM.getResourceUrl
  g.GM_getTab = GM.getTab
  g.GM_saveTab = GM.saveTab
  g.GM_getTabs = GM.getTabs
  g.__skReportError = reportError

  request('gm.ready', { runAt: cfg.info.runAt }).catch(() => {
    /* 内核不可用时脚本仍可运行 */
  })

  /** 注册清理函数：热重载再次注入前移除本次创建的节点、断开连接 */
  registry[cfg.uuid] = () => {
    for (const node of createdNodes) {
      try {
        node.remove()
      } catch {
        /* 忽略 */
      }
    }
    createdNodes.length = 0
    pending.forEach((entry) => clearTimeout(entry.timer))
    pending.clear()
    try {
      if (port && typeof port.disconnect === 'function') port.disconnect()
    } catch {
      /* 忽略 */
    }
    port = null
    try {
      delete registry[cfg.uuid]
    } catch {
      /* 忽略 */
    }
  }
}
