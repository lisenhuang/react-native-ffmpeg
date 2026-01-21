import { useNavigation, useRoute } from '@react-navigation/native'
import { View } from 'react-native'
import * as ScreenOrientation from 'expo-screen-orientation'
import { Appbar, Button, Dialog, Portal, Text } from 'react-native-paper'
import { useStore } from '../stores/hooks'
import { observer } from "mobx-react-lite"
import { useEffect, useRef, useState } from 'react'
import { VideoView, useVideoPlayer } from 'expo-video'
import { useTranslationSafe } from '../hooks/useTranslationSafe'
import { openUpgradeCheckout } from '../utils/upgradeFlow'

const VideoPlayer = observer(() => {
  const navigation = useNavigation()
  const route = useRoute()
  const params = JSON.parse( JSON.stringify(route.params) )
  const settingStore = useStore('settingStore')
  const themeStore = useStore('themeStore')
  const configStore = useStore('configStore')
  const authStore = useStore('authStore')
  const videoViewRef = useRef<VideoView>(null)
  const { t } = useTranslationSafe()
  const isFullscreenRef = useRef(false)
  const didAutoFullscreenRef = useRef(false)
  const limitReachedRef = useRef(false)
  const pendingLimitDialogRef = useRef(false)
  const [limitDialogVisible, setLimitDialogVisible] = useState(false)

  const sourceUri: string = params.videoLocalUrl
  const player = useVideoPlayer(sourceUri, (p) => {
    p.muted = Boolean(settingStore.mute)
    p.timeUpdateEventInterval = 0.5
    p.play()
  })

  useEffect(()=>{
    // Ensure we never leave the app stuck in landscape after exiting fullscreen.
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})

    // If iOS leaves us in landscape after dismissing fullscreen, snap back to portrait.
    const sub = ScreenOrientation.addOrientationChangeListener(({ orientationInfo }) => {
      if (isFullscreenRef.current) return
      if (
        orientationInfo.orientation === ScreenOrientation.Orientation.LANDSCAPE_LEFT ||
        orientationInfo.orientation === ScreenOrientation.Orientation.LANDSCAPE_RIGHT
      ) {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
      }
    })

    return () => {
      sub.remove()
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
    }
  }, [])

  useEffect(() => {
    player.muted = Boolean(settingStore.mute)
  }, [player, settingStore.mute])

  useEffect(() => {
    limitReachedRef.current = false
    pendingLimitDialogRef.current = false
    setLimitDialogVisible(false)
  }, [sourceUri])

  useEffect(() => {
    const shouldEnforce = !configStore.allowGuestAccess && !authStore.isMember
    if (!shouldEnforce) {
      limitReachedRef.current = false
      setLimitDialogVisible(false)
      return
    }

    const limitSeconds = Math.max(0, Number(configStore.freePlaybackSeconds) || 0)

    const showLimitDialog = () => {
      if (pendingLimitDialogRef.current) return
      if (isFullscreenRef.current) {
        pendingLimitDialogRef.current = true
        videoViewRef.current?.exitFullscreen().catch(() => {})
        return
      }
      setLimitDialogVisible(true)
    }

    const pauseAndPrompt = () => {
      if (!limitReachedRef.current) {
        limitReachedRef.current = true
      }
      if (player.playing) {
        player.pause()
      }
      showLimitDialog()
    }

    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      if (currentTime >= limitSeconds) {
        pauseAndPrompt()
      } else if (limitReachedRef.current) {
        pauseAndPrompt()
      }
    })

    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (!isPlaying) return
      if (player.currentTime >= limitSeconds || limitReachedRef.current) {
        pauseAndPrompt()
      }
    })

    return () => {
      timeSub.remove()
      playingSub.remove()
    }
  }, [authStore.isMember, configStore.allowGuestAccess, configStore.freePlaybackSeconds, player])

  useEffect(() => {
    const tryAutoPlay = () => {
      if (limitReachedRef.current) return
      if (!player.playing) {
        player.play()
      }
    }

    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        tryAutoPlay()
      }
    })
    const sourceLoadSub = player.addListener('sourceLoad', () => {
      tryAutoPlay()
    })

    return () => {
      statusSub.remove()
      sourceLoadSub.remove()
    }
  }, [player])

  useEffect(() => {
    const endSub = player.addListener('playToEnd', () => {
      const canLoop = configStore.allowGuestAccess || authStore.isMember
      if (!canLoop || limitReachedRef.current) return
      player.replay()
      player.play()
    })

    return () => {
      endSub.remove()
    }
  }, [authStore.isMember, configStore.allowGuestAccess, player])

  async function enterFullscreenOnce() {
    if (didAutoFullscreenRef.current) return
    didAutoFullscreenRef.current = true
    try {
      await videoViewRef.current?.enterFullscreen()
    } catch (e) {
      console.warn('enterFullscreen failed', e)
    }
  }
  
  return (
    <View style={{flex: 1, backgroundColor: themeStore.theme.colors.background}}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => {
          // Defensive: if user exits while still in fullscreen, restore portrait.
          ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
          player.pause()
          navigation.goBack()
        }} />
        <Appbar.Content title={params.title} />
        {settingStore.mute&&<Appbar.Action icon='volume-off' onPress={()=>{
          settingStore.setMute(false)
        }} />}
        {!settingStore.mute&&<Appbar.Action icon='volume-high' onPress={()=>{
          settingStore.setMute(true)
        }} />}
      </Appbar.Header>
      <VideoView
        ref={videoViewRef}
        player={player}
        style={{width: '100%', flex: 1, backgroundColor: themeStore.theme.colors.background}}
        nativeControls
        contentFit="contain"
        allowsFullscreen
        onFirstFrameRender={enterFullscreenOnce}
        onFullscreenEnter={() => {
          isFullscreenRef.current = true
          ScreenOrientation.unlockAsync().catch(() => {})
        }}
        onFullscreenExit={() => {
          isFullscreenRef.current = false
          if (pendingLimitDialogRef.current) {
            pendingLimitDialogRef.current = false
            setLimitDialogVisible(true)
          }
          setTimeout(() => {
            ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {})
          }, 50)
        }}
      />

      <Portal>
        <Dialog visible={limitDialogVisible} onDismiss={() => setLimitDialogVisible(false)}>
          <Dialog.Title>{t('PLAYBACK_LIMIT_TITLE')!}</Dialog.Title>
          <Dialog.Content>
            <Text>{t('PLAYBACK_LIMIT_BODY')!}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setLimitDialogVisible(false)}>{t('CANCEL')!}</Button>
            <Button
              onPress={() => {
                setLimitDialogVisible(false)
                if (!authStore.isLoggedIn) {
                  navigation.navigate('login' as never, { upgradeAfterAuth: true } as never)
                  return
                }
                const email = authStore.user?.email || ''
                openUpgradeCheckout(email, {
                  onClose: () => authStore.refreshMe().catch(() => {}),
                }).catch(() => {})
              }}
            >
              {t('UPGRADE')!}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* <View>
        <Text>Cached video</Text>
      </View> */}
      {/* <WebView
        style={{flex: 1}}
        source={{uri: params.dled.webUrl}}
        useWebKit={true}
        allowsInlineMediaPlayback={true}
        injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
        injectedJavaScriptBeforeContentLoaded = {`
          // mute and stop all video and prevent play
          // prevent all clicks on webpage
        `}
      /> */}
    </View>
  )
})
export default VideoPlayer
