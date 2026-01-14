import { action, makeObservable, observable } from "mobx"
import { MD3LightTheme as DefaultTheme, MD3DarkTheme as DarkTheme } from "react-native-paper"
import {Appearance} from 'react-native'

export const primaryColor = '#FF9100'

export default class ThemeStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  dark = Appearance.getColorScheme() === 'dark'

  @action
  setDark(dark: boolean) {
    this.dark = dark
  }

  @action
  reset() {
    this.dark = Appearance.getColorScheme() === 'dark'
  }

  get theme() {
    if (this.dark) {
      return {...DarkTheme,
        // colors: {
        //   ...DarkTheme.colors,
        //   primary: primaryColor,
        //   accent: primaryColor,
        //   // surface: primaryColor, // tab bar and bottom bar
        //   secondaryBackground: '#272727'
        // }
        "colors": {
          "keyboardToobarBg": 'rgb(77, 75, 74)',
          "primary": "rgb(255, 183, 120)",
          "onPrimary": "rgb(76, 39, 0)",
          "primaryContainer": "rgb(108, 58, 0)",
          "onPrimaryContainer": "rgb(255, 220, 193)",
          "secondary": "rgb(226, 192, 165)",
          "onSecondary": "rgb(65, 44, 25)",
          "secondaryContainer": "rgb(90, 66, 45)",
          "onSecondaryContainer": "rgb(255, 220, 193)",
          "tertiary": "rgb(195, 203, 152)",
          "onTertiary": "rgb(45, 51, 14)",
          "tertiaryContainer": "rgb(67, 74, 34)",
          "onTertiaryContainer": "rgb(223, 231, 178)",
          "error": "rgb(255, 180, 171)",
          "onError": "rgb(105, 0, 5)",
          "errorContainer": "rgb(147, 0, 10)",
          "onErrorContainer": "rgb(255, 180, 171)",
          "background": "rgb(32, 27, 23)",
          "onBackground": "rgb(236, 224, 218)",
          "surface": "rgb(32, 27, 23)",
          "onSurface": "rgb(236, 224, 218)",
          "surfaceVariant": "rgb(81, 68, 58)",
          "onSurfaceVariant": "rgb(214, 195, 182)",
          "outline": "rgb(158, 142, 130)",
          "outlineVariant": "rgb(81, 68, 58)",
          "shadow": "rgb(0, 0, 0)",
          "scrim": "rgb(0, 0, 0)",
          "inverseSurface": "rgb(236, 224, 218)",
          "inverseOnSurface": "rgb(53, 47, 43)",
          "inversePrimary": "rgb(142, 78, 0)",
          "elevation": {
            "level0": "transparent",
            "level1": "rgb(43, 35, 28)",
            "level2": "rgb(50, 40, 31)",
            "level3": "rgb(57, 44, 34)",
            "level4": "rgb(59, 46, 35)",
            "level5": "rgb(63, 49, 37)"
          },
          "surfaceDisabled": "rgba(236, 224, 218, 0.12)",
          "onSurfaceDisabled": "rgba(236, 224, 218, 0.38)",
          "backdrop": "rgba(58, 46, 37, 0.4)"
        }
      }
    }
    return {...DefaultTheme,
      // colors: {
      //   ...DefaultTheme.colors,
      //   primary: primaryColor,
      //   accent: primaryColor,
      //   secondaryBackground: '#ffffff'
      // }
      "colors": {
        "keyboardToobarBg": 'rgb(173, 175, 184)',
        "primary": "rgb(142, 78, 0)",
        "onPrimary": "rgb(255, 255, 255)",
        "primaryContainer": "rgb(255, 220, 193)",
        "onPrimaryContainer": "rgb(46, 21, 0)",
        "secondary": "rgb(115, 89, 67)",
        "onSecondary": "rgb(255, 255, 255)",
        "secondaryContainer": "rgb(255, 220, 193)",
        "onSecondaryContainer": "rgb(42, 23, 6)",
        "tertiary": "rgb(90, 98, 56)",
        "onTertiary": "rgb(255, 255, 255)",
        "tertiaryContainer": "rgb(223, 231, 178)",
        "onTertiaryContainer": "rgb(24, 30, 0)",
        "error": "rgb(186, 26, 26)",
        "onError": "rgb(255, 255, 255)",
        "errorContainer": "rgb(255, 218, 214)",
        "onErrorContainer": "rgb(65, 0, 2)",
        "background": "rgb(255, 251, 255)",
        "onBackground": "rgb(32, 27, 23)",
        "surface": "rgb(255, 251, 255)",
        "onSurface": "rgb(32, 27, 23)",
        "surfaceVariant": "rgb(242, 223, 209)",
        "onSurfaceVariant": "rgb(81, 68, 58)",
        "outline": "rgb(131, 116, 105)",
        "outlineVariant": "rgb(214, 195, 182)",
        "shadow": "rgb(0, 0, 0)",
        "scrim": "rgb(0, 0, 0)",
        "inverseSurface": "rgb(53, 47, 43)",
        "inverseOnSurface": "rgb(250, 239, 232)",
        "inversePrimary": "rgb(255, 183, 120)",
        "elevation": {
          "level0": "transparent",
          "level1": "rgb(249, 242, 242)",
          "level2": "rgb(246, 237, 235)",
          "level3": "rgb(243, 232, 227)",
          "level4": "rgb(241, 230, 224)",
          "level5": "rgb(239, 227, 219)"
        },
        "surfaceDisabled": "rgba(32, 27, 23, 0.12)",
        "onSurfaceDisabled": "rgba(32, 27, 23, 0.38)",
        "backdrop": "rgba(58, 46, 37, 0.4)"
      }
    }
  }
}
