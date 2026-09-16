/** iOS can change the sandbox UUID when an app is updated or restored. */
export function resolveDownloadUri(uri: string, documentDirectory: string): string {
  if (!uri || !documentDirectory) return uri
  if (!uri.startsWith('file://') && !uri.startsWith('/')) return uri
  const marker = '/Documents/downloads/'
  const index = uri.lastIndexOf(marker)
  if (index < 0) return uri
  const filename = uri.slice(index + marker.length)
  if (!filename || filename.split('/').some(segment => segment === '..')) return uri
  return `${documentDirectory.replace(/\/+$/, '')}/downloads/${filename}`
}
