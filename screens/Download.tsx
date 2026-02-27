/**
 * show Downloading from mobx data
 * show Downloaded from database
 */
import { View, FlatList, Image, Alert, Pressable, Linking } from 'react-native'
import { observer } from 'mobx-react-lite'
import { useStore } from '../stores/hooks'
import React, { useEffect, useRef, useState } from 'react'
import { Downloading } from '../stores/DownloadingStore'
import fileSizeFormat from '../utils/fileSizeFormat'
import durationFormat from '../utils/durationFormat'
import { FFmpegKit } from 'ffmpeg-kit-react-native'
import { Downloaded } from '../stores/DownloadedStore'
import { useNavigation } from '@react-navigation/native'
import * as FileSystem from 'expo-file-system'
import { downloadsFolder, ensureDownloadsFolder } from '../utils/downloadsFolder'
import { SwipeListView } from 'react-native-swipe-list-view'
import { CameraRoll } from "@react-native-camera-roll/camera-roll"
import Toast from 'react-native-root-toast'
import { Appbar, Button, Dialog, IconButton, Menu, Portal, Text, SegmentedButtons } from 'react-native-paper'
import { check, PERMISSIONS, RESULTS } from 'react-native-permissions'
import ffmpegDL, { forceFinishDownload } from '../utils/ffmpegDL'
import { ListData } from '../components/Sniffs'
import Clipboard from '@react-native-clipboard/clipboard'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import { openUpgradeCheckout } from '../utils/upgradeFlow'
import Constants from 'expo-constants'
import * as Updates from 'expo-updates'

let mockDownloadings: Downloading[] = []
for (let i = 1; i < 5; i++) {
  mockDownloadings.push({
    ffmpegSessionId: 0,
    title: `Video caching - ${i}`,
    sizeBytes: Math.random() * 1000000000,
    duration: Math.random() * 1000,
    progress: Math.random(),
    videoUrl: 'string',
    localStorePath: 'localStorePath',
    webUrl: 'webUrl',
    isM3u8: false
  })
}

let mockDownloaded: Downloaded[] = []
for (let i = 1; i < 6; i++) {
  mockDownloaded.push({
    title: `Cached video - ${i}`,
    dlDate: new Date(new Date().getTime() - Math.random() * 24 * 3600 * 1000 * 2).getTime(),
    sizeBytes: Math.random() * 1000000000,
    duration: Math.random() * 1000,
    coverImg: `https://picsum.photos/id/${parseInt((Math.random() * 1000).toString())}/200`,
    videoLocalUrl: '/aaa/bbb/ccc.mp4',
    webUrl: 'webUrl',
    videoRemoteUrl: 'videoRemoteUrl',
    favorite: 0
  })
}

let clickCount = 0

const Download = observer(() => {
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')
  const configStore = useStore('configStore')
  const authStore = useStore('authStore')
  const navigation = useNavigation<any>()
  const otaTapCountRef = useRef(0)
  const otaTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { t } = useTranslationSafe()

  const [selected, setSelected] = useState<'downloading' | 'downloaded'>('downloaded')
  const [downloadedClicked, setDownloadedClicked] = useState(false)
  const [versionDialogVisible, setVersionDialogVisible] = useState(false)
  const jsBundleVersion =
    (Updates.manifest as any)?.extra?.jsBundleVersion ||
    (Constants.manifest as any)?.extra?.jsBundleVersion ||
    (Constants.expoConfig?.extra as any)?.jsBundleVersion ||
    'unknown'

  useEffect(() => {
    clickCount++
    const timeout = setTimeout(() => {
      clickCount = 0
    }, 1000)
    if (32 === clickCount) {
      configStore.persistLocalSaveButtonFlag(true)
    }
    return () => {
      clearTimeout(timeout)
    }
  }, [downloadedClicked])

  useEffect(() => {
    return () => {
      if (otaTapTimeoutRef.current) {
        clearTimeout(otaTapTimeoutRef.current)
      }
    }
  }, [])

  const bumpOtaTap = () => {
    otaTapCountRef.current += 1
    if (otaTapTimeoutRef.current) {
      clearTimeout(otaTapTimeoutRef.current)
    }
    otaTapTimeoutRef.current = setTimeout(() => {
      otaTapCountRef.current = 0
    }, 1000)
    if (otaTapCountRef.current >= 16) {
      otaTapCountRef.current = 0
      setVersionDialogVisible(true)
    }
  }

  let downloadings = downloadingStore.downloadings
  // downloadings = mockDownloadings

  let rowDownloaded = downloadedStore.downloadeds
  // rowDownloaded = mockDownloaded
  const downloadeds = (rowDownloaded || []).map((item) => ({
    ...item,
    // Use a stable key for SwipeListView rows (avoid index-based keys + sorting issues).
    key: item.videoLocalUrl,
  }))
  downloadeds.sort((a, b) => b.favorite - a.favorite)

  const savable = configStore.effectiveShowSaveButton

  function promptUpgrade() {
    Alert.alert(t('UPGRADE_REQUIRED_TITLE')!, t('UPGRADE_REQUIRED_BODY')!, [
      { text: t('CANCEL')!, style: 'cancel' },
      {
        text: t('UPGRADE')!,
        onPress: () => {
          if (!authStore.isLoggedIn) {
            navigation.navigate('login' as never, { upgradeAfterAuth: true } as never)
            return
          }
          const email = authStore.user?.email || ''
          openUpgradeCheckout(email, {
            onClose: () => authStore.refreshMe().catch(() => { }),
          }).catch(() => { })
        },
      },
    ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
  }

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('DOWNLOADS')!} />
        {selected === 'downloaded' && downloadeds.length > 0 && <Appbar.Action icon='delete'
          onPress={() => {
            Alert.alert(t('DELETE'), `${t('DELETE_ALL_DOWNLOADED_VIDEO')!}?`, [
              { text: t('CANCEL')!, style: "cancel" },
              {
                text: t('YES')!, onPress: () => {
                  FileSystem.deleteAsync(downloadsFolder, { idempotent: true })
                    .catch(() => { })
                    .finally(() => {
                      ensureDownloadsFolder().catch(() => { })
                    })
                  sqliteStore.exec('DELETE FROM videos', results => {
                    console.log('delete all', results)
                    downloadedStore.setDownloadeds([])
                  })
                }
              }
            ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
          }}
        />}
      </Appbar.Header>

      <SegmentedButtons
        value={selected}
        onValueChange={() => { }}
        buttons={[
          {
            value: 'downloading',
            label: `${t('DOWNLOADING')}(${downloadings?.length || 0})`,
            onPress: () => {
              bumpOtaTap()
              setSelected('downloading')
            },
            icon: 'progress-download'
          },
          {
            value: 'downloaded',
            label: `${t('DOWNLOADED')}(${downloadeds?.length || 0})`,
            onPress: () => {
              setSelected('downloaded')
              if (!savable) setDownloadedClicked(prev => !prev)
            },
            icon: 'download-circle-outline'
          },
        ]}
        style={{ marginBottom: 10, marginHorizontal: 10 }}
      />

      {selected === 'downloading' && downloadings.length > 0 &&
        <FlatList
          data={downloadings}
          keyExtractor={(item) => item.videoUrl}
          renderItem={({ item }) => <DownloadingItem dling={item} />}
          style={{ marginBottom: 0 }}
        />
      }

      {selected === 'downloading' && 0 === downloadings.length &&
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text>{t('NO_DOWNLOADIND_TASKS')}</Text>
        </View>
      }

      {selected === 'downloaded' && downloadeds.length > 0 &&
        <View style={{ flex: 1 }}>
          <SwipeListView
            data={downloadeds}
            renderItem={(data, rowMap) => (
              <DownloadedItem dled={data.item} />
            )}
            renderHiddenItem={(data, rowMap) => (
              <View style={{
                display: 'flex', flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 10, flex: 1,
                backgroundColor: '#e26150'
              }}>
                <Pressable style={{ backgroundColor: '#e26150', width: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
                  onPress={() => {
                    rowMap[data.item.key]?.closeRow()
                    Alert.alert(t('DELETE'), data.item.title, [
                      { text: t('CANCEL')!, style: "cancel" },
                      {
                        text: t('YES')!, onPress: () => {
                          const videoLocalUrl = data.item.videoLocalUrl
                          // NOTE: SQLite in Expo doesn't support DELETE ... LIMIT by default.
                          sqliteStore.exec(`DELETE FROM videos WHERE videoLocalUrl = ?`, [videoLocalUrl], results => {
                            FileSystem.deleteAsync(videoLocalUrl)
                            FileSystem.deleteAsync(data.item.coverImg)
                            const downloadeds = downloadedStore.downloadeds?.filter(item => { return item.videoLocalUrl !== videoLocalUrl })
                            downloadedStore.setDownloadeds(downloadeds)
                          })
                        }
                      }
                    ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
                  }}
                >
                  <Text>{t('DELETE')}</Text>
                </Pressable>
                <Pressable style={{ backgroundColor: 'rgb(255,152,4)', width: 70, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
                  onPress={() => {
                    rowMap[data.item.key]?.closeRow()
                    const videoLocalUrl = data.item.videoLocalUrl
                    const _favorite = data.item.favorite ? 0 : 1
                    // NOTE: SQLite in Expo doesn't support UPDATE ... LIMIT by default.
                    sqliteStore.exec(`UPDATE videos SET favorite=? WHERE videoLocalUrl = ?`, [_favorite, videoLocalUrl], results => {
                      let downloadeds: Downloaded[] = []
                      for (const downloaded of downloadedStore.downloadeds || []) {
                        let favorite = downloaded.favorite
                        if (downloaded.videoLocalUrl === videoLocalUrl) {
                          favorite = 1 === favorite ? 0 : 1
                        }
                        downloadeds.push({ ...downloaded, favorite })
                      }
                      downloadedStore.setDownloadeds(downloadeds)
                    })
                  }}
                >
                  {1 === data.item.favorite && <Text>{t('CANCEL')}</Text>}
                  <Text>{t('FAVORITE')}</Text>
                </Pressable>
                <Pressable style={{ backgroundColor: '#6c5ce7', width: 80, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
                  onPress={() => {
                    rowMap[data.item.key]?.closeRow()
                    const url = data.item.webUrl || ''
                    Clipboard.setString(url)
                    Toast.show(t('URL_COPIED')!, {
                      duration: Toast.durations.SHORT,
                      position: Toast.positions.CENTER
                    })
                  }}
                >
                  <Text>{t('COPY_URL')}</Text>
                </Pressable>
                {savable && <Pressable style={{ backgroundColor: '#3a88e9', width: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
                  onPress={() => {
                    rowMap[data.item.key]?.closeRow()
                    if (!configStore.allowGuestAccess && !authStore.isMember) {
                      promptUpgrade()
                      return
                    }
                    const videoLocalUrl = data.item.videoLocalUrl
                    check(PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY).then(res => {
                      if (res === RESULTS.BLOCKED) {
                        Alert.alert(t('PERMISSION_REQUIRED'),
                          t('PHOTO_PERMISSION_DESCRIPTION')!,
                          [
                            { text: t('CANCEL')!, style: "cancel" },
                            { text: t('GO_TO_SETTINGS')!, onPress: () => Linking.openSettings() },
                          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' }
                        )
                      } else {
                        Alert.alert(t('SAVE'), `${t('SAVE_THIS_VIDEO_TO_ALBUM')!}?`, [
                          { text: t('CANCEL')!, style: "cancel" },
                          {
                            text: t('YES')!, onPress: () => {
                              CameraRoll.save(videoLocalUrl).then(() => {
                                Toast.show(t('SAVED_TO_ALBUM'), {
                                  duration: Toast.durations.SHORT,
                                  position: Toast.positions.CENTER
                                })
                              })
                            }
                          }
                        ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
                      }
                    })
                  }}
                >
                  <Text>{t('SAVE')}</Text>
                </Pressable>}
              </View>
            )}
            leftOpenValue={0}
            rightOpenValue={savable ? -270 : -210}
          />
        </View>
      }

      {selected === 'downloaded' && 0 === downloadeds.length &&
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text>{t('NO_VIDEO_DOWNLOADED')}</Text>
        </View>
      }

      <Portal>
        <Dialog visible={versionDialogVisible} dismissable={false}>
          <Dialog.Title>Version</Dialog.Title>
          <Dialog.Content>
            <Text>{jsBundleVersion}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setVersionDialogVisible(false)}>{t('CLOSE')!}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  )
})
export default Download

const DownloadingItem = observer((props: {
  dling: Downloading
}) => {
  const { t } = useTranslationSafe()
  const title = props.dling.title?.trim() || `Video-${props.dling.ffmpegSessionId}`
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const headersStore = useStore('headersStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')
  let progress = props.dling.progress
  if (progress > 0.99) progress = 0.99

  const [menuVisible, setMenuVisible] = React.useState(false);
  const [forceFinishing, setForceFinishing] = React.useState(false)
  const openMenu = () => setMenuVisible(true)
  const closeMenu = () => setMenuVisible(false)

  return (
    <View style={{ backgroundColor: themeStore.theme.colors.surfaceVariant, display: 'flex', flexDirection: 'row', marginBottom: 10, padding: 10 }}>
      <View style={{ width: 0, flexGrow: 1, marginHorizontal: 10, justifyContent: 'center' }}>
        <Text style={{ fontWeight: 'bold' }} numberOfLines={1}>{title}</Text>
        <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: themeStore.theme.colors.outline }}>{(props.dling.progress * 100).toFixed(0)}%</Text>
          <Text style={{ marginHorizontal: 10, color: themeStore.theme.colors.outline }}>{fileSizeFormat(props.dling.sizeBytes)}</Text>
          <Text style={{ color: themeStore.theme.colors.outline }}>{durationFormat(props.dling.duration)}</Text>
        </View>
      </View>
      <Menu
        visible={menuVisible}
        onDismiss={closeMenu}
        anchor={<IconButton icon='dots-vertical' onPress={openMenu} />}
      >
        <Menu.Item onPress={() => {
          closeMenu()
          Alert.alert(`${t('STOP_THIS_DOWNLOADING')}?`, title, [
            { text: t('CANCEL')!, style: "cancel" },
            {
              text: t('YES')!, onPress: () => {
                // console.log('cancel downloading', props.dling.ffmpegSessionId)
                const _downloadings = downloadingStore.downloadings.filter(item => { return item.videoUrl !== props.dling.videoUrl })
                downloadingStore.setDownloadings(_downloadings)
                FFmpegKit.cancel(props.dling.ffmpegSessionId || -1).catch(error => {
                  console.error('cancel downloading error', error)
                }).finally(() => {
                  FileSystem.deleteAsync(props.dling.localStorePath).catch(error => {
                    console.error('cancel downloading error delete file', error)
                  })
                })
              }
            }
          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
        }} title={t('STOP')!} leadingIcon='delete-forever' />
        <Menu.Item onPress={() => {
          closeMenu()
          Alert.alert(t('START_OVER')!, t('START_OVER_EXPLAIN')!, [
            { text: t('CANCEL')!, style: "cancel" },
            {
              text: t('YES')!, onPress: () => {
                const urlInfo: ListData = {
                  size: props.dling.sizeBytes,
                  duration: props.dling.duration,
                  videoUrl: props.dling.videoUrl,
                  isM3u8: props.dling.isM3u8, // used to calc process of mp4 or m3u8
                  webUrl: props.dling.webUrl,
                  webTitle: props.dling.title
                }
                console.log('urlInfo', urlInfo)

                const _downloadings = downloadingStore.downloadings.filter(item => { return item.videoUrl !== props.dling.videoUrl })
                downloadingStore.setDownloadings(_downloadings)

                FFmpegKit.cancel(props.dling.ffmpegSessionId || -1).catch(error => {
                  console.error('cancel downloading error', error)
                }).finally(() => {
                  FileSystem.deleteAsync(props.dling.localStorePath).catch(error => {
                    console.error('cancel downloading error delete file', error)
                  })
                  // redownload after ffmepg cancel finish
                  ffmpegDL(
                    urlInfo,
                    props.dling.title,
                    downloadingStore,
                    downloadedStore,
                    downloadsFolder,
                    headersStore,
                    sqliteStore
                  )
                })
              }
            }
          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
        }} title={t('REDOWNLOAD')!} leadingIcon='refresh' />
        <Menu.Item disabled={forceFinishing} onPress={() => {
          if (forceFinishing) return
          closeMenu()
          Alert.alert(t('FORCE_FINISH')!, t('FORCE_FINISH_EXPLAIN')!, [
            { text: t('CANCEL')!, style: "cancel" },
            {
              text: t('YES')!, onPress: () => {
                if (forceFinishing) return
                setForceFinishing(true)
                forceFinishDownload(props.dling, downloadingStore, downloadedStore, sqliteStore, downloadsFolder)
                  .finally(() => setForceFinishing(false))
              }
            }
          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
        }} title={t('FORCE_FINISH')!} leadingIcon='content-save-check' />
      </Menu>
    </View>
  )
})

const DownloadedItem = observer((props: {
  dled: Downloaded
}) => {
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const navigation = useNavigation<any>()
  const { dled } = props
  return (
    <Pressable
      style={{ backgroundColor: themeStore.theme.colors.surfaceVariant, display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: 10, padding: 10 }}
      onPress={() => {
        console.log(props.dled.videoLocalUrl)
        navigation.navigate("video-player" as never, {
          videoLocalUrl: props.dled.videoLocalUrl,
          title: props.dled.title,
          poster: props.dled.coverImg,
          muted: settingStore.mute,
          dled
        } as never)
      }}
    >
      <Image
        style={{ height: 45, width: 80 }}
        source={{
          uri: props.dled.coverImg,
        }}
      />
      <View style={{ marginHorizontal: 10, justifyContent: 'center', width: 0, flexGrow: 1 }}>

        <Text
          style={{ fontWeight: 'bold', marginBottom: 8 }}
          numberOfLines={1}
        >
          {props.dled.favorite ? '⭐️' : ''}{props.dled.title?.trim()}
        </Text>
        <View style={{ display: 'flex', flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: themeStore.theme.colors.outline }}>{fileSizeFormat(props.dled.sizeBytes)}</Text>
          <Text style={{ marginHorizontal: 10, color: themeStore.theme.colors.outline }}>{durationFormat(props.dled.duration)}</Text>
          <Text style={{ color: themeStore.theme.colors.outline }}>{new Date(props.dled.dlDate).toLocaleDateString()}</Text>
        </View>
      </View>
    </Pressable>
  )
})
