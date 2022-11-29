import { Video, ResizeMode } from 'expo-av'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Dimensions } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'

const VideoPlayer = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  navigation.setOptions({headerTitle: params.title})

  function setOrientation() {
    if (Dimensions.get('window').height > Dimensions.get('window').width) {
      //Device is in portrait mode, rotate to landscape mode.
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    }
    else {
      //Device is in landscape mode, rotate to portrait mode.
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT);
    }
  }
  
  return (
    <Video
      style={{width: '100%', height: '100%'}}
      source={{
        uri: params.videoLocalUrl,
      }}
      useNativeControls
      resizeMode={ResizeMode.CONTAIN}
      onFullscreenUpdate={setOrientation}
      posterSource={ {uri: params.poster} }
      isMuted={params.muted}
    />
  )
}
export default VideoPlayer