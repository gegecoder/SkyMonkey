import { computed } from 'vue'
import { DEFAULT_LOCALE, translate } from '@/shared/i18n'
import type { Locale } from '@/shared/types'
import { useAppStore } from './store'

/** 基于当前设置语言的翻译函数 */
export function useI18n() {
  const store = useAppStore()
  const locale = computed<Locale>(() => store.settings?.locale ?? DEFAULT_LOCALE)
  const t = (key: string, params?: Record<string, string | number>): string =>
    translate(locale.value, key, params)
  return { t, locale }
}
