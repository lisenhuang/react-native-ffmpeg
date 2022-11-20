import { action, makeObservable, observable } from "mobx";

export type Downloading = {
  isM3u8: boolean,
  ffmpegSessionId: number, // used to stop download
  title: string,
  sizeBytes: string,
  duration: number // eg: 123.34,
  progress: number, // 0-1, 1: 100%
  url: string, // used to avoid repeat download
}

export class DownloadingStore {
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