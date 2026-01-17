import * as WebBrowser from 'expo-web-browser'
import { Linking } from 'react-native'

type BrowserOptions = {
  onClose?: () => void | Promise<void>
}

export async function openInAppBrowser(url: string, options: BrowserOptions = {}) {
  const openBrowserAsync =
    (WebBrowser as any).openBrowserAsync ||
    (WebBrowser as any).openInAppBrowser
  try {
    if (typeof openBrowserAsync === 'function') {
      await openBrowserAsync(url, {
        enableBarCollapsing: true,
        showTitle: true,
        presentationStyle: 'pageSheet',
      })
    } else {
      await Linking.openURL(url)
    }
  } catch (error) {
    await Linking.openURL(url)
  } finally {
    await options.onClose?.()
  }
}
