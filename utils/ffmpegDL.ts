import { FFmpegKit, ReturnCode } from "ffmpeg-kit-react-native"
import Toast from "react-native-root-toast"
import { ListData } from "../components/Sniffs"
import DownloadedStore from "../stores/DownloadedStore"
import DownloadingStore, { Downloading } from "../stores/DownloadingStore"
import HeadersStore from "../stores/HeadersStore"
import * as FileSystem from 'expo-file-system'
import SqliteStore from "../stores/SqliteStore"
import "../i18n.config"
import { t } from 'i18next'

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

/**
 * Force-finish a running FFmpeg download: cancel the session and save
 * whatever has been downloaded so far as a completed video.
 */
export function forceFinishDownload(sessionId: number) {
  forceFinishSessionIds.add(sessionId)
  FFmpegKit.cancel(sessionId).catch(e => {
    console.error('forceFinishDownload cancel error', e)
  })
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
    m3u8StallTimer = setTimeout(() => {
      console.log(`m3u8 stall detected at ${(currentProgress * 100).toFixed(1)}% – force finishing`, url)
      forceFinished = true
      FFmpegKit.cancel(sessionId).catch(e => {
        console.error('force-finish cancel error', e)
      })
    }, M3U8_STALL_TIMEOUT_MS)
  }

  /** Shared logic for saving a completed download (used by both success and force-finish paths). */
  async function saveCompletedDownload() {
    await FileSystem.moveAsync({ from: videoTempUrl, to: videoLocalUrl }).catch(() => {})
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
      if (ReturnCode.isSuccess(returnCode)) {
        console.log('SUCCESS', url)
        await saveCompletedDownload()
      } else if (ReturnCode.isCancel(returnCode)) {
        if (forceFinished || externalForce) {
          // watchdog or user force-finish – treat the partial file as complete
          console.log('FORCE FINISHED', externalForce ? '(user)' : '(m3u8 stall)', url)
          await saveCompletedDownload()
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
        await FileSystem.deleteAsync(videoTempUrl, { idempotent: true }).catch(() => {})
        Toast.show(t('DOWNLOAD_FAILED'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      }
      const _downloadings = downloadingStore.downloadings.filter(item=>{return item.videoUrl!==url})
      downloadingStore.setDownloadings(_downloadings)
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
      if ( sessionId && !downloadingStore.downloadings.find(item=>{return item.videoUrl===url}) ) {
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
