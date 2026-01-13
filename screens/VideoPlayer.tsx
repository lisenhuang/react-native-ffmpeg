import { useNavigation, useRoute } from '@react-navigation/native'
import { View } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Appbar } from 'react-native-paper'
import { useStore } from '../stores/hooks'
import { observer } from "mobx-react-lite"
import { useEffect, useRef } from 'react'
import { VideoView, useVideoPlayer } from 'expo-video'

const VideoPlayer = observer(() => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  const settingStore = useStore('settingStore')
  const videoViewRef = useRef<VideoView>(null)
  const isFullscreenRef = useRef(false)
  const didAutoFullscreenRef = useRef(false)

  const sourceUri: string = params.videoLocalUrl
  const player = useVideoPlayer(sourceUri, (p) => {
    p.muted = Boolean(settingStore.mute)
    p.play()
  })

  useEffect(()=>{
    // Ensure we never leave the app stuck in landscape after exiting fullscreen.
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

  useEffect(() => {
    player.muted = Boolean(settingStore.mute)
  }, [player, settingStore.mute])

  async function enterFullscreenOnce() {
    if (didAutoFullscreenRef.current) return
    didAutoFullscreenRef.current = true
    try {
      await videoViewRef.current?.enterFullscreen()
    } catch (e) {
      console.warn('enterFullscreen failed', e)
    }
  }
  
  return (
    <View style={{flex: 1}}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => {
          // Defensive: if user exits while still in fullscreen, restore portrait.
          ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
          player.pause()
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
      <VideoView
        ref={videoViewRef}
        player={player}
        style={{width: '100%', flex: 1}}
        nativeControls
        contentFit="contain"
        allowsFullscreen
        onFirstFrameRender={enterFullscreenOnce}
        onFullscreenEnter={() => {
          isFullscreenRef.current = true
          ScreenOrientation.unlockAsync().catch(() => {})
        }}
        onFullscreenExit={() => {
          isFullscreenRef.current = false
          setTimeout(() => {
            ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
          }, 50)
        }}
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