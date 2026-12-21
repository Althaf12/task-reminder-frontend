import { API_BASE_URL } from './config'
import { refreshAuth, redirectToLogin } from './authService'

// ─── 401 Refresh Queue ──────────────────────────────────────────────
let isRefreshing = false
type QueueItem = {
  resolve: (value: Response) => void
  reject: (reason: unknown) => void
  input: string
  init: RequestInit
}
let failedQueue: QueueItem[] = []

function processQueue(success: boolean): void {
  const queue = [...failedQueue]
  failedQueue = []

  if (success) {
    // Retry all queued requests
    queue.forEach(({ resolve, reject, input, init }) => {
      fetch(input, init).then(resolve).catch(reject)
    })
  } else {
    queue.forEach(({ reject }) => reject(new Error('Session expired')))
  }
}

// ─── Public API ─────────────────────────────────────────────────────

/** A failed request: the HTTP status, and the server's error code when it sent one (e.g. MFA_INVALID). */
export type ApiRequestError = Error & { status: number; code?: string }

/**
 * Authenticated fetch wrapper.
 * - Prepends API_BASE_URL unless the path already starts with "http".
 * - Always sends credentials: 'include'.
 * - Sets Content-Type for JSON bodies.
 * - On 401: refreshes once, retries; otherwise redirects to login.
 * - Returns parsed JSON / text / null.
 */
export async function authFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`

  const headers = new Headers(options.headers)

  if (options.body && typeof options.body !== 'string') {
    headers.set('Content-Type', 'application/json')
    options.body = JSON.stringify(options.body)
  } else if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const init: RequestInit = {
    ...options,
    headers,
    credentials: 'include',
  }

  let res = await fetch(url, init)

  // ── 401 handling ────────────────────────────────────────────────
  if (res.status === 401) {
    if (isRefreshing) {
      // Park this request until the in-flight refresh completes
      return new Promise<Response>((resolve, reject) => {
        failedQueue.push({ resolve, reject, input: url, init })
      }).then(parseResponse<T>)
    }

    isRefreshing = true
    const refreshed = await refreshAuth()
    isRefreshing = false

    if (refreshed) {
      processQueue(true)
      // Retry original request
      res = await fetch(url, init)
    } else {
      // Refresh failed — likely a cross-tab token rotation collision: another browser
      // tab called /refresh first so the old token is already revoked. Retry the
      // original request once with the current cookies (written by the other tab)
      // before giving up and redirecting to login.
      const retryRes = await fetch(url, init)
      if (retryRes.status !== 401) {
        processQueue(true)
        res = retryRes
      } else {
        processQueue(false)
        redirectToLogin()
        throw new Error('Session expired')
      }
    }
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    let body: { message?: string; code?: string } | null = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    // Show the server's own message when it sent one
    const err = new Error(body?.message || `Request failed (${res.status})`) as ApiRequestError
    err.status = res.status
    err.code = body?.code
    throw err
  }

  return parseResponse<T>(res)
}

async function parseResponse<T>(res: Response): Promise<T> {
  const text = await res.text()
  if (!text) return null as T
  try {
    return JSON.parse(text) as T
  } catch {
    return text as T
  }
}
