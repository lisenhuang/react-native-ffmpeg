# iOS native player compatibility

`VideoView.swift` is based on `expo-video` 2.2.2. The postinstall script validates
the upstream version and source checksum, then installs this replacement.

The patch attaches `AVPlayerViewController` as a child before loading its view,
balances appearance transitions, and keeps layout updates from taking AVKit's
view out of fullscreen. Apple still provides all playback controls.

References:

- https://github.com/expo/expo/issues/48345 (reported iOS 27 symptom, not a confirmed upstream fix)
- https://developer.apple.com/library/archive/featuredarticles/ViewControllerPGforiPhoneOS/ImplementingaContainerViewController.html

The checked-in iOS project also uses a scene delegate for the iOS 27 SDK. Preserve
the native changes when running Expo prebuild; do not regenerate `ios` with
`--clean` without migrating them. The Podfile aligns pod deployment targets and
patches fmt 11's Apple clang 21 incompatibility during `pod install`.

Validation:

```sh
npm run typecheck
node --experimental-strip-types --test tests/resolveDownloadUri.test.cjs
npm run postinstall
xcodebuild -workspace ios/VideoCache.xcworkspace -scheme VideoCache \
  -configuration Release -destination 'generic/platform=iOS' build
```

On an iOS 27 device, verify native play/pause, backward/forward skipping, seeking,
fullscreen entry/exit, rotation, and repeat opening/closing of videos. Also verify
sharing without login, playback beyond five minutes, and existing downloads after
installing over the previous build. Compilation alone does not verify AVKit UI.
