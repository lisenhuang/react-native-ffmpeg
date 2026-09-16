import {
  View, Alert, Pressable, StyleSheet, Keyboard, ActivityIndicator,
  Linking, SafeAreaView, useWindowDimensions
} from 'react-native'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as FileSystem from 'expo-file-system'
import { WebView } from 'react-native-webview'
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler'
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import Sniffs, { ListData } from '../components/Sniffs'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-root-toast'
import fileSizeFormat from '../utils/fileSizeFormat'
import jsInsert from '../utils/js-inserted'
import getM3u8UrlInfos from '../utils/get-m3u8-url-Infos'
import getRespHeaders from '../utils/getRespHeaders'
import { Appbar, Button, Dialog, Menu, Text, TextInput } from 'react-native-paper'
import Clipboard from '@react-native-clipboard/clipboard'
import NetInfo from "@react-native-community/netinfo"
import ffmpegDL from '../utils/ffmpegDL'
import { primaryColor } from '../stores/ThemeStore'
import durationFormat from '../utils/durationFormat'
import { downloadsFolder } from '../utils/downloadsFolder'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import { KEYBOARD_ACCESSORY_ID } from '../components/KeyboardAccessory'
import { DOMAIN_SUFFIXES } from '../config/domain-suffixes'

const HOME_BLOCK_HEIGHT = 140 // input + search button, keeps the block on screen in a short window

const SEARCH_ENGINE = {
  GOOGLE: 'https://www.google.com/search?q=',
  TOUTIAO: 'https://so.toutiao.com/search/?keyword='
}

let listDataMock: ListData[] = []
for (let i = 0; i < 8; i++) {
  listDataMock.push({
    size: Math.random() * 1024 * 1024 * 1024,
    duration: Math.random() * 3600,
    videoUrl: 'http://techslides.com/demos/sample-videos/small.mp4',
    webTitle: 'webTitle',
    webUrl: 'webUrl'
  })
}

type SniffList = Record<string, ListData[]> | undefined // first string is webpage url, if url

const Webpage = observer(() => {
  const navigation = useNavigation()
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const settingStore = useStore('settingStore')
  const headersStore = useStore('headersStore')
  const themeStore = useStore('themeStore')
  const uiStore = useStore('uiStore')

  const { t } = useTranslationSafe()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()

  const [initWebUrl, setInitWebviewUrl] = useState<string>() // https://so.toutiao.com/
  const [inputVal, setInputVal] = useState('')
  const [webViewCanGoBack, setWebViewCanGoBack] = useState(false)
  const [showSniffs, setShowSniffs] = useState(false)
  const [listDatas, setListData] = useState<ListData[]>([]) // sniff list
  const [sniffList, setSniffList] = useState<SniffList>()
  const [searchEngine, setSearchEngine] = useState<string>(SEARCH_ENGINE.GOOGLE)
  const [postedMsgs, setPostMsgs] = useState<string[]>([])
  const [webTitle, setWebTitle] = useState(t('HOME')!)
  const [webUrl, setWebUrl] = useState('')
  const [webviewLoading, setWebviewLoading] = useState(false)
  const [contentHeight, setContentHeight] = useState(0)
  const [webViewKey, setWebViewKey] = useState(0)
  const webSource = useMemo(() => ({ uri: initWebUrl ?? '' }), [initWebUrl])

  // percentage margins resolve against the parent width in Yoga, so offset from a measured height instead
  const homeOffset = useMemo(() => {
    const available = contentHeight || windowHeight
    return Math.max(0, Math.min(available / 3, available - HOME_BLOCK_HEIGHT))
  }, [contentHeight, windowHeight])

  const [menuVisible, setMenuVisible] = React.useState(false);
  const openMenu = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  const webviewRef = useRef(null)
  const handledWebUrlRequestId = useRef(0)

  useLayoutEffect(() => {
    if (!initWebUrl) {
      navigation.setOptions({ headerTitle: t('HOME'), headerLeft: null, headerRight: null })
    }
  }, [initWebUrl, navigation, t])

  useEffect(() => {
    refresh()
  }, [settingStore.pcMode])

  useEffect(() => {
    refresh()
  }, [settingStore.webDarkMode])

  useEffect(() => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 5000)

    fetch('https://www.google.com/', { method: 'HEAD', signal: controller.signal })
      .then((res) => {
        setSearchEngine(res.status === 200 ? SEARCH_ENGINE.GOOGLE : SEARCH_ENGINE.TOUTIAO)
      })
      .catch(() => {
        setSearchEngine(SEARCH_ENGINE.TOUTIAO)
      })
      .finally(() => {
        clearTimeout(timeoutId)
      })

    return () => {
      clearTimeout(timeoutId)
      controller.abort()
    }
  }, [])

  // "Open Page" from the cached list
  useEffect(() => {
    const requestId = uiStore.pendingWebUrlRequestId
    if (requestId === handledWebUrlRequestId.current) return
    const url = uiStore.pendingWebUrl?.trim()
    if (!url) return
    handledWebUrlRequestId.current = requestId
    handleWrbUrlChange()
    setWebUrl('')
    setInitWebviewUrl(url)
    setWebViewKey(prev => prev + 1) // force a remount so an identical url reloads too
    uiStore.clearPendingWebUrl()
  }, [uiStore.pendingWebUrlRequestId])

  const btnSearchPress = () => {
    NetInfo.fetch().then(state => {
      if (!state.isConnected) {
        Alert.alert('Internet unreachable',
          `Need to grant permission "Wireless Data" before searching`,
          [
            { text: "Cancel", style: "cancel" },
            { text: "Go to Settings", onPress: () => Linking.openSettings() },
          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
        )
        return
      }
      const inputValue = inputVal?.trim()
      if (new RegExp('^https?://').test(inputValue.toLowerCase())) {
        setInitWebviewUrl(inputValue)
        return
      }
      const splited = inputValue.split('.')
      if (splited.length > 1 && DOMAIN_SUFFIXES.some(suffix => suffix === (splited[splited.length - 1]?.toLowerCase() || ''))) {
        setInitWebviewUrl(`https://${inputValue}`)
        return
      }
      setInitWebviewUrl(`${searchEngine}${inputValue}`)
    })
  }

  function handleSaveImg(message: string) {
    let json
    try {
      json = JSON.parse(message)
    } catch (e) { }
    if (!json?.img) return
    // console.log('img', json.img)
  }

  function postMessageHandler(message: string) {
    // console.log('postMessageHandler', message)
    handleSaveImg(message)
    if (!message) return
    if (postedMsgs.includes(message)) return
    setPostMsgs(prev => [...prev, message])
    // console.log(new Date(), typeof message, message)
    let msgJson: {
      title?: string,
      video?: string,
      href?: string, // current webpage url
      from?: string, // 'src', 'fetch', 'xhr', undefined
      'user-agent'?: string
      origin?: string
      'accept-language'?: string
      cookie?: string
      headers?: Record<string, string>
    } = {} // title just used for test
    try {
      msgJson = JSON.parse(message)
    } catch (e) { }
    const headerUpdates: Record<string, string> = {}
    const assignHeader = (key: string, value?: string) => {
      if (!value) return
      headerUpdates[key] = String(value)
    }
    if (msgJson['user-agent']) {
      assignHeader('user-agent', msgJson['user-agent'])
    }
    if (msgJson.origin) {
      assignHeader('origin', msgJson.origin)
    }
    if (msgJson['accept-language']) {
      assignHeader('accept-language', msgJson['accept-language'])
    }
    if (msgJson.cookie) {
      assignHeader('cookie', msgJson.cookie)
    }
    if (msgJson.headers && typeof msgJson.headers === 'object') {
      for (const [key, value] of Object.entries(msgJson.headers)) {
        if (!value) continue
        assignHeader(key.toLowerCase(), String(value))
      }
    }
    if (Object.keys(headerUpdates).length) {
      headersStore.updateHeader(headerUpdates)
    }
    const title = msgJson?.title?.trim()
    if (title) {
      setWebTitle(title)
      navigation.setOptions({ headerTitle: title })
    }
    const videoUrl = msgJson?.video?.trim()
    console.log('videoUrl', videoUrl)
    if (!videoUrl || 0 === videoUrl?.toLowerCase()?.indexOf('blob:')) return
    // get header to detect if it is a video or m3u8
    getRespHeaders(videoUrl, headersStore.headers, webUrl).then(({ headers, sniffWebUrl }) => {
      if (sniffWebUrl !== webUrl) return // url changed after header got
      const contentType = headers?.['content-type'] || headers?.['Content-Type'] || ''
      let sizeBytes = Number(headers?.['content-length'] || headers?.['Content-Length'] || 0)
      let duration = 0
      console.log('contentType', contentType, 'contentLength', sizeBytes)
      if (
        0 === contentType?.trim()?.indexOf('video/')
        || (contentType === 'application/octet-stream' && videoUrl.includes('.mp4'))
      ) { // is video file
        // console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
        if (sniffList?.[webUrl]?.find(item => { return item.videoUrl === videoUrl })) return
        if (!initWebUrl) return
        setSniffList(prev => {
          if (!prev?.[webUrl]?.find(item => { return item.size === sizeBytes })) {
            // return prev
            let newItem: Record<string, ListData[]> = {}
            newItem[webUrl] = [...(prev?.[webUrl] || []), { size: sizeBytes, duration, videoUrl, webTitle: title ? title : webTitle, webUrl, isM3u8: false }]
            return { ...prev, ...newItem }
          }
          return prev
        })
      } else { // is m3u8 url
        // console.log('videoUrl', videoUrl)
        getM3u8UrlInfos(videoUrl, headersStore.headers, sniffWebUrl).then(res => {
          if (sniffWebUrl !== webUrl) return // url changed after header got
          for (const m3u8Info of res) {
            // console.log(m3u8Info.url)
            setSniffList(prev => {
              if (!prev?.[webUrl]?.find(item => { return item.duration === m3u8Info.duration && item.size === m3u8Info.size })) {
                let newItem: Record<string, ListData[]> = {}
                newItem[webUrl] = [...(prev?.[webUrl] || []), { size: m3u8Info.size, duration: m3u8Info.duration, videoUrl: m3u8Info.url, webTitle: title ? title : webTitle, webUrl, isM3u8: true }]
                return { ...prev, ...newItem }
              }
              return prev
            })
          }
        })
      }
    }).catch(e => {
      console.error('Axios error get HEAD', videoUrl, e)
    })
  }

  const flingGestureLeft = Gesture.Fling().direction(Directions.RIGHT).onEnd(() => {
    // console.log('Gesture Directions.RIGHT')
    Keyboard.dismiss()
    if (!webViewCanGoBack && initWebUrl) {
      goHome()
    }
  })

  function goHome() {
    Alert.alert(`${t('CLOSE_WEBPAGE')}?`, "", [
      { text: t('CANCEL')! },
      {
        text: t('YES')!, onPress: () => {
          setInitWebviewUrl(undefined)
          handleWrbUrlChange()
          setWebUrl('')
        }
      }
    ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
  }

  function handleWrbUrlChange() {
    setListData([])
    setSniffList(undefined)
    setPostMsgs([])
    setShowSniffs(false)
    setWebTitle(t('HOME')!)
  }

  function refresh() {
    (webviewRef.current as any)?.reload()
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={flingGestureLeft}>
        <View style={{ flex: 1 }}>
          <Appbar.Header>
            {initWebUrl && <Appbar.Action icon='home' onPress={goHome} />}
            <Appbar.Content title={webTitle} />
            {settingStore.mute && <Appbar.Action icon='volume-off' onPress={() => {
              settingStore.setMute(false)
              refresh()
              closeMenu()
            }} />}
            {!settingStore.mute && <Appbar.Action icon='volume-high' onPress={() => {
              settingStore.setMute(true)
              refresh()
              closeMenu()
            }} />}
            {initWebUrl && <Menu
              visible={menuVisible}
              onDismiss={closeMenu}
              anchor={<Appbar.Action icon='dots-vertical' onPress={openMenu} color={themeStore.theme.colors.tertiary} />}
            >
              <Menu.Item onPress={() => {
                closeMenu()
                Clipboard.setString(webUrl)
                Toast.show(t('URL_COPIED')!, {
                  duration: Toast.durations.SHORT,
                  position: Toast.positions.CENTER
                })
              }} title={t('COPY_URL')!} leadingIcon='content-copy' />
              <Menu.Item onPress={() => {
                closeMenu()
                refresh()
              }} title={t('REFRESH')!} leadingIcon='refresh' />
            </Menu>}
          </Appbar.Header>

          <SafeAreaView
            style={{ flex: 1 }}
            onLayout={(e) => { setContentHeight(e.nativeEvent.layout.height) }}
          >
            {!initWebUrl && <View style={{ marginTop: homeOffset }}>
              <TextInput
                placeholder={t('URL_OR_KEYWORDS')!}
                value={inputVal}
                autoCapitalize="none"
                onChangeText={setInputVal}
                returnKeyType='search'
                autoCorrect={false}
                clearButtonMode="while-editing"
                onSubmitEditing={btnSearchPress}
                enablesReturnKeyAutomatically
                inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
                mode='outlined'
                style={{ marginHorizontal: 10, paddingRight: 20, paddingLeft: 10, marginBottom: 10 }}
                outlineStyle={{ borderRadius: 999 }}
                keyboardAppearance={themeStore.dark ? 'dark' : 'light'}
              />
              <View style={{ alignSelf: 'center' }}>
                <Button
                  onPress={btnSearchPress}
                >{t('SEARCH')}</Button>
              </View>
            </View>}

            {initWebUrl && <WebView
              key={webViewKey}
              javaScriptEnabled
              domStorageEnabled
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              mixedContentMode="always"
              mediaPlaybackRequiresUserAction={false}
              originWhitelist={["http://*", "https://*", "about:blank", "about:srcdoc"]}
              ref={webviewRef}
              allowsLinkPreview
              contentMode={settingStore.pcMode ? 'desktop' : 'recommended'}
              // userAgent={settingStore.pcMode?
              //   'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36'
              //   :''}
              onLoadStart={() => { setWebviewLoading(true) }}
              onLoadEnd={() => { setWebviewLoading(false) }}
              source={webSource}
              cacheEnabled
              cacheMode="LOAD_CACHE_ELSE_NETWORK"
              style={{
                flex: 1,
                backgroundColor: 'transparent',
                display: initWebUrl ? 'flex' : 'none'
              }}
              useWebKit={true}
              allowsBackForwardNavigationGestures
              allowsInlineMediaPlayback={true}
              onNavigationStateChange={(navState) => {
                // console.log('navState.url', navState.url)
                navigation.setOptions({ headerTitle: navState.title || 'Home' })
                setWebUrl(navState.url)
                headersStore.updateHeader({ referer: navState.url })
                if (navState.url !== webUrl) { // same navState.url might be triggered several time
                  handleWrbUrlChange()
                }
                setWebTitle(navState.title || t('WEB_PAGE')!)
                setWebViewCanGoBack(navState.canGoBack)
              }}
              onMessage={(msg) => {
                // console.log('onMessage', msg)
                postMessageHandler(msg.nativeEvent?.data?.trim())
              }}
              injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
              injectedJavaScriptBeforeContentLoaded={`${jsInsert(settingStore.mute, settingStore.removeOnClick, settingStore.webDarkMode)} 
              ${settingStore.ifInject ? settingStore.injectScriptText : ''}`}
            />}

            {initWebUrl && <Pressable style={{ ...styles.floatBtn, backgroundColor: themeStore.theme.colors.primaryContainer }}
              onPress={() => { setShowSniffs(true) }}
            >
              <Text style={{ color: themeStore.theme.colors.tertiary, fontWeight: 'bold' }}>{sniffList?.[webUrl]?.length || 0}</Text>
            </Pressable>}

            {showSniffs && <View
              style={{
                ...styles.sniffList,
                backgroundColor: themeStore.theme.colors.background,
                // borderColor: themeStore.theme.colors.placeholder
              }}
            >
              <Button
                onPress={() => {
                  setShowSniffs(false)
                }}
              >{t('CLOSE')!}↓</Button>
              <Sniffs listData={sniffList?.[webUrl] || []} download={(index: number) => {
                Alert.alert(t('DOWNLOAD_IT'),
                  `${(sniffList?.[webUrl] || [])[index]?.size > 0 ? fileSizeFormat((sniffList?.[webUrl] || [])[index]?.size || 0) : ''} ${(sniffList?.[webUrl] || [])[index]?.duration > 0 ? durationFormat((sniffList?.[webUrl] || [])[index]?.duration || 0) : ''}`,
                  [
                    { text: t('CANCEL')! },
                    {
                      text: t('YES')!, onPress: () => {
                        ffmpegDL((sniffList?.[webUrl] || [])[index], webTitle, downloadingStore, downloadedStore, downloadsFolder, headersStore, sqliteStore)
                      }
                    }
                  ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
                )
              }} />
            </View>}

            {initWebUrl && webviewLoading &&
              <ActivityIndicator style={{ position: 'absolute', top: 0, left: windowWidth / 2 - 10 }} size={20} />
            }
          </SafeAreaView>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  )
})
export default Webpage

const styles = StyleSheet.create({
  floatBtn: {
    width: 48, height: 48, backgroundColor: primaryColor,
    borderRadius: 9999, position: 'absolute', left: 16, bottom: 64,
    justifyContent: 'center', alignItems: 'center'
  },
  sniffList: {
    position: 'absolute',
    bottom: 0,
    width: '100%', height: '62%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 48,
    borderWidth: 1,
    borderBottomWidth: 0
  },
  inputContainer: {
    height: 40,
    margin: 12,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 9999,
    justifyContent: 'center'
  }
})
