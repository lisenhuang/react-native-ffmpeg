import { Video, ResizeMode } from 'expo-av'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Dimensions, View } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Appbar } from 'react-native-paper'

const VideoPlayer = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  // navigation.setOptions({headerTitle: params.title})

  function setOrientation() {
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
      </Appbar.Header>
      <Video
        style={{flex: 1}}
        source={{
          uri: params.videoLocalUrl,
        }}
        useNativeControls
        resizeMode={ResizeMode.CONTAIN}
        onFullscreenUpdate={setOrientation}
        posterSource={ {uri: params.poster} }
        isMuted={params.muted}
      />
    </View>
    
  )
}
export default VideoPlayer