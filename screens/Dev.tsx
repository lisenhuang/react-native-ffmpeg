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
import { getBuildEnv } from '../utils/build-env'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Clipboard from '@react-native-clipboard/clipboard'
import Toast from 'react-native-root-toast'
import { getDebugLogsText, clearDebugLogs } from '../utils/debug-log'
const Url = require('url-parse')

const appLanguage =
  Platform.OS === 'ios'
    ? NativeModules.SettingsManager.settings.AppleLocale ||
      NativeModules.SettingsManager.settings.AppleLanguages[0]
    : NativeModules.I18nManager.localeIdentifier

const Dev = observer(() => {
  const downloadingStore = useStore('downloadingStore')
  const settingStore = useStore('settingStore')
  const [storageDialogVisible, setStorageDialogVisible] = useState(false)
  const [storageResult, setStorageResult] = useState('')
  const [storageLoading, setStorageLoading] = useState(false)
  const [logsDialogVisible, setLogsDialogVisible] = useState(false)
  const [logsText, setLogsText] = useState('')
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

  async function loadStorageData() {
    setStorageLoading(true)
    try {
      const keys = await AsyncStorage.getAllKeys()
      if (!keys.length) {
        setStorageResult('No data')
        setStorageDialogVisible(true)
        return
      }
      const entries = await AsyncStorage.multiGet([...keys].sort())
      const data = entries.reduce<Record<string, string | null>>((acc, [key, value]) => {
        acc[key] = value
        return acc
      }, {})
      setStorageResult(JSON.stringify(data, null, 2))
      setStorageDialogVisible(true)
    } catch (error: any) {
      setStorageResult(error?.message || 'Failed to load storage')
      setStorageDialogVisible(true)
    } finally {
      setStorageLoading(false)
    }
  }

  return (
<View>
  <Appbar.Header>
    <Appbar.Content title='Setting' />
  </Appbar.Header>

  <View>
    <View style={{ padding: 16 }}>
      <Text>JS Bundle: {jsBundleVersion}</Text>
      <Text>BUILD_ENV: {buildEnv}</Text>
      <Text>Updates.channel: {updateChannel}</Text>
      <Text>Updates.isEmbeddedLaunch: {isEmbeddedLaunch}</Text>
    </View>

    <Button
      mode="contained"
      onPress={loadStorageData}
      loading={storageLoading}
      disabled={storageLoading}
      style={{ marginTop: 16, alignSelf: 'center' }}
    >
      Show Storage KV
    </Button>

    <Button mode="contained" onPress={() => {
      const text = getDebugLogsText()
      setLogsText(text)
      setLogsDialogVisible(true)
    }} style={{ marginTop: 16, alignSelf: 'center' }}>
      Force Finish Logs
    </Button>

    <Button mode="contained" onPress={btnClick} style={{ marginTop: 16, alignSelf: 'center' }}>
      Press me
    </Button>

    <Button mode="contained" onPress={networkTestClick} style={{ marginTop: 16, alignSelf: 'center' }}>
      Net work test
    </Button>

    <Button mode="contained" onPress={getColorScheme} style={{ marginTop: 16, alignSelf: 'center' }}>
      getColorScheme
    </Button>

    <Button mode="contained" onPress={getLanguage} style={{ marginTop: 16, alignSelf: 'center' }}>
      getLanguage
    </Button>

    <View style={{ padding: 16, marginTop: 16 }}>
      {downloadingStore.downloadings.map((item, index)=>
        <Text key={index}>
          {item.ffmpegSessionId} / {item.progress} / {item.title} / {item.duration}
        </Text>
      )}
    </View>
  </View>
  
  <Portal>
    <Dialog
      visible={storageDialogVisible}
      onDismiss={() => setStorageDialogVisible(false)}
    >
      <Dialog.Title>Storage</Dialog.Title>
      <Dialog.Content>
        <ScrollView style={{ maxHeight: 360 }}>
          <Text>{storageResult || 'No data'}</Text>
        </ScrollView>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={() => setStorageDialogVisible(false)}>Close</Button>
      </Dialog.Actions>
    </Dialog>

    <Dialog
      visible={logsDialogVisible}
      onDismiss={() => setLogsDialogVisible(false)}
    >
      <Dialog.Title>Force Finish Logs</Dialog.Title>
      <Dialog.Content>
        <ScrollView style={{ maxHeight: 360 }}>
          <Text selectable>{logsText || 'No logs'}</Text>
        </ScrollView>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={() => {
          clearDebugLogs()
          setLogsText('No logs')
        }}>Clear</Button>
        <Button onPress={() => {
          Clipboard.setString(logsText)
          Toast.show('Logs copied', {
            duration: Toast.durations.SHORT,
            position: Toast.positions.CENTER
          })
        }}>Copy</Button>
        <Button onPress={() => setLogsDialogVisible(false)}>Close</Button>
      </Dialog.Actions>
    </Dialog>
  </Portal>
</View>
  )
})
export default Dev
