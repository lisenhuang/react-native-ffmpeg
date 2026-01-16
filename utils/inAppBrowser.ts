import * as WebBrowser from 'expo-web-browser'

type BrowserOptions = {
  onClose?: () => void | Promise<void>
}

export async function openInAppBrowser(url: string, options: BrowserOptions = {}) {
  try {
    await WebBrowser.openBrowserAsync(url, {
      enableBarCollapsing: true,
      showTitle: true,
      presentationStyle: 'pageSheet',
    })
  } finally {
    await options.onClose?.()
  }
}
