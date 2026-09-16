export default {
  expo: {
    runtimeVersion: "1.0.3",
    version: "2609.16.1",
    extra: {
      // Bump for each OTA release: YYMM.DD.N, independent of the native version.
      jsBundleVersion: "2609.16.1",
      // process.env.BUILD_ENV is only effective in the cli, so need to add here for ts code to get BUILD_ENV
      BUILD_ENV: process.env.BUILD_ENV || "production",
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
      buildNumber: "14",
      bundleIdentifier: "com.monikaceng.reactnativeffmpeg",
      infoPlist: {
        UIApplicationSceneManifest: {
          UIApplicationSupportsMultipleScenes: false,
          UISceneConfigurations: {
            UIWindowSceneSessionRoleApplication: [{
              UISceneConfigurationName: "Default Configuration",
              UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate"
            }]
          }
        },
        NSPhotoLibraryAddUsageDescription: "Save videos to album",
        NSPhotoLibraryUsageDescription: "Save videos to album",
        NSCameraUsageDescription: "Used to scan qrcode or take pictures",
        CFBundleAllowMixedLocalizations: true,
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
          NSAllowsArbitraryLoadsInWebContent: true
        }
      }
    },
    splash: {
      backgroundColor: "#000000"
    },
    locales: {
      en: "./languages/en.json",
      ar: "./languages/ar.json",
      es: "./languages/es.json",
      hi: "./languages/hi.json",
      pt: "./languages/pt.json",
      id: "./languages/id.json",
      de: "./languages/de.json",
      ja: "./languages/ja.json",
      ru: "./languages/ru.json",
      it: "./languages/it.json",
      vi: "./languages/vi.json",
      ko: "./languages/ko.json",
      th: "./languages/th.json",
      "zh-Hans": "./languages/zh-Hans.json",
      "zh-Hant": "./languages/zh-Hant.json"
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
