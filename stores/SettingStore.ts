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

  @observable
  keepAwake = false

  @observable
  ifInject = false

  @observable
  webDarkMode = false

  @observable
  injectScriptText = ''

  @action
  setInjectScriptText(injectScriptText: string) {
    this.injectScriptText = injectScriptText
  }

  @action
  setIfInject(ifInject: boolean) {
    this.ifInject = ifInject
  }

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

  @action
  setKeepAwake(keepAwake: boolean) {
    this.keepAwake = keepAwake
  }

  @action
  setWebDarkMode(webDarkMode: boolean) {
    this.webDarkMode = webDarkMode
  }

  @action
  reset() {
    this.mute = false
    this.pcMode = false
    this.removeOnClick = true
    this.keepAwake = false
    this.ifInject = false
    this.injectScriptText = ''
    this.webDarkMode = false
  }
}
