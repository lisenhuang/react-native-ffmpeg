import React from "react";
import CounterStore from "./CounterStore"
import DownloadingStore from './DownloadingStore'
import DownloadedStore from "./DownloadedStore"
import SqliteStore from "./SqliteStore"
import SettingStore from "./SettingStore"
import HeadersStore from "./HeadersStore"
import ThemeStore from "./ThemeStore";
import ConfigStore from "./ConfigStore";
import AuthStore from "./AuthStore";
import UiStore from "./UiStore";

export const stores = Object.freeze({
  counterStore: new CounterStore(),
  downloadingStore: new DownloadingStore(),
  downloadedStore: new DownloadedStore(),
  sqliteStore: new SqliteStore(),
  settingStore: new SettingStore(),
  headersStore: new HeadersStore(),
  themeStore: new ThemeStore(),
  configStore: new ConfigStore(),
  authStore: new AuthStore(),
  uiStore: new UiStore(),
})

export const storesContext = React.createContext(stores)
export const StoresProvider = storesContext.Provider
