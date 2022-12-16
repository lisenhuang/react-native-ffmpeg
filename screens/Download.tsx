/**
 * show Downloading from mobx data
 * show Downloaded from database
 */
import { View, FlatList, Image, Alert, Pressable, Linking } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import React, { useEffect, useState } from 'react'
import { Downloading } from '../stores/DownloadingStore'
import fileSizeFormat from '../utils/fileSizeFormat'
import durationFormat from '../utils/durationFormat'
import { FFmpegKit } from 'ffmpeg-kit-react-native'
import { Downloaded } from '../stores/DownloadedStore'
import { useNavigation } from '@react-navigation/native'
import * as FileSystem from 'expo-file-system'
import { folder } from './Webpage'
import { SwipeListView } from 'react-native-swipe-list-view'
import { CameraRoll } from "@react-native-camera-roll/camera-roll"
import Toast from 'react-native-root-toast'
import { Appbar, Button, IconButton, Menu, Text, SegmentedButtons } from 'react-native-paper'
import {check, PERMISSIONS, RESULTS} from 'react-native-permissions'
import ffmpegDL from '../utils/ffmpegDL'
import { ListData } from '../components/Sniffs'
import AsyncStorage from '@react-native-async-storage/async-storage'

let mockDownloadings: Downloading[] = []
for (let i=1; i<5; i++) {
  mockDownloadings.push({
    ffmpegSessionId: 0,
    title: `Video caching - ${i}`,
    sizeBytes: Math.random()*1000000000,
    duration: Math.random()*1000,
    progress: Math.random(),
    videoUrl: 'string',
    localStorePath: 'localStorePath',
    webUrl: 'webUrl',
    isM3u8: false
  })
}

let mockDownloaded: Downloaded[] = []
for (let i=1; i<6; i++) {
  mockDownloaded.push({
    title: `Cached video - ${i}`,
    dlDate: new Date( new Date().getTime() - Math.random()*24*3600*1000*2 ).getTime(), 
    sizeBytes: Math.random()*1000000000,
    duration: Math.random()*1000,
    coverImg: `https://picsum.photos/id/${parseInt((Math.random()*1000).toString())}/200`,
    videoLocalUrl: '/aaa/bbb/ccc.mp4',
    webUrl: 'webUrl',
    videoRemoteUrl: 'videoRemoteUrl',
    favorite: 0
  })
}

let clickCount = 0

const Download = observer(() =>{
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')

  const [selected, setSelected] = useState<'downloading'|'downloaded'>('downloaded')
  const [savable, setSavable] = useState(false)
  const [downloadedClicked, setDownloadedClicked] = useState(false)

  useEffect(()=>{
    AsyncStorage.getItem('savable').then(res=>{
      setSavable(!!res)
    })
  }, [])

  useEffect(()=>{
    clickCount ++
    const timeout = setTimeout(()=>{
      clickCount = 0
    }, 1000)
    if (10===clickCount) {
      AsyncStorage.setItem('savable', 'true')
    }
    return () =>{
      clearTimeout(timeout)
    }
  }, [downloadedClicked])

  let downloadings = downloadingStore.downloadings
  // downloadings = mockDownloadings

  let rowDownloaded = downloadedStore.downloadeds
  // rowDownloaded = mockDownloaded
  let downloadeds = []
  for (const key in rowDownloaded || []) {
    downloadeds.push({...rowDownloaded[key],
      key
    })
  }
  downloadeds.sort((a,b)=> b.favorite - a.favorite)

  return (
    <View style={{flex: 1}}>
      <Appbar.Header>
        <Appbar.Content title='Cache' />
        {selected==='downloaded'&&downloadeds.length>0&&<Appbar.Action icon='delete'
          onPress={()=>{
            Alert.alert('Delete', 'Delete ALL cached videos?', [
              {text: "Cancel", style: "cancel"},
              {text: "OK", onPress: () => {
                FileSystem.deleteAsync(folder).then(()=>{
                  FileSystem.makeDirectoryAsync(folder)
                })
                sqliteStore.exec('DELETE FROM videos', results=>{
                  console.log('delete all', results)
                  downloadedStore.setDownloadeds([])
                })
              }}
            ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
          }}
        />}
      </Appbar.Header>

      <SegmentedButtons
        value={selected}
        onValueChange={()=>{}}
        buttons={[
          {
            value: 'downloading',
            label: `Caching(${downloadings?.length || 0})`,
            onPress: () => setSelected('downloading'),
            icon: 'progress-download'
          },
          { 
            value: 'downloaded', 
            label: `Cached(${downloadeds?.length || 0})`,
            onPress: () => {
              setSelected('downloaded')
              if (!savable) setDownloadedClicked(prev=>!prev)
            },
            icon: 'download-circle-outline'
          },
        ]}
        style={{marginBottom: 10, marginHorizontal: 10}}
      />

      {selected==='downloading'&&downloadings.length>0&&
        <FlatList 
          data={ downloadings }
          renderItem={({item}) => <DownloadingItem dling={item} />}
          style={{marginBottom: 0}}
        />
      }

      {selected==='downloading'&&0===downloadings.length&&
        <View style={{flex: 1, alignItems: 'center', justifyContent:'center'}}>
          <Text>No caching tasks</Text>
        </View>
      }
      
      {selected==='downloaded'&&downloadeds.length>0&&
        <View style={{flex: 1}}>
          <SwipeListView
            data={downloadeds}
            renderItem={ (data, rowMap) => (
              <DownloadedItem dled={data.item} />
            )}
            renderHiddenItem={ (data, rowMap) => (
              <View style={{
                display: 'flex', flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 10, flex: 1,
                backgroundColor: '#e26150'
              }}>
                <Pressable style={{backgroundColor: '#e26150', justifyContent: 'center', paddingHorizontal: 5}}
                  onPress={()=>{
                    rowMap[data.item.key]?.closeRow()
                    Alert.alert('Delete', data.item.title, [
                      {text: "Cancel", style: "cancel"},
                      {text: "OK", onPress: () => {
                          const videoLocalUrl = data.item.videoLocalUrl
                          sqliteStore.exec(`DELETE FROM videos WHERE videoLocalUrl = '${videoLocalUrl}' LIMIT 1`, results=>{
                            FileSystem.deleteAsync(videoLocalUrl)
                            FileSystem.deleteAsync(data.item.coverImg)
                            const downloadeds = downloadedStore.downloadeds?.filter(item=>{return item.videoLocalUrl!==videoLocalUrl})
                            downloadedStore.setDownloadeds(downloadeds)
                          })
                        }
                      }
                    ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
                  }}
                >
                  <Text>Delete</Text>
                </Pressable>
                <Pressable style={{backgroundColor: 'rgb(255,152,4)', justifyContent: 'center', paddingHorizontal: 5}}
                  onPress={()=>{
                    rowMap[data.item.key]?.closeRow()
                    const videoLocalUrl = data.item.videoLocalUrl
                    const _favorite = data.item.favorite?0:1
                    const sql = `UPDATE videos SET favorite=${_favorite} WHERE videoLocalUrl = '${videoLocalUrl}' LIMIT 1`
                    console.log('sql', sql)
                    sqliteStore.exec(sql, results=>{
                      let downloadeds:Downloaded[] = []
                      for (const downloaded of downloadedStore.downloadeds || []) {
                        let favorite = downloaded.favorite
                        if (downloaded.videoLocalUrl===videoLocalUrl) {
                          favorite = 1===favorite?0:1
                        }
                        downloadeds.push({...downloaded, favorite})
                      }
                      downloadedStore.setDownloadeds(downloadeds)
                    })
                  }}
                >
                  {1===data.item.favorite&&<Text>Cancel</Text>}
                  <Text>Favorite</Text>
                </Pressable>
                {savable&&<Pressable style={{backgroundColor: '#3a88e9', justifyContent: 'center', paddingHorizontal: 5}}
                  onPress={()=>{
                    rowMap[data.item.key]?.closeRow()
                    const videoLocalUrl = data.item.videoLocalUrl
                    check(PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY).then(res=>{
                      if (res===RESULTS.BLOCKED) {
                        Alert.alert('Permission Required', 
                          `Need to grant permission "Add Photos Only" before saving`,
                          [
                            {text: "Cancel", style: "cancel"},
                            {text: "Go to Settings", onPress: ()=>Linking.openSettings()},
                          ], {userInterfaceStyle: themeStore.dark?'dark':'light'}
                        )
                      } else {
                        Alert.alert('Save', 'Save this video to album?', [
                          {text: "Cancel", style: "cancel"},
                          {text: "OK", onPress: () => {
                            CameraRoll.save(videoLocalUrl).then(()=>{
                              Toast.show('Saved to album', {
                                duration: Toast.durations.SHORT,
                                position: Toast.positions.CENTER
                              })
                            })
                          }}
                        ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
                      }
                    })
                  }}
                >
                  <Text>Save</Text>
                </Pressable>}
              </View>
            )}
            leftOpenValue={0}
            rightOpenValue={savable?-158:-118}
          />
        </View>
      }

      {selected==='downloaded'&&0===downloadeds.length&&
        <View style={{flex: 1, alignItems: 'center', justifyContent:'center'}}>
          <Text>No videos cached</Text>
        </View>
      }
    </View>
  )
})
export default Download

const DownloadingItem = observer((props: {
  dling: Downloading
}) => {
  const title = props.dling.title?.trim()||`Video-${props.dling.ffmpegSessionId}`
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const headersStore = useStore('headersStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')
  let progress = props.dling.progress
  if (progress>0.99) progress = 0.99

  const [menuVisible, setMenuVisible] = React.useState(false);
  const openMenu = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  return (
<View style={{backgroundColor: themeStore.theme.colors.surfaceVariant, display: 'flex', flexDirection: 'row', marginBottom: 10, padding: 10}}>
  <View style={{width: 0, flexGrow: 1, marginHorizontal: 10, justifyContent: 'center'}}>
    <Text style={{fontWeight: 'bold'}} numberOfLines={1}>{title}</Text>
    <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center'}}>
      <Text style={{color: themeStore.theme.colors.outline}}>{(props.dling.progress*100).toFixed(0)}%</Text>
      <Text style={{marginHorizontal: 10, color: themeStore.theme.colors.outline}}>{fileSizeFormat(props.dling.sizeBytes)}</Text>
      <Text style={{color: themeStore.theme.colors.outline}}>{durationFormat(props.dling.duration)}</Text>
    </View>
  </View>
  <Menu
    visible={menuVisible}
    onDismiss={closeMenu}
    anchor={<IconButton icon='dots-vertical' onPress={openMenu} />}
  >
    <Menu.Item onPress={()=>{
      closeMenu()
      Alert.alert('Stop this caching?', title, [
        {text: "Cancel", style: "cancel"},
        {text: "Yes", onPress:()=>{
          // console.log('cancel downloading', props.dling.ffmpegSessionId)
          const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==props.dling.videoUrl})
          downloadingStore.setDownloadings(_downloadings)
          FFmpegKit.cancel(props.dling.ffmpegSessionId||-1).catch(error=>{
            console.error('cancel downloading error', error)
          }).finally(()=>{
            FileSystem.deleteAsync(props.dling.localStorePath).catch(error=>{
              console.error('cancel downloading error delete file', error)
            })
          })
        }}
      ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
    }} title="Stop" leadingIcon='delete-forever' />
    <Menu.Item onPress={()=>{
      closeMenu()
      Alert.alert('Start over', 'Some times, network error might course caching stopped, you can try to cache again.', [
        {text: "Cancel", style: "cancel"},
        {text: "Yes", onPress:()=>{
          const urlInfo: ListData = {
            size: props.dling.sizeBytes, 
            duration: props.dling.duration,
            videoUrl: props.dling.videoUrl,
            isM3u8: props.dling.isM3u8, // used to calc process of mp4 or m3u8
            webUrl: props.dling.webUrl,
            webTitle: props.dling.title
          }
          console.log('urlInfo', urlInfo)
          
          const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==props.dling.videoUrl})
          downloadingStore.setDownloadings(_downloadings)

          FFmpegKit.cancel(props.dling.ffmpegSessionId||-1).catch(error=>{
            console.error('cancel downloading error', error)
          }).finally(()=>{
            FileSystem.deleteAsync(props.dling.localStorePath).catch(error=>{
              console.error('cancel downloading error delete file', error)
            })
            // redownload after ffmepg cancel finish
            ffmpegDL(
              urlInfo, 
              props.dling.title, 
              downloadingStore, 
              downloadedStore,
              folder,
              headersStore,
              sqliteStore
            )
          })
        }}
      ], {userInterfaceStyle: themeStore.dark?'dark':'light'})
    }} title="Recache" leadingIcon='refresh' />
  </Menu>
</View>
  )
})

const DownloadedItem = observer((props: {
  dled: Downloaded
}) => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const navigation = useNavigation()
  return (
<Pressable 
  style={{backgroundColor: themeStore.theme.colors.surfaceVariant, display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: 10, padding: 10}}
  onPress={()=>{
    console.log(props.dled.videoLocalUrl)
    navigation.navigate("video-player" as never, {
      videoLocalUrl: props.dled.videoLocalUrl,
      title: props.dled.title,
      poster: props.dled.coverImg,
      muted: settingStore.mute
    } as never)
  }}
>
  <Image
    style={{height: 45, width: 80}}
    source={{
      uri: props.dled.coverImg,
    }}
  />
  <View style={{marginHorizontal: 10, justifyContent: 'center', width: 0, flexGrow: 1}}>
    
    <Text 
      style={{fontWeight: 'bold', marginBottom: 8}} 
      numberOfLines={1}
    >
      {props.dled.favorite?'⭐️':''}{props.dled.title?.trim()}
    </Text>
    <View style={{display: 'flex', flexDirection: 'row', alignItems: 'center'}}>
      <Text style={{color: themeStore.theme.colors.outline}}>{fileSizeFormat(props.dled.sizeBytes)}</Text>
      <Text style={{marginHorizontal: 10, color: themeStore.theme.colors.outline}}>{durationFormat(props.dled.duration)}</Text>
      <Text style={{color: themeStore.theme.colors.outline}}>{new Date(props.dled.dlDate).toLocaleDateString()}</Text>
    </View>
  </View>
</Pressable>
  )
})