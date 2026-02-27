import '@formatjs/intl-pluralrules/polyfill-force.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/ja.js'
import '@formatjs/intl-pluralrules/locale-data/ko.js'
import '@formatjs/intl-pluralrules/locale-data/zh.js'

import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import {
  en,
  ja,
  ko,
  zh,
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
    return 'zh'
  }

  const base = cleaned.split('-')[0]
  const map: Record<string, string> = {
    en: 'en',
    ja: 'ja',
    ko: 'ko',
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
  ja: { translation: ja },
  ko: { translation: ko },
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
