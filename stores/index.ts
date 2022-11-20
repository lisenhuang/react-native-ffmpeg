import React from "react";
import { CounterStore } from "./CounterStore"
import { DownloadingStore } from './DownloadingStore'

export const stores = Object.freeze({
  counterStore: new CounterStore(),
  downloadingStore: new DownloadingStore()
})

export const storesContext = React.createContext(stores);
export const StoresProvider = storesContext.Provider;
