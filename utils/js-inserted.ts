const jsInsert = (muted=false, removeOnClick=true) => { return `
  
window.addEventListener('message', (e)=>{
  window.ReactNativeWebView?.postMessage(e.data)
}, false)

const buildAcceptLanguage = () => {
  const langs = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language].filter(Boolean)
  return langs.filter(Boolean).join(', ')
}

const sendHeaderSnapshot = () => {
  if (window !== window.parent) return
  const payload = {
    'user-agent': navigator.userAgent || '',
    origin: location.origin || '',
    'accept-language': buildAcceptLanguage(),
    cookie: document.cookie || ''
  }
  if (payload.cookie && payload.cookie.length > 4096) {
    payload.cookie = payload.cookie.slice(0, 4096)
  }
  const serialized = JSON.stringify(payload)
  if (window.__VC_HEADERS__ === serialized) return
  window.__VC_HEADERS__ = serialized
  window.ReactNativeWebView?.postMessage(serialized)
}

setInterval(()=>{
  sendHeaderSnapshot()
  const title = document.querySelector('title').innerText?.trim()

  const videoElems = document.getElementsByTagName('video')
  for (const videoElem of videoElems || []) {
    ${muted?'videoElem.muted = "muted"':''}
    const videoUrl = videoElem.src?.trim()
    if (videoUrl && 0!==videoUrl.toLowerCase().indexOf('blob:')) {
      if (window===window.parent) {
        window.ReactNativeWebView?.postMessage(JSON.stringify({from: 'src', video: videoUrl, title}))
      } else {
        window.parent?.postMessage(JSON.stringify({from: 'src', video: videoUrl, title}), '*')
      }
    }
    for (const courceElem of videoElem.getElementsByTagName('source') || []) {
      const videoUrl = courceElem.src?.trim()
      if (videoUrl && 0!==videoUrl.toLowerCase().indexOf('blob:')) {
        if (window===window.parent) {
          window.ReactNativeWebView?.postMessage(JSON.stringify({from: 'src', video: videoUrl, title}))
        } else {
          window.parent?.postMessage(JSON.stringify({from: 'src', video: videoUrl, title}), '*')
        }
      }
    }
    if (!videoElem.playsInline) videoElem.playsInline = 'playsInline'
  }

  const aElems = document.querySelectorAll('a')
  for (const aElem of aElems) {
    if (
      ${removeOnClick} &&
      aElem.onclick?.toString()?.toLowerCase()?.replace(/ /g, '').includes('open(') &&
      0!==aElem.href?.trim()?.indexOf('javascript')
    ) {
      aElem.removeAttribute('onClick')
    }
  }

  for (const img of document.querySelectorAll('img') || []) {
    if ('none' === img.style.pointerEvents) img.style.removeProperty('pointer-events')
  }
}, 1000)

XMLHttpRequest.prototype.realSend = XMLHttpRequest.prototype.send
XMLHttpRequest.prototype.send = function(value) {
  this.addEventListener("progress", ()=>{
    const contentType = this.getResponseHeader('Content-Type')
    const url = this.responseURL
    const contentLength = this.getResponseHeader('content-length')
    console.log('xhr', contentType, contentLength, url)
    if (
      (
        ['application/x-mpegURL'.toLowerCase(), 'application/vnd.apple.mpegURL'.toLowerCase()].includes(contentType?.trim()?.toLowerCase()) || 
        ( 0===contentType?.trim()?.toLowerCase()?.indexOf('video/') && 'video/MP2T'.toLowerCase()!==contentType?.trim()?.toLowerCase())
      ) && '.m4s'!==url?.trim()?.toLowerCase()?.slice(-4)
    ) {
      const title = document.querySelector('title').innerText?.trim()
      const msgToPost = JSON.stringify({contentType, contentLength, from: 'xhr', video: url, title})
      if (window===window.parent) {
        window.ReactNativeWebView?.postMessage(msgToPost)
      } else {
        window.parent?.postMessage(msgToPost, '*')
      }
    }
  }, false)
  this.realSend(value)
}

const {fetch: origFetch} = window
window.fetch = async (...args) => {
  const response = await origFetch(...args)
  const contentType = response.headers.get('Content-Type')
  const contentLength = response.headers.get('content-length')
  const url = response.url
  console.log('fetch', contentType, contentLength, url)
  if (
    ['application/x-mpegURL'.toLowerCase(), 'application/vnd.apple.mpegURL'.toLowerCase()].includes(contentType?.trim()?.toLowerCase()) || 
    ( 0===contentType?.trim()?.toLowerCase()?.indexOf('video/') && 'video/MP2T'.toLowerCase()!==contentType?.trim()?.toLowerCase())
  ) {
    const title = document.querySelector('title').innerText?.trim()
    const msgToPost = JSON.stringify({contentType, contentLength, from: 'fetch', video: url, title})
    if (window===window.parent) {
      window.ReactNativeWebView?.postMessage(msgToPost)
    } else {
      window.parent?.postMessage(msgToPost, '*')
    }
  }
  return response
}

sendHeaderSnapshot() // only send parent headers

`
}

export default jsInsert
