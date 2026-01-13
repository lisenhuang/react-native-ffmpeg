export type Headers = Record<string, string|undefined>
export default function getRespHeaders(
  url:string, 
  reqHeaders:Headers={}, 
  sniffWebUrl: string,
  respHeaderKeys:string[]=['content-length', 'content-type'],
): Promise<{headers: Headers, sniffWebUrl: string}> {
  return new Promise((resolve, reject)=>{
    const respHeaders:Headers = {}
    const request = new XMLHttpRequest()
    request.onreadystatechange = () => {
      if (request.readyState===XMLHttpRequest.HEADERS_RECEIVED) { // 2
        for (const respHeaderKey of respHeaderKeys) {
          respHeaders[respHeaderKey] = request.getResponseHeader(respHeaderKey)||''
        }
        resolve({headers: respHeaders, sniffWebUrl})
        request.abort() // must in the end
        return
      } else if(request.readyState===XMLHttpRequest.DONE) { // 4
        reject(request.statusText)
      }
    }
    // Use GET + abort after headers to work with servers that don't support HEAD.
    request.open('GET', url)
    for (const name in reqHeaders) {
      // must call it after calling open(), but before calling send():
      // https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/setRequestHeader
      request.setRequestHeader(name, reqHeaders[name]||'')
    }
    request.send()
  })
}