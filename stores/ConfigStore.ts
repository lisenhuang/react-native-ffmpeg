import { action, computed, makeObservable, observable, runInAction } from 'mobx'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchJson } from '../utils/api'
import { STORAGE_KEYS } from '../utils/storage'

type BootstrapConfig = {
  freePlaybackSeconds?: number
  contactEmail?: string | null
  showSaveButton?: boolean
  allowGuestAccess?: boolean
}

const DEFAULT_CONFIG = {
  freePlaybackSeconds: 300,
  contactEmail: null,
  showSaveButton: false,
  allowGuestAccess: true,
}

export default class ConfigStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  freePlaybackSeconds = DEFAULT_CONFIG.freePlaybackSeconds

  @observable
  contactEmail: string | null = DEFAULT_CONFIG.contactEmail

  @observable
  showSaveButton = DEFAULT_CONFIG.showSaveButton

  @observable
  allowGuestAccess = DEFAULT_CONFIG.allowGuestAccess

  @observable
  localSaveButtonFlag = false

  @computed
  get effectiveShowSaveButton() {
    return this.localSaveButtonFlag || this.showSaveButton
  }

  @action
  setDefaults() {
    this.freePlaybackSeconds = DEFAULT_CONFIG.freePlaybackSeconds
    this.contactEmail = DEFAULT_CONFIG.contactEmail
    this.showSaveButton = DEFAULT_CONFIG.showSaveButton
    this.allowGuestAccess = DEFAULT_CONFIG.allowGuestAccess
    this.localSaveButtonFlag = false
  }

  @action
  setAllowGuestAccess(value: boolean) {
    this.allowGuestAccess = value
  }

  async hydrate() {
    try {
      const [configRaw, saveFlagRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.bootstrapConfig),
        AsyncStorage.getItem(STORAGE_KEYS.saveButtonFlag),
      ])
      const parsed = configRaw ? (JSON.parse(configRaw) as BootstrapConfig) : null
      runInAction(() => {
        if (parsed) {
          if (typeof parsed.freePlaybackSeconds === 'number') {
            this.freePlaybackSeconds = parsed.freePlaybackSeconds
          }
          if (parsed.contactEmail !== undefined) {
            this.contactEmail = parsed.contactEmail ?? null
          }
          if (typeof parsed.showSaveButton === 'boolean') {
            this.showSaveButton = parsed.showSaveButton
          }
          if (typeof parsed.allowGuestAccess === 'boolean') {
            this.allowGuestAccess = parsed.allowGuestAccess
          }
        }
        this.localSaveButtonFlag = Boolean(saveFlagRaw)
      })
    } catch (error) {
      runInAction(() => {
        this.allowGuestAccess = true
      })
    }
  }

  @action
  setLocalSaveButtonFlag(flag: boolean) {
    this.localSaveButtonFlag = flag
  }

  async persistLocalSaveButtonFlag(flag: boolean) {
    this.setLocalSaveButtonFlag(flag)
    if (flag) {
      await AsyncStorage.setItem(STORAGE_KEYS.saveButtonFlag, 'true')
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.saveButtonFlag)
    }
  }

  async bootstrap() {
    try {
      const data = await fetchJson<BootstrapConfig>('/api/bootstrap')
      runInAction(() => {
        if (typeof data.freePlaybackSeconds === 'number') {
          this.freePlaybackSeconds = data.freePlaybackSeconds
        }
        if (data.contactEmail !== undefined) {
          this.contactEmail = data.contactEmail ?? null
        }
        if (typeof data.showSaveButton === 'boolean') {
          this.showSaveButton = data.showSaveButton
        }
        if (typeof data.allowGuestAccess === 'boolean') {
          this.allowGuestAccess = data.allowGuestAccess
        }
      })

      await AsyncStorage.setItem(STORAGE_KEYS.bootstrapConfig, JSON.stringify(data))

      if (data.showSaveButton) {
        await this.persistLocalSaveButtonFlag(true)
      }
    } catch (error) {
      runInAction(() => {
        this.allowGuestAccess = true
      })
    }
  }
}
