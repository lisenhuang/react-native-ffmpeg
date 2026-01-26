import AsyncStorage from '@react-native-async-storage/async-storage'
import { STORAGE_KEYS } from './storage'

function toHex(value: number) {
  return value.toString(16).padStart(2, '0')
}

function getRandomBytes(length: number) {
  const cryptoApi = globalThis.crypto
  if (cryptoApi?.getRandomValues) {
    const bytes = new Uint8Array(length)
    cryptoApi.getRandomValues(bytes)
    return bytes
  }

  const bytes = new Uint8Array(length)
  for (let index = 0; index < length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256)
  }
  return bytes
}

function uuidFromBytes(bytes: Uint8Array) {
  const segments = [
    bytes.slice(0, 4),
    bytes.slice(4, 6),
    bytes.slice(6, 8),
    bytes.slice(8, 10),
    bytes.slice(10, 16),
  ]

  return segments
    .map((segment) => Array.from(segment).map((value) => toHex(value)).join(''))
    .join('-')
}

export function createUuid() {
  const cryptoApi = globalThis.crypto
  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID()
  }

  const bytes = getRandomBytes(16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  return uuidFromBytes(bytes)
}

export async function getDeviceUuid() {
  const existing = await AsyncStorage.getItem(STORAGE_KEYS.deviceUuid)
  if (existing) return existing

  const created = createUuid()
  await AsyncStorage.setItem(STORAGE_KEYS.deviceUuid, created)
  return created
}
