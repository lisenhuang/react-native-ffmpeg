/**
 * try to access google.com, if success, use google search, otherwise, use toutiao search
 */
import { Text, View, TextInput, Button, Alert, Pressable, StyleSheet } from 'react-native'
import { FFmpegKit, ReturnCode } from 'ffmpeg-kit-react-native'
import { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system'
import { WebView } from 'react-native-webview'
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import axios from 'axios';
import Sniffs, { ListData } from '../components/Sniffs'
import convertAbsoluteUrl from '../utils/convertAbsoluteUrl';
import { Downloading } from '../stores/DownloadingStore';

const m3u8Parser = require('m3u8-parser')
const Url = require('url-parse')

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
    videoUrl: 'http://techslides.com/demos/sample-videos/small.mp4'
  })
}

const folder = FileSystem.cacheDirectory // https://docs.expo.dev/versions/latest/sdk/filesystem/#filesystemdocumentdirectory

const Webpage = observer(() =>{
  const downloadingStore = useStore('downloadingStore')
  const [sessionIds, setSessionIds] = useState<Record<string, number>>({}) // url->sessionId
  const [webUrl, setWebviewUrl] = useState<string>() // https://so.toutiao.com/
  const [inputVal, setInputVal] = useState('')
  const [webViewCanGoBack, setWebViewCanGoBack] = useState(false)
  const [showSniffs, setShowSniffs] = useState(false)
  const [listDatas, setListData] = useState<ListData[]>([])
  const [searchEngine, setSearchEngine] = useState<string>(SEARCH_ENGINE.GOOGLE)
  const [postedMsgs, setPostMsgs] = useState<string[]>([])
  const [webTitle, setWebTitle] = useState('')

  useEffect(()=>{
    {
      // const url1 = 'https://m3u8.asxe.eu.org/I-love-my-dad/540p.m3u8'
      // const url2 = 'https://m3u8.asxe.eu.org/I-love-my-dad/720p.m3u8'
      // const url3 = 'https://m3u8.asxe.eu.org/I-love-my-dad/1080p.m3u8'
      // ffmpegDL(url1)
      // ffmpegDL(url2)
      // ffmpegDL(url3)
      // setTimeout(()=>{
      //   if (sessionIds?.[url3]) { // FFmpegKit.cancel(undefined) will cancel all
      //     FFmpegKit.cancel(sessionIds?.[url3])
      //   }
      // }, 2000)
    }

    axios('https://www.google.com/', {method: 'head', timeout: 3_000}).then(({status})=>{
      if (200===status) {
        setSearchEngine(SEARCH_ENGINE.GOOGLE)
        return
      }
      // console.log('status', status)
      setSearchEngine(SEARCH_ENGINE.TOUTIAO)
    }).catch(()=>{
      setSearchEngine(SEARCH_ENGINE.TOUTIAO)
    })
  }, [])

  // generate sessionId and add to downloadingStorage
  function ffmpegDL(urlInfo: ListData) {
    const url = urlInfo.videoUrl
    /* if url in downloaded database, also ignore */
    if ( downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
      return
    }
    let msg = ''
    FFmpegKit.executeAsync(`-i "${url}" -c copy ${folder}/${Math.random()}.mp4`,
      async session => { // completeCallback
        const returnCode = await session.getReturnCode()
        if (ReturnCode.isSuccess(returnCode)) {
          console.log('SUCCESS', url)
          /* Generate Cover Inage */
        } else if (ReturnCode.isCancel(returnCode)) {
          console.log('CANCEL', url)
        } else {
          console.log('ERROR', url)
        }
        const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==url})
        downloadingStore.setDownloadings(_downloadings)
      }, log => {
        // console.log(log.getMessage())
        const sessionId = log.getSessionId()
        // if (!sessionIds?.[url]) {
        //   setSessionIds(prev=>{
        //     prev[url] = sessionId
        //     return prev
        //   })
        // }
        if ( sessionId && !downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
          downloadingStore.setDownloadings(
          [...downloadingStore.downloadings,
            {
              ffmpegSessionId: sessionId,
              title: webTitle,
              sizeBytes: urlInfo.size,
              duration: urlInfo.duration, // eg: 123.34,
              progress: 0, // 0-1, 1: 100%
              videoUrl: urlInfo.videoUrl, // used to avoid repeat download
            }
          ])
        }
        msg += log.getMessage()
        const msgLines = msg.split('\n')
        let duration = ''
        let time = ''
        for (const key in msgLines||[]) {
          const line = msgLines[key]
          if (line.includes('Duration:')) {
            duration = line.split('Duration:')?.[1]?.split(',')[0]?.trim()
          } else if (line.includes('time=')) {
            time = line.split('time=')?.[1]?.split(' ')[0]?.trim()
          }
        }
        if (duration && time) {
          const progress = new Date(`1970-01-01T${time}Z`).getTime()/new Date(`1970-01-01T${duration}Z`).getTime()
          // console.log(sessionId, (progress*100).toFixed(2)+'%' )
          let _downloadings: Downloading[] = []
          for (let downloading of downloadingStore.downloadings || []) {
            if (downloading.videoUrl===url) {
              downloading = {...downloading, progress}
            }
            _downloadings.push(downloading)
          }
          downloadingStore.setDownloadings(_downloadings)
        }
      }
    )
  }

  const btnSearchPress = () =>{
    const inputValue = inputVal?.trim()
    if (new RegExp('^https?://').test(inputValue.toLowerCase())) {
      setWebviewUrl(inputValue)
      return
    }
    const splited = inputValue.split('.')
    if ( splited.length>1 &&  domainSuffixs.includes( splited.pop()?.toLowerCase()||'' )) {
      setWebviewUrl(`http://${inputValue}`)
      return
    }
    setWebviewUrl(`${searchEngine}${inputValue}`)
  }

  function postMessageHandler(message: string) {
    if (!message) return
    if (postedMsgs.includes(message)) return
    setPostMsgs(prev=>[...prev, message])
    console.log(new Date(), typeof message, message)
    let msgJson: {title?: string, video?: string} = {} // title just used for test
    try {
      msgJson = JSON.parse(message)
    } catch(e){}
    const videoUrl = msgJson?.video?.trim()
    if (!videoUrl) return
    // get header to detect if it is a video or m3u8
    axios(
      videoUrl,
      {method: 'HEAD'}
    ).then(({headers})=>{
      const contentType = headers?.['content-type'] || headers?.['Content-Type']
      let sizeBytes = Number( headers?.['content-length'] || headers?.['Content-Length'] || 0 )
      let duration = 0
      console.log('contentType', contentType, 'contentLength', sizeBytes)
      if (0===contentType?.trim()?.indexOf('video/')) { // is video file
        console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
        if (listDatas?.find(item=>{return item.videoUrl===videoUrl})) return
        setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl }])
      } else {
        axios.get(videoUrl).then(({data})=>{
          let parser = new m3u8Parser.Parser()
          parser.push(data)
          parser.end()
          let manifest = parser.manifest
          console.log(JSON.stringify(manifest))
          if ((manifest.playlists?.length||0)>0) {
            let m3u8Uri = manifest.playlists[0].uri
            if (!m3u8Uri) return
            if (!(new RegExp('^https?://').test(m3u8Uri?.trim()||''))) { // a relative url, need to add domain prefix
              m3u8Uri = convertAbsoluteUrl(videoUrl, m3u8Uri)
              axios.get(m3u8Uri).then(({data})=>{
                parser = new m3u8Parser.Parser()
                parser.push(data)
                parser.end()
                manifest = parser.manifest
                console.log('m3u8 in list', JSON.stringify(manifest))
                // calc total duration
                for (const segment of manifest.segments||[]) {
                  duration += segment.duration
                }
                console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
                if (listDatas?.find(item=>{return item.videoUrl===videoUrl})) return
                setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl }])
                // get first sigment file size and calc video size
                let tsUrl0 = manifest.segments?.[0]?.uri?.trim()
                if (tsUrl0) {
                  tsUrl0 = convertAbsoluteUrl(m3u8Uri, tsUrl0)
                  axios(tsUrl0, {method: 'HEAD'}).then(({headers})=>{
                    const ts1Size = headers?.['content-length'] || headers?.['Content-Length'] || '0'
                    sizeBytes = Number( ts1Size ) * (manifest.segments?.length||0)
                    /* update sizeBytes in listData with videoUrl */
                    console.log('sizeBytes update', sizeBytes)
                    setListData(prev=>{
                      let newListData:ListData[] = []
                      for (let item of prev||[]) {
                        if (item.videoUrl===videoUrl) {
                          item = {...item, size: sizeBytes}
                        }
                        newListData.push(item)
                      }
                      console.log('newListData', newListData)
                      return newListData
                    })
                  })
                }
              }).catch((e)=>{
                console.error('get m3u8 in list error', m3u8Uri)
              })
            }
          } else if (0===(manifest.segments?.length||0)) {
            return
          } else {
            // calc total duration
            for (const segment of manifest.segments||[]) {
              duration += segment.duration
            }
            // console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
            if (listDatas?.find(item=>{return item.videoUrl===videoUrl})) return
            setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl }])

            // get first sigment file size and calc video size
            let tsUrl0 = manifest.segments?.[0]?.uri?.trim()
            if (tsUrl0) {
              tsUrl0 = convertAbsoluteUrl(videoUrl, tsUrl0)
              axios(tsUrl0, {method: 'HEAD'}).then(({headers})=>{
                const ts1Size = headers?.['content-length'] || headers?.['Content-Length'] || '0'
                sizeBytes = Number( ts1Size ) * (manifest.segments?.length||0)
                /* update sizeBytes in listData with videoUrl */
                // console.log('sizeBytes update', sizeBytes)
                setListData(prev=>{
                  let newListData:ListData[] = []
                  for (let item of prev||[]) {
                    if (item.videoUrl===videoUrl) {
                      item = {...item, size: sizeBytes}
                    }
                    newListData.push(item)
                  }
                  // console.log('newListData', newListData)
                  return newListData
                })
              })
            }
          }
        })
      }
    })
  }

  const flingGestureLeft = Gesture.Fling().direction(Directions.RIGHT).onEnd(() => {
    // console.log('Gesture Directions.RIGHT')
    if (!webViewCanGoBack && webUrl) {
      Alert.alert("Close webpage?", "", [
        {text: "Cancel"},
        {text: "YES", onPress: () => {
          setWebviewUrl(undefined)
          handleWrbUrlChange()
        }}
      ])
    }
  })

  function handleWrbUrlChange() {
    setListData([])
    setPostMsgs([])
    setShowSniffs(false)
  }

  return (
    <GestureDetector gesture={flingGestureLeft}>
      <View style={{ flex: 1, justifyContent: 'center'}}>
        {!webUrl&&<><View style={styles.inputContainer}>
          <TextInput
            style={{width: '100%'}}
            placeholder='input URL'
            value={inputVal}
            autoCapitalize="none"
            onChangeText={setInputVal}
            returnKeyType='search'
            autoCorrect={false}
            clearButtonMode="while-editing"
            onSubmitEditing={btnSearchPress}
          />
          </View>
          <Button
          title='Search'
          onPress={btnSearchPress}
        /></>}

        {webUrl&&<WebView
          source={{ uri: webUrl }}
          style={{flex:1}}
          useWebKit={true}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
          onNavigationStateChange={(navState)=>{
            setWebTitle(navState.title||'')
            handleWrbUrlChange()
            setWebViewCanGoBack(navState.canGoBack)
          }}
          onMessage = {msg=>{postMessageHandler(msg.nativeEvent?.data?.trim())}}
          injectedJavaScriptBeforeContentLoaded = {`
            setInterval(()=>{
              const titleNode = document.querySelector('title')
              if (window===window.parent) {
                // window.ReactNativeWebView?.postMessage(JSON.stringify({title: titleNode.innerText}))
              } else {
                // window.parent?.postMessage(JSON.stringify({title: titleNode.innerText}), '*')
              }
              const videoElems = document.querySelectorAll('video')
              for (const videoElem of videoElems || []) {
                if (window===window.parent) {
                  window.ReactNativeWebView?.postMessage(JSON.stringify({video: videoElem.src}))
                } else {
                  window.parent?.postMessage(JSON.stringify({video: videoElem.src}), '*')
                }
                for (const courceElem of videoElem.getElementsByTagName('source') || []) {
                  if (window===window.parent) {
                    window.ReactNativeWebView?.postMessage(JSON.stringify({video: courceElem.src}))
                  } else {
                    window.parent?.postMessage(JSON.stringify({video: courceElem.src}), '*')
                  }
                }
              }
            }, 1000)
            window.addEventListener('message', (e)=>{
              window.ReactNativeWebView?.postMessage(e.data)
            }, false)
          `}
        />}

        {(listDatas?.length||0)>0&&<Pressable style={styles.floatBtn}
          onPress={()=>{setShowSniffs(true)}}
        >
          <Text style={{color: '#ffffff', fontWeight: 'bold'}}>{listDatas?.length}</Text>
        </Pressable>}

        {showSniffs&&(listDatas?.length||0)>0&&<View
          style={styles.sniffList}
        >
          <Button
            title='Close↓'
            onPress={()=>{
              setShowSniffs(false)
            }}
          />
          <Sniffs listData={listDatas||[]} download={(index: number)=>{ffmpegDL(listDatas[index])}}/>
        </View>}
      </View>
    </GestureDetector>
  )
})
export default Webpage

const styles = StyleSheet.create({
  floatBtn: {
    width: 48, height: 48, backgroundColor: '#ff0000',
    borderRadius: 9999, position: 'absolute', left: 16, bottom: 16,
    justifyContent: 'center', alignItems: 'center'
  },
  sniffList: {
    position: 'absolute',
    bottom: 0,
    width: '100%', height: '62%',
    backgroundColor: '#ffffff',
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