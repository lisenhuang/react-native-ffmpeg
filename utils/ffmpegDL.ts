import { FFmpegKit, ReturnCode } from "ffmpeg-kit-react-native"
import { Alert } from "react-native"
import Toast from "react-native-root-toast"
import { ListData } from "../components/Sniffs"
import DownloadedStore from "../stores/DownloadedStore"
import DownloadingStore, { Downloading } from "../stores/DownloadingStore"
import HeadersStore from "../stores/HeadersStore"
import * as FileSystem from 'expo-file-system'
import SqliteStore from "../stores/SqliteStore"
import "../i18n.config"
import { t } from 'i18next'
import { debugLog } from './debug-log'

function parseClockToMs(value: string): number | null {
  const v = value?.trim()
  if (!v) return null

  // ffmpeg uses HH:MM:SS.microseconds (e.g. 00:01:23.45)
  const m = v.match(/^(\d+):([0-5]\d):([0-5]\d(?:\.\d+)?)$/)
  if (!m) return null

  const hours = Number(m[1])
  const minutes = Number(m[2])
  const seconds = Number(m[3])
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) return null
  return ((hours * 60 + minutes) * 60 + seconds) * 1000
}

function toLocalPath(pathOrUri: string): string {
  if (!pathOrUri) return pathOrUri
  return pathOrUri.startsWith('file://') ? pathOrUri.replace('file://', '') : pathOrUri
}

function escapeForDoubleQuotes(value: string): string {
  return (value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ')
}

function q(value: string): string {
  return `"${escapeForDoubleQuotes(value)}"`
}

function sanitizeHeaderValue(value?: string): string {
  return (value ?? '').replace(/\r?\n/g, ' ').trim()
}

// How long (ms) to wait after an m3u8 download stalls at ≥95% before force-finishing.
const M3U8_STALL_TIMEOUT_MS = 60_000

// --- External force-finish registry ---
// Allows UI code (e.g. the "Force Finish" menu button) to signal that a
// cancelled session should be treated as a successful download.
const forceFinishSessionIds = new Set<number>()

// Guard against duplicate saves: any code path that saves a download to DB
// must check this set first. Prevents race conditions between forceFinishDownload,
// m3u8 watchdog, and completeCallback all trying to save the same video.
const savingSessionIds = new Set<number>()

/**
 * Force-finish a running FFmpeg download.
 * Instead of relying on FFmpegKit.cancel() → completeCallback, we directly
 * copy the .tmp file to .mp4, save to DB, update stores, then cancel FFmpeg
 * as fire-and-forget cleanup. This is more reliable because cancel() sometimes
 * doesn't trigger the completeCallback.
 */
export async function forceFinishDownload(
  dling: Downloading,
  downloadingStore: DownloadingStore,
  downloadedStore: DownloadedStore,
  sqliteStore: SqliteStore,
  folder: string,
) {
  const sessionId = dling.ffmpegSessionId
  const videoLocalUrl = dling.localStorePath
  const videoLocalPath = toLocalPath(videoLocalUrl)
  const videoTempUrl = `${videoLocalUrl}.tmp`

  debugLog('ForceFinish', 'requested (direct save)', { sessionId, videoTempUrl, videoLocalUrl })

  // Ignore duplicate force-finish requests for the same session.
  if (forceFinishSessionIds.has(sessionId)) {
    debugLog('ForceFinish', 'ignored duplicate request', { sessionId })
    return
  }

  // 1. Check if the .tmp file exists and is readable by FFmpeg (has moov atom).
  //    Probe BEFORE marking the session, so we can cleanly abort without side-effects.
  const tmpInfo = await FileSystem.getInfoAsync(videoTempUrl).catch(() => null)
  debugLog('ForceFinish', 'tmp file info', {
    exists: (tmpInfo as any)?.exists,
    size: (tmpInfo as any)?.size ?? 'unknown',
  })
  if (!(tmpInfo as any)?.exists) {
    debugLog('ForceFinish', 'tmp file does not exist, aborting')
    Toast.show(t('DOWNLOAD_FAILED'), { duration: Toast.durations.SHORT, position: Toast.positions.CENTER })
    return
  }

  // Probe the .tmp file: try to extract one frame. If FFmpeg can't read it
  // (e.g. missing moov atom), the file is unplayable — block force finish.
  const videoTempPath = toLocalPath(videoTempUrl)
  const probeImg = `${folder}/${Math.random()}.jpg`
  const probeImgPath = toLocalPath(probeImg)
  debugLog('ForceFinish', 'probing tmp file readability')
  await FFmpegKit.execute(`-y -i ${q(videoTempPath)} -frames:v 1 -update 1 ${q(probeImgPath)}`)
  const probeInfo = await FileSystem.getInfoAsync(probeImg).catch(() => null)
  const tmpReadable = !!(probeInfo as any)?.exists
  // Clean up probe image
  await FileSystem.deleteAsync(probeImg, { idempotent: true }).catch(() => {})
  debugLog('ForceFinish', 'probe result', { tmpReadable })

  if (!tmpReadable) {
    debugLog('ForceFinish', 'tmp file not readable (missing moov atom?), aborting')
    Alert.alert(t('FORCE_FINISH')!, t('FORCE_FINISH_NOT_AVAILABLE')!)
    return
  }

  // 2. Claim this session for saving — prevents watchdog / completeCallback from double-saving.
  if (savingSessionIds.has(sessionId)) {
    debugLog('ForceFinish', 'another path is already saving this session, aborting', { sessionId })
    return
  }
  savingSessionIds.add(sessionId)
  forceFinishSessionIds.add(sessionId)

  // 3. Copy .tmp → .mp4 (copy, not move, since FFmpeg may still hold a handle)
  try {
    await FileSystem.copyAsync({ from: videoTempUrl, to: videoLocalUrl })
    debugLog('ForceFinish', 'copyAsync OK')
  } catch (e) {
    debugLog('ForceFinish', 'copyAsync error', { error: String(e) })
    Toast.show(t('DOWNLOAD_FAILED'), { duration: Toast.durations.SHORT, position: Toast.positions.CENTER })
    forceFinishSessionIds.delete(sessionId)
    return
  }

  // 4. Get file size, generate cover image, save to DB
  try {
    const fileInfo = await FileSystem.getInfoAsync(videoLocalUrl)
    const sizeBytes = (fileInfo as any)?.size ?? 0
    const coverImg = `${folder}/${Math.random()}.jpg`
    const coverImgPath = toLocalPath(coverImg)
    debugLog('ForceFinish', 'generating cover', { sizeBytes })
    await FFmpegKit.execute(`-y -i ${q(videoLocalPath)} -frames:v 1 -update 1 ${q(coverImgPath)}`)

    sqliteStore.exec(
      `INSERT INTO videos (
        title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl, videoRemoteUrl, favorite
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dling.title,
        new Date().getTime(),
        sizeBytes,
        dling.duration || 0,
        coverImg,
        videoLocalUrl,
        dling.webUrl,
        dling.videoUrl,
        0,
      ],
      () => {
        debugLog('ForceFinish', 'saved to DB')
        downloadedStore.setDownloadeds([
          {
            title: dling.title,
            dlDate: new Date().getTime(),
            sizeBytes,
            duration: dling.duration,
            coverImg,
            videoLocalUrl,
            webUrl: dling.webUrl,
            videoRemoteUrl: dling.videoUrl,
            favorite: 0,
          },
          ...downloadedStore.downloadeds,
        ])
        Toast.show(t('VIDEO_DOWNLOADED'), { duration: Toast.durations.SHORT, position: Toast.positions.CENTER })
      },
    )
  } catch (e) {
    debugLog('ForceFinish', 'save error', { error: String(e) })
  }

  // 4. Remove from downloading list
  const _downloadings = downloadingStore.downloadings.filter(item => item.videoUrl !== dling.videoUrl)
  downloadingStore.setDownloadings(_downloadings)

  // 5. Cancel FFmpeg session (fire-and-forget cleanup)
  FFmpegKit.cancel(sessionId).catch(() => {})
  debugLog('ForceFinish', 'done')
}

export default function ffmpegDL(
  urlInfo: ListData,
  videoTitle: string,
  downloadingStore: DownloadingStore,
  downloadedStore: DownloadedStore,
  folder: string,
  headersStore: HeadersStore,
  sqliteStore: SqliteStore
) {
  let duration = urlInfo.duration
  const url = urlInfo.videoUrl
  /* if url in downloaded database, also ignore */
  if (downloadingStore.downloadings.find(item=>{return item.videoUrl===url})) {
    Toast.show(t('VIDEO_IS_DOWNLOADING'), {
      duration: Toast.durations.SHORT,
      position: Toast.positions.CENTER
    })
    return
  }
  if (downloadedStore.downloadeds.find(item=>{return item.videoRemoteUrl===url})) {
    Toast.show(t('VIDEO_HAS_BEEN_DOWNLOADED'), {
      duration: Toast.durations.SHORT,
      position: Toast.positions.CENTER
    })
    return
  }
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const videoLocalUrl = `${folder}/${id}.mp4`
  const videoLocalPath = toLocalPath(videoLocalUrl)
  const videoTempUrl = `${videoLocalUrl}.tmp`
  const videoTempPath = toLocalPath(videoTempUrl)
  let noticeDownloadStart = false
  const userAgent = headersStore.headers['user-agent'] || ''
  const referer = sanitizeHeaderValue(urlInfo.webUrl || headersStore.headers.referer || '')
  let origin = sanitizeHeaderValue(headersStore.headers.origin)
  if (!origin && referer) {
    try {
      origin = sanitizeHeaderValue(new URL(referer).origin)
    } catch {
      origin = ''
    }
  }
  const acceptLanguage = sanitizeHeaderValue(headersStore.headers['accept-language'])
  const cookie = sanitizeHeaderValue(headersStore.headers.cookie)

  const headerLines = [
    referer ? `referer: ${referer}` : '',
    origin ? `origin: ${origin}` : '',
    acceptLanguage ? `accept-language: ${acceptLanguage}` : '',
    cookie ? `cookie: ${cookie}` : '',
  ].filter(Boolean)
  const headersValue = headerLines.length ? `${headerLines.join('\r\n')}\r\n` : ''
  const cli = `-user_agent ${q(userAgent)} -headers ${q(headersValue)} -i ${q(url)} -c copy -f mp4 ${q(videoTempPath)}` // -c copy required, otherwise, mp4 file size downloaded might different from remote one
  // const cli = `-user_agent "${userAgent}" -headers "sec-fetch-dest: video" -i "${url}" -c copy ${videoLocalUrl}`
  console.log('ffmpeg cli', cli)

  // --- m3u8 stall-at-100% watchdog ---
  // When an m3u8 download reaches ≥95% progress and FFmpeg stops sending
  // log/statistics updates for M3U8_STALL_TIMEOUT_MS, we force-cancel the
  // session and treat the already-written .tmp file as a successful download.
  let forceFinished = false
  let m3u8StallTimer: ReturnType<typeof setTimeout> | null = null
  let currentProgress = 0

  function clearStallTimer() {
    if (m3u8StallTimer) {
      clearTimeout(m3u8StallTimer)
      m3u8StallTimer = null
    }
  }

  /** Reset (or start) the stall timer when progress is ≥ 95% for m3u8. */
  function resetStallTimer(sessionId: number) {
    clearStallTimer()
    if (!urlInfo.isM3u8 || currentProgress < 0.95) return
    m3u8StallTimer = setTimeout(async () => {
      console.log(`m3u8 stall detected at ${(currentProgress * 100).toFixed(1)}% – force finishing`, url)
      debugLog('ForceFinish', 'watchdog triggered (direct save)', { sessionId, currentProgress })

      // Claim session — if another path (e.g. user Force Finish) is already saving, skip.
      if (savingSessionIds.has(sessionId)) {
        debugLog('ForceFinish', 'watchdog: another path is already saving, skipping', { sessionId })
        return
      }
      savingSessionIds.add(sessionId)
      forceFinished = true

      // Direct save: copy .tmp → .mp4 without relying on cancel callback
      try {
        const tmpInfo = await FileSystem.getInfoAsync(videoTempUrl)
        debugLog('ForceFinish', 'watchdog tmp file info', {
          exists: (tmpInfo as any)?.exists,
          size: (tmpInfo as any)?.size ?? 'unknown',
        })
        if ((tmpInfo as any)?.exists) {
          await FileSystem.copyAsync({ from: videoTempUrl, to: videoLocalUrl })
          debugLog('ForceFinish', 'watchdog copyAsync OK')

          const fileInfo = await FileSystem.getInfoAsync(videoLocalUrl)
          const sizeBytes = (fileInfo as any)?.size ?? 0
          const coverImg = `${folder}/${Math.random()}.jpg`
          const coverImgPath = toLocalPath(coverImg)
          await FFmpegKit.execute(`-y -i ${q(videoLocalPath)} -frames:v 1 -update 1 ${q(coverImgPath)}`)

          sqliteStore.exec(
            `INSERT INTO videos (
              title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl, videoRemoteUrl, favorite
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [videoTitle, new Date().getTime(), sizeBytes, duration || 0, coverImg, videoLocalUrl, urlInfo.webUrl, urlInfo.videoUrl, 0],
            () => {
              debugLog('ForceFinish', 'watchdog saved to DB')
              downloadedStore.setDownloadeds([
                { title: videoTitle, dlDate: new Date().getTime(), sizeBytes, duration, coverImg, videoLocalUrl, webUrl: urlInfo.webUrl, videoRemoteUrl: urlInfo.videoUrl, favorite: 0 },
                ...downloadedStore.downloadeds,
              ])
              Toast.show(t('VIDEO_DOWNLOADED'), { duration: Toast.durations.SHORT, position: Toast.positions.CENTER })
            },
          )
        }
      } catch (e) {
        debugLog('ForceFinish', 'watchdog save error', { error: String(e) })
      }

      // Remove from downloading list
      const _downloadings = downloadingStore.downloadings.filter(item => item.videoUrl !== url)
      downloadingStore.setDownloadings(_downloadings)

      // Cancel FFmpeg (fire-and-forget cleanup)
      // Mark as external force so completeCallback just cleans up .tmp
      forceFinishSessionIds.add(sessionId)
      FFmpegKit.cancel(sessionId).catch(e => {
        console.error('watchdog cancel error', e)
      })
      debugLog('ForceFinish', 'watchdog done')
    }, M3U8_STALL_TIMEOUT_MS)
  }

  /** Shared logic for saving a completed download (used by both success and force-finish paths). */
  async function saveCompletedDownload() {
    const tmpInfo = await FileSystem.getInfoAsync(videoTempUrl).catch(() => null)
    debugLog('ForceFinish', 'saveCompletedDownload start', {
      tmpExists: !!(tmpInfo as any)?.exists,
      tmpSize: (tmpInfo as any)?.size ?? 'unknown',
      videoTempUrl,
      videoLocalUrl,
    })
    await FileSystem.moveAsync({ from: videoTempUrl, to: videoLocalUrl }).catch((e) => {
      debugLog('ForceFinish', 'moveAsync error', { error: String(e) })
    })
    FileSystem.getInfoAsync(videoLocalUrl).then(async res=>{
      const sizeBytes = (res as any)?.size ?? 0
      const coverImg = `${folder}/${Math.random()}.jpg`
      const coverImgPath = toLocalPath(coverImg)
      // Generate first frame as cover image of video.
      // `-update 1` prevents image2 "sequence pattern" warnings for single-file output.
      FFmpegKit.execute(`-y -i ${q(videoLocalPath)} -frames:v 1 -update 1 ${q(coverImgPath)}`).finally(()=>{
        sqliteStore.exec(
          `INSERT INTO videos (
            title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl, videoRemoteUrl, favorite
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            videoTitle,
            new Date().getTime(),
            sizeBytes,
            duration || 0,
            coverImg,
            videoLocalUrl,
            urlInfo.webUrl,
            urlInfo.videoUrl,
            0,
          ],
          (result)=>{
          console.log('sqliteStore.exec', result)
          downloadedStore.setDownloadeds([
            {
              title: videoTitle,
              dlDate: new Date().getTime(),
              sizeBytes,
              duration,
              coverImg,
              videoLocalUrl,
              webUrl: urlInfo.webUrl,
              videoRemoteUrl: urlInfo.videoUrl,
              favorite: 0
            },
            ...downloadedStore.downloadeds
          ])
          Toast.show(t('VIDEO_DOWNLOADED'), {
            duration: Toast.durations.SHORT,
            position: Toast.positions.CENTER
          })
        })
      })
    }).catch(e=>{
      console.error('Error getInfoAsync', urlInfo, e)
    })
  }

  FFmpegKit.executeAsync(cli,
    async session => { // completeCallback
      clearStallTimer()
      const sessionId = await session.getSessionId()
      const externalForce = forceFinishSessionIds.has(sessionId)
      if (externalForce) forceFinishSessionIds.delete(sessionId)
      const returnCode = await session.getReturnCode()
      debugLog('ForceFinish', 'completeCallback', {
        sessionId,
        returnCode: returnCode?.getValue?.(),
        isSuccess: ReturnCode.isSuccess(returnCode),
        isCancel: ReturnCode.isCancel(returnCode),
        forceFinished,
        externalForce,
        currentProgress,
        isM3u8: urlInfo.isM3u8,
        url,
      })
      if (externalForce || savingSessionIds.has(sessionId)) {
        // Force finish (user button or watchdog) already saved the file directly.
        // Just clean up the .tmp and skip all other processing.
        console.log('FORCE FINISHED (already saved)', url)
        debugLog('ForceFinish', 'completeCallback: skipping (already saved by direct path)', { sessionId })
        await FileSystem.deleteAsync(videoTempUrl, { idempotent: true }).catch(() => {})
      } else if (ReturnCode.isSuccess(returnCode)) {
        console.log('SUCCESS', url)
        savingSessionIds.add(sessionId)
        await saveCompletedDownload()
      } else if (ReturnCode.isCancel(returnCode)) {
        if (forceFinished) {
          // Fallback: watchdog set forceFinished but somehow missed forceFinishSessionIds
          console.log('FORCE FINISHED (m3u8 stall fallback)', url)
          debugLog('ForceFinish', 'watchdog fallback via forceFinished flag', { sessionId })
          await FileSystem.deleteAsync(videoTempUrl, { idempotent: true }).catch(() => {})
        } else {
          console.log('CANCEL', url)
          await FileSystem.deleteAsync(videoTempUrl, { idempotent: true }).catch(() => {})
          Toast.show(t('VIDEO_CANCELED'), {
            duration: Toast.durations.SHORT,
            position: Toast.positions.CENTER
          })
        }
      } else {
        console.log('ERROR', url)
        debugLog('ForceFinish', 'download ERROR (not cancel, not success)', { sessionId, returnCode: returnCode?.getValue?.() })
        await FileSystem.deleteAsync(videoTempUrl, { idempotent: true }).catch(() => {})
        Toast.show(t('DOWNLOAD_FAILED'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      }
      if (!externalForce) {
        const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==url})
        downloadingStore.setDownloadings(_downloadings)
      }
    }, log => {
      if (!noticeDownloadStart) {
        noticeDownloadStart = true
        Toast.show(t('DOWNLOAD_START'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      }
      // console.log(new Date(), log.getMessage())
      const sessionId = log.getSessionId()
      if ( sessionId && !forceFinishSessionIds.has(sessionId) && !downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
        downloadingStore.setDownloadings(
        [...downloadingStore.downloadings,
          {
            ffmpegSessionId: sessionId,
            title: videoTitle,
            sizeBytes: urlInfo.size,
            duration, // eg: 123.34,
            progress: 0, // 0-1, 1: 100%
            videoUrl: urlInfo.videoUrl, // used to avoid repeat download
            localStorePath: videoLocalUrl,
            isM3u8: urlInfo.isM3u8,
            webUrl: urlInfo.webUrl
          }
        ])
      }
      const message = log.getMessage() || ''

      // Keep using the sniffed duration (urlInfo.duration) unless ffmpeg reports a valid one.
      let durationString: string | undefined
      let timeString: string | undefined
      for (const line of message.split('\n')) {
        if (line.includes('Duration:')) {
          durationString = line.split('Duration:')?.[1]?.split(',')[0]?.trim()
        } else if (line.includes('time=')) {
          timeString = line.split('time=')?.[1]?.split(' ')[0]?.trim()
        }
      }

      if (durationString) {
        const durationMs = parseClockToMs(durationString)
        if (durationMs != null && durationMs > 0) {
          duration = durationMs / 1000
        }
      }

      if (urlInfo.isM3u8 && timeString) {
        const totalDuration = duration || urlInfo.duration || 0
        const timeMs = parseClockToMs(timeString)
        if (totalDuration > 0 && timeMs != null) {
          const progress = Math.max(0, Math.min(1, timeMs / (totalDuration * 1000)))
          currentProgress = progress
          let _downloadings: Downloading[] = []
          let activeSessionId = 0
          for (let downloading of downloadingStore.downloadings || []) {
            if (downloading.videoUrl===url) {
              downloading = {...downloading, progress, duration: totalDuration}
              activeSessionId = downloading.ffmpegSessionId
            }
            _downloadings.push(downloading)
          }
          downloadingStore.setDownloadings(_downloadings)
          // Reset stall timer on every progress update
          if (activeSessionId) resetStallTimer(activeSessionId)
        }
      }
    }, statistics => {
      // console.log(new Date(), 'getBitrate', statistics.getBitrate(), 'getSize', statistics.getSize(), 'getTime', statistics.getTime(), 'getVideoFrameNumber', statistics.getVideoFrameNumber(), 'getVideoQuality', statistics.getVideoQuality())
      // console.log('urlInfo.isM3u8', urlInfo.isM3u8)
      if (urlInfo.isM3u8) return
      const progress = statistics.getSize()/urlInfo.size
      // console.log('progress', progress)
      if (progress<=0) return
      // console.log(new Date(), progress)
      let _downloadings: Downloading[] = []
      for (let downloading of downloadingStore.downloadings || []) {
        if (downloading.videoUrl===url) {
          downloading = {...downloading, progress, duration}
        }
        _downloadings.push(downloading)
      }
      downloadingStore.setDownloadings(_downloadings)
    }
  )
}
