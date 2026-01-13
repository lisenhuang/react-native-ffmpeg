import '@formatjs/intl-pluralrules/polyfill-force.js'
import '@formatjs/intl-pluralrules/locale-data/en.js'
import '@formatjs/intl-pluralrules/locale-data/zh.js'

import i18n from "i18next"
import { initReactI18next } from "react-i18next"
import { en, zh } from "./translations"
import { NativeModules, Platform } from 'react-native'

/**
 * zh-Hant_US: 繁体中文、繁体中文（香港）、繁体中文（台湾）、繁体中文（澳门）
 * zh-Hans_US: 简体中文
 * zh_CN: 简体中文
 */
const appLanguage =
  Platform.OS === 'ios'
    ? NativeModules.SettingsManager.settings.AppleLocale ||
      NativeModules.SettingsManager.settings.AppleLanguages[0]
    : NativeModules.I18nManager.localeIdentifier


const resources = {
  en: {
    translation: en,
  },
  zh: {
    translation: zh,
  },

};

i18n.use(initReactI18next).init({
  lng: 0===appLanguage?.toLowerCase()?.indexOf('zh')?'zh':'en',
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