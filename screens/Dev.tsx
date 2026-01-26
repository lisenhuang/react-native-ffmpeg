import { View, Alert, Text, Appearance, ScrollView } from "react-native"
import { Appbar, Button, Dialog, Portal } from 'react-native-paper'
import NetInfo from "@react-native-community/netinfo"
import { useStore } from "../stores/hooks"
import { observer } from "mobx-react-lite"
import { useState } from "react"
import jsInsert from "../utils/js-inserted"
import { URL } from 'react-native-url-polyfill'
import { NativeModules, Platform } from 'react-native'
import * as Updates from 'expo-updates'
import Constants from 'expo-constants'
import { API_BASE_URL } from '../config/app-config'
import { getBuildEnv } from '../utils/build-env'
import { fetchJson } from '../utils/api'
const Url = require('url-parse')

const appLanguage =
  Platform.OS === 'ios'
    ? NativeModules.SettingsManager.settings.AppleLocale ||
      NativeModules.SettingsManager.settings.AppleLanguages[0]
    : NativeModules.I18nManager.localeIdentifier

const Dev = observer(() => {
  const downloadingStore = useStore('downloadingStore')
  const settingStore = useStore('settingStore')
  const [bootstrapDialogVisible, setBootstrapDialogVisible] = useState(false)
  const [bootstrapResult, setBootstrapResult] = useState('')
  const [bootstrapLoading, setBootstrapLoading] = useState(false)
  const updatesExtra = (Updates.manifest as any)?.extra
  const constantsManifestExtra = (Constants.manifest as any)?.extra
  const expoConfigExtra = (Constants.expoConfig?.extra as any)
  const getExtraValue = (key: string) =>
    updatesExtra?.[key] ?? constantsManifestExtra?.[key] ?? expoConfigExtra?.[key]
  const jsBundleVersion = getExtraValue('jsBundleVersion') || 'unknown'
  const buildEnv = getBuildEnv() || 'unknown'
  const updateChannelValue =
    Updates.channel ??
    (Updates.manifest as any)?.metadata?.channel ??
    (Updates.manifest as any)?.metadata?.branchName ??
    (Updates.manifest as any)?.metadata?.branch ??
    (Constants.expoConfig?.updates as any)?.channel
  const updateChannel = updateChannelValue ? String(updateChannelValue) : 'unknown'
  const isEmbeddedLaunch =
    typeof Updates.isEmbeddedLaunch === 'boolean' ? String(Updates.isEmbeddedLaunch) : 'unknown'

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

  async function fetchBootstrap() {
    setBootstrapLoading(true)
    try {
      const data = await fetchJson('/api/bootstrap')
      setBootstrapResult(JSON.stringify(data, null, 2))
      setBootstrapDialogVisible(true)
    } catch (error: any) {
      const message = error?.message || 'Request failed'
      const details = error?.data ? JSON.stringify(error.data, null, 2) : ''
      setBootstrapResult(details ? `${message}\n${details}` : message)
      setBootstrapDialogVisible(true)
    } finally {
      setBootstrapLoading(false)
    }
  }

  return (
<View>
  <Appbar.Header>
    <Appbar.Content title='Setting' />
  </Appbar.Header>

  <View>
    <View className='p-4'>
      <Text>JS Bundle: {jsBundleVersion}</Text>
      <Text>BUILD_ENV: {buildEnv}</Text>
      <Text>Updates.channel: {updateChannel}</Text>
      <Text>Updates.isEmbeddedLaunch: {isEmbeddedLaunch}</Text>
      <Text>API Base URL: {API_BASE_URL}</Text>
    </View>

    <Button
      mode="contained"
      onPress={fetchBootstrap}
      loading={bootstrapLoading}
      disabled={bootstrapLoading}
      className='mt-4 self-center'
    >
      Fetch /api/bootstrap
    </Button>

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
  
  <Portal>
    <Dialog
      visible={bootstrapDialogVisible}
      onDismiss={() => setBootstrapDialogVisible(false)}
    >
      <Dialog.Title>Bootstrap</Dialog.Title>
      <Dialog.Content>
        <ScrollView style={{ maxHeight: 360 }}>
          <Text>{bootstrapResult || 'No data'}</Text>
        </ScrollView>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={() => setBootstrapDialogVisible(false)}>Close</Button>
      </Dialog.Actions>
    </Dialog>
  </Portal>
</View>
  )
})
export default Dev
