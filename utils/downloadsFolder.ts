import * as FileSystem from 'expo-file-system'

// Centralized downloads folder path (FileSystem uses file:// URIs).
export const downloadsFolder = `${FileSystem.documentDirectory}downloads`

export async function ensureDownloadsFolder() {
  const info = await FileSystem.getInfoAsync(downloadsFolder)
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(downloadsFolder, { intermediates: true })
  }
  return downloadsFolder
}

