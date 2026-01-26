import { View, StyleSheet, Alert, Linking } from 'react-native'
import { observer } from 'mobx-react-lite'
import { Appbar, Button, Divider, List, Surface, useTheme } from 'react-native-paper'
import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { useStore } from '../stores/hooks'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import { fetchJson } from '../utils/api'
import * as WebBrowser from 'expo-web-browser'
import { SafeAreaView } from 'react-native-safe-area-context'
import { openRedeemPage, openUpgradeCheckout } from '../utils/upgradeFlow'

const AccountScreen = observer(() => {
  const authStore = useStore('authStore')
  const themeStore = useStore('themeStore')
  const theme = useTheme()
  const navigation = useNavigation<any>()
  const { t } = useTranslationSafe()
  const [managingSubscription, setManagingSubscription] = useState(false)

  function formatMembershipExpiry(value?: string | null) {
    if (!value) return t('MEMBERSHIP_NO_EXPIRY')!
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return t('MEMBERSHIP_NO_EXPIRY')!
    return date.toLocaleDateString()
  }

  function formatTimestamp(value?: string | null) {
    if (!value) return '-'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '-'
    return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`
  }

  function formatProvider(value?: string | null) {
    if (!value) return '-'
    if (value === 'stripe') return 'Stripe'
    if (value === 'promo') return 'Promo'
    if (value === 'system') return 'System'
    return value
  }

  function confirmLogout() {
    Alert.alert(
      t('LOGOUT')!,
      t('CONFIRM_LOGOUT')!,
      [
        { text: t('CANCEL')!, style: 'cancel' },
        {
          text: t('YES')!,
          style: 'destructive',
          onPress: async () => {
            await authStore.logout()
            navigation.goBack()
          },
        },
      ],
      { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
    )
  }

  async function openManageSubscription() {
    if (!authStore.token) return
    if (managingSubscription) return
    setManagingSubscription(true)
    try {
      const data = await fetchJson<{ url: string }>('/api/billing/portal', {
        method: 'POST',
        token: authStore.token,
      })
      console.log('manageSubscription url', data?.url)
      const canOpenInApp = typeof WebBrowser.openBrowserAsync === 'function'
      console.log('manageSubscription openBrowserAsync', canOpenInApp)
      if (canOpenInApp) {
        try {
          await WebBrowser.openBrowserAsync(data.url, {
            enableBarCollapsing: true,
            showTitle: true,
            presentationStyle: 'pageSheet',
          })
        } catch (browserError) {
          console.log('manageSubscription browser error', browserError)
          await Linking.openURL(data.url)
        }
      } else {
        await Linking.openURL(data.url)
      }
      await authStore.refreshMe().catch(() => { })
    } catch (error: any) {
      console.log('manageSubscription error', error)
      Alert.alert(
        t('MANAGE_SUBSCRIPTION_FAILED')!,
        error?.message || t('MANAGE_SUBSCRIPTION_FAILED')!,
        [{ text: t('CLOSE')!, style: 'cancel' }],
        { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
      )
    } finally {
      setManagingSubscription(false)
    }
  }

  const lifetimeLabel = authStore.membership?.planName || 'Lifetime'
  const membershipLabel = authStore.isMember
    ? authStore.membership?.isLifetime
      ? `${t('MEMBERSHIP_ACTIVE')!} (${lifetimeLabel})`
      : `${t('MEMBERSHIP_ACTIVE')!} (${formatMembershipExpiry(authStore.membership?.currentPeriodEnd)})`
    : t('MEMBERSHIP_FREE')!
  const canManageSubscription =
    authStore.isMember && authStore.membership?.provider === 'stripe' && !authStore.membership?.isLifetime
  const userEmail = authStore.user?.email || ''

  const membershipAction = () => {
    if (authStore.isMember) {
      if (!canManageSubscription) return null
      return (
        <View style={styles.actionRow}>
          <Button
            mode="text"
            onPress={openManageSubscription}
            loading={managingSubscription}
            disabled={managingSubscription}
            compact
          >
            {t('MANAGE_SUBSCRIPTION')!}
          </Button>
        </View>
      )
    }

    return (
      <View style={styles.actionRow}>
        <Button
          mode="contained"
          onPress={() => {
            const email = authStore.user?.email || ''
            openUpgradeCheckout(email, {
              onClose: () => authStore.refreshMe().catch(() => { }),
            }).catch(() => { })
          }}
          compact
        >
          {t('UPGRADE')!}
        </Button>
      </View>
    )
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]} edges={['bottom']}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={t('ACCOUNT')!} />
      </Appbar.Header>

      <View style={styles.content}>
        <Surface
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant ?? theme.colors.outline,
            },
          ]}
          elevation={1}
        >
          <List.Item
            title={t('EMAIL')!}
            description={authStore.user?.email || '-'}
          />
          <Divider />
          <List.Item
            title={t('MEMBERSHIP_STATUS')!}
            description={membershipLabel}
            right={membershipAction}
          />
          {!authStore.isMember && (
            <>
              <Divider />
              <List.Item
                title={t('REDEEM_PROMO')!}
                onPress={() => {
                  if (!userEmail) return
                  openRedeemPage(userEmail, {
                    onClose: () => authStore.refreshMe().catch(() => { }),
                  }).catch(() => { })
                }}
                right={() => <List.Icon icon="chevron-right" />}
              />
            </>
          )}
          {/* hide these functionalities
          <Divider />
          <List.Item
            title={t('PLAN_NAME')!}
            description={authStore.membership?.planName || '-'}
          />
          <Divider />
          <List.Item
            title={t('PROVIDER_SOURCE')!}
            description={formatProvider(authStore.membership?.provider)}
          />
          <Divider />
          <List.Item
            title={t('SUBSCRIPTION_STATUS_REASON')!}
            description={authStore.membership?.statusReason || authStore.membership?.status || '-'}
          />
          <Divider />
          <List.Item
            title={t('LAST_REFRESH_TIME')!}
            description={formatTimestamp(authStore.membership?.lastRefreshedAt)}
          />
          */}
        </Surface>

        <View style={styles.actions}>
          <Button mode="outlined" onPress={confirmLogout}>
            {t('LOGOUT')!}
          </Button>
        </View>
      </View>
    </SafeAreaView>
  )
})

export default AccountScreen

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    flex: 1,
    justifyContent: 'space-between',
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  actions: {
    gap: 12,
    paddingBottom: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
})
