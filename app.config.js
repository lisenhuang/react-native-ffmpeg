export default {
  expo: {
    runtimeVersion: "1.0.0",
    version: "2.0.0",
    extra: {
      jsBundleVersion: "2026.01.22.0012",
      apiBaseUrl: process.env.API_BASE_URL || "https://video-cache.com", // API_BASE_URL was set in the eas.json
      eas: {
        projectId: "2fa96fb1-5585-43f6-bf78-ce94b2842f5d"
      }
    },
    plugins: [
      [
        "@config-plugins/ffmpeg-kit-react-native",
        {
          package: "https"
        }
      ],
      [
        "react-native-permissions",
        {
          iosPermissions: [
            "PhotoLibraryAddOnly"
          ]
        }
      ],
      [
        "expo-build-properties",
        {
          ios: {
            deploymentTarget: "15.1"
          }
        }
      ],
      "expo-video",
      "expo-web-browser"
    ],
    name: "Video Cache",
    slug: "video-cacher",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    newArchEnabled: false,
    updates: {
      fallbackToCacheTimeout: 0,
      checkAutomatically: "ON_LOAD",
      url: "https://u.expo.dev/2fa96fb1-5585-43f6-bf78-ce94b2842f5d"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    ios: {
      supportsTablet: true,
      buildNumber: "12",
      bundleIdentifier: "com.monikaceng.reactnativeffmpeg",
      infoPlist: {
        NSPhotoLibraryAddUsageDescription: "Save videos to album",
        NSPhotoLibraryUsageDescription: "Save videos to album",
        NSCameraUsageDescription: "Used to scan qrcode or take pictures",
        CFBundleAllowMixedLocalizations: true,
        ...(process.env.BUILD_ENV === "dev" && { CFBundleDisplayName: "VideoCache Dev" })
      }
    },
    splash: {
      backgroundColor: "#000000"
    },
    locales: {
      "en": "./languages/en.json",
      "zh-Hans": "./languages/zh-Hans.json",
      "zh-Hant": "./languages/zh-Hant.json",
      "ar": "./languages/ar.json",
      "es": "./languages/es.json",
      "hi": "./languages/hi.json",
      "pt": "./languages/pt.json",
      "id": "./languages/id.json",
      "de": "./languages/de.json",
      "ja": "./languages/ja.json",
      "ru": "./languages/ru.json",
      "it": "./languages/it.json",
      "vi": "./languages/vi.json",
      "ko": "./languages/ko.json",
      "th": "./languages/th.json"
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#000000"
      },
      package: "com.video.cache.app"
    }
  }
}