import { action, makeObservable, observable } from "mobx";

export type Downloading = {
  ffmpegSessionId: number, // used to stop download
  title: string,
  sizeBytes: number,
  duration: number // eg: 123.34,
  progress: number, // 0-1, 1: 100%
  videoUrl: string, // used to avoid repeat download
  localStorePath: string,
  isM3u8?: boolean,
  webUrl: string,
}

export default class DownloadingStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  downloadings: Downloading[] = []
  @action
  setDownloadings(downloadings: Downloading[]) {
    this.downloadings = downloadings
  }
}