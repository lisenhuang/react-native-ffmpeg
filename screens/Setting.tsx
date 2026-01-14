import { View, StyleSheet, Alert } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import Toast from 'react-native-root-toast'
import { Appbar, Switch, Dialog, Button, Text, TextInput, Portal } from 'react-native-paper'
import { useState } from 'react'
import "../i18n.config"
import { t } from 'i18next'
import { useNavigation } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as FileSystem from 'expo-file-system'
import { downloadsFolder, ensureDownloadsFolder } from '../utils/downloadsFolder'
import { STORAGE_KEYS } from '../utils/storage'

const Setting = observer(() => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const configStore = useStore('configStore')
  const authStore = useStore('authStore')
  const downloadedStore = useStore('downloadedStore')
  const downloadingStore = useStore('downloadingStore')
  const sqliteStore = useStore('sqliteStore')
  const navigation = useNavigation<any>()

  const [scriptText, setScriptText] = useState('')
  const [showDialog, setShowDialog] = useState(false)
  const [showAuthDialog, setShowAuthDialog] = useState(false)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)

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

  function formatAuthError(error: any) {
    const data = error?.data
    if (data?.fieldErrors) {
      const messages = Object.values<string[]>(data.fieldErrors)
        .flat()
        .filter(Boolean)
      if (messages.length) return messages.join('\n')
    }
    return data?.error || error?.message || t('LOGIN_FAILED')
  }

  async function handleLogin() {
    setAuthError(null)
    try {
      await authStore.login(authEmail.trim(), authPassword)
      setShowAuthDialog(false)
      setAuthPassword('')
    } catch (error) {
      setAuthError(formatAuthError(error))
    }
  }

  async function handleRegister() {
    setAuthError(null)
    try {
      await authStore.register(authEmail.trim(), authPassword)
      setShowAuthDialog(false)
      setAuthPassword('')
    } catch (error) {
      setAuthError(formatAuthError(error))
    }
  }

  function openUpgrade() {
    navigation.navigate('upgrade-webview', { email: authStore.user?.email || '' })
  }

  function handleClearAllData() {
    Alert.alert(t('CLEAR_ALL_DATA')!, t('CLEAR_ALL_CONFIRM')!, [
      { text: t('CANCEL')!, style: 'cancel' },
      {
        text: t('YES')!,
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS))
          await authStore.logout()
          configStore.setDefaults()
          settingStore.reset()
          themeStore.reset()
          downloadedStore.setDownloadeds([])
          downloadingStore.setDownloadings([])
          sqliteStore.exec('DELETE FROM videos', () => {})
          await FileSystem.deleteAsync(downloadsFolder, { idempotent: true })
          await ensureDownloadsFolder()
        },
      },
    ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('SETTINGS')!} />
      </Appbar.Header>

      {!configStore.allowGuestAccess && (
        <View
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
                {authStore.isMember ? t('MEMBERSHIP_ACTIVE')! : t('MEMBERSHIP_FREE')!}
              </Text>
            </>
          )}
          {!authStore.isLoggedIn && (
            <Button mode="contained" onPress={() => setShowAuthDialog(true)}>
              {t('LOGIN')!}
            </Button>
          )}
          {authStore.isLoggedIn && !authStore.isMember && (
            <Button mode="contained" onPress={openUpgrade}>
              {t('UPGRADE')!}
            </Button>
          )}
        </View>
      )}

      <ItemSwitch title={t('DESKTOP_MODE')} value={settingStore.pcMode} setValue={(e) => {
        settingStore.setPcMode(e)
      }}
        describe={t('DESKTOP_MODE_DESCRIPTION')}
      />

      <ItemSwitch title={t('PREVENT_AD_TITLE')} value={settingStore.removeOnClick} setValue={(e) => settingStore.setRemoveOnClick(e)}
        describe={t('PREVENT_AD_DESCRIPTION')}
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

      <View style={styles.actions}>
        {authStore.isLoggedIn && (
          <Button mode="outlined" onPress={() => authStore.logout()}>
            {t('LOGOUT')!}
          </Button>
        )}
        <Button mode="outlined" onPress={handleClearAllData}>
          {t('CLEAR_ALL_DATA')!}
        </Button>
      </View>

      <Portal>
        <Dialog visible={showAuthDialog} onDismiss={() => setShowAuthDialog(false)}>
          <Dialog.Title>{t('LOGIN')!}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              value={authEmail}
              onChangeText={text => setAuthEmail(text)}
              mode='outlined'
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={{ marginBottom: 12 }}
            />
            <TextInput
              value={authPassword}
              onChangeText={text => setAuthPassword(text)}
              mode='outlined'
              placeholder="password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            {authError && (
              <Text style={{ marginTop: 10, color: themeStore.theme.colors.error }}>
                {authError}
              </Text>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowAuthDialog(false)}>{t('CANCEL')!}</Button>
            <Button onPress={handleRegister}>{t('REGISTER')!}</Button>
            <Button loading={authStore.loading} onPress={handleLogin}>
              {t('LOGIN')!}
            </Button>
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
        style={{ marginRight: 6 }}
        onValueChange={(e) => props.setValue(e)}
        value={props.value}
      />
    </View>
  )
})
