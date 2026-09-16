import { View, StyleSheet, Alert, Pressable, ScrollView } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch, Dialog, Button, Text, TextInput, Portal, RadioButton } from 'react-native-paper'
import { useEffect, useState } from 'react'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as FileSystem from 'expo-file-system'
import { downloadsFolder, ensureDownloadsFolder } from '../utils/downloadsFolder'
import { STORAGE_KEYS } from '../utils/storage'
import { KEYBOARD_ACCESSORY_ID } from '../components/KeyboardAccessory'
import { getResolvedSystemLanguage } from '../i18n.config'
import { getBuildEnv } from '../utils/build-env'
import Constants from 'expo-constants'
import { nativeApplicationVersion } from 'expo-application'

const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const downloadedStore = useStore('downloadedStore')
  const downloadingStore = useStore('downloadingStore')
  const sqliteStore = useStore('sqliteStore')
  const navigation = useNavigation<any>()
  const { t, i18n } = useTranslationSafe()

  const [scriptText, setScriptText] = useState('')
  const [showDialog, setShowDialog] = useState(false)
  const [languageDialogVisible, setLanguageDialogVisible] = useState(false)
  const [languagePreference, setLanguagePreference] = useState('system')
  const keyboardAppearance = themeStore.dark ? 'dark' : 'light'
  const languageOptions = [
    { value: 'system', label: t('LANGUAGE_SYSTEM')! },
    ...LANGUAGE_OPTIONS,
  ]
  const buildEnv = getBuildEnv()
  // Read the running update's metadata, independently of the native app version.
  const otaVersion = Constants.expoConfig?.extra?.jsBundleVersion
  const displayVersion = otaVersion || nativeApplicationVersion || ''

  useEffect(() => {
    let mounted = true
    ;(async () => {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.languagePreference)
      if (mounted) {
        setLanguagePreference(stored || 'system')
      }
    })().catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  function handleKeepAwake(ifAwake: boolean) {
    settingStore.setKeepAwake(ifAwake)
    if (ifAwake) {
      activateKeepAwakeAsync().then(() => {
        Toast.show(t('KEEP_AWAKE_ON'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      })
      return
    }
    deactivateKeepAwake().then(() => {
      Toast.show(t('KEEP_AWAKE_OFF'), {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
    })
  }

  function handleClearAllData() {
    Alert.alert(t('CLEAR_ALL_DATA')!, t('CLEAR_ALL_CONFIRM')!, [
      { text: t('CANCEL')!, style: 'cancel' },
      {
        text: t('YES')!,
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS))
          settingStore.reset()
          themeStore.reset()
          downloadedStore.setDownloadeds([])
          downloadingStore.setDownloadings([])
          sqliteStore.exec('DELETE FROM videos', () => { })
          await FileSystem.deleteAsync(downloadsFolder, { idempotent: true })
          await ensureDownloadsFolder()
        },
      },
    ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
  }

  async function applyLanguagePreference(value: string) {
    setLanguagePreference(value)
    if (value === 'system') {
      await AsyncStorage.removeItem(STORAGE_KEYS.languagePreference)
    } else {
      await AsyncStorage.setItem(STORAGE_KEYS.languagePreference, value)
    }
    const nextLanguage = value === 'system' ? getResolvedSystemLanguage() : value
    await i18n.changeLanguage(nextLanguage)
    setLanguageDialogVisible(false)
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('SETTINGS')!} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <ItemSwitch title={t('DESKTOP_MODE')} value={settingStore.pcMode} setValue={(e) => {
          settingStore.setPcMode(e)
        }}
          describe={t('DESKTOP_MODE_DESCRIPTION')}
        />

        <ItemSwitch title={t('AWAKE_TITLE')} value={settingStore.keepAwake} setValue={(e) => handleKeepAwake(e)}
          describe={t('AWAKE_DESCRIPTION')}
        />

        {/* <ItemSwitch title='Inject JavaScript' value={settingStore.ifInject} setValue={(e)=>{
          if (settingStore.ifInject) {
            settingStore.setIfInject(false)
            return
          }
          setShowDialog(true)
        }}
          describe='Inject JavaScript to webpage'
        /> */}

        <ItemSwitch title={t('DARK_TITLE')} value={themeStore.dark} setValue={(e) => { themeStore.setDark(e) }}
          describe={t('DARK_DESCRIPTION')}
        />

        <ItemSwitch title={t('WEB_DARK_MODE')} value={settingStore.webDarkMode} setValue={(e) => {
          settingStore.setWebDarkMode(e)
        }}
          describe={t('WEB_DARK_MODE_DESCRIPTION')}
        />

        <Pressable
          onPress={() => setLanguageDialogVisible(true)}
          style={{ ...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant }}
        >
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 17, fontWeight: 'bold' }}>{t('LANGUAGE')!}</Text>
            <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>
              {languagePreference === 'system'
                ? t('LANGUAGE_SYSTEM')!
                : languageOptions.find((option) => option.value === languagePreference)?.label ||
                  'English'}
            </Text>
          </View>
          <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>{'>'}</Text>
        </Pressable>

        {buildEnv === 'dev' && (
          <Pressable
            onPress={() => navigation.navigate('dev')}
            style={{ ...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 17, fontWeight: 'bold' }}>Dev</Text>
              <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>
                Developer tools
              </Text>
            </View>
            <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>{'>'}</Text>
          </Pressable>
        )}

        <View style={{ ...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant }}>
          <Text style={{ fontSize: 17, fontWeight: 'bold', flex: 1 }}>{t('APP_VERSION')!}</Text>
          <Text selectable style={{ color: themeStore.theme.colors.onSurfaceVariant }}>
            {displayVersion}
          </Text>
        </View>

        <View style={styles.actions}>
          <Button mode="outlined" onPress={handleClearAllData}>
            {t('CLEAR_ALL_DATA')!}
          </Button>
        </View>

      </ScrollView>

      <Portal>
        <Dialog visible={languageDialogVisible} onDismiss={() => setLanguageDialogVisible(false)}>
          <Dialog.Title>{t('LANGUAGE')!}</Dialog.Title>
          <Dialog.Content>
            <ScrollView style={{ maxHeight: 360 }}>
              <RadioButton.Group
                onValueChange={(value) => applyLanguagePreference(value)}
                value={languagePreference}
              >
                {languageOptions.map((option) => (
                  <RadioButton.Item key={option.value} label={option.label} value={option.value} />
                ))}
              </RadioButton.Group>
            </ScrollView>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setLanguageDialogVisible(false)}>{t('CLOSE')!}</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={showDialog} onDismiss={() => setShowDialog(false)}>
          <Dialog.Title>JavaScript Code</Dialog.Title>
          <Dialog.Content>
            <TextInput
              value={scriptText}
              onChangeText={text => setScriptText(text)}
              multiline
              mode='outlined'
              placeholder="input js code WITHOUT <script> tag, for example: alert('hello')"
              dense
              scrollEnabled
              autoCapitalize="none"
              autoCorrect={false}
              keyboardAppearance={keyboardAppearance}
              inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
              clearButtonMode="while-editing"
              style={{ maxHeight: 512, minHeight: 128 }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowDialog(false)}>Cancel</Button>
            <Button onPress={() => {
              setShowDialog(false)
              if (scriptText) {
                settingStore.setIfInject(true)
                settingStore.setInjectScriptText(scriptText)
              }
            }}>Submit</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

    </View>
  )
})
export default Setting

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'zh', label: 'Chinese (Simplified)' },
  { value: 'ja', label: 'Japanese' },
  { value: 'ko', label: 'Korean' },
]

const styles = StyleSheet.create({
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10
  },
  actions: {
    marginTop: 16,
    gap: 12,
    marginHorizontal: 16,
  },
  scrollContent: {
    paddingBottom: 24,
  },
})

const ItemSwitch = observer((props: {
  value: boolean,
  setValue: (e: boolean) => void,
  title: string,
  describe: string
}) => {
  const themeStore = useStore('themeStore')
  return (
    <View style={{ ...styles.listItem, borderColor: themeStore.theme.colors.onSurfaceVariant }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontSize: 17, fontWeight: 'bold' }}>{props.title}</Text>
        <Text style={{ color: themeStore.theme.colors.onSurfaceVariant }}>{props.describe}</Text>
      </View>
      <Switch
        style={{ marginRight: 12 }}
        onValueChange={(e) => props.setValue(e)}
        value={props.value}
      />
    </View>
  )
})
