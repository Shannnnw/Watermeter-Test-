import {
  apiRequest,
  onUnauthorized,
  setStoredToken,
  getAuthSource,
  setAuthSource,
  storedTokenExpiry,
  getStoredToken,
  HANDOFF_SOURCE
} from './apiClient'
import { onActive } from './activity'

const USER_KEY = 'watermeter.currentUser'
const AVATAR_IMAGE_KEY = 'watermeter.avatarImage'
const RENEW_EVERY_MS = 60 * 1000

let currentUser = loadStoredUser()
let avatarImage = loadStoredAvatarImage()
let listeners = []
let avatarImageListeners = []
let lastRenewAt = 0
let renewing = false

function loadStoredUser() {
  try {
    const stored = window.localStorage.getItem(USER_KEY)
    return stored ? JSON.parse(stored) : null
  } catch (error) {
    return null
  }
}

function loadStoredAvatarImage() {
  try {
    return window.localStorage.getItem(AVATAR_IMAGE_KEY) || ''
  } catch (error) {
    return ''
  }
}

function storeAvatarImage(image) {
  avatarImage = image || ''
  try {
    if (avatarImage) {
      window.localStorage.setItem(AVATAR_IMAGE_KEY, avatarImage)
    } else {
      window.localStorage.removeItem(AVATAR_IMAGE_KEY)
    }
  } catch (error) {
    // keep the in-memory copy only; it is re-fetched on reload
  }
  avatarImageListeners.forEach(callback => callback(avatarImage))
}

function storeUser(user) {
  const previousId = currentUser && currentUser.id
  const nextId = user && user.id
  if (previousId !== nextId) {
    storeAvatarImage('')
  }

  currentUser = user
  try {
    if (user) {
      window.localStorage.setItem(USER_KEY, JSON.stringify(user))
    } else {
      window.localStorage.removeItem(USER_KEY)
    }
  } catch (error) {
    // same as apiClient: skip the cache, currentUser stays valid in memory
  }
  listeners.forEach(callback => callback(currentUser))
}

export function onAuthStateChanged(callback) {
  listeners.push(callback)
  setTimeout(() => callback(currentUser), 0)
  return function unsubscribe() {
    listeners = listeners.filter(listener => listener !== callback)
  }
}

export function onAvatarImageChanged(callback) {
  avatarImageListeners.push(callback)
  setTimeout(() => callback(avatarImage), 0)
  return function unsubscribe() {
    avatarImageListeners = avatarImageListeners.filter(listener => listener !== callback)
  }
}

export function getAvatarImage() {
  return avatarImage
}

export function signIn(email, password, options = {}) {
  const handoff = options.handoff === true
  const body = handoff ? { email, password, handoff: true } : { email, password }
  return apiRequest('/auth/sign-in', {
    method: 'POST',
    body: body,
    skipAuth: true
  }).then(result => {
    setStoredToken(result.token)
    setAuthSource(handoff ? HANDOFF_SOURCE : '')
    storeUser(result.user)
    return result.user
  })
}

export function signUp(email, password) {
  return apiRequest('/auth/sign-up', {
    method: 'POST',
    body: { email, password },
    skipAuth: true
  }).then(result => {
    setStoredToken(result.token)
    setAuthSource('')
    storeUser(result.user)
    return result.user
  })
}

export function hasHandoffLogin() {
  if (!currentUser || getAuthSource() !== HANDOFF_SOURCE) {
    return false
  }
  const expiry = storedTokenExpiry()
  return expiry !== null && expiry > Date.now()
}

export function handoff(hisid) {
  return apiRequest('/auth/handoff', {
    method: 'POST',
    body: { hisid: hisid }
  })
}

export function loadAvatarImage() {
  return apiRequest('/auth/me/avatar/image').then(result => {
    storeAvatarImage(result.image || '')
    return avatarImage
  })
}

export function uploadAvatarImage(dataUrl) {
  return apiRequest('/auth/me/avatar/image', {
    method: 'PUT',
    body: { image: dataUrl }
  }).then(result => {
    storeUser(result.user)
    storeAvatarImage(result.image || '')
    return result.user
  })
}

export function removeAvatarImage() {
  return apiRequest('/auth/me/avatar/image', { method: 'DELETE' }).then(result => {
    storeUser(result.user)
    storeAvatarImage('')
    return result.user
  })
}

export function updateAvatar(avatar) {
  return apiRequest('/auth/me/avatar', {
    method: 'PATCH',
    body: { avatar: avatar || '' }
  }).then(result => {
    storeUser(result.user)
    return result.user
  })
}

export function signOut() {
  setStoredToken('')
  setAuthSource('')
  storeUser(null)
  storeAvatarImage('')
  return Promise.resolve()
}

onUnauthorized(signOut)

function renewHandoffLogin() {
  if (renewing || getAuthSource() !== HANDOFF_SOURCE) {
    return
  }
  const now = Date.now()
  const expiry = storedTokenExpiry()
  if (now - lastRenewAt < RENEW_EVERY_MS || expiry === null || expiry <= now + 5000) {
    return
  }
  const token = getStoredToken()
  renewing = true
  lastRenewAt = now
  apiRequest('/auth/renew', { method: 'POST' })
    .then(result => {
      if (result && result.token && getStoredToken() === token && getAuthSource() === HANDOFF_SOURCE) {
        setStoredToken(result.token)
      }
    })
    .catch(() => {})
    .then(() => {
      renewing = false
    })
}

onActive(renewHandoffLogin)

export function getCurrentUser() {
  return currentUser
}

export function getCurrentUserId() {
  const currentUser = getCurrentUser()
  return currentUser && currentUser.email ? currentUser.email.split('@')[0] : ''
}

export function isReadOnlyUser(user) {
  const target = user === undefined ? getCurrentUser() : user
  const accountId = target && target.email ? target.email.split('@')[0] : ''
  return accountId === 'phar.vghtpe' ||
    Boolean(target && target.role === 'read_only')
}

export function isAdminUser(user) {
  const target = user === undefined ? getCurrentUser() : user
  return Boolean(target && target.role === 'admin') && !isReadOnlyUser(target)
}
