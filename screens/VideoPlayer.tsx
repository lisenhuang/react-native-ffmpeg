import { Video, ResizeMode } from 'expo-av'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Dimensions, View } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Appbar, Text } from 'react-native-paper'
import { useStore } from '../stores/hooks'
import { observer } from "mobx-react-lite"
import WebView from 'react-native-webview'
import { useEffect, useRef, useState } from 'react'
import { orientation } from "react-native-sensors"
import { DeviceMotion } from 'expo-sensors'

const VideoPlayer = observer(() => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  const settingStore = useStore('settingStore')
  const videoRef = useRef(null)

  useEffect(()=>{
    // const subscription = orientation.subscribe(({ qx, qy, qz, qw, pitch, roll, yaw, timestamp }) =>
    //   console.log({ qx, qy, qz, qw, pitch, roll, yaw, timestamp })
    // )
    // DeviceMotion.addListener((devicemotionData) => {
    //   console.log(devicemotionData.rotation)
    // })
    // return () => {
    //   DeviceMotion.removeAllListeners()
    // }
  }, [])

  function fullScreen() {
    (videoRef.current as any)?.presentFullscreenPlayer()
  }

  function setOrientation2() {
    if (Dimensions.get('window').height > Dimensions.get('window').width) {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    else {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT);
    }
  }
  
  return (
    <View style={{flex: 1}}>
      <Appbar.Header>
        <Appbar.BackAction onPress={()=>navigation.goBack()} />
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
        onFullscreenUpdate={setOrientation2}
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