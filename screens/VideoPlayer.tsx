import { Video, ResizeMode, VideoFullscreenUpdate, type VideoFullscreenUpdateEvent } from 'expo-av'
import { useNavigation, useRoute } from '@react-navigation/native'
import { View } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Appbar } from 'react-native-paper'
import { useStore } from '../stores/hooks'
import { observer } from "mobx-react-lite"
import { useEffect, useRef } from 'react'

const VideoPlayer = observer(() => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  const settingStore = useStore('settingStore')
  const videoRef = useRef(null)
  const isFullscreenRef = useRef(false)

  useEffect(()=>{
    // Force portrait while this screen is active (matches app.json intent).
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})

    // If iOS leaves us in landscape after dismissing fullscreen, snap back to portrait.
    const sub = ScreenOrientation.addOrientationChangeListener(({ orientationInfo }) => {
      if (isFullscreenRef.current) return
      if (
        orientationInfo.orientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT ||
        orientationInfo.orientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT
      ) {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
      }
    })

    return () => {
      sub.remove()
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
    }
  }, [])

  function fullScreen() {
    // Ensure we are locked to portrait before presenting fullscreen.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
      .catch(() => {})
      .finally(() => {
        ;(videoRef.current as any)?.presentFullscreenPlayer()
      })
  }

  function handleFullscreenUpdate(event: VideoFullscreenUpdateEvent) {
    const update = event.fullscreenUpdate

    // Keep the app portrait even during fullscreen playback.
    if (
      update === VideoFullscreenUpdate.PLAYER_WILL_PRESENT ||
      update === VideoFullscreenUpdate.PLAYER_DID_PRESENT
    ) {
      isFullscreenRef.current = true
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
      return
    }

    if (
      update === VideoFullscreenUpdate.PLAYER_WILL_DISMISS ||
      update === VideoFullscreenUpdate.PLAYER_DID_DISMISS
    ) {
      isFullscreenRef.current = false
      // Delay slightly so the dismissal finishes before we re-lock.
      setTimeout(() => {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
      }, 50)
    }
  }
  
  return (
    <View style={{flex: 1}}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => {
          // Defensive: if user exits while still in fullscreen, restore portrait.
          ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
          navigation.goBack()
        }} />
        <Appbar.Content title={params.title} />
        {settingStore.mute&&<Appbar.Action icon='volume-off' onPress={()=>{
          settingStore.setMute(false)
        }} />}
        {!settingStore.mute&&<Appbar.Action icon='volume-high' onPress={()=>{
          settingStore.setMute(true)
        }} />}
      </Appbar.Header>
      <Video
        ref={videoRef}
        style={{width: '100%', flex: 1}}
        source={{
          uri: params.videoLocalUrl,
        }}
        useNativeControls
        resizeMode={ResizeMode.CONTAIN}
        onFullscreenUpdate={handleFullscreenUpdate}
        posterSource={ {uri: params.poster} }
        isMuted={settingStore.mute}
        onLoad={fullScreen}
      />

      
      {/* <View>
        <Text>Cached video</Text>
      </View> */}
      {/* <WebView
        style={{flex: 1}}
        source={{uri: params.dled.webUrl}}
        useWebKit={true}
        allowsInlineMediaPlayback={true}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
        injectedJavaScriptBeforeContentLoaded = {`
          // mute and stop all video and prevent play
          // prevent all clicks on webpage
        `}
      /> */}
    </View>
  )
})
export default VideoPlayer