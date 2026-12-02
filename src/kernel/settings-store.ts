import { cloneDefaults, mergeSettings, sanitize } from '../shared/settings'
import { detectLocale } from '../shared/i18n'
import type { Settings } from '../shared/types'
import { emitEvent } from './events'

const STORAGE_KEY = 'skymonkey.settings'

let cache: Settings | null = null
let loading: Promise<Settings> | null = null

/** 首次使用时按浏览器语言初始化界面语言，之后以用户选择为准 */
function freshSettings(): Settings {
  const next = cloneDefaults()
  let language = ''
  try {
    language = chrome.i18n.getUILanguage()
  } catch {
    // 忽略：退回 navigator.language
  }
  next.locale = detectLocale(language)
  return next
}

async function readStorage(): Promise<Settings | null> {
  try {
    const data = await chrome.storage.local.get(STORAGE_KEY)
    const raw = data[STORAGE_KEY]
    if (raw && typeof raw === 'object') return sanitize(raw as Settings)
  } catch {
    // storage 不可用时退回默认值
  }
  return null
}

export async function getSettings(): Promise<Settings> {
  if (cache) return cache
  if (!loading) {
    loading = (async () => {
      const stored = await readStorage()
      if (stored) {
        cache = stored
      } else {
        cache = freshSettings()
        try {
          await chrome.storage.local.set({ [STORAGE_KEY]: cache })
        } catch {
          // 存储不可用时仅保留内存缓存
        }
      }
      loading = null
      return cache
    })()
  }
  return loading
}

export function getCachedSettings(): Settings {
  return cache ?? cloneDefaults()
}

export async function saveSettings(next: Settings): Promise<Settings> {
  cache = sanitize(next)
  try {
    await chrome.storage.local.set({ [STORAGE_KEY]: cache })
  } catch {
    // 忽略：IDB 中仍保留脚本数据
  }
  emitEvent('settings.changed', cache)
  return cache
}

export async function patchSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings()
  return saveSettings(mergeSettings(current, patch))
}

export async function resetSettings(): Promise<Settings> {
  return saveSettings(freshSettings())
}
