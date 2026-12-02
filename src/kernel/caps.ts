import type { Capabilities } from '../shared/types'

function chromeVersion(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const m = /Chrome\/(\d+(?:\.\d+)*)/.exec(ua)
  return m ? m[1] : '0'
}

/** 探测内核可用的注入能力；chrome.userScripts 属性访问在未开启时会抛异常 */
export function getCapabilities(): Capabilities {
  let available = false
  try {
    available = !!chrome.userScripts
  } catch {
    available = false
  }

  const api = available ? (chrome.userScripts as unknown as Record<string, unknown>) : undefined
  let worlds = false
  let execute = false
  try {
    worlds = !!api && typeof api.getWorldConfigurations === 'function'
    execute = !!api && typeof api.execute === 'function'
  } catch {
    worlds = false
    execute = false
  }

  let messaging = false
  try {
    messaging = typeof chrome.runtime.onUserScriptConnect?.addListener === 'function'
  } catch {
    messaging = false
  }

  return {
    userScripts: available,
    worlds,
    execute,
    messaging,
    version: chrome.runtime.getManifest().version,
    chromeVersion: chromeVersion(),
  }
}
