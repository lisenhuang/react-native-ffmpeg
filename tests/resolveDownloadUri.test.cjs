const { test } = require('node:test')
const assert = require('node:assert/strict')
const { resolveDownloadUri } = require('../utils/resolveDownloadUri.ts')

const documents = 'file:///var/mobile/Containers/Data/Application/NEW/Documents/'

test('existing videos and thumbnails survive an iOS sandbox UUID change', () => {
  for (const filename of ['video.mp4', 'cover.jpg', 'holiday%20video.mp4']) {
    assert.equal(
      resolveDownloadUri(`file:///var/mobile/Containers/Data/Application/OLD/Documents/downloads/${filename}`, documents),
      `${documents}downloads/${filename}`
    )
  }
})

test('handles legacy absolute paths and already migrated paths', () => {
  const current = `${documents}downloads/video.mp4`
  assert.equal(resolveDownloadUri('/old/Documents/downloads/video.mp4', documents), current)
  assert.equal(resolveDownloadUri(current, documents), current)
  assert.equal(resolveDownloadUri(current, documents.slice(0, -1)), current)
})

test('preserves remote, Android, unrelated, and missing paths', () => {
  for (const uri of ['', 'https://example.com/Documents/downloads/video.mp4',
    'file:///data/user/0/app/files/downloads/video.mp4', 'file:///tmp/video.mp4',
    'file:///old/Documents/downloads/../private.mp4']) {
    assert.equal(resolveDownloadUri(uri, documents), uri)
  }
  assert.equal(resolveDownloadUri('file:///old/Documents/downloads/video.mp4', ''),
    'file:///old/Documents/downloads/video.mp4')
})
