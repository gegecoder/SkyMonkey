import { MSG_PREFIX, PORT_UI } from '../shared/constants'
import { toSkError } from '../shared/rpc'
import { registerSink } from './events'
import { runMigrations } from './migrate'
import { handleUserScriptConnect, handleUserScriptMessage, invokeMenu } from './gm-bridge'
import { syncRegistrations } from './inject'
import { parseMenuItemId, resetMenus } from './menus'
import { dispatch } from './router'
import { ensureDemoScript, purgeExpiredTrash } from './scripts-repo'
import { getSettings } from './settings-store'
import { runScheduledSync } from './sync'
import { broadcast, handleUiPort } from './ui-ports'

let initPromise: Promise<void> | null = null

const SYNC_ALARM = 'sk:sync'

async function setupSyncAlarm(): Promise<void> {
  try {
    const settings = await getSettings()
    const webdav = settings.sync.webdav
    if (webdav.enabled && webdav.auto && webdav.url) {
      chrome.alarms.create(SYNC_ALARM, { periodInMinutes: Math.max(5, webdav.intervalMinutes) })
    } else {
      await chrome.alarms.clear(SYNC_ALARM)
    }
  } catch {
    /* 旧版浏览器可能没有 alarms */
  }
}

function ensureInit(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      const settings = await getSettings()
      await runMigrations()
      await ensureDemoScript()
      await purgeExpiredTrash(settings.advanced.trashRetentionDays)
      await syncRegistrations()
      await setupSyncAlarm()
    })().catch((err) => {
      console.error('[SkyMonkey] 内核初始化失败', err)
      initPromise = null
    })
  }
  return initPromise
}

let snapshotTimer: ReturnType<typeof setTimeout> | null = null

/** 值变更后刷新注入快照，让后续打开的页面拿到最新值 */
function scheduleSnapshotRefresh(): void {
  if (snapshotTimer) return
  snapshotTimer = setTimeout(() => {
    snapshotTimer = null
    void syncRegistrations()
  }, 2000)
}

registerSink((event) => {
  broadcast(event)
  if (event.topic === 'values.changed') scheduleSnapshotRefresh()
  if (event.topic === 'settings.changed') void setupSyncAlarm()
})

chrome.runtime.onInstalled.addListener(() => {
  resetMenus()
  void ensureInit().then(() => syncRegistrations())
})

chrome.runtime.onStartup.addListener(() => {
  void ensureInit().then(() => syncRegistrations())
})

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === PORT_UI) handleUiPort(port)
})

// 旧版 Chrome 可能没有 user script 消息通道，缺少时直接跳过
chrome.runtime.onUserScriptConnect?.addListener((port) => {
  handleUserScriptConnect(port)
})

chrome.runtime.onUserScriptMessage?.addListener((message, sender, sendResponse) => {
  return handleUserScriptMessage(message, sender, sendResponse)
})

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object') return
  const type = (message as { __sk?: string }).__sk
  if (type === `${MSG_PREFIX}panel.toggle`) {
    const request = message as { payload?: { uuid?: string; enabled?: boolean } }
    void ensureInit()
    void dispatch(
      'scripts.setEnabled',
      { uuid: request.payload?.uuid, enabled: !!request.payload?.enabled },
      { tabId: sender.tab?.id, frameId: sender.frameId, senderUrl: sender.tab?.url },
    ).then(
      (data) => sendResponse({ ok: true, data }),
      (err) => sendResponse({ ok: false, error: toSkError(err) }),
    )
    return true
  }
  if (type !== `${MSG_PREFIX}tab.scripts`) return

  const request = message as { payload?: unknown }
  // 不阻塞内容脚本：初始化在后台推进，页面脚本查询只依赖数据库
  void ensureInit()
  void dispatch('tab.scripts', request.payload, {
    tabId: sender.tab?.id,
    frameId: sender.frameId,
    senderUrl: sender.tab?.url,
  })
    .then(
      (data) => sendResponse({ ok: true, data }),
      (err) => sendResponse({ ok: false, error: toSkError(err) }),
    )
  return true
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    try {
      void chrome.action.setBadgeText({ tabId, text: '' })
    } catch {
      /* 忽略 */
    }
  }
  const url = changeInfo.url
  if (url && /\.user\.js(?:[?#]|$)/i.test(url) && !url.startsWith('chrome-extension://')) {
    try {
      void chrome.tabs.update(tabId, {
        url: chrome.runtime.getURL('ui/install.html') + `?url=${encodeURIComponent(url)}`,
      })
    } catch {
      /* 某些标签页不可跳转 */
    }
  }
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SYNC_ALARM) void runScheduledSync()
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const parsed = parseMenuItemId(String(info.menuItemId))
  if (!parsed) return
  invokeMenu(info.tabId ?? tab?.id, parsed.uuid, parsed.commandId)
})

void ensureInit()
