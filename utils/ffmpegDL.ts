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
  let msg = ''
  const videoLocalUrl = `${folder}/${Math.random()}.mp4`
  let noticeDownloadStart = false
  const userAgent = headersStore.headers['user-agent'] || ''
  const cli = `-user_agent "${userAgent}" -headers "referer: ${urlInfo.webUrl}" -i "${url}" -c copy ${videoLocalUrl}` // -c copy required, otherwise, mp4 file size downloaded might different from remote one
  // const cli = `-user_agent "${userAgent}" -headers "sec-fetch-dest: video" -i "${url}" -c copy ${videoLocalUrl}`
  console.log('ffmpeg cli', cli)
  FFmpegKit.executeAsync(cli,
    async session => { // completeCallback
      const returnCode = await session.getReturnCode()
      if (ReturnCode.isSuccess(returnCode)) {
        console.log('SUCCESS', url)
        FileSystem.getInfoAsync(videoLocalUrl).then(async res=>{
          const coverImg = `${folder}/${Math.random()}.jpg`
          FFmpegKit.execute(`-i ${videoLocalUrl} -vframes 1 ${coverImg}`).finally(()=>{ // generate first frame as cover image of video
            sqliteStore.exec(`INSERT INTO videos (title, dlDate, sizeBytes, duration, coverImg, videoLocalUrl, webUrl)
            VALUES (
              '${videoTitle?.replace(/\'/g, `"`)}', 
              ${new Date().getTime()}, 
              ${res.size||0},
              ${duration||0},
              '${coverImg?.replace(/\'/g, `"`)}', 
              '${videoLocalUrl?.replace(/\'/g, `"`)}',
              '${urlInfo.webUrl?.replace(/\'/g, `"`)}'
            )`, (result)=>{
              console.log('sqliteStore.exec', result)
              downloadedStore.setDownloadeds([
                {
                  title: videoTitle, 
                  dlDate: new Date().getTime(), 
                  sizeBytes: res.size||0, 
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
      } else if (ReturnCode.isCancel(returnCode)) {
        console.log('CANCEL', url)
        Toast.show(t('VIDEO_CANCELED'), {
          duration: Toast.durations.SHORT,
          position: Toast.positions.CENTER
        })
      } else {
        console.log('ERROR', url)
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
      msg += log.getMessage()
      const msgLines = msg.split('\n')
      let durationString = ''
      let time = ''
      for (const key in msgLines||[]) {
        const line = msgLines[key]
        if (line.includes('Duration:')) {
          // console.log('Duration:', line)
          durationString = line.split('Duration:')?.[1]?.split(',')[0]?.trim()
        } else if (line.includes('time=')) {
          // console.log('time=', line)
          time = line.split('time=')?.[1]?.split(' ')[0]?.trim()
        }
      }
      duration = new Date(`1970-01-01T${durationString}Z`).getTime()/1000
      if (isNaN(duration)) duration = 0
      if (duration>0 && time && urlInfo.isM3u8) {
        const progress = new Date(`1970-01-01T${time}Z`).getTime()/(duration*1000)
        // console.log(sessionId, (progress*100).toFixed(2)+'%' )
        let _downloadings: Downloading[] = []
        for (let downloading of downloadingStore.downloadings || []) {
          if (downloading.videoUrl===url) {
            downloading = {...downloading, progress, duration}
          }
          _downloadings.push(downloading)
        }
        downloadingStore.setDownloadings(_downloadings)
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