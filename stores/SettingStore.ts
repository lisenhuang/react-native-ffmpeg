import { action, makeObservable, observable } from "mobx";

export default class SettingStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  mute = false

  @observable
  pcMode = false

  @observable
  removeOnClick = true

  @action
  setMute(mute: boolean) {
    this.mute = mute
  }

  @action
  setPcMode(pcMode: boolean) {
    this.pcMode = pcMode
  }

  @action
  setRemoveOnClick(removeOnClick: boolean) {
    this.removeOnClick = removeOnClick
  }
}