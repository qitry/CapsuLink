import { computed, ref } from 'vue'
import {
  DEFAULT_LOCALE,
  resolveLocale,
  translate,
  type Locale,
  type MessageKey,
} from '@capsulink/shared'

const STORAGE_KEY = 'capsulink_locale'

function readLocale(): Locale {
  try {
    return resolveLocale(localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_LOCALE
  }
}

const locale = ref<Locale>(readLocale())

if (typeof document !== 'undefined') {
  document.documentElement.lang = locale.value
}

export type Translate = (key: MessageKey, params?: Record<string, string | number>) => string

export function useI18n() {
  const t: Translate = (key, params) => translate(locale.value, key, params)
  const isEnglish = computed(() => locale.value === 'en')

  function setLocale(next: Locale) {
    locale.value = next
    document.documentElement.lang = next
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Locale persistence is best-effort.
    }
    try {
      document.cookie = `${STORAGE_KEY}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
    } catch {
      // Cookies may be disabled.
    }
  }

  function toggle() {
    setLocale(locale.value === 'zh-CN' ? 'en' : 'zh-CN')
  }

  return { locale, isEnglish, t, setLocale, toggle }
}
