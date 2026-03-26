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
import { openUpgradeCheckout } from '../utils/upgradeFlow'
import { getResolvedSystemLanguage } from '../i18n.config'
import { getBuildEnv } from '../utils/build-env'

const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const configStore = useStore('configStore')
  const authStore = useStore('authStore')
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
  const lifetimeLabel = authStore.membership?.planName || 'Lifetime'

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

  function openUpgrade() {
    const email = authStore.user?.email || ''
    openUpgradeCheckout(email, {
      onClose: () => authStore.refreshMe().catch(() => {}),
    }).catch((error: any) => {
      Alert.alert(
        t('UPGRADE_REQUIRED_TITLE')!,
        error?.message || t('UPGRADE_REQUIRED_BODY')!,
        [{ text: t('CLOSE')!, style: 'cancel' }],
        { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
      )
    })
  }

  function handleClearAllData() {
    Alert.alert(t('CLEAR_ALL_DATA')!, t('CLEAR_ALL_CONFIRM')!, [
      { text: t('CANCEL')!, style: 'cancel' },
      {
        text: t('YES')!,
        style: 'destructive',
        onPress: async () => {
          const preservedAllowGuestAccess = configStore.allowGuestAccess
          const keysToRemove = Object.values(STORAGE_KEYS).filter(
            (key) => key !== STORAGE_KEYS.deviceUuid
          )
          await AsyncStorage.multiRemove(keysToRemove)
          await authStore.logout()
          configStore.setDefaults()
          configStore.setAllowGuestAccess(preservedAllowGuestAccess)
          await AsyncStorage.setItem(
            STORAGE_KEYS.bootstrapConfig,
            JSON.stringify({ allowGuestAccess: preservedAllowGuestAccess })
          )
          settingStore.reset()
          themeStore.reset()
          downloadedStore.setDownloadeds([])
          downloadingStore.setDownloadings([])
          sqliteStore.exec('DELETE FROM videos', () => { })
          await FileSystem.deleteAsync(downloadsFolder, { idempotent: true })
          await ensureDownloadsFolder()
          await configStore.bootstrap().catch(() => {})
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

  function formatMembershipExpiry(value?: string | null) {
    if (!value) return t('MEMBERSHIP_NO_EXPIRY')!
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return t('MEMBERSHIP_NO_EXPIRY')!
    return date.toLocaleDateString()
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('SETTINGS')!} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {(!configStore.allowGuestAccess || authStore.isLoggedIn) && (
          <Pressable
            onPress={() => {
              if (authStore.isLoggedIn) {
                navigation.navigate('account')
              }
            }}
            disabled={!authStore.isLoggedIn}
            style={{
              ...styles.listItem,
              borderColor: themeStore.theme.colors.onSurfaceVariant,
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 17, fontWeight: 'bold' }}>{t('ACCOUNT')!}</Text>
            {authStore.isLoggedIn && authStore.user && (
              <>
                <Text>{`${t('EMAIL')!}: ${authStore.user.email}`}</Text>
                <Text>
                  {t('MEMBERSHIP_STATUS')!}:{' '}
                  {authStore.isMember
                    ? authStore.membership?.isLifetime
                      ? `${t('MEMBERSHIP_ACTIVE')!} (${lifetimeLabel})`
                      : `${t('MEMBERSHIP_ACTIVE')!} (${formatMembershipExpiry(authStore.membership?.currentPeriodEnd)})`
                    : t('MEMBERSHIP_FREE')!}
                </Text>
              </>
            )}
            {!authStore.isLoggedIn && (
              <Button mode="contained" onPress={() => navigation.navigate('login')}>
                {t('LOGIN')!}
              </Button>
            )}
            {authStore.isLoggedIn && !authStore.isMember && (
              <Button
                mode="contained"
                onPress={() => {
                  if (!authStore.isLoggedIn) {
                    navigation.navigate('login', { upgradeAfterAuth: true })
                    return
                  }
                  openUpgrade()
                }}
              >
                {t('UPGRADE')!}
              </Button>
            )}
          </Pressable>
        )}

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
  { value: 'zh-Hant', label: 'Chinese (Traditional)' },
  { value: 'ar', label: 'Arabic' },
  { value: 'es', label: 'Spanish' },
  { value: 'hi', label: 'Hindi' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'id', label: 'Indonesian' },
  { value: 'de', label: 'German' },
  { value: 'ja', label: 'Japanese' },
  { value: 'ru', label: 'Russian' },
  { value: 'it', label: 'Italian' },
  { value: 'vi', label: 'Vietnamese' },
  { value: 'ko', label: 'Korean' },
  { value: 'th', label: 'Thai' },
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
