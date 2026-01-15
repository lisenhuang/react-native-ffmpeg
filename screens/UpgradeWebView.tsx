import { useNavigation, useRoute } from '@react-navigation/native'
import { View } from 'react-native'
import { Appbar, Text } from 'react-native-paper'
import { WebView } from 'react-native-webview'
import { API_BASE_URL } from '../utils/constants'
import { useStore } from '../stores/hooks'
import { useEffect } from 'react'

type RouteParams = {
  email?: string
}

const UpgradeWebView = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const authStore = useStore('authStore')

  const params = route.params as RouteParams | undefined
  const email = params?.email || authStore.user?.email || ''
  const targetUrl = API_BASE_URL
    ? `${API_BASE_URL}/buy?email=${encodeURIComponent(email)}`
    : ''

  useEffect(() => {
    return () => {
      authStore
        .refreshMe()
        .then((data) => {
          if (data) {
            console.log('refreshMe after upgrade', data)
          }
        })
        .catch(() => {})
    }
  }, [authStore])

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Upgrade" />
      </Appbar.Header>
      {targetUrl ? (
        <WebView source={{ uri: targetUrl }} />
      ) : (
        <View style={{ padding: 24 }}>
          <Text>Missing API_BASE_URL configuration.</Text>
        </View>
      )}
    </View>
  )
}

export default UpgradeWebView
