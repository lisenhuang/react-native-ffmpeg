const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')

// Keep the native AVKit containment fix reproducible for local and EAS builds.
// Fail on dependency drift instead of silently shipping an unpatched player.
const root = path.join(__dirname, '..')
const packageRoot = path.join(root, 'node_modules', 'expo-video')
const version = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')).version
if (version !== '2.2.2') {
  throw new Error(`Review the AVKit containment patch before using expo-video ${version}`)
}
const target = path.join(packageRoot, 'ios', 'VideoView.swift')
const replacement = fs.readFileSync(path.join(root, 'patches', 'VideoView.swift'))
const current = fs.readFileSync(target)
if (current.equals(replacement)) {
  console.log('[patch-expo-video] AVKit containment patch already applied.')
} else {
  const checksum = createHash('sha256').update(current).digest('hex')
  if (checksum !== '11947c2c9d025833c6280d746e1db9c279b3c54986282836f03c666a14b29c2d') {
    throw new Error('Unexpected expo-video source. Review it before replacing VideoView.swift.')
  }
  fs.writeFileSync(target, replacement)
  console.log('[patch-expo-video] Applied AVKit containment patch.')
}
