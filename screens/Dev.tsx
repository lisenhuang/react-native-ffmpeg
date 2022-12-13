import { View, Alert, Text, Appearance } from "react-native"
import { Appbar, Button } from 'react-native-paper'
import NetInfo from "@react-native-community/netinfo"
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import jsInsert from "../utils/js-inserted"

const Dev = observer(() => {
  const downloadingStore = useStore('downloadingStore')
  const settingStore = useStore('settingStore')

  function networkTestClick() {
    NetInfo.fetch().then(state => {
      console.log("Connection state", state)
      Alert.alert('Network', JSON.stringify(state))
    })
  }

  function getColorScheme() {
    Alert.alert('getColorScheme', Appearance.getColorScheme()?.toString() )
  }

  function btnClick() {
    console.log(`${jsInsert(settingStore.mute, settingStore.removeOnClick)} 
    ${settingStore.ifInject?settingStore.injectScriptText:''}`)
  }

  return (
<View>
  <Appbar.Header>
    <Appbar.Content title='Setting' />
  </Appbar.Header>

  <View>
    <Button mode="contained" onPress={btnClick} className='mt-4 self-center'>
      Press me
    </Button>

    <Button mode="contained" onPress={networkTestClick} className='mt-4 self-center'>
      Net work test
    </Button>

    <Button mode="contained" onPress={getColorScheme} className='mt-4 self-center'>
      getColorScheme
    </Button>

    <View className='p-4 mt-4'>
      {downloadingStore.downloadings.map((item, index)=>
        <Text key={index}>
          {item.ffmpegSessionId} / {item.progress} / {item.title} / {item.duration}
        </Text>
      )}
    </View>
  </View>
  
</View>
  )
})
export default Dev