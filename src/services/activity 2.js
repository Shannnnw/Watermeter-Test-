const IDLE_AFTER_MS = 5 * 60 * 1000
const ACTIVE_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel']
const EDIT_EVENTS = ['input', 'change']
const APP_SCRIPT = /\/static\/js\/app\.[0-9a-f]+\.js/

let lastActiveAt = Date.now()
let editedPath = null
let pendingBuild = null
let wakeListeners = []
let activeListeners = []
let watching = false

function markActive() {
  const wasIdle = isIdle()
  lastActiveAt = Date.now()
  if (wasIdle) {
    wakeListeners.forEach(callback => callback())
  }
  activeListeners.forEach(callback => callback())
}

function markEdited() {
  editedPath = window.location.pathname
}

function startWatching() {
  ACTIVE_EVENTS.forEach(name => {
    window.addEventListener(name, markActive, { capture: true, passive: true })
  })
  EDIT_EVENTS.forEach(name => {
    window.addEventListener(name, markEdited, true)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      markActive()
    }
  })
  lastActiveAt = Date.now()
  watching = true
}

export function isIdle() {
  return Date.now() - lastActiveAt >= IDLE_AFTER_MS
}

export function onWake(callback) {
  if (!watching) {
    startWatching()
  }
  wakeListeners.push(callback)
  return function stop() {
    wakeListeners = wakeListeners.filter(listener => listener !== callback)
  }
}

export function onActive(callback) {
  if (!watching) {
    startWatching()
  }
  activeListeners.push(callback)
  return function stop() {
    activeListeners = activeListeners.filter(listener => listener !== callback)
  }
}

export function markSaved() {
  editedPath = null
}

export function reloadIfNewBuild() {
  const script = document.querySelector('script[src*="/static/js/app."]')
  const loaded = script && (script.getAttribute('src') || '').match(APP_SCRIPT)
  if (!loaded) {
    return Promise.resolve()
  }
  return fetch('/', { cache: 'no-store' })
    .then(response => (response.ok ? response.text() : ''))
    .then(html => {
      const found = html.match(APP_SCRIPT)
      const latest = found && found[0] !== loaded[0] ? found[0] : null
      if (latest && latest === pendingBuild && isIdle() && editedPath !== window.location.pathname) {
        window.location.reload()
      }
      pendingBuild = latest
    })
    .catch(() => {})
}
