import convertAbsoluteUrl from "./convertAbsoluteUrl"
import getRespHeaders from "./getRespHeaders"
import {Headers} from './getRespHeaders'
type M3u8Info = {
  url: string,
  size: number,
  duration: number
}

type M3u8Parser = {
  playlists?: {
    uri: string
  }[],
  segments: {
    uri: string,
    duration: number
  }[]
}
export default async function getM3u8UrlInfos(url: string, reqHeaders: Headers={}, sniffWebUrl: string): Promise<M3u8Info[]> {
  const m3u8Infos:M3u8Info[] = []
  try {
    const data = await fetchText(url, reqHeaders)
    const parsed = parseM3u8(data)
    if (parsed.playlists?.length) {
      for (const playlist of parsed.playlists) {
        const url2 = convertAbsoluteUrl(url, playlist.uri)
        const data2 = await fetchText(url2, reqHeaders)
        const parsed2 = parseM3u8(data2)
        if (parsed2.segments?.length) {
          m3u8Infos.push(await getM3u8UrlInfo(url2, parsed2, reqHeaders, sniffWebUrl))
        }
      }
    } else if (parsed.segments?.length) {
      m3u8Infos.push(await getM3u8UrlInfo(url, parsed, reqHeaders, sniffWebUrl))
    }
  } catch {
    // ignore
  }
  return m3u8Infos
}

async function fetchText(url: string, reqHeaders: Headers={}) {
  const headers: Record<string, string> = {}
  for (const key in reqHeaders) {
    const value = reqHeaders[key]
    if (value != null) headers[key] = value
  }
  const res = await fetch(url, { headers })
  return await res.text()
}

function getM3u8UrlInfo(url: string, parsed: M3u8Parser, reqHeaders: Headers={}, sniffWebUrl: string): Promise<M3u8Info> {
  return new Promise(async (resolve)=>{
    let duration = 0
    for (const segment of parsed.segments||[]) {
      duration += segment.duration
    }
    let ts0Url = parsed.segments?.[0]?.uri?.trim()
    if (ts0Url) {
      console.log({url, ts0Url})
      ts0Url = convertAbsoluteUrl(url, ts0Url)
      console.log({ts0Url})
      try {
        const respHeaders = await getRespHeaders(ts0Url, reqHeaders, sniffWebUrl) as {headers: Headers, sniffWebUrl: string}
        const headers = respHeaders.headers
        const ts0Size = headers?.['content-length'] || headers?.['Content-Length'] || '0'
        const size = Number( ts0Size ) * (parsed.segments?.length||0)
        resolve({url, size, duration})
      } catch(e:any){
        console.error('get .ts headers error', e)
        resolve({url, size: 0, duration})
      }
      return
    }
    resolve({url, size: 0, duration})
  })
}

function parseM3u8(manifest: string):M3u8Parser {
  const m3u8Parser = require('m3u8-parser')
  const parser = new m3u8Parser.Parser()
  parser.push(manifest)
  parser.end()
  return parser.manifest
}