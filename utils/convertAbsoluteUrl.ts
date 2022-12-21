const Url = require('url-parse')
import { URL } from 'react-native-url-polyfill'
export default function convertAbsoluteUrl(fullUrl: string, relativeUrl: string):string {
  let url = new Url(fullUrl)
  let pathname = url?.pathname
  const splited = pathname.split('/')
  let urlConverted = relativeUrl
  if (''!==splited.pop()) {
    pathname = ''
    for (const key in splited) {
      if (Number(key) < splited.length) {
        pathname += `/${splited[key]}`
      }
    }
  }
  if (0===relativeUrl?.trim()?.indexOf('/')) {
    urlConverted = `${url?.origin}${relativeUrl}`
  } else {
    urlConverted = `${url?.origin}${pathname}/${relativeUrl}`
  }
  urlConverted = new URL(urlConverted).toString() // filter ../../../
  const protocol = (new Url(urlConverted)).protocol
  urlConverted = `${protocol}//` + urlConverted.replace(`${protocol}//`, '').replace(/\/{2,}/g, '/') // filter //////
  return urlConverted
}