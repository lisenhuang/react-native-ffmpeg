import { API_BASE_URL as CONFIG_API_BASE_URL } from '../config/app-config'

export const API_BASE_URL = (CONFIG_API_BASE_URL || '').replace(/\/+$/, '')
