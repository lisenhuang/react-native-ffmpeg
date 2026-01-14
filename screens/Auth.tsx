import { View, StyleSheet } from 'react-native'
import { Appbar, Button, Text, TextInput } from 'react-native-paper'
import { useNavigation, useRoute } from '@react-navigation/native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import { useState } from 'react'
import "../i18n.config"
import { t } from 'i18next'

const AuthScreen = observer(() => {
  const authStore = useStore('authStore')
  const navigation = useNavigation<any>()
  const route = useRoute()
  const mode = route.name === 'register' ? 'register' : 'login'

  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)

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

  async function handleSubmit() {
    setAuthError(null)
    try {
      if (mode === 'register') {
        await authStore.register(authEmail.trim(), authPassword)
      } else {
        await authStore.login(authEmail.trim(), authPassword)
      }
      navigation.goBack()
    } catch (error) {
      setAuthError(formatAuthError(error))
    }
  }

  const title = mode === 'register' ? t('REGISTER')! : t('LOGIN')!
  const linkText = mode === 'register' ? t('HAVE_ACCOUNT_LOGIN')! : t('NO_ACCOUNT_REGISTER')!
  const linkTarget = mode === 'register' ? 'login' : 'register'

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={title} />
      </Appbar.Header>

      <View style={styles.content}>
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
          style={{ marginBottom: 16 }}
        />
        {authError && (
          <Text style={{ marginBottom: 12, color: '#b00020' }}>
            {authError}
          </Text>
        )}
        <Button mode="contained" loading={authStore.loading} onPress={handleSubmit}>
          {title}
        </Button>
        <Button mode="text" onPress={() => navigation.replace(linkTarget)}>
          {linkText}
        </Button>
      </View>
    </View>
  )
})

export default AuthScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: 16,
    gap: 4,
    justifyContent: 'center',
  },
})
