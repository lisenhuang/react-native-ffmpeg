import { action, computed, makeObservable, observable, runInAction } from 'mobx'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchJson } from '../utils/api'
import { STORAGE_KEYS } from '../utils/storage'
import { getDeviceUuid } from '../utils/device-uuid'

type AuthResponse = {
  token: string
  tokenType: string
  expiresInDays: number
}

type MeResponse = {
  user: {
    id: string
    email: string
    isAdmin: boolean
  }
  membership: {
    tier: string
    status: string
    currentPeriodEnd: string | null
    isLifetime?: boolean
    provider?: string | null
    planName?: string | null
    statusReason?: string | null
    lastRefreshedAt?: string | null
  } | null
}

export default class AuthStore {
  constructor() {
    makeObservable(this)
  }

  @observable
  token: string | null = null

  @observable
  user: MeResponse['user'] | null = null

  @observable
  membership: MeResponse['membership'] | null = null

  @observable
  loading = false

  @computed
  get isLoggedIn() {
    return Boolean(this.token)
  }

  @computed
  get isMember() {
    if (!this.membership) return false
    if (this.membership.isLifetime) return true
    if (this.membership.status !== 'active') return false
    if (this.membership.tier && this.membership.tier !== 'free') return true
    if (this.membership.currentPeriodEnd) {
      return new Date(this.membership.currentPeriodEnd).getTime() > Date.now()
    }
    return false
  }

  async hydrate() {
    try {
      const [token, userRaw, membershipRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.authToken),
        AsyncStorage.getItem(STORAGE_KEYS.userInfo),
        AsyncStorage.getItem(STORAGE_KEYS.membershipInfo),
      ])

      runInAction(() => {
        this.token = token
        this.user = userRaw ? (JSON.parse(userRaw) as MeResponse['user']) : null
        this.membership = membershipRaw
          ? (JSON.parse(membershipRaw) as MeResponse['membership'])
          : null
      })
    } catch (error) {
      runInAction(() => {
        this.token = null
        this.user = null
        this.membership = null
      })
    }
  }

  @action
  clearLocal() {
    this.token = null
    this.user = null
    this.membership = null
  }

  async persistUserState() {
    if (this.token) {
      await AsyncStorage.setItem(STORAGE_KEYS.authToken, this.token)
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.authToken)
    }

    if (this.user) {
      await AsyncStorage.setItem(STORAGE_KEYS.userInfo, JSON.stringify(this.user))
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.userInfo)
    }

    if (this.membership) {
      await AsyncStorage.setItem(STORAGE_KEYS.membershipInfo, JSON.stringify(this.membership))
    } else {
      await AsyncStorage.removeItem(STORAGE_KEYS.membershipInfo)
    }
  }

  async login(email: string, password: string) {
    this.loading = true
    try {
      const data = await fetchJson<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      runInAction(() => {
        this.token = data.token
      })
      await this.persistUserState()
      await this.refreshMe().catch(() => {})
    } finally {
      runInAction(() => {
        this.loading = false
      })
    }
  }

  async register(email: string, password: string) {
    this.loading = true
    try {
      let deviceUuid: string | null = null
      try {
        deviceUuid = await getDeviceUuid()
      } catch {
        deviceUuid = null
      }
      const data = await fetchJson<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: { email, password, deviceUuid },
      })
      runInAction(() => {
        this.token = data.token
      })
      await this.persistUserState()
      await this.refreshMe().catch(() => {})
    } finally {
      runInAction(() => {
        this.loading = false
      })
    }
  }

  async refreshMe() {
    if (!this.token) return
    try {
      const data = await fetchJson<MeResponse>('/api/me', {
        token: this.token,
      })
      runInAction(() => {
        this.user = data.user
        this.membership = data.membership
      })
      await this.persistUserState()
      return data
    } catch (error: any) {
      if (error?.status === 401) {
        runInAction(() => {
          this.clearLocal()
        })
        await this.persistUserState()
      }
      throw error
    }
  }

  async logout() {
    runInAction(() => {
      this.clearLocal()
    })
    await this.persistUserState()
  }
}
