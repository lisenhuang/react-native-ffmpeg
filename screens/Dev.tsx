import { View, Alert, Text, Appearance } from "react-native"
import { Appbar, Button } from 'react-native-paper'
import NetInfo from "@react-native-community/netinfo"
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import jsInsert from "../utils/js-inserted"
import axios from "axios"
import { URL } from 'react-native-url-polyfill'
import { NativeModules, Platform } from 'react-native'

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
    const reqHeaders = {"accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9", "accept-encoding": "gzip, deflate, br", "accept-language": "zh-CN,zh;q=0.9,en;q=0.8", "connection": "Keep-Alive", "referer": "https://vimeo.com/779982589", "sec-fetch-dest": "video", "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"}
    let url2 = 'https://171vod-adaptive.akamaized.net//exp=1671359833~acl=%2F55563c6b-0f66-46be-bf6b-c6cbc90ab612%2F%2A~hmac=5350776c7c5640bbcfbb7cd19d7098ae7c82d16f45c8414141fd6b6387ba03c8/55563c6b-0f66-46be-bf6b-c6cbc90ab612/sep/video/eda73780,0ba3af71,4757a948,4fd217b7,63c091a1,c44bd413,df8bd4ae/audio/de7f34e5,dccc3ec7,edb3d456/subtitles/60277764-English%20%28auto-generated%29-en-x-autogen-cc/../../../../../eda73780/playlist.m3u8?f=dash&query_string_ranges=1'
    url2 = 'https://em-h.phncdn.com///hls/videos/202211/13/419454751/,1080P_4000K,720P_4000K,480P_2000K,240P_1000K,_419454751.mp4.urlset/seg-1-f4-v1-a1.ts?validfrom=1671356583&validto=1671363783&ipa=152.67.99.141&hdl=-1&hash=8NcKvNN%2FFqSPJp0MrVl2qrXbqqo%3D&'
    console.log(new URL(url2).toString().replace(/\/\/\//g, '/').replace(/\/\//g, '/'))
    return
    url2 = 'https://171vod-adaptive.akamaized.net//exp=1671359833~acl=%2F55563c6b-0f66-46be-bf6b-c6cbc90ab612%2F%2A~hmac=5350776c7c5640bbcfbb7cd19d7098ae7c82d16f45c8414141fd6b6387ba03c8/55563c6b-0f66-46be-bf6b-c6cbc90ab612/sep/video/eda73780/playlist.m3u8?f=dash&query_string_ranges=1'
    axios(url2, {headers: reqHeaders}).then(({data})=>{
      console.log({data})
    }).catch(error=>{
      console.error({error})
    })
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