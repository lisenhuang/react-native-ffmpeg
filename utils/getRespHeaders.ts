import axios from "axios"

export type Headers = Record<string, string|undefined>
export default function getRespHeaders(
  url:string, 
  reqHeaders:Headers={}, 
  sniffWebUrl: string,
  respHeaderKeys:string[]=['content-length', 'content-type'],
): Promise<{headers: Headers, sniffWebUrl: string}> {
  return new Promise((resolve, reject)=>{
    let respHeaders:Headers = {}
    axios(
      url,
      {
        method: 'HEAD',
        headers: reqHeaders
      }
    ).then(({headers})=>{
      respHeaders = JSON.parse(JSON.stringify(headers))
      resolve({headers: respHeaders, sniffWebUrl})
    }).catch((error)=>{
      // console.error('error axios getRespHeaders', error)
      const request = new XMLHttpRequest()
      request.onreadystatechange = (e) => {
        // console.log('request.readyState', request.readyState)
        if (request.readyState===XMLHttpRequest.HEADERS_RECEIVED) { // 2
          for (const respHeaderKey of respHeaderKeys) {
            respHeaders[respHeaderKey] = request.getResponseHeader(respHeaderKey)||''
          }
          // console.log({headers: respHeaders, sniffWebUrl})
          resolve({headers: respHeaders, sniffWebUrl})
          request.abort() // must in the end
          return
        } else if(request.readyState===XMLHttpRequest.DONE) { // 4
          reject(request.statusText)
        }
      }
      request.open('GET', url)
      for (const name in reqHeaders) {
        // must call it after calling open(), but before calling send(): 
        // https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/setRequestHeader
        request.setRequestHeader(name, reqHeaders[name]||'')
      }
      request.send()
    })
  })
}