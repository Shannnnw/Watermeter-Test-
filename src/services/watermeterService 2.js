import { apiRequest, apiRequestWithEtag, apiUrl } from './apiClient'
import { isIdle, markSaved, onWake, reloadIfNewBuild } from './activity'

const POLL_INTERVAL_MS = Number(process.env.API_POLL_INTERVAL_MS || 5000)
const SLOW_POLL_INTERVAL_MS = 5 * 60 * 1000
const RECONNECT_MIN_MS = 1000
const RECONNECT_MAX_MS = 60 * 1000
let subscribers = []
let timer = null
let stopWake = null
let inFlight = null

let stream = null
let streamLive = false
let reconnectTimer = null
let reconnectDelay = RECONNECT_MIN_MS

let lastSnapshot = null
let lastEtag = null

function notify(snapshot) {
  subscribers.forEach(callback => callback(snapshot || {}))
}

function fetchPatients() {
  if (!inFlight) {
    inFlight = apiRequestWithEtag('/watermeter', lastEtag)
      .then(result => {
        if (result.notModified) {
          if (lastSnapshot) {
            return lastSnapshot
          }
          lastEtag = null
          return null
        }

        lastEtag = result.etag
        lastSnapshot = result.data
        notify(lastSnapshot)
        return lastSnapshot
      })
      .finally(() => {
        inFlight = null
      })
  }
  return inFlight
}

function poll() {
  const idle = isIdle()
  fetchPatients()
  if (idle) {
    reloadIfNewBuild()
  }
  timer = setTimeout(poll, idle || streamLive ? SLOW_POLL_INTERVAL_MS : POLL_INTERVAL_MS)
}

function pollNow() {
  clearTimeout(timer)
  poll()
}

function closeStream() {
  if (stream) {
    stream.close()
    stream = null
  }
  streamLive = false
}

function scheduleReconnect() {
  clearTimeout(reconnectTimer)
  if (!subscribers.length) {
    return
  }
  reconnectTimer = setTimeout(openStream, reconnectDelay)
  reconnectDelay = Math.min(reconnectDelay * 2, RECONNECT_MAX_MS)
}

function openStream() {
  if (typeof EventSource === 'undefined' || stream || !subscribers.length) {
    return
  }
  apiRequest('/watermeter/events/ticket', { method: 'POST' })
    .then(result => {
      if (stream || !subscribers.length) {
        return
      }
      stream = new EventSource(apiUrl('/watermeter/events?ticket=' + encodeURIComponent(result.ticket)))
      stream.onopen = () => {
        streamLive = true
        reconnectDelay = RECONNECT_MIN_MS
        pollNow()
      }
      stream.addEventListener('changed', pollNow)
      stream.onerror = () => {
        const wasLive = streamLive
        closeStream()
        if (wasLive) {
          pollNow()
        }
        scheduleReconnect()
      }
    })
    .catch(scheduleReconnect)
}

export function refreshPatients() {
  markSaved()
  if (subscribers.length) {
    return fetchPatients()
  }
  return Promise.resolve()
}

export function subscribePatients(callback) {
  subscribers.push(callback)

  if (lastSnapshot) {
    callback(lastSnapshot)
  } else {
    lastEtag = null
  }
  fetchPatients()

  if (!timer && POLL_INTERVAL_MS > 0) {
    timer = setTimeout(poll, POLL_INTERVAL_MS)
    stopWake = onWake(pollNow)
    openStream()
  }

  return function unsubscribe() {
    subscribers = subscribers.filter(subscriber => subscriber !== callback)
    if (!subscribers.length && timer) {
      clearTimeout(timer)
      timer = null
      stopWake()
      stopWake = null
      clearTimeout(reconnectTimer)
      reconnectTimer = null
      reconnectDelay = RECONNECT_MIN_MS
      closeStream()
      lastSnapshot = null
      lastEtag = null
    }
  }
}

export function listArchivedPatients({ window = 'recent', search = '', limit = 50, offset = 0 } = {}) {
  const query = new URLSearchParams()
  query.set('window', window)
  if (search) {
    query.set('search', search)
  }
  query.set('limit', String(limit))
  query.set('offset', String(offset))
  return apiRequest('/watermeter/archived?' + query.toString())
}

export function getArchivedStatistics({ force = false } = {}) {
  return apiRequest('/watermeter/archived/statistics' + (force ? '?refresh=1' : ''))
}

export function getArchivedFigures(etag) {
  return apiRequestWithEtag('/watermeter/archived/figures', etag)
}

export function rebuildArchivedFigures() {
  return apiRequest('/watermeter/archived/figures/rebuild', { method: 'POST' })
}

export function unarchivePatient(pkey) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey) + '/unarchive', {
    method: 'POST'
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function addPatient(patient) {
  return apiRequest('/watermeter', {
    method: 'POST',
    body: patient
  }).then(result => {
    return refreshPatients().then(() => result)
  })
}

export function deletePatient(pkey) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey), {
    method: 'DELETE'
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function archivePatient(pkey, patient) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey) + '/archive', {
    method: 'POST',
    body: patient
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function getPatientSnapshot(pkey) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey))
    .then(patient => ({
      val: () => patient
    }))
}

function withBaseVersion(body, baseVersion) {
  if (baseVersion === undefined || baseVersion === null) {
    return body
  }
  return Object.assign({}, body, { baseVersion })
}

export function isVersionConflict(error) {
  return Boolean(error && error.status === 409 && error.detail && error.detail.conflict === 'version')
}

export function updatePatient(pkey, patient, baseVersion) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey), {
    method: 'PATCH',
    body: withBaseVersion(patient, baseVersion)
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function addWaterMeterData(pkey, waterMeterData) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey) + '/watermeterData', {
    method: 'POST',
    body: waterMeterData
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function deleteWaterMeterData(pkey, dkey) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey) + '/watermeterData/' + encodeURIComponent(dkey), {
    method: 'DELETE'
  }).then(result => {
    refreshPatients()
    return result
  })
}

export function updateWaterMeterData(pkey, dkey, waterMeterData, baseVersion) {
  return apiRequest('/watermeter/' + encodeURIComponent(pkey) + '/watermeterData/' + encodeURIComponent(dkey), {
    method: 'PATCH',
    body: withBaseVersion(waterMeterData, baseVersion)
  }).then(result => {
    refreshPatients()
    return result
  })
}
