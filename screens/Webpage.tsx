/**
 * try to access google.com, if success, use google search, otherwise, use toutiao search
 */
import { Text, View, TextInput, Button, Alert, Pressable, StyleSheet, Keyboard, ActivityIndicator, Dimensions } from 'react-native'
import { FFmpegKit, ReturnCode } from 'ffmpeg-kit-react-native'
import React, { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system'
import { WebView } from 'react-native-webview'
import { Directions, Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import axios from 'axios';
import Sniffs, { ListData } from '../components/Sniffs'
import convertAbsoluteUrl from '../utils/convertAbsoluteUrl';
import { Downloading } from '../stores/DownloadingStore';
import { useNavigation } from '@react-navigation/native';
import Toast from 'react-native-root-toast'
import fileSizeFormat from '../utils/fileSizeFormat';
import jsInsert from '../utils/js-inserted';

const m3u8Parser = require('m3u8-parser')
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

const Webpage = observer(() =>{
  const navigation = useNavigation()
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const settingStore = useStore('settingStore')

  const [initWebUrl, setInitWebviewUrl] = useState<string>() // https://so.toutiao.com/
  const [inputVal, setInputVal] = useState('')
  const [webViewCanGoBack, setWebViewCanGoBack] = useState(false)
  const [showSniffs, setShowSniffs] = useState(false)
  const [listDatas, setListData] = useState<ListData[]>([])
  const [searchEngine, setSearchEngine] = useState<string>(SEARCH_ENGINE.GOOGLE)
  const [postedMsgs, setPostMsgs] = useState<string[]>([])
  const [webTitle, setWebTitle] = useState('')
  const [webUrl, setWebUrl] = useState('')
  const [webviewLoading, setWebviewLoading] = useState(false)

  if (!initWebUrl) {
    navigation.setOptions({headerTitle: 'Home', headerLeft: null, headerRight: null})
  } else {
    navigation.setOptions({headerLeft: ()=>(<Button title='Home' onPress={goHome} />)})
    navigation.setOptions({headerRight: ()=>(<Button title='Favorite' />)})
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
  function ffmpegDL(urlInfo: ListData) {
    let duration = urlInfo.duration
    const url = urlInfo.videoUrl
    /* if url in downloaded database, also ignore */
    if (downloadingStore.downloadings.find(item=>{return item.videoUrl===url})) {
      Toast.show('This video is downloading', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
      return
    }
    if (downloadedStore.downloadeds.find(item=>{return item.videoRemoteUrl===url})) {
      Toast.show('This video has been downloaded', {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
      return
    }
    let msg = ''
    const videoLocalUrl = `${folder}/${Math.random()}.mp4`
    let noticeDownloadStart = false
    const headers = `\
      -headers "user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36" \
      -headers "accept: text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9" \
      -headers "accept-encoding: gzip, deflate, br" \
      -headers "accept-language: zh-CN,zh;q=0.9,en;q=0.8" \
      -headers "referer: ${urlInfo.webUrl}" \
    `
    FFmpegKit.executeAsync(`-i "${url}" ${headers} -c copy ${videoLocalUrl}`,
      async session => { // completeCallback
        const returnCode = await session.getReturnCode()
        if (ReturnCode.isSuccess(returnCode)) {
          console.log('SUCCESS', url)
          FileSystem.getInfoAsync(videoLocalUrl).then(async res=>{
            const coverImg = `${folder}/${Math.random()}.jpg`
            FFmpegKit.execute(`-i ${videoLocalUrl} -vframes 1 ${coverImg}`).finally(()=>{ // generate first frame as cover image of video
              sqliteStore.exec(`INSERT INTO videos (title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl)
              VALUES (
                '${urlInfo.webTitle?.replace(/\'/g, `"`)}', 
                ${new Date().getTime()}, 
                ${res.size||0},
                ${duration||0},
                '${coverImg?.replace(/\'/g, `"`)}', 
                '${videoLocalUrl?.replace(/\'/g, `"`)}',
                '${urlInfo.webUrl?.replace(/\'/g, `"`)}'
              )`, (result)=>{
                console.log(sqliteStore.exec, result)
                downloadedStore.setDownloadeds([
                  {
                    title: urlInfo.webTitle, 
                    dlDate: new Date().getTime(), 
                    sizeBytes: res.size||0, 
                    duration, 
                    coverImg, 
                    videoLocalUrl,
                    webUrl: urlInfo.webUrl,
                    videoRemoteUrl: urlInfo.videoUrl,
                    favorite: 0
                  },
                  ...downloadedStore.downloadeds
                ])
                Toast.show('A video downloaded', {
                  duration: Toast.durations.SHORT,
                  position: Toast.positions.CENTER
                })
              })
            })
          })
        } else if (ReturnCode.isCancel(returnCode)) {
          console.log('CANCEL', url)
          Toast.show('A download canceled', {
            duration: Toast.durations.SHORT,
            position: Toast.positions.CENTER
          })
        } else {
          console.log('ERROR', url)
          Toast.show('A download failed', {
            duration: Toast.durations.SHORT,
            position: Toast.positions.BOTTOM
          })
        }
        const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==url})
        downloadingStore.setDownloadings(_downloadings)
      }, log => {
        if (!noticeDownloadStart) {
          noticeDownloadStart = true
          Toast.show('Download start', {
            duration: Toast.durations.SHORT,
            position: Toast.positions.CENTER
          })
        }
        // console.log(new Date(), log.getMessage())
        const sessionId = log.getSessionId()
        if ( sessionId && !downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
          downloadingStore.setDownloadings(
          [...downloadingStore.downloadings,
            {
              ffmpegSessionId: sessionId,
              title: webTitle,
              sizeBytes: urlInfo.size,
              duration, // eg: 123.34,
              progress: 0, // 0-1, 1: 100%
              videoUrl: urlInfo.videoUrl, // used to avoid repeat download
              localStorePath: videoLocalUrl
            }
          ])
        }
        msg += log.getMessage()
        const msgLines = msg.split('\n')
        let durationString = ''
        let time = ''
        for (const key in msgLines||[]) {
          const line = msgLines[key]
          if (line.includes('Duration:')) {
            durationString = line.split('Duration:')?.[1]?.split(',')[0]?.trim()
          } else if (line.includes('time=')) {
            time = line.split('time=')?.[1]?.split(' ')[0]?.trim()
          }
        }
        duration = new Date(`1970-01-01T${durationString}Z`).getTime()/1000
        if (duration>0 && time && urlInfo.isM3u8) {
          const progress = new Date(`1970-01-01T${time}Z`).getTime()/(duration*1000)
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
      }, statistics => {
        // console.log(new Date(), 'getBitrate', statistics.getBitrate(), 'getSize', statistics.getSize(), 'getTime', statistics.getTime(), 'getVideoFrameNumber', statistics.getVideoFrameNumber(), 'getVideoQuality', statistics.getVideoQuality())
        if (urlInfo.isM3u8) return
        const progress = statistics.getSize()/urlInfo.size
        if (progress<=0) return
        // console.log(new Date(), progress)
        let _downloadings: Downloading[] = []
        for (let downloading of downloadingStore.downloadings || []) {
          if (downloading.videoUrl===url) {
            downloading = {...downloading, progress, duration}
          }
          _downloadings.push(downloading)
        }
        downloadingStore.setDownloadings(_downloadings)
      }
    )
  }

  const btnSearchPress = () =>{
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
  }

  function postMessageHandler(message: string) {
    console.log('postMessageHandler', message)
    if (!message) return
    if (postedMsgs.includes(message)) return
    setPostMsgs(prev=>[...prev, message])
    // console.log(new Date(), typeof message, message)
    let msgJson: {title?: string, video?: string, url?:string, from?: string} = {} // title just used for test
    try {
      msgJson = JSON.parse(message)
    } catch(e){}
    const title = msgJson?.title?.trim()
    if (title) {
      setWebTitle(title)
      navigation.setOptions({headerTitle: title})
    }
    const videoUrl = msgJson?.video?.trim()
    // console.log('videoUrl', videoUrl)
    if (!videoUrl || 0===videoUrl?.toLowerCase()?.indexOf('blob:')) return
    // get header to detect if it is a video or m3u8
    axios(
      videoUrl,
      {method: 'HEAD'}
    ).then(({headers})=>{
      const contentType = headers?.['content-type'] || headers?.['Content-Type']
      let sizeBytes = Number( headers?.['content-length'] || headers?.['Content-Length'] || 0 )
      let duration = 0
      // console.log('contentType', contentType, 'contentLength', sizeBytes)
      if (0===contentType?.trim()?.indexOf('video/')) { // is video file
        // console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
        if (listDatas?.find(item=>{return item.videoUrl===videoUrl})) return
        if (!initWebUrl) return
        setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl, webTitle: webTitle, webUrl}])
      } else {
        axios.get(videoUrl).then(({data})=>{
          let parser = new m3u8Parser.Parser()
          parser.push(data)
          parser.end()
          let manifest = parser.manifest
          // console.log(JSON.stringify(manifest))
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
                // console.log('m3u8 in list', JSON.stringify(manifest))
                // calc total duration
                for (const segment of manifest.segments||[]) {
                  duration += segment.duration
                }
                // console.log('title', webTitle, 'sizeBytes', sizeBytes, 'duration', duration, '', 'videoUrl', videoUrl)
                if (listDatas?.find(item=>{return item.videoUrl===videoUrl})) return
                if (!initWebUrl) return
                setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl, isM3u8: true, webTitle, webUrl }])
                // get first sigment file size and calc video size
                let tsUrl0 = manifest.segments?.[0]?.uri?.trim()
                if (tsUrl0) {
                  tsUrl0 = convertAbsoluteUrl(m3u8Uri, tsUrl0)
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
            if (!initWebUrl) return
            setListData(prev=>[...prev, {size: sizeBytes, duration, videoUrl, isM3u8: true, webTitle, webUrl }])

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
        }).catch(e=>{
          console.error('Axios error get videoUrl', videoUrl, e)
        })
      }
    }).catch(e=>{
      console.error('Axios error get HEAD', videoUrl, e)
    })
  }

  const flingGestureLeft = Gesture.Fling().direction(Directions.RIGHT).onEnd(() => {
    console.log('Gesture Directions.RIGHT')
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
      }}
    ])
  }

  function handleWrbUrlChange() {
    setListData([])
    setPostMsgs([])
    setShowSniffs(false)
  }

  return (
    <GestureDetector gesture={flingGestureLeft}>
      <View 
        style={{ flex: 1, justifyContent: 'center'}}
      >
        {!initWebUrl&&<><View style={styles.inputContainer}>
          <TextInput
            style={{width: '100%'}}
            placeholder='input URL or keywords'
            value={inputVal}
            autoCapitalize="none"
            onChangeText={setInputVal}
            returnKeyType='search'
            autoCorrect={false}
            clearButtonMode="while-editing"
            onSubmitEditing={btnSearchPress}
          />
          </View>
          <View style={{alignSelf: 'center'}}>
            <Button
              title='Search'
              onPress={btnSearchPress}
            />
          </View>
        </>}

        {initWebUrl&&<WebView
          userAgent={settingStore.pcMode?
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/107.0.0.0 Safari/537.36'
            :''}
          onLoadStart={()=>{setWebviewLoading(true)}}
          onLoadEnd={()=>{setWebviewLoading(false)}}
          source={{ uri: initWebUrl }}
          style={{flex:1}}
          useWebKit={true}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          onNavigationStateChange={(navState)=>{
            setWebTitle(navState.title||'Video')
            navigation.setOptions({headerTitle: navState.title||'Home'})
            setWebUrl(navState.url)
            handleWrbUrlChange()
            setWebViewCanGoBack(navState.canGoBack)
          }}
          onMessage = {msg=>{postMessageHandler(msg.nativeEvent?.data?.trim())}}
          injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
          injectedJavaScriptBeforeContentLoaded = {jsInsert(settingStore.mute, settingStore.removeOnClick)}
          injectedJavaScriptForMainFrameOnly={false}
          injectedJavaScript = {''}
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
          <Sniffs listData={listDatas||[]} download={(index: number)=>{
            Alert.alert('Download it?', 
            `${fileSizeFormat(listDatas[index].size)}`, [
              {text: "Cancel"},
              {text: "YES", onPress: () => {
                ffmpegDL(listDatas[index])
              }}
            ])
          }}/>
        </View>}
        
        {initWebUrl&&webviewLoading&&
          <ActivityIndicator style={{position: 'absolute', top: 0, left: windowWidth/2-10, width: 20}}/>
        }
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