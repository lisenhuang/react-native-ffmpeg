import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { NavigationContainer } from '@react-navigation/native'
import { observer } from 'mobx-react-lite'
import Webpage from './screens/Webpage'
import Download from './screens/Download'
import VideoPlayer from './screens/VideoPlayer'
import SqliteTest from './screens/SQLiteTest'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useStore } from './stores/hooks'
import * as SQLite from 'expo-sqlite'
import { Downloaded } from './stores/DownloadedStore'
import { RootSiblingParent } from 'react-native-root-siblings'
import { AppState, StatusBar } from 'react-native'
import { LogBox } from 'react-native'
import Setting from './screens/Setting'
import Dev from './screens/Dev'
import { Provider as PaperProvider, BottomNavigation } from 'react-native-paper'
import { ensureDownloadsFolder } from './utils/downloadsFolder'
import { resolveDownloadUri } from './utils/resolveDownloadUri'
import * as FileSystem from 'expo-file-system'
import i18n, { getResolvedSystemLanguage } from "./i18n.config"
import { I18nextProvider } from "react-i18next"
import { useTranslationSafe } from './hooks/useTranslationSafe'
import KeyboardAccessory from './components/KeyboardAccessory'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { STORAGE_KEYS } from './utils/storage'
import * as Updates from 'expo-updates'

// Avoid hiding real crashes (blank screen). Only silence specific noisy warnings.
LogBox.ignoreLogs([
  // Add targeted patterns here when needed (avoid ignoreAllLogs).
])

  // Minimal global error hook to surface device-only blank screens.
  ; (function installGlobalErrorHandlerOnce() {
    const g = globalThis as any
    if (g.__globalErrorHandlerInstalled) return
    g.__globalErrorHandlerInstalled = true

    const ErrorUtils = g.ErrorUtils
    const defaultHandler = ErrorUtils?.getGlobalHandler?.()
    if (ErrorUtils?.setGlobalHandler && typeof defaultHandler === 'function') {
      ErrorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
        // eslint-disable-next-line no-console
        console.error('GlobalError', { isFatal, error })
        defaultHandler(error as any, isFatal)
      })
    }
  })()

const Tab = createBottomTabNavigator()
const Stack = createNativeStackNavigator()
const App = observer(() => {
  const sqliteStore = useStore('sqliteStore')
  const downloadedStore = useStore('downloadedStore')
  const themeStore = useStore('themeStore')
  const otaInFlight = useRef(false)

  const checkForOtaUpdates = useCallback(async () => {
    if (otaInFlight.current) return
    if (!Updates.isEnabled) return
    otaInFlight.current = true
    try {
      const update = await Updates.checkForUpdateAsync()
      if (update.isAvailable) {
        // Stage updates silently. Expo applies them on the next cold launch;
        // never interrupt playback or restart an active session.
        await Updates.fetchUpdateAsync()
      }
    } catch (error) {
      console.warn('ota update error', error)
    } finally {
      otaInFlight.current = false
    }
  }, [])

  useEffect(() => {
    ensureDownloadsFolder().catch((e) => console.error('ensureDownloadsFolder error', e))
  }, [])

  useEffect(() => {
    checkForOtaUpdates().catch(() => { })
  }, [checkForOtaUpdates])

  const applyLanguagePreference = useCallback(async () => {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.languagePreference)
    const targetLanguage =
      !stored || stored === 'system' ? getResolvedSystemLanguage() : stored
    if (targetLanguage && i18n.language !== targetLanguage) {
      await i18n.changeLanguage(targetLanguage)
    }
  }, [])

  useEffect(() => {
    let mounted = true
    applyLanguagePreference()
      .catch((error) => {
        if (mounted) {
          console.warn('applyLanguagePreference error', error)
        }
      })

    return () => {
      mounted = false
    }
  }, [applyLanguagePreference])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        applyLanguagePreference().catch((error) => {
          console.warn('applyLanguagePreference error', error)
        })
        checkForOtaUpdates().catch(() => { })
      }
    })

    return () => {
      subscription.remove()
    }
  }, [checkForOtaUpdates, applyLanguagePreference])

  useEffect(() => {
    if (!sqliteStore.db) {
      SQLite.openDatabaseAsync('db4.db')
        .then((db) => {
          sqliteStore.setDb(db)
        })
        .catch((error) => {
          console.error('openDatabaseAsync error', error)
        })
      return
    }
    const db = sqliteStore.db
      ; (async () => {
        // Ensure table exists (new installs) with expected columns.
        await db.runAsync(`CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        videoLocalUrl TEXT,
        coverImg TEXT,
        dlDate INTEGER,
        sizeBytes INTEGER,
        duration INTEGER,
        webUrl TEXT,
        videoRemoteUrl TEXT,
        favorite INTEGER DEFAULT 0
      )`)

        // Lightweight schema migration for older DBs (add missing columns).
        const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(videos)')
        const colSet = new Set((cols || []).map((c) => c.name))

        if (!colSet.has('webUrl')) {
          await db.runAsync('ALTER TABLE videos ADD COLUMN webUrl TEXT')
        }
        if (!colSet.has('videoRemoteUrl')) {
          await db.runAsync('ALTER TABLE videos ADD COLUMN videoRemoteUrl TEXT')
        }
        if (!colSet.has('favorite')) {
          await db.runAsync('ALTER TABLE videos ADD COLUMN favorite INTEGER DEFAULT 0')
        }

        const rows = await db.getAllAsync<any>('SELECT * FROM videos ORDER BY id DESC')
        // Rebase and persist old iOS sandbox paths so playback, sharing, deletion,
        // and favorites all continue to address the same downloaded files.
        await db.withTransactionAsync(async () => {
          for (const item of rows) {
            const videoLocalUrl = resolveDownloadUri(item.videoLocalUrl, FileSystem.documentDirectory || '')
            const coverImg = resolveDownloadUri(item.coverImg, FileSystem.documentDirectory || '')
            if (videoLocalUrl !== item.videoLocalUrl || coverImg !== item.coverImg) {
              await db.runAsync('UPDATE videos SET videoLocalUrl = ?, coverImg = ? WHERE id = ?',
                [videoLocalUrl, coverImg, item.id])
              item.videoLocalUrl = videoLocalUrl
              item.coverImg = coverImg
            }
          }
        })
        const _downloadeds: Downloaded[] = (rows || []).map((item: any) => ({
          title: item.title,
          dlDate: item.dlDate,
          sizeBytes: item.sizeBytes,
          duration: item.duration,
          coverImg: item.coverImg,
          videoLocalUrl: item.videoLocalUrl,
          webUrl: item.webUrl,
          videoRemoteUrl: item.videoRemoteUrl,
          favorite: item.favorite ?? 0,
        }))
        downloadedStore.setDownloadeds(_downloadeds)
      })().catch((e) => {
        console.error('sqlite init error', e)
      })
  }, [Boolean(sqliteStore.db)])

  return (
    <I18nextProvider i18n={i18n}>
      <PaperProvider theme={themeStore.theme}>
        <RootSiblingParent>
          <StatusBar barStyle={themeStore.dark ? 'light-content' : 'dark-content'} />
          <NavigationContainer>
            <Stack.Navigator initialRouteName="TabsView">
              {/* <Stack.Screen name="sqlite-test" component={SqliteTest} /> */}
              <Stack.Screen name="dev" component={Dev} options={{ headerShown: false }} />
              {/* <Stack.Screen name="TabsView" component={Home} options={{headerShown: false}} /> */}
              <Stack.Screen name="TabsView" component={HomePaper} options={{ headerShown: false }} />
              <Stack.Screen name="video-player" component={VideoPlayer} options={{ headerShown: false }} />
            </Stack.Navigator>
          </NavigationContainer>
          <KeyboardAccessory />
        </RootSiblingParent>
      </PaperProvider>
    </I18nextProvider>
  );
})
export default App

function Home() {
  return (
    <Tab.Navigator>
      <Tab.Screen name='Webpage' component={Webpage} />
      <Tab.Screen name="Downloads" component={Download} />
      <Tab.Screen name="Setting" component={Setting} />
    </Tab.Navigator>
  )
}

const HomePaper = observer(() => {
  const { t, i18n: i18nInstance } = useTranslationSafe()
  const uiStore = useStore('uiStore')
  const routes = useMemo(
    () => [
      { key: 'webpage', title: t('WEB_PAGE'), focusedIcon: 'web' },
      { key: 'download', title: t('DOWNLOADS'), focusedIcon: 'download-circle' },
      { key: 'setting', title: t('SETTINGS'), focusedIcon: 'cog' },
      // { key: 'dev', title: 'Dev', focusedIcon: 'hammer-wrench' },
    ],
    [i18nInstance.language]
  );

  const renderScene = BottomNavigation.SceneMap({
    webpage: Webpage,
    download: Download,
    setting: Setting,
    dev: Dev
  });

  return (
    <BottomNavigation
      navigationState={{ index: uiStore.tabIndex, routes }}
      onIndexChange={(index) => uiStore.setTabIndex(index)}
      renderScene={renderScene}
      safeAreaInsets={{ bottom: 16 }}
    />
  )
})
