import '@formatjs/intl-pluralrules/polyfill-force.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/ar.js'
import '@formatjs/intl-pluralrules/locale-data/de.js'
import '@formatjs/intl-pluralrules/locale-data/es.js'
import '@formatjs/intl-pluralrules/locale-data/hi.js'
import '@formatjs/intl-pluralrules/locale-data/id.js'
import '@formatjs/intl-pluralrules/locale-data/it.js'
import '@formatjs/intl-pluralrules/locale-data/ja.js'
import '@formatjs/intl-pluralrules/locale-data/ko.js'
import '@formatjs/intl-pluralrules/locale-data/pt.js'
import '@formatjs/intl-pluralrules/locale-data/ru.js'
import '@formatjs/intl-pluralrules/locale-data/th.js'
import '@formatjs/intl-pluralrules/locale-data/vi.js'
import '@formatjs/intl-pluralrules/locale-data/zh.js'

import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import {
  ar,
  de,
  en,
  es,
  hi,
  id,
  it,
  ja,
  ko,
  pt,
  ru,
  th,
  vi,
  zh,
  zhHant,
} from "./translations"
import { NativeModules, Platform } from 'react-native'

/**
 * zh-Hant_US: 繁体中文、繁体中文（香港）、繁体中文（台湾）、繁体中文（澳门）
 * zh-Hans_US: 简体中文
 * zh_CN: 简体中文
 */
export const getSystemLanguage = () => {
  if (Platform.OS === 'ios') {
    const settings = NativeModules.SettingsManager?.settings ?? {}
    return settings.AppleLanguages?.[0] || settings.AppleLocale
  }
  return NativeModules.I18nManager?.localeIdentifier
}

export const resolveLanguage = (raw?: string) => {
  if (!raw) return 'en'
  const normalized = raw.replace('_', '-').toLowerCase()
  const cleaned = normalized.split('@')[0]
  if (cleaned.startsWith('zh')) {
    if (
      cleaned.includes('hant') ||
      cleaned.includes('tw') ||
      cleaned.includes('hk') ||
      cleaned.includes('mo')
    ) {
      return 'zh-Hant'
    }
    return 'zh'
  }

  const base = cleaned.split('-')[0]
  const map: Record<string, string> = {
    ar: 'ar',
    de: 'de',
    en: 'en',
    es: 'es',
    hi: 'hi',
    id: 'id',
    it: 'it',
    ja: 'ja',
    ko: 'ko',
    pt: 'pt',
    ru: 'ru',
    th: 'th',
    vi: 'vi',
  }
  return map[base] || 'en'
}

export const getResolvedSystemLanguage = () => resolveLanguage(getSystemLanguage())

const appLanguageResolved = getResolvedSystemLanguage()


const resources = {
  en: {
    translation: en,
  },
  zh: {
    translation: zh,
  },
  'zh-Hant': {
    translation: zhHant,
  },
  ar: { translation: ar },
  de: { translation: de },
  es: { translation: es },
  hi: { translation: hi },
  id: { translation: id },
  it: { translation: it },
  ja: { translation: ja },
  ko: { translation: ko },
  pt: { translation: pt },
  ru: { translation: ru },
  th: { translation: th },
  vi: { translation: vi },
};

i18n.use(initReactI18next).init({
  lng: appLanguageResolved,
  resources,
  //language to use if translations in user language are not available
  fallbackLng: "en",
  // Avoid async init side-effects during initial render
  initImmediate: false,
  react: {
    useSuspense: false,
  },
  interpolation: {
    escapeValue: false, // not needed for react
  },
});

export default i18n
