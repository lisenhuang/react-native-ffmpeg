const jsInsert = (muted=false, removeOnClick=true) => { return `
  
window.addEventListener('message', (e)=>{
  window.ReactNativeWebView?.postMessage(e.data)
}, false)

setInterval(()=>{
  const videoElems = document.getElementsByTagName('video')
  for (const videoElem of videoElems || []) {
    ${muted?'videoElem.muted = "muted"':''}
    const videoUrl = videoElem.src?.trim()
    if (videoUrl && 0!==videoUrl.toLowerCase().indexOf('blob:')) {
      if (window===window.parent) {
        window.ReactNativeWebView?.postMessage(JSON.stringify({from: 'src', video: videoUrl}))
      } else {
        window.parent?.postMessage(JSON.stringify({from: 'src', video: videoUrl}), '*')
      }
    }
    for (const courceElem of videoElem.getElementsByTagName('source') || []) {
      const videoUrl = courceElem.src?.trim()
      if (videoUrl && 0!==videoUrl.toLowerCase().indexOf('blob:')) {
        if (window===window.parent) {
          window.ReactNativeWebView?.postMessage(JSON.stringify({from: 'src', video: videoUrl}))
        } else {
          window.parent?.postMessage(JSON.stringify({from: 'src', video: videoUrl}), '*')
        }
      }
    }
  }

  const titleNode = document.querySelector('title')
  const title = titleNode.innerText?.trim()
  if (title) {
    window.ReactNativeWebView?.postMessage(JSON.stringify({title}))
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
      const msgToPost = JSON.stringify({contentType, contentLength, from: 'xhr', video: url})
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
    const msgToPost = JSON.stringify({contentType, contentLength, from: 'fetch', video: url})
    if (window===window.parent) {
      window.ReactNativeWebView?.postMessage(msgToPost)
    } else {
      window.parent?.postMessage(msgToPost, '*')
    }
  }
  return response
}

const userAgentMsg = JSON.stringify({'user-agent': navigator.userAgent})
// const hrefMsg = JSON.stringify({href: location.href})
window.ReactNativeWebView?.postMessage(userAgentMsg) // only send parents' ua
// window.ReactNativeWebView?.postMessage(hrefMsg) // only send parents' href

`
}

export default jsInsert