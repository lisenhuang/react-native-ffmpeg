import * as WebBrowser from 'expo-web-browser'
import { Linking } from 'react-native'

type BrowserOptions = {
  onClose?: () => void | Promise<void>
}

export async function openInAppBrowser(url: string, options: BrowserOptions = {}) {
  try {
    if (typeof WebBrowser.openBrowserAsync === 'function') {
      await WebBrowser.openBrowserAsync(url, {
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
