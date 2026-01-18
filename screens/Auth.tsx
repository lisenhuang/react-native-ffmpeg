import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { Appbar, Button, Text, TextInput } from 'react-native-paper'
import { useNavigation, useRoute } from '@react-navigation/native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { useEffect, useState } from 'react'
import "../i18n.config"
import { useTranslation } from 'react-i18next'
import { fetchJson } from '../utils/api'
import { KEYBOARD_ACCESSORY_ID } from '../components/KeyboardAccessory'
import { openUpgradeCheckout } from '../utils/upgradeFlow'

const AuthScreen = observer(() => {
  const authStore = useStore('authStore')
  const configStore = useStore('configStore')
  const themeStore = useStore('themeStore')
  const navigation = useNavigation<any>()
  const { t } = useTranslation()
  const route = useRoute()
  const mode = route.name === 'register' ? 'register' : route.name === 'reset-password' ? 'reset' : 'login'
  const routeParams = route.params as
    | { upgradeAfterAuth?: boolean; prefillEmail?: string; prefillPassword?: string }
    | undefined
  const upgradeAfterAuth = Boolean(routeParams?.upgradeAfterAuth)
  const prefillEmail = routeParams?.prefillEmail
  const prefillPassword = routeParams?.prefillPassword
  const keyboardAppearance = themeStore.dark ? 'dark' : 'light'

  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authInfo, setAuthInfo] = useState<string | null>(null)
  const [otp, setOtp] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    if (prefillEmail !== undefined) {
      setAuthEmail(prefillEmail)
    }
    if (prefillPassword !== undefined) {
      setAuthPassword(prefillPassword)
    }
  }, [mode, prefillEmail, prefillPassword])

  function formatAuthError(error: any, fallback: string) {
    const data = error?.data
    if (data?.fieldErrors) {
      const messages = Object.values<string[]>(data.fieldErrors)
        .flat()
        .filter(Boolean)
      if (messages.length) return messages.join('\n')
    }
    return data?.error || error?.message || fallback
  }

  async function handleSubmit() {
    setAuthError(null)
    setAuthInfo(null)
    try {
      if (mode === 'register') {
        await authStore.register(authEmail.trim(), authPassword)
      } else {
        await authStore.login(authEmail.trim(), authPassword)
      }
      const shouldAutoUpgrade = mode === 'register' || upgradeAfterAuth
      if (shouldAutoUpgrade && !authStore.isMember) {
        const email = authEmail.trim()
        navigation.goBack()
        setTimeout(() => {
          openUpgradeCheckout(email, {
            onClose: () => authStore.refreshMe().catch(() => {}),
          }).catch(() => {})
        }, 250)
        return
      }
      navigation.goBack()
    } catch (error) {
      setAuthError(formatAuthError(error, t('LOGIN_FAILED')!))
    }
  }

  async function handleSendOtp() {
    setAuthError(null)
    setAuthInfo(null)
    setSendingOtp(true)
    try {
      await fetchJson('/api/auth/send-otp', {
        method: 'POST',
        body: { email: authEmail.trim() },
      })
      setAuthInfo(t('OTP_SENT')!)
    } catch (error) {
      setAuthError(formatAuthError(error, t('SEND_OTP_FAILED')!))
    } finally {
      setSendingOtp(false)
    }
  }

  async function handleResetPassword() {
    setAuthError(null)
    setAuthInfo(null)
    setResetting(true)
    try {
      await fetchJson('/api/auth/reset-password', {
        method: 'POST',
        body: { email: authEmail.trim(), password: authPassword, otp },
      })
      setAuthInfo(t('RESET_PASSWORD_SUCCESS')!)
      setOtp('')
      setAuthPassword('')
      navigation.replace('login')
    } catch (error) {
      setAuthError(formatAuthError(error, t('RESET_PASSWORD_FAILED')!))
    } finally {
      setResetting(false)
    }
  }

  const title =
    mode === 'register' ? t('REGISTER')! : mode === 'reset' ? t('RESET_PASSWORD')! : t('LOGIN')!
  const linkText =
    mode === 'register'
      ? t('HAVE_ACCOUNT_LOGIN')!
      : mode === 'reset'
        ? t('BACK_TO_LOGIN')!
        : t('NO_ACCOUNT_REGISTER')!
  const linkTarget = mode === 'register' ? 'login' : mode === 'reset' ? 'login' : 'register'
  const linkParams = {
    ...(upgradeAfterAuth ? { upgradeAfterAuth: true } : {}),
    ...(authEmail.trim() ? { prefillEmail: authEmail.trim() } : {}),
    ...(authPassword ? { prefillPassword: authPassword } : {}),
  }

  return (
    <View style={[styles.container, { backgroundColor: themeStore.theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={title} />
      </Appbar.Header>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput
            value={authEmail}
            onChangeText={text => setAuthEmail(text)}
            mode='outlined'
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            keyboardAppearance={keyboardAppearance}
            inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
            style={{ marginBottom: 12 }}
          />
          {mode === 'reset' ? (
            <>
              <View style={styles.otpRow}>
                <TextInput
                  value={otp}
                  onChangeText={text => setOtp(text)}
                  mode='outlined'
                  placeholder={t('OTP')!}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardAppearance={keyboardAppearance}
                  inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
                  style={styles.otpInput}
                />
                <Button
                  mode="outlined"
                  loading={sendingOtp}
                  disabled={sendingOtp}
                  onPress={handleSendOtp}
                >
                  {t('SEND_OTP')!}
                </Button>
              </View>
              <TextInput
                value={authPassword}
                onChangeText={text => setAuthPassword(text)}
                mode='outlined'
                placeholder="new password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardAppearance={keyboardAppearance}
                inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
                right={
                  <TextInput.Icon
                    icon={showPassword ? 'eye-off' : 'eye'}
                    onPress={() => setShowPassword((value) => !value)}
                  />
                }
                style={{ marginBottom: 16 }}
              />
            </>
          ) : (
            <TextInput
              value={authPassword}
              onChangeText={text => setAuthPassword(text)}
              mode='outlined'
              placeholder="password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardAppearance={keyboardAppearance}
              inputAccessoryViewID={KEYBOARD_ACCESSORY_ID}
              right={
                <TextInput.Icon
                  icon={showPassword ? 'eye-off' : 'eye'}
                  onPress={() => setShowPassword((value) => !value)}
                />
              }
              style={{ marginBottom: 16 }}
            />
          )}
          {authError && (
            <Text style={{ marginBottom: 12, color: themeStore.theme.colors.error }}>
              {authError}
            </Text>
          )}
          {authInfo && (
            <Text style={{ marginBottom: 12 }}>
              {authInfo}
            </Text>
          )}
          {mode === 'reset' ? (
            <>
              <Button
                mode="contained"
                loading={resetting}
                disabled={resetting}
                onPress={handleResetPassword}
              >
                {t('RESET_PASSWORD')!}
              </Button>
              {configStore.contactEmail && (
                <Text style={{ marginTop: 12, color: themeStore.theme.colors.onSurfaceVariant }}>
                  {t('SUPPORT_EMAIL')!}: {configStore.contactEmail}
                </Text>
              )}
            </>
          ) : (
            <>
              <Button
                mode="contained"
                loading={authStore.loading}
                disabled={authStore.loading}
                onPress={handleSubmit}
              >
                {title}
              </Button>
              {mode === 'login' && (
              <Button
                mode="text"
                disabled={authStore.loading}
                onPress={() =>
                  navigation.navigate('reset-password', {
                    ...(authEmail.trim() ? { prefillEmail: authEmail.trim() } : {}),
                  })
                }
              >
                {t('FORGOT_PASSWORD')!}
              </Button>
              )}
            </>
          )}
          <Button mode="text" disabled={authStore.loading} onPress={() => navigation.replace(linkTarget, linkParams)}>
            {linkText}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
})

export default AuthScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 16,
    gap: 4,
    justifyContent: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  otpInput: {
    flex: 1,
  },
})
