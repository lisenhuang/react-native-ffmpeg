import { useNavigation, useRoute } from '@react-navigation/native'
import { View } from 'react-native'
import { Appbar, Text } from 'react-native-paper'
import { API_BASE_URL } from '../utils/constants'
import { useStore } from '../stores/hooks'
import { useEffect, useState } from 'react'
import { openInAppBrowser } from '../utils/inAppBrowser'

type RouteParams = {
  email?: string
}

const UpgradeWebView = () => {
  const navigation = useNavigation()
  const route = useRoute()
  const authStore = useStore('authStore')
  const [opening, setOpening] = useState(false)

  const params = route.params as RouteParams | undefined
  const email = params?.email || authStore.user?.email || ''
  const targetUrl = API_BASE_URL
    ? `${API_BASE_URL}/buy?email=${encodeURIComponent(email)}`
    : ''

  useEffect(() => {
    let mounted = true

    if (!targetUrl || opening) return

    setOpening(true)
    openInAppBrowser(targetUrl, {
      onClose: async () => {
        const data = await authStore.refreshMe().catch(() => null)
        if (data) {
          console.log('refreshMe after upgrade', data)
        }
      },
    })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          navigation.goBack()
        }
      })

    return () => {
      mounted = false
    }
  }, [authStore, navigation, opening, targetUrl])

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Upgrade" />
      </Appbar.Header>
      <View style={{ padding: 24 }}>
        <Text>
          {targetUrl ? 'Opening secure checkout...' : 'Missing API_BASE_URL configuration.'}
        </Text>
      </View>
    </View>
  )
}

export default UpgradeWebView
