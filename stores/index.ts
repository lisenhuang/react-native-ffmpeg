import React from "react";
import CounterStore from "./CounterStore"
import { DownloadingStore } from './DownloadingStore'
import DownloadedStore from "./DownloadedStore"
import SqliteStore from "./SqliteStore"
import SettingStore from "./SettingStore";

export const stores = Object.freeze({
  counterStore: new CounterStore(),
  downloadingStore: new DownloadingStore(),
  downloadedStore: new DownloadedStore(),
  sqliteStore: new SqliteStore(),
  settingStore: new SettingStore(),
})

export const storesContext = React.createContext(stores);
export const StoresProvider = storesContext.Provider;
