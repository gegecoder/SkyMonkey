import type { Settings } from './types'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './i18n'
import { SCHEMA_VERSION } from './trash'

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SCHEMA_VERSION,
  theme: 'light',
  locale: DEFAULT_LOCALE,
  accent: 'orange',
  density: 'comfortable',
  pagePanel: false,
  fx: {
    enabled: true,
    style: 'rocket',
    ignitePosition: 'inline',
    sound: { kind: 'off' },
    combo: true,
  },
  injection: {
    mode: 'userscripts',
    allFrames: true,
  },
  advanced: {
    enabled: false,
    showReplayButton: true,
    trashRetentionDays: 30,
  },
  sync: {
    browser: false,
    webdav: {
      enabled: false,
      url: '',
      username: '',
      password: '',
      auto: false,
      intervalMinutes: 30,
    },
  },
  notifications: {
    onError: true,
    onUpdate: true,
  },
}

export function cloneDefaults(): Settings {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as Settings
}

/** 浅层已知字段的深合并，避免把非法值写进设置 */
export function mergeSettings(base: Settings, patch: Partial<Settings>): Settings {
  const next: Settings = {
    ...base,
    ...patch,
    fx: { ...base.fx, ...(patch.fx ?? {}), sound: { ...base.fx.sound, ...(patch.fx?.sound ?? {}) } },
    injection: { ...base.injection, ...(patch.injection ?? {}) },
    advanced: { ...base.advanced, ...(patch.advanced ?? {}) },
    sync: {
      ...base.sync,
      ...(patch.sync ?? {}),
      webdav: { ...base.sync.webdav, ...(patch.sync?.webdav ?? {}) },
    },
    notifications: { ...base.notifications, ...(patch.notifications ?? {}) },
  }
  return sanitize(next)
}

export function sanitize(input: Settings): Settings {
  const s: Settings = { ...cloneDefaults(), ...input }
  s.schemaVersion = SCHEMA_VERSION
  if (!['dark', 'light', 'system'].includes(s.theme)) s.theme = 'light'
  if (!SUPPORTED_LOCALES.includes(s.locale)) s.locale = DEFAULT_LOCALE
  if (!['orange', 'gold', 'violet'].includes(s.accent)) s.accent = 'orange'
  if (!['comfortable', 'compact'].includes(s.density)) s.density = 'comfortable'
  s.pagePanel = s.pagePanel === true

  s.fx = { ...DEFAULT_SETTINGS.fx, ...(input.fx ?? {}) }
  if (!['rocket', 'circle', 'heart', 'star'].includes(s.fx.style)) s.fx.style = 'rocket'
  s.fx.enabled = s.fx.enabled !== false
  if (!['inline', 'corner'].includes(s.fx.ignitePosition)) s.fx.ignitePosition = 'inline'
  const sound = s.fx.sound ?? { kind: 'off' }
  if (!['off', 'builtin', 'custom'].includes(sound.kind)) s.fx.sound = { kind: 'off' }
  else if (sound.kind === 'custom' && !sound.dataUrl) s.fx.sound = { kind: 'off' }
  s.fx.sound = { ...sound }
  s.fx.combo = s.fx.combo !== false

  s.injection = { ...DEFAULT_SETTINGS.injection, ...(input.injection ?? {}) }
  if (!['userscripts', 'userscripts-dynamic', 'content'].includes(s.injection.mode)) {
    s.injection.mode = 'userscripts'
  }
  s.injection.allFrames = s.injection.allFrames !== false

  s.advanced = { ...DEFAULT_SETTINGS.advanced, ...(input.advanced ?? {}) }
  const retention = Number(s.advanced.trashRetentionDays)
  s.advanced.trashRetentionDays = Number.isFinite(retention) ? Math.min(3650, Math.max(0, Math.round(retention))) : 30
  s.advanced.enabled = s.advanced.enabled === true
  s.advanced.showReplayButton = s.advanced.showReplayButton !== false

  s.sync = {
    ...DEFAULT_SETTINGS.sync,
    ...(input.sync ?? {}),
    webdav: { ...DEFAULT_SETTINGS.sync.webdav, ...(input.sync?.webdav ?? {}) },
  }
  s.sync.browser = s.sync.browser === true
  const wd = s.sync.webdav
  wd.enabled = wd.enabled === true
  wd.url = String(wd.url ?? '').trim()
  wd.username = String(wd.username ?? '')
  wd.password = String(wd.password ?? '')
  wd.auto = wd.auto === true
  const interval = Number(wd.intervalMinutes)
  wd.intervalMinutes = Number.isFinite(interval) ? Math.min(1440, Math.max(5, Math.round(interval))) : 30
  if (!wd.url.startsWith('http://') && !wd.url.startsWith('https://')) wd.enabled = false

  s.notifications = { ...DEFAULT_SETTINGS.notifications, ...(input.notifications ?? {}) }
  s.notifications.onError = s.notifications.onError !== false
  s.notifications.onUpdate = s.notifications.onUpdate !== false
  return s
}
