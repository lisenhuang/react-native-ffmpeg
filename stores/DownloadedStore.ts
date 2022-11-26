import { action, makeObservable, observable } from "mobx";

export type Downloaded = {
  title: string, 
  dlDate: number, 
  sizeBytes: number, 
  duration: number, 
  coverImg: string, 
  videoLocalUrl: string,
  webUrl: string,
  videoRemoteUrl: string, // used to avoid duplicated
  favorite: number
}

export default class DownloadedStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  downloadeds: Downloaded[] = []
  @action
  setDownloadeds(downloadeds: Downloaded[]) {
    this.downloadeds = downloadeds
  }
}