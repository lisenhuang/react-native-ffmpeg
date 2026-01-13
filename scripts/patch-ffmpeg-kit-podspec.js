const fs = require("fs");
const path = require("path");

/**
 * ffmpeg-kit-react-native depends on CocoaPods specs hosted by Arthenica.
 * Those binaries were removed (FFmpegKit retired), so pod install fails with 404s.
 *
 * This patch rewires the iOS `https` subspec dependency to a community mirror podspec
 * that still hosts the same xcframework zip:
 *   ffmpeg-kit-ios-https -> snnafi-ffmpeg-kit-ios-https
 *
 * Keeping this as a postinstall patch makes `expo prebuild` reproducible.
 */

const podspecPath = path.join(
  __dirname,
  "..",
  "node_modules",
  "ffmpeg-kit-react-native",
  "ffmpeg-kit-react-native.podspec"
);

if (!fs.existsSync(podspecPath)) {
  console.warn(`[patch-ffmpeg-kit] Skipping (podspec not found): ${podspecPath}`);
  process.exit(0);
}

const original = fs.readFileSync(podspecPath, "utf8");
let patched = original;

patched = patched.replace(
  /ss\.dependency 'ffmpeg-kit-ios-https',\s*"6\.0"/g,
  `ss.dependency 'snnafi-ffmpeg-kit-ios-https', "6.0"`
);

patched = patched.replace(
  /ss\.dependency 'ffmpeg-kit-ios-https',\s*"6\.0\.LTS"/g,
  `ss.dependency 'snnafi-ffmpeg-kit-ios-https', "6.0.LTS"`
);

if (patched === original) {
  console.log("[patch-ffmpeg-kit] No changes needed.");
  process.exit(0);
}

fs.writeFileSync(podspecPath, patched);
console.log("[patch-ffmpeg-kit] Patched ffmpeg-kit-react-native podspec to use snnafi mirror pods.");

