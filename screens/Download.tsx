/**
 * show Downloading from mobx data
 * show Downloaded from database
 */
import { View, FlatList, Image, Alert, Pressable, Share, findNodeHandle, useWindowDimensions } from 'react-native'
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
import { downloadsFolder } from '../utils/downloadsFolder'
import { SwipeListView } from 'react-native-swipe-list-view'
import Toast from 'react-native-root-toast'
import { Appbar, Button, Dialog, IconButton, Menu, Portal, Text, SegmentedButtons } from 'react-native-paper'
import ffmpegDL, { forceFinishDownload } from '../utils/ffmpegDL'
import { ListData } from '../components/Sniffs'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import Constants from 'expo-constants'
import * as Updates from 'expo-updates'

type DownloadedRow = Downloaded & { key: string }
type FavoriteFilter = 'all' | 'favorite' | 'others'
type ActionWidths = { delete: number, favorite: number, openPage: number, share: number }

// Widths of the hidden swipe actions, the single source of truth rightOpenValue is derived from.
const ACTION_WIDTHS = { delete: 64, favorite: 88, openPage: 96, share: 72 }

// NOTE: favorite is NULL on rows older than the ALTER TABLE migration, coerce it like the store does.
const favoriteFlag = (favorite: number | null | undefined) => favorite ?? 0
const filterFlag = (filter: 'favorite' | 'others') => 'favorite' === filter ? 1 : 0
const matchesFilter = (item: Downloaded, filter: FavoriteFilter) =>
  'all' === filter || favoriteFlag(item.favorite) === filterFlag(filter)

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

const Download = observer(() => {
  const downloadingStore = useStore('downloadingStore')
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')
  const navigation = useNavigation<any>()
  const otaTapCountRef = useRef(0)
  const otaTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { t } = useTranslationSafe()
  const { width: windowWidth } = useWindowDimensions()

  const [selected, setSelected] = useState<'downloading' | 'downloaded'>('downloaded')
  const [filter, setFilter] = useState<FavoriteFilter>('all')
  const [versionDialogVisible, setVersionDialogVisible] = useState(false)
  const jsBundleVersion =
    (Updates.manifest as any)?.extra?.jsBundleVersion ||
    (Constants.manifest as any)?.extra?.jsBundleVersion ||
    (Constants.expoConfig?.extra as any)?.jsBundleVersion ||
    'unknown'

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

  const favoriteCount = downloadeds.filter(item => matchesFilter(item, 'favorite')).length
  const othersCount = downloadeds.filter(item => matchesFilter(item, 'others')).length
  const filteredDownloadeds = downloadeds.filter(item => matchesFilter(item, filter))

  const baseActionsWidth = ACTION_WIDTHS.delete + ACTION_WIDTHS.favorite + ACTION_WIDTHS.openPage
    + ACTION_WIDTHS.share
  // Keep part of the row visible on narrow screens, the labels grow a lot in ja/ko/zh.
  const actionsScale = Math.min(1, (windowWidth * 0.75) / baseActionsWidth)
  const actionWidths: ActionWidths = {
    delete: Math.round(ACTION_WIDTHS.delete * actionsScale),
    favorite: Math.round(ACTION_WIDTHS.favorite * actionsScale),
    openPage: Math.round(ACTION_WIDTHS.openPage * actionsScale),
    share: Math.round(ACTION_WIDTHS.share * actionsScale),
  }
  const rightOpenValue = -(actionWidths.delete + actionWidths.favorite + actionWidths.openPage + actionWidths.share)

  async function deleteFiltered() {
    const db = sqliteStore.db
    if (!db) return
    const targets = downloadedStore.downloadeds.filter(item => matchesFilter(item, filter))
    const targetUrls = new Set(targets.map(item => item.videoLocalUrl))
    try {
      // Delete only the selected completed files. Removing the entire downloads
      // folder also destroys in-progress downloads and their temporary files.
      await db.withTransactionAsync(async () => {
        for (const target of targets) {
          await db.runAsync('DELETE FROM videos WHERE videoLocalUrl = ?', [target.videoLocalUrl])
        }
      })
      downloadedStore.setDownloadeds(
        downloadedStore.downloadeds.filter(item => !targetUrls.has(item.videoLocalUrl))
      )
      await Promise.all(targets.flatMap(target => [target.videoLocalUrl, target.coverImg])
        .filter(Boolean)
        .map(uri => FileSystem.deleteAsync(uri, { idempotent: true }).catch(error => {
          console.warn('Unable to remove downloaded file', error)
        })))
    } catch (error) {
      console.error('Unable to delete downloads', error)
      Toast.show(t('DELETE_FAILED')!, { duration: Toast.durations.SHORT })
    }
  }

  // Scrolls away with the rows rather than pinned above the list.
  const filterButtons = (
    <SegmentedButtons
      value={filter}
      onValueChange={value => setFilter(value as FavoriteFilter)}
      buttons={[
        {
          value: 'all',
          label: `${t('FILTER_ALL')}(${downloadeds.length})`,
          icon: 'format-list-bulleted'
        },
        {
          value: 'favorite',
          label: `${t('FILTER_FAVORITES')}(${favoriteCount})`,
          icon: 'star'
        },
        {
          value: 'others',
          label: `${t('FILTER_OTHERS')}(${othersCount})`,
          icon: 'star-outline'
        },
      ]}
      style={{ marginBottom: 10, marginHorizontal: 10 }}
    />
  )

  return (
    <View style={{ flex: 1 }}>
      <Appbar.Header>
        <Appbar.Content title={t('DOWNLOADS')!} />
        {selected === 'downloaded' && filteredDownloadeds.length > 0 && <Appbar.Action icon='delete'
          onPress={() => {
            const message = 'favorite' === filter
              ? t('DELETE_ALL_FAVORITE_VIDEOS')!
              : 'others' === filter
                ? t('DELETE_ALL_OTHER_VIDEOS')!
                : t('DELETE_ALL_DOWNLOADED_VIDEO')!
            Alert.alert(t('DELETE'), `${message}?`, [
              { text: t('CANCEL')!, style: "cancel" },
              {
                text: t('YES')!, onPress: () => {
                  deleteFiltered()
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
            data={filteredDownloadeds}
            ListHeaderComponent={filterButtons}
            ListEmptyComponent={
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }}>
                <Text>{t('NO_VIDEO_MATCH_FILTER')}</Text>
              </View>
            }
            renderItem={(data, rowMap) => (
              <DownloadedItem dled={data.item} />
            )}
            renderHiddenItem={(data, rowMap) => (
              <DownloadedHiddenRow
                dled={data.item}
                widths={actionWidths}
                closeRow={() => rowMap[data.item.key]?.closeRow()}
              />
            )}
            leftOpenValue={0}
            rightOpenValue={rightOpenValue}
            // NOTE: hidden row width is measured once, so it stays portrait sized after an iPad rotation, '100%' does not.
            disableHiddenLayoutCalculation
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

const DownloadedHiddenRow = observer((props: {
  dled: DownloadedRow
  widths: ActionWidths
  closeRow: () => void
}) => {
  const downloadedStore = useStore('downloadedStore')
  const sqliteStore = useStore('sqliteStore')
  const themeStore = useStore('themeStore')
  const uiStore = useStore('uiStore')
  const { t } = useTranslationSafe()
  const shareRef = useRef<View | null>(null)
  const { dled, widths, closeRow } = props

  const share = async () => {
    try {
      // iPad presents the share sheet as a popover, anchor it on the button when we can get a handle.
      const anchor = shareRef.current ? findNodeHandle(shareRef.current) : null
      await Share.share({ url: dled.videoLocalUrl }, anchor ? { anchor } : undefined)
    } catch (error) {
      Toast.show(t('SHARE_FAILED')!, {
        duration: Toast.durations.SHORT,
        position: Toast.positions.CENTER
      })
    }
  }

  return (
    <View style={{
      display: 'flex', flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 10, flex: 1,
      backgroundColor: '#e26150'
    }}>
      <Pressable style={{ backgroundColor: '#e26150', width: widths.delete, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
        onPress={() => {
          closeRow()
          Alert.alert(t('DELETE'), dled.title, [
            { text: t('CANCEL')!, style: "cancel" },
            {
              text: t('YES')!, onPress: () => {
                const videoLocalUrl = dled.videoLocalUrl
                // NOTE: SQLite in Expo doesn't support DELETE ... LIMIT by default.
                sqliteStore.exec(`DELETE FROM videos WHERE videoLocalUrl = ?`, [videoLocalUrl], results => {
                  FileSystem.deleteAsync(videoLocalUrl, { idempotent: true }).catch(console.warn)
                  if (dled.coverImg) {
                    FileSystem.deleteAsync(dled.coverImg, { idempotent: true }).catch(console.warn)
                  }
                  const downloadeds = downloadedStore.downloadeds?.filter(item => { return item.videoLocalUrl !== videoLocalUrl })
                  downloadedStore.setDownloadeds(downloadeds)
                })
              }
            }
          ], { userInterfaceStyle: themeStore.dark ? 'dark' : 'light' })
        }}
      >
        <Text numberOfLines={1}>{t('DELETE')}</Text>
      </Pressable>
      <Pressable style={{ backgroundColor: 'rgb(255,152,4)', width: widths.favorite, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
        onPress={() => {
          closeRow()
          const videoLocalUrl = dled.videoLocalUrl
          const _favorite = dled.favorite ? 0 : 1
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
        {1 === dled.favorite && <Text numberOfLines={1}>{t('CANCEL')}</Text>}
        <Text numberOfLines={1}>{t('FAVORITE')}</Text>
      </Pressable>
      <Pressable style={{ backgroundColor: '#6c5ce7', width: widths.openPage, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
        onPress={() => {
          closeRow()
          const url = (dled.webUrl || '').trim()
          if (!url) {
            Toast.show(t('NO_PAGE_URL')!, {
              duration: Toast.durations.SHORT,
              position: Toast.positions.CENTER
            })
            return
          }
          uiStore.openWebUrl(url)
        }}
      >
        <Text numberOfLines={1}>{t('OPEN_PAGE')}</Text>
      </Pressable>
      <Pressable ref={shareRef} style={{ backgroundColor: '#3a88e9', width: widths.share, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}
        onPress={() => {
          closeRow()
          share()
        }}
      >
        <Text numberOfLines={1}>{t('SHARE')}</Text>
      </Pressable>
    </View>
  )
})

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
