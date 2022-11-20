const Url = require('url-parse')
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
  return urlConverted
}