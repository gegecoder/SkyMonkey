import { MSG_PREFIX } from '../shared/constants'
import type { FxStyle, MatchedScript, PanelText, TabScriptsResult } from '../shared/types'
import { playCombo, playDud, playLaunch } from '../fx/engine'

/** 页面/用户脚本派发该事件即可请求播放一次「发射窜天猴」，落点在屏幕右上方随机 */
const LAUNCH_EVENT = 'skymonkey:launch'
const LAUNCH_COOLDOWN = 400
let lastLaunchAt = 0
/** 当前点火爆炸造型，来自设置 */
let fxStyle: FxStyle = 'rocket'
/** 注入动画总开关 */
let fxEnabled = true

const IS_TOP = (() => {
  try {
    return window.top === window
  } catch {
    return false
  }
})()

/** 省电模式：电量低且未充电时只显示角标，不播放页面动效 */
let batterySaver = false
try {
  const nav = navigator as unknown as {
    getBattery?: () => Promise<{
      level: number
      charging: boolean
      addEventListener: (type: string, listener: () => void) => void
    }>
  }
  nav.getBattery?.().then((battery) => {
    const update = (): void => {
      batterySaver = battery.level <= 0.2 && !battery.charging
    }
    update()
    battery.addEventListener('levelchange', update)
    battery.addEventListener('chargingchange', update)
  }).catch(() => undefined)
} catch {
  batterySaver = false
}

function whenBody(callback: () => void): void {
  if (document.body) {
    callback()
    return
  }
  const root = document.documentElement
  if (!root) {
    window.addEventListener('DOMContentLoaded', () => callback(), { once: true })
    return
  }
  const timer = window.setTimeout(() => {
    observer.disconnect()
    callback()
  }, 5000)
  const observer = new MutationObserver(() => {
    if (!document.body) return
    observer.disconnect()
    window.clearTimeout(timer)
    callback()
  })
  observer.observe(root, { childList: true, subtree: true })
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function canRenderFx(): boolean {
  if (document.hidden) return false
  if (document.fullscreenElement) return false
  if (batterySaver) return false
  return true
}

function announce(): void {
  if (!IS_TOP) return
  try {
    chrome.runtime.sendMessage(
      { __sk: `${MSG_PREFIX}tab.scripts`, payload: { url: location.href, top: true } },
      (response: unknown) => {
        if (chrome.runtime.lastError) return
        const res = response as { ok?: boolean; data?: TabScriptsResult } | undefined
        if (!res || !res.ok || !res.data) return
        const data = res.data
        fxStyle = data.fxStyle ?? 'rocket'
        fxEnabled = data.fxEnabled !== false
        whenBody(() => setupPanel(data))
        if (!fxEnabled || !data.executable || data.matchedCount <= 0) return
        const count = data.combo === false ? 1 : data.matchedCount
        whenBody(() => {
          if (!canRenderFx()) return
          playCombo(count, { reducedMotion: reducedMotion(), style: fxStyle })
        })
      },
    )
  } catch {
    /* 扩展上下文失效时忽略 */
  }
}

const PANEL_CSS = `
  .wrap {
    display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
    font: 400 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 6px 10px; border-radius: 999px; cursor: pointer;
    border: 1px solid rgba(15, 15, 20, .12); background: #fff; color: #1a1a22;
    box-shadow: 0 4px 14px rgba(0, 0, 0, .16);
    font: 500 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .pill:hover { border-color: #FF6B2C; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: #FF6B2C; box-shadow: 0 0 6px #FF6B2C; }
  .pill b { font-weight: 600; }
  .card {
    width: 236px; padding: 10px 12px; border-radius: 14px;
    border: 1px solid rgba(15, 15, 20, .12); background: #fff; color: #1a1a22;
    box-shadow: 0 12px 32px rgba(0, 0, 0, .22);
    display: flex; flex-direction: column; gap: 8px;
  }
  .head { font-weight: 600; font-size: 12px; opacity: .72; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .toggle {
    flex: none; padding: 3px 8px; border-radius: 999px; cursor: pointer;
    border: 1px solid rgba(15, 15, 20, .14); background: transparent; color: inherit;
    font: 500 11px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .toggle.on { border-color: #FF6B2C; color: #FF6B2C; }
  .hint { font-size: 11px; opacity: .55; line-height: 1.5; }
  @media (prefers-color-scheme: dark) {
    .pill, .card { background: #161226; color: #F5F2FF; border-color: #2C2444; }
    .toggle { border-color: #3A3154; }
  }
`

let panelHost: HTMLElement | null = null
let panelRoot: ShadowRoot | null = null
let panelOpen = false
let panelText: PanelText | null = null
let panelScripts: MatchedScript[] = []

function ensurePanelRoot(): ShadowRoot | null {
  if (panelRoot) return panelRoot
  try {
    const host = document.createElement('div')
    host.setAttribute('data-sk', 'panel')
    host.style.cssText =
      'all: initial; position: fixed; top: 12px; right: 12px; z-index: 2147483644; pointer-events: auto;'
    const root = host.attachShadow({ mode: 'closed' })
    if ('adoptedStyleSheets' in ShadowRoot.prototype) {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(PANEL_CSS)
      root.adoptedStyleSheets = [sheet]
    } else {
      const style = document.createElement('style')
      style.textContent = PANEL_CSS
      root.appendChild(style)
    }
    ;(document.body || document.documentElement).appendChild(host)
    panelHost = host
    panelRoot = root
    return root
  } catch {
    return null
  }
}

function renderPanel(): void {
  if (!panelText || panelScripts.length === 0) return
  const root = ensurePanelRoot()
  if (!root) return
  while (root.firstChild) root.removeChild(root.firstChild)

  const wrap = document.createElement('div')
  wrap.className = 'wrap'

  const onCount = panelScripts.filter((item) => item.enabled).length
  const pill = document.createElement('button')
  pill.type = 'button'
  pill.className = 'pill'
  pill.title = panelText.title
  const dot = document.createElement('span')
  dot.className = 'dot'
  const count = document.createElement('b')
  count.textContent = String(onCount)
  pill.append(dot, count)
  pill.addEventListener('click', () => {
    panelOpen = !panelOpen
    renderPanel()
  })
  wrap.appendChild(pill)

  if (panelOpen) {
    const card = document.createElement('div')
    card.className = 'card'
    const head = document.createElement('div')
    head.className = 'head'
    head.textContent = `${panelText.title} · ${onCount}/${panelScripts.length}`
    card.appendChild(head)

    for (const script of panelScripts) {
      const row = document.createElement('div')
      row.className = 'row'
      const name = document.createElement('span')
      name.className = 'name'
      name.textContent = script.name
      name.title = `${script.name} · v${script.version}`
      const toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.className = script.enabled ? 'toggle on' : 'toggle'
      toggle.textContent = script.enabled ? panelText.on : panelText.off
      toggle.addEventListener('click', () => toggleScript(script))
      row.append(name, toggle)
      card.appendChild(row)
    }

    const hint = document.createElement('div')
    hint.className = 'hint'
    hint.textContent = panelText.hint
    card.appendChild(hint)
    wrap.appendChild(card)
  }

  root.appendChild(wrap)
}

function requestPanel(): void {
  try {
    chrome.runtime.sendMessage(
      { __sk: `${MSG_PREFIX}tab.scripts`, payload: { url: location.href, top: false } },
      (response: unknown) => {
        if (chrome.runtime.lastError) return
        const res = response as { ok?: boolean; data?: TabScriptsResult } | undefined
        if (!res || !res.ok || !res.data) return
        setupPanel(res.data)
      },
    )
  } catch {
    /* 忽略 */
  }
}

function toggleScript(script: MatchedScript): void {
  const next = !script.enabled
  script.enabled = next
  renderPanel()
  const message = { __sk: `${MSG_PREFIX}panel.toggle`, payload: { uuid: script.uuid, enabled: next } }
  if (!next) {
    // 禁用：内核会重载匹配页面，这里直接刷新本页，无需等待回执
    try {
      chrome.runtime.sendMessage(message)
    } catch {
      /* 忽略 */
    }
    location.reload()
    return
  }
  const rollback = (): void => {
    script.enabled = !next
    renderPanel()
  }
  try {
    chrome.runtime.sendMessage(
      message,
      (response: unknown) => {
        if (chrome.runtime.lastError) {
          // 内核已重载页面时回执可能丢失，此时无需回滚
          return
        }
        const res = response as { ok?: boolean } | undefined
        if (!res || !res.ok) {
          rollback()
          return
        }
        requestPanel()
      },
    )
  } catch {
    rollback()
  }
}

function setupPanel(data: TabScriptsResult): void {
  fxStyle = data.fxStyle ?? fxStyle
  fxEnabled = data.fxEnabled !== false
  if (!IS_TOP) return
  if (!data.executable || !data.panel || data.panel.length === 0) {
    teardownPanel()
    return
  }
  panelScripts = data.panel
  panelText = data.panelText
  renderPanel()
}

function teardownPanel(): void {
  panelScripts = []
  panelOpen = false
  try {
    panelHost?.remove()
  } catch {
    /* 忽略 */
  }
  panelHost = null
  panelRoot = null
}

document.addEventListener(
  'keydown',
  (event) => {
    if (event.key === 'Escape' && panelOpen) {
      panelOpen = false
      renderPanel()
    }
  },
  true,
)

chrome.runtime.onMessage.addListener((message) => {
  if (!message || typeof message !== 'object') return
  const type = (message as { __sk?: string }).__sk
  if (type === `${MSG_PREFIX}panel.refresh`) {
    if (IS_TOP) requestPanel()
    return
  }
  if (type === `${MSG_PREFIX}fx.dud`) {
    if (!IS_TOP || !fxEnabled) return
    whenBody(() => {
      if (!canRenderFx()) return
      playDud({ reducedMotion: reducedMotion() })
    })
    return
  }
  if (type !== `${MSG_PREFIX}fx.play`) return
  if (!IS_TOP || !fxEnabled) return
  const payload = (message as { payload?: { count?: number } }).payload
  const count = Math.max(1, Math.min(3, Number(payload?.count) || 1))
  whenBody(() => {
    if (!canRenderFx()) return
    playCombo(count, { reducedMotion: reducedMotion(), style: fxStyle })
  })
})

window.addEventListener(LAUNCH_EVENT, () => {
  if (!IS_TOP || !fxEnabled) return
  const now = Date.now()
  if (now - lastLaunchAt < LAUNCH_COOLDOWN) return
  lastLaunchAt = now
  whenBody(() => {
    if (!canRenderFx()) return
    playLaunch({ reducedMotion: reducedMotion(), aim: 'upper-right', style: fxStyle })
  })
})

announce()
