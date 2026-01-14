import { API_BASE_URL } from './constants'

type FetchJsonOptions = {
  method?: string
  headers?: Record<string, string>
  body?: unknown
  token?: string | null
}

type ApiError = Error & {
  status?: number
  data?: any
}

function buildUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path
  if (!API_BASE_URL) {
    throw new Error('API_BASE_URL is not configured')
  }
  const prefix = path.startsWith('/') ? '' : '/'
  return `${API_BASE_URL}${prefix}${path}`
}

export async function fetchJson<T>(path: string, options: FetchJsonOptions = {}): Promise<T> {
  const url = buildUrl(path)
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(options.headers || {}),
  }

  if (options.token) {
    headers.authorization = `Bearer ${options.token}`
  }

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || response.statusText || 'Request failed') as ApiError
    error.status = response.status
    error.data = data
    throw error
  }

  return data as T
}
