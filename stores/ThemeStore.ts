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

  get theme() {
    if (this.dark) {
      return {...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: primaryColor,
          accent: primaryColor,
          // surface: primaryColor, // tab bar and bottom bar
          secondaryBackground: '#272727'
        }
      }
    }
    return {...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        primary: primaryColor,
        accent: primaryColor,
        secondaryBackground: '#ffffff'
      }
    }
  }
}