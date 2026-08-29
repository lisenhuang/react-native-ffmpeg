import { action, makeObservable, observable } from "mobx"

export const TAB_INDEX = { webpage: 0, download: 1, setting: 2 }

export default class UiStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  tabIndex = 0

  @observable
  pendingWebUrl: string | undefined = undefined

  @observable
  pendingWebUrlRequestId = 0

  @action
  setTabIndex(index: number) {
    this.tabIndex = index
  }

  @action
  openWebUrl(url: string) {
    this.pendingWebUrl = url
    this.pendingWebUrlRequestId += 1
    this.tabIndex = TAB_INDEX.webpage
  }

  @action
  clearPendingWebUrl() {
    this.pendingWebUrl = undefined
  }
}
