import axios from "axios"
import convertAbsoluteUrl from "./convertAbsoluteUrl"
type M3u8Info = {
  url: string,
  size: number,
  duration: number
}
type Headers = {'content-length'?: string, 'Content-Length'?: string}
type M3u8Parser = {
  playlists?: {
    uri: string
  }[],
  segments: {
    uri: string,
    duration: number
  }[]
}
export default function getM3u8UrlInfos(url: string): Promise<M3u8Info[]> {
  let m3u8Infos:M3u8Info[] = []
  return new Promise((resolve)=>{
    axios.get(url).then(async ({data})=>{
      const parsed = parseM3u8(data)
      // console.log('parsed 1', JSON.stringify(parsed))
      // console.log('parsed.playlists', parsed.playlists)
      if (parsed.playlists?.length && parsed.playlists?.length>0) {
        for (const playlist of parsed.playlists) {
          let url2 = convertAbsoluteUrl(url, playlist.uri)
          const data = (await axios.get(url2))?.data
          const parsed = parseM3u8(data)
          if (parsed.segments?.length>0) {
            m3u8Infos.push(await getM3u8UrlInfo(url2, parsed))
          }
        }
      } else if (parsed.segments?.length>0) {
        m3u8Infos.push(await getM3u8UrlInfo(url, parsed))
      }
      resolve(m3u8Infos)
    }).catch(e=>{
      resolve(m3u8Infos)
    })
  })
}

function getM3u8UrlInfo(url: string, parsed: M3u8Parser): Promise<M3u8Info> {
  return new Promise(async (resolve)=>{
    let duration = 0
    for (const segment of parsed.segments||[]) {
      duration += segment.duration
    }
    let ts0Url = parsed.segments?.[0]?.uri?.trim()
    if (ts0Url) {
      ts0Url = convertAbsoluteUrl(url, ts0Url)
      let headers: Headers|undefined
      try {
        headers = (await axios(ts0Url, {method: 'HEAD'}))?.headers as Headers
        const ts0Size = headers?.['content-length'] || headers?.['Content-Length'] || '0'
        const size = Number( ts0Size ) * (parsed.segments?.length||0)
        resolve({url, size, duration})
      } catch(e:any){
        console.error('get .ts headers error 1', e.getMessage())
      }
    }
  })
}

function parseM3u8(manifest: string):M3u8Parser {
  const m3u8Parser = require('m3u8-parser')
  const parser = new m3u8Parser.Parser()
  parser.push(manifest)
  parser.end()
  return parser.manifest
}