import { View, Alert, Text, Appearance } from "react-native"
import { Appbar, Button } from 'react-native-paper'
import NetInfo from "@react-native-community/netinfo"
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import jsInsert from "../utils/js-inserted"
import { URL } from 'react-native-url-polyfill'
import { NativeModules, Platform } from 'react-native'
const Url = require('url-parse')

const appLanguage =
  Platform.OS === 'ios'
    ? NativeModules.SettingsManager.settings.AppleLocale ||
      NativeModules.SettingsManager.settings.AppleLanguages[0]
    : NativeModules.I18nManager.localeIdentifier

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

  function getLanguage() {
    Alert.alert('getLanguage', appLanguage )
  }

  function btnClick() {
    let urlConverted = 'https:////example.com:888///aa//bb/../../../../cc/////dd/////index.m3u8?a=1&b=2#c=3'
    urlConverted = new URL(urlConverted).toString()
    console.log('urlConverted 1', urlConverted)
    const protocol = (new Url(urlConverted)).protocol
    urlConverted = `${protocol}//` + urlConverted.replace(`${protocol}//`, '').replace(/\/{2,}/g, '/')
    console.log('urlConverted 2', urlConverted)
    
    return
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

    <Button mode="contained" onPress={getLanguage} className='mt-4 self-center'>
      getLanguage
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