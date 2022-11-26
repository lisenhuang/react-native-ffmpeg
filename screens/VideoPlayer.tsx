import { Video } from 'expo-av'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Button } from 'react-native'

const VideoPlayer = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  navigation.setOptions({headerTitle: params.title}) 
  return (
    <Video
      style={{width: '100%', height: '100%'}}
      source={{
        uri: params.videoLocalUrl,
      }}
      useNativeControls
    />
  )
}
export default VideoPlayer