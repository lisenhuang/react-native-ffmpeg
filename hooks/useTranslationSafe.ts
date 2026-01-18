/**
 * Safe wrapper around useTranslation that falls back to i18n.t directly
 * when React.useContext becomes null (Metro lazy loading + React 19 issue)
 */
import { useTranslation } from 'react-i18next'
import i18n from '../i18n.config'

export function useTranslationSafe() {
  try {
    return useTranslation()
  } catch {
    // Fallback when useTranslation fails due to React.useContext being null
    // This happens with Metro's lazy loading + React 19
    return {
      t: i18n.t.bind(i18n),
      i18n: i18n,
      ready: true
    }
  }
}
