export default function generateHeadersForFfmpeg(headers: Record<string, string|undefined>): string {
  let headersForFfmpeg = ''
  for (const name in headers) {
    if (!headers[name]) continue
    headersForFfmpeg += ` -headers "${name}: ${headers[name]}" `
  }
  return headersForFfmpeg
}