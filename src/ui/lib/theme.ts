import type { AccentColor, Locale, Settings, ThemeMode } from '@/shared/types'
import { localeMeta } from '@/shared/i18n'

export function resolveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'system') {
    try {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
    } catch {
      return 'light'
    }
  }
  return mode
}

export function applyTheme(mode: ThemeMode): void {
  document.documentElement.dataset.theme = resolveTheme(mode)
}

/** 强调色通过 data-accent 覆盖设计令牌 */
export function applyAccent(accent: AccentColor): void {
  document.documentElement.dataset.accent = accent
}

/** 语言同时影响 html lang 与字体回退 */
export function applyLocale(locale: Locale): void {
  document.documentElement.lang = localeMeta(locale).htmlLang
}

export function applyDensity(density: Settings['density']): void {
  document.documentElement.dataset.density = density
}

export function applyAppearance(settings: Settings): void {
  applyTheme(settings.theme)
  applyAccent(settings.accent)
  applyLocale(settings.locale)
  applyDensity(settings.density)
}
