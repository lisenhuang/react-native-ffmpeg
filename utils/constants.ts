import Constants from 'expo-constants'

const extra = Constants.expoConfig?.extra as
  | { apiBaseUrl?: string; API_BASE_URL?: string }
  | undefined
const rawBaseUrl =
  extra?.apiBaseUrl || extra?.API_BASE_URL || process.env.EXPO_PUBLIC_API_BASE_URL || ''

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')
