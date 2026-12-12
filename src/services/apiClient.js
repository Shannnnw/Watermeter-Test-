const TOKEN_KEY = 'watermeter.authToken'
const SOURCE_KEY = 'watermeter.authSource'
export const HANDOFF_SOURCE = 'handoff'

const apiBaseUrl = (process.env.API_BASE_URL || '/api').replace(/\/$/, '')
const unauthorizedListeners = []

export function getStoredToken() {
  return getToken()
}

function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch (error) {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token)
    } else {
      window.localStorage.removeItem(TOKEN_KEY)
    }
  } catch (error) {
    // localStorage throws in private mode; the token is only a cache
  }
}

export function getAuthSource() {
  try {
    return window.localStorage.getItem(SOURCE_KEY) || ''
  } catch (error) {
    return ''
  }
}

export function setAuthSource(source) {
  try {
    if (source) {
      window.localStorage.setItem(SOURCE_KEY, source)
    } else {
      window.localStorage.removeItem(SOURCE_KEY)
    }
  } catch (error) {
    // same as the token: without storage the session falls back to /login
  }
}

export function storedTokenExpiry() {
  const token = getToken() || ''
  const encoded = token.split('.')[0]
  if (!encoded) {
    return null
  }
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(window.atob(base64 + '='.repeat((4 - base64.length % 4) % 4)))
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null
  } catch (error) {
    return null
  }
}

export function loginPath() {
  return getAuthSource() === HANDOFF_SOURCE ? '/login2' : '/login'
}

function buildHeaders(options) {
  const headers = Object.assign({
    Accept: 'application/json'
  }, options.headers || {})

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const token = getToken()
  if (token && !options.skipAuth) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}


export function apiUrl(path) {
  return `${apiBaseUrl}${path}`
}

export function onUnauthorized(callback) {
  unauthorizedListeners.push(callback)
}

function handleUnauthorized(options) {
  if (options.skipAuth) {
    return
  }
  const target = loginPath()
  setStoredToken('')
  unauthorizedListeners.forEach(callback => callback())
  try {
    if (window.location.pathname !== '/login' && window.location.pathname !== '/login2') {
      const here = window.location.pathname + window.location.search
      window.location.assign(target + '?redirect=' + encodeURIComponent(here))
    }
  } catch (error) {
    // navigation may be blocked; nothing further to do here
  }
}

function sendRequest(path, options, headers) {
  return fetch(`${apiBaseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  })
}

async function readBody(response) {
  const contentType = response.headers.get('content-type') || ''
  const data = contentType.includes('application/json') ? await response.json() : await response.text()

  if (!response.ok) {
    const error = new Error(data && data.error ? data.error : response.statusText)
    error.status = response.status
    error.detail = data && data.detail
    throw error
  }

  return data
}

export async function apiRequest(path, options = {}) {
  const response = await sendRequest(path, options, buildHeaders(options))

  if (response.status === 401) {
    handleUnauthorized(options)
  }

  if (response.status === 204) {
    return null
  }

  return readBody(response)
}

export async function apiRequestWithEtag(path, etag, options = {}) {
  const headers = buildHeaders(options)

  if (etag) {
    headers['If-None-Match'] = etag
    headers['Cache-Control'] = 'max-age=0'
  }

  const response = await sendRequest(path, options, headers)

  if (response.status === 401) {
    handleUnauthorized(options)
  }

  if (response.status === 304) {
    return { notModified: true, etag, data: null }
  }

  const nextEtag = response.headers.get('ETag')
  if (response.ok && etag && nextEtag && nextEtag === etag) {
    return { notModified: true, etag: nextEtag, data: null }
  }

  return {
    notModified: false,
    etag: nextEtag,
    data: response.status === 204 ? null : await readBody(response)
  }
}
