import { View, Alert, Pressable, StyleSheet, Keyboard, ActivityIndicator, 
  Dimensions, InputAccessoryView, Linking
} from 'react-native'
import React, { useEffect, useState } from 'react'
import * as FileSystem from 'expo-file-system'
import { WebView } from 'react-native-webview'
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import axios from 'axios';
import Sniffs, { ListData } from '../components/Sniffs'
import { useNavigation } from '@react-navigation/native'
import Toast from 'react-native-root-toast'
import fileSizeFormat from '../utils/fileSizeFormat'
import jsInsert from '../utils/js-inserted'
import getM3u8UrlInfos from '../utils/get-m3u8-url-Infos'
import getRespHeaders from '../utils/getRespHeaders'
import { Appbar, Button, IconButton, Menu, Text, TextInput } from 'react-native-paper'
import Clipboard from '@react-native-clipboard/clipboard'
import NetInfo from "@react-native-community/netinfo"
import ffmpegDL from '../utils/ffmpegDL'
import { primaryColor } from '../stores/ThemeStore'

const windowWidth = Dimensions.get('window').width

const domainSuffixs = [
  'com', 'net', 'org', 'cn', 'co', 'top', 'cc'
]
const SEARCH_ENGINE = {
  GOOGLE: 'https://www.google.com/search?q=',
  TOUTIAO: 'https://so.toutiao.com/search/?keyword='
}

let listDataMock:ListData[] = []
for (let i=0; i<8; i++) {
  listDataMock.push({
    size: Math.random()*1024*1024*1024, 
    duration: Math.random()*3600,
    videoUrl: 'http://techslides.com/demos/sample-videos/small.mp4',
    webTitle: 'webTitle',
    webUrl: 'webUrl'
  })
}

export const folder = FileSystem.documentDirectory + 'downloads' // https://docs.expo.dev/versions/latest/sdk/filesystem/#filesystemdocumentdirectory
FileSystem.getInfoAsync(folder).then(res=>{
  if (!res.exists) {
    FileSystem.makeDirectoryAsync(folder)
  }
})

type SniffList = Record<string, ListData[]> | undefined // first string is webpage url, if url

const Webpage = observer(() =>{
  const navigation = useNavigation()
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const settingStore = useStore('settingStore')
  const headersStore = useStore('headersStore')
  const themeStore = useStore('themeStore')

  const [initWebUrl, setInitWebviewUrl] = useState<string>() // https://so.toutiao.com/
  const [inputVal, setInputVal] = useState('')
  const [webViewCanGoBack, setWebViewCanGoBack] = useState(false)
  const [showSniffs, setShowSniffs] = useState(false)
  const [listDatas, setListData] = useState<ListData[]>([]) // sniff list
  const [sniffList, setSniffList] = useState<SniffList>()
  const [searchEngine, setSearchEngine] = useState<string>(SEARCH_ENGINE.GOOGLE)
  const [postedMsgs, setPostMsgs] = useState<string[]>([])
  const [webTitle, setWebTitle] = useState('Home')
  const [webUrl, setWebUrl] = useState('')
  const [webviewLoading, setWebviewLoading] = useState(false)
  const [webviewKey, setwebviewKey] = useState(Math.random())

  const [menuVisible, setMenuVisible] = React.useState(false);
  const openMenu = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  if (!initWebUrl) {
    navigation.setOptions({headerTitle: 'Home', headerLeft: null, headerRight: null})
  } else {
    // navigation.setOptions({headerLeft: ()=>(<Button title='Home' onPress={goHome} />)})
    // navigation.setOptions({headerRight: ()=>(<Button title='Favorite' />)})
  }

  useEffect(()=>{
    axios('https://www.google.com/', {method: 'head', timeout: 5000}).then(({status})=>{
      if (200===status) {
        setSearchEngine(SEARCH_ENGINE.GOOGLE)
        return
      }
      setSearchEngine(SEARCH_ENGINE.TOUTIAO)
    }).catch(()=>{
      setSearchEngine(SEARCH_ENGINE.TOUTIAO)
    })
  }, [])

  // generate sessionId and add to downloadingStorage

  // function ffmpegDL(urlInfo: ListData, videoTitle: string) {
  //   let duration = urlInfo.duration
  //   const url = urlInfo.videoUrl
  //   /* if url in downloaded database, also ignore */
  //   if (downloadingStore.downloadings.find(item=>{return item.videoUrl===url})) {
  //     Toast.show('This video is downloading', {
  //       duration: Toast.durations.SHORT,
  //       position: Toast.positions.CENTER
  //     })
  //     return
  //   }
  //   if (downloadedStore.downloadeds.find(item=>{return item.videoRemoteUrl===url})) {
  //     Toast.show('This video has been downloaded', {
  //       duration: Toast.durations.SHORT,
  //       position: Toast.positions.CENTER
  //     })
  //     return
  //   }
  //   let msg = ''
  //   const videoLocalUrl = `${folder}/${Math.random()}.mp4`
  //   let noticeDownloadStart = false
  //   const userAgent = headersStore.headers['user-agent'] || ''
  //   // const cli = `-user_agent "${userAgent}" -headers "referer: ${webUrl}" -i "${url}" -c copy ${videoLocalUrl}` // -c copy required, otherwise, mp4 file size downloaded might different from remote one
  //   const cli = `-user_agent "${userAgent}" -headers "sec-fetch-dest: video" -i "${url}" -c copy ${videoLocalUrl}`
  //   console.log('ffmpeg cli', cli)
  //   FFmpegKit.executeAsync(cli,
  //     async session => { // completeCallback
  //       const returnCode = await session.getReturnCode()
  //       if (ReturnCode.isSuccess(returnCode)) {
  //         console.log('SUCCESS', url)
  //         FileSystem.getInfoAsync(videoLocalUrl).then(async res=>{
  //           const coverImg = `${folder}/${Math.random()}.jpg`
  //           FFmpegKit.execute(`-i ${videoLocalUrl} -vframes 1 ${coverImg}`).finally(()=>{ // generate first frame as cover image of video
  //             sqliteStore.exec(`INSERT INTO videos (title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl)
  //             VALUES (
  //               '${videoTitle?.replace(/\'/g, `"`)}', 
  //               ${new Date().getTime()}, 
  //               ${res.size||0},
  //               ${duration||0},
  //               '${coverImg?.replace(/\'/g, `"`)}', 
  //               '${videoLocalUrl?.replace(/\'/g, `"`)}',
  //               '${urlInfo.webUrl?.replace(/\'/g, `"`)}'
  //             )`, (result)=>{
  //               console.log('sqliteStore.exec', result)
  //               downloadedStore.setDownloadeds([
  //                 {
  //                   title: videoTitle, 
  //                   dlDate: new Date().getTime(), 
  //                   sizeBytes: res.size||0, 
  //                   duration, 
  //                   coverImg, 
  //                   videoLocalUrl,
  //                   webUrl: urlInfo.webUrl,
  //                   videoRemoteUrl: urlInfo.videoUrl,
  //                   favorite: 0
  //                 },
  //                 ...downloadedStore.downloadeds
  //               ])
  //               Toast.show('A video downloaded', {
  //                 duration: Toast.durations.SHORT,
  //                 position: Toast.positions.CENTER
  //               })
  //             })
  //           })
  //         }).catch(e=>{
  //           console.error('Error getInfoAsync', urlInfo, e)
  //         })
  //       } else if (ReturnCode.isCancel(returnCode)) {
  //         console.log('CANCEL', url)
  //         Toast.show('A download canceled', {
  //           duration: Toast.durations.SHORT,
  //           position: Toast.positions.CENTER
  //         })
  //       } else {
  //         console.log('ERROR', url)
  //         Toast.show('A download failed', {
  //           duration: Toast.durations.SHORT,
  //           position: Toast.positions.CENTER
  //         })
  //       }
  //       const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==url})
  //       downloadingStore.setDownloadings(_downloadings)
  //     }, log => {
  //       if (!noticeDownloadStart) {
  //         noticeDownloadStart = true
  //         Toast.show('Download start', {
  //           duration: Toast.durations.SHORT,
  //           position: Toast.positions.CENTER
  //         })
  //       }
  //       // console.log(new Date(), log.getMessage())
  //       const sessionId = log.getSessionId()
  //       if ( sessionId && !downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
  //         downloadingStore.setDownloadings(
  //         [...downloadingStore.downloadings,
  //           {
  //             ffmpegSessionId: sessionId,
  //             title: videoTitle,
  //             sizeBytes: urlInfo.size,
  //             duration, // eg: 123.34,
  //             progress: 0, // 0-1, 1: 100%
  //             videoUrl: urlInfo.videoUrl, // used to avoid repeat download
  //             localStorePath: videoLocalUrl
  //           }
  //         ])
  //       }
  //       msg += log.getMessage()
  //       const msgLines = msg.split('\n')
  //       let durationString = ''
  //       let time = ''
  //       for (const key in msgLines||[]) {
  //         const line = msgLines[key]
  //         if (line.includes('Duration:')) {
  //           // console.log('Duration:', line)
  //           durationString = line.split('Duration:')?.[1]?.split(',')[0]?.trim()
  //         } else if (line.includes('time=')) {
  //           // console.log('time=', line)
  //           time = line.split('time=')?.[1]?.split(' ')[0]?.trim()
  //         }
  //       }
  //       duration = new Date(`1970-01-01T${durationString}Z`).getTime()/1000
  //       // console.log('asfqwefdcwef', `1970-01-01T${time}Z`, `1970-01-01T${durationString}Z`)
  //       if (duration>0 && time && urlInfo.isM3u8) {
  //         const progress = new Date(`1970-01-01T${time}Z`).getTime()/(duration*1000)
  //         // console.log(sessionId, (progress*100).toFixed(2)+'%' )
  //         let _downloadings: Downloading[] = []
  //         for (let downloading of downloadingStore.downloadings || []) {
  //           if (downloading.videoUrl===url) {
  //             downloading = {...downloading, progress}
  //           }
  //           _downloadings.push(downloading)
  //         }
  //         downloadingStore.setDownloadings(_downloadings)
  //       }
  //     }, statistics => {
  //       // console.log(new Date(), 'getBitrate', statistics.getBitrate(), 'getSize', statistics.getSize(), 'getTime', statistics.getTime(), 'getVideoFrameNumber', statistics.getVideoFrameNumber(), 'getVideoQuality', statistics.getVideoQuality())
  //       // console.log('urlInfo.isM3u8', urlInfo.isM3u8)
  //       if (urlInfo.isM3u8) return
  //       const progress = statistics.getSize()/urlInfo.size
  //       // console.log('progress', progress)
  //       if (progress<=0) return
  //       // console.log(new Date(), progress)
  //       let _downloadings: Downloading[] = []
  //       for (let downloading of downloadingStore.downloadings || []) {
  //         if (downloading.videoUrl===url) {
  //           downloading = {...downloading, progress, duration}
  //         }
  //         _downloadings.push(downloading)
  //       }
  //       downloadingStore.setDownloadings(_downloadings)
  //     }
  //   )
  // }

  const btnSearchPress = () =>{
    NetInfo.fetch().then(state => {
      if (!state.isConnected) {
        Alert.alert('Internet unreachable', 
          `Need to grant permission "Wireless Data" before searching`,
          [
            {text: "Cancel", style: "cancel"},
            {text: "Go to Settings", onPress: ()=>Linking.openSettings()},
          ]
        )
        return
      }
      const inputValue = inputVal?.trim()
      if (new RegExp('^https?://').test(inputValue.toLowerCase())) {
        setInitWebviewUrl(inputValue)
        return
      }
      const splited = inputValue.split('.')
      if ( splited.length>1 &&  domainSuffixs.includes( splited.pop()?.toLowerCase()||'' )) {
        setInitWebviewUrl(`http://${inputValue}`)
        return
      }
      setInitWebviewUrl(`${searchEngine}${inputValue}`)
    })
  }

  function handleSaveImg(message: string) {
    let json
    try {
      json = JSON.parse(message)
    } catch(e){}
    if (!json?.img) return
    console.log('img', json.img)
  }

  function postMessageHandler(message: string) {
    // console.log('postMessageHandler', message)
    handleSaveImg(message)
    if (!message) return
    if (postedMsgs.includes(message)) return
    setPostMsgs(prev=>[...prev, message])
    // console.log(new Date(), typeof message, message)
    let msgJson: {
      title?: string, 
      video?: string, 
      href?:string, // current webpage url
      from?: string, // 'src', 'fetch', 'xhr', undefined
      'user-agent'?: string
    } = {} // title just used for test
    try {
      msgJson = JSON.parse(message)
    } catch(e){}
    if (msgJson['user-agent']) {
      if (!headersStore.headers['user-agent']) {
        headersStore.updateHeader({'user-agent': msgJson['user-agent']})
      }
    }
    const title = msgJson?.title?.trim()
    if (title) {
      setWebTitle(title)
      navigation.setOptions({headerTitle: title})
    }
    const videoUrl = msgJson?.video?.trim()
    // console.log('videoUrl', videoUrl)
    if (!videoUrl || 0===videoUrl?.toLowerCase()?.indexOf('blob:')) return
    // get header to detect if it is a video or m3u8
    getRespHeaders(videoUrl, headersStore.headers, webUrl).then(({headers, sniffWebUrl})=>{
      if (sniffWebUrl!==webUrl) return // url changed after header got
      const contentType = headers?.['content-type'] || headers?.['Content-Type'] || ''
      let sizeBytes = Number( headers?.['content-length'] || headers?.['Content-Length'] || 0 )
      let duration = 0
      // console.log('contentType', contentType, 'contentLength', sizeBytes)
      if (0===contentType?.trim()?.indexOf('video/')) { // is video file
        // console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
        if (sniffList?.[webUrl]?.find(item=>{return item.videoUrl===videoUrl})) return
        if (!initWebUrl) return
        setSniffList(prev=>{
          if (!prev?.[webUrl]?.find(item=>{return item.size===sizeBytes})) {
            // return prev
            let newItem: Record<string, ListData[]> = {}
            newItem[webUrl] = [...(prev?.[webUrl]||[]), {size: sizeBytes, duration, videoUrl, webTitle: title?title:webTitle, webUrl, isM3u8: false}]
            return {...prev, ...newItem}
          }
          return prev
        })
      } else { // is m3u8 url
        getM3u8UrlInfos(videoUrl, headersStore.headers, sniffWebUrl).then(res=>{
          if (sniffWebUrl!==webUrl) return // url changed after header got
          for (const m3u8Info of res) {
            // console.log(m3u8Info.url)
            setSniffList(prev=>{
              if (!prev?.[webUrl]?.find(item=>{return item.duration===m3u8Info.duration&&item.size===m3u8Info.size})) {
                let newItem: Record<string, ListData[]> = {}
                newItem[webUrl] = [...(prev?.[webUrl]||[]), {size: m3u8Info.size, duration: m3u8Info.duration, videoUrl: m3u8Info.url, webTitle: title?title:webTitle, webUrl, isM3u8: true}]
                return {...prev, ...newItem}
              }
              return prev
            })
          }
        })
      }
    }).catch(e=>{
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
    Alert.alert("Close webpage?", "", [
      {text: "Cancel"},
      {text: "YES", onPress: () => {
        setInitWebviewUrl(undefined)
        handleWrbUrlChange()
        setWebUrl('')
      }}
    ])
  }

  function handleWrbUrlChange() {
    setListData([])
    setSniffList(undefined)
    setPostMsgs([])
    setShowSniffs(false)
    setWebTitle('Home')
  }

  function refresh() {
    setInitWebviewUrl(webUrl)
    setwebviewKey(Math.random())
  }

  return (
    <GestureDetector gesture={flingGestureLeft}>
      <View style={{flex: 1}}>
        <Appbar.Header>
          {initWebUrl&&<Appbar.Action icon='home' onPress={goHome} />}
          <Appbar.Content title={webTitle} />
          {settingStore.mute&&<Appbar.Action icon='volume-off' onPress={()=>{
            settingStore.setMute(false)
            refresh()
            closeMenu()
          }} />}
          {!settingStore.mute&&<Appbar.Action icon='volume-high' onPress={()=>{
            settingStore.setMute(true)
            refresh()
            closeMenu()
          }} />}
          {initWebUrl&&<Menu
            visible={menuVisible}
            onDismiss={closeMenu}
            anchor={<Appbar.Action icon='dots-vertical' onPress={openMenu} color={themeStore.theme.colors.text} />}
          >
            <Menu.Item onPress={()=>{
              closeMenu()
              Clipboard.setString(webUrl)
              Toast.show('URL copied', {
                duration: Toast.durations.SHORT,
                position: Toast.positions.CENTER
              })
            }} title="Copy URL" icon='content-copy' />
            <Menu.Item onPress={()=>{
              closeMenu()
              refresh()
            }} title="Refresh" icon='refresh' />
          </Menu>}
        </Appbar.Header>

        <View style={{ flex: 1, justifyContent: 'center'}}>
          {!initWebUrl&&<>
            <TextInput
              placeholder='URL or keyword'
              value={inputVal}
              autoCapitalize="none"
              onChangeText={setInputVal}
              returnKeyType='search'
              autoCorrect={false}
              clearButtonMode="while-editing"
              onSubmitEditing={btnSearchPress}
              enablesReturnKeyAutomatically
              inputAccessoryViewID='inputAccessoryViewID'
              mode='outlined'
              style={{marginHorizontal: 10, paddingRight: 20, marginBottom: 10}}
            />
            <View style={{alignSelf: 'center', marginBottom: '50%'}}>
              <Button
                onPress={btnSearchPress}
              >Search</Button>
            </View>
            <InputAccessoryView nativeID='inputAccessoryViewID'>
              <View style={{backgroundColor: themeStore.theme.colors.secondaryBackground}}>
                <Button
                  onPress={() => Keyboard.dismiss()}
                  uppercase={false}
                  style={{alignSelf: 'flex-end'}}
                >Done</Button>
              </View>
            </InputAccessoryView>
          </>}

          {initWebUrl&&<WebView
            key={webviewKey}
            pullToRefreshEnabled
            allowsLinkPreview
            userAgent={settingStore.pcMode?
              'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36'
              :''}
            onLoadStart={()=>{setWebviewLoading(true)}}
            onLoadEnd={()=>{setWebviewLoading(false)}}
            source={{ uri: initWebUrl }}
            style={{flex:1, backgroundColor: 'transparent'}}
            useWebKit={true}
            allowsBackForwardNavigationGestures
            allowsInlineMediaPlayback={true}
            onNavigationStateChange={(navState)=>{
              // console.log('navState.url', navState.url)
              navigation.setOptions({headerTitle: navState.title||'Home'})
              setWebUrl(navState.url)
              headersStore.updateHeader({referer: navState.url})
              if (navState.url!==webUrl) { // same navState.url might be triggered several time
                handleWrbUrlChange()
              }
              setWebTitle(navState.title||'Webpage')
              setWebViewCanGoBack(navState.canGoBack)
            }}
            onMessage = {msg=>{postMessageHandler(msg.nativeEvent?.data?.trim())}}
            injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
            injectedJavaScriptBeforeContentLoaded = {`${jsInsert(settingStore.mute, settingStore.removeOnClick)} 
              ${settingStore.ifInject?settingStore.injectScriptText:''}`}
          />}

          {initWebUrl&&<Pressable style={styles.floatBtn}
            onPress={()=>{setShowSniffs(true)}}
          >
            <Text style={{color: '#000000', fontWeight: 'bold'}}>{sniffList?.[webUrl]?.length||0}</Text>
          </Pressable>}

          {showSniffs&&<View
            style={{...styles.sniffList, 
              backgroundColor: themeStore.theme.colors.background, 
              // borderColor: themeStore.theme.colors.placeholder
            }}
          >
            <Button
              onPress={()=>{
                setShowSniffs(false)
              }}
            >Close↓</Button>
            <Sniffs listData={sniffList?.[webUrl]||[]} download={(index: number)=>{
              Alert.alert('Download it?', 
              `${fileSizeFormat((sniffList?.[webUrl]||[])[index]?.size||0)}`, [
                {text: "Cancel"},
                {text: "YES", onPress: () => {
                  ffmpegDL((sniffList?.[webUrl]||[])[index], webTitle, downloadingStore, downloadedStore, folder, headersStore, sqliteStore)
                }}
              ])
            }}/>
          </View>}
          
          {initWebUrl&&webviewLoading&&
            <ActivityIndicator style={{position: 'absolute', top: 0, left: windowWidth/2-30}} size={60}/>
          }
        </View>
      </View>
    </GestureDetector>
  )
})
export default Webpage

const styles = StyleSheet.create({
  floatBtn: {
    width: 48, height: 48, backgroundColor: primaryColor,
    borderRadius: 9999, position: 'absolute', left: 16, bottom: 16,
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