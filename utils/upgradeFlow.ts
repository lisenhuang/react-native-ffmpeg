import { API_BASE_URL } from './constants'
import { openInAppBrowser } from './inAppBrowser'

type UpgradeOptions = {
  onClose?: () => void | Promise<void>
}

export async function openUpgradeCheckout(email: string, options: UpgradeOptions = {}) {
  if (!API_BASE_URL) {
    throw new Error('Missing API_BASE_URL configuration.')
  }
  const targetUrl = `${API_BASE_URL}/buy?email=${encodeURIComponent(email)}`
  await openInAppBrowser(targetUrl, { onClose: options.onClose })
}

export async function openRedeemPage(email: string, options: UpgradeOptions = {}) {
  if (!API_BASE_URL) {
    throw new Error('Missing API_BASE_URL configuration.')
  }
  const targetUrl = `${API_BASE_URL}/redeem?email=${encodeURIComponent(email)}`
  await openInAppBrowser(targetUrl, { onClose: options.onClose })
}
