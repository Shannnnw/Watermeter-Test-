'use strict'

const watermeter = require('./repositories/watermeterRepository')

const REFRESH_HOUR = 1

let cache = null

function nextRefresh (now) {
  const boundary = new Date(now.getTime())
  boundary.setHours(REFRESH_HOUR, 0, 0, 0)
  if (boundary <= now) {
    boundary.setDate(boundary.getDate() + 1)
  }
  return boundary
}

async function getStatistics ({ now = new Date(), force = false } = {}) {
  if (!force && cache && now < cache.expiresAt) {
    return cache.payload
  }

  const stats = await watermeter.getArchivedStatistics()
  const expiresAt = nextRefresh(now)
  const payload = Object.assign({}, stats, {
    generatedAt: now.toISOString(),
    nextRefreshAt: expiresAt.toISOString(),
    refreshHour: REFRESH_HOUR
  })

  cache = { payload, expiresAt }
  return payload
}

function invalidate () {
  cache = null
}

module.exports = {
  REFRESH_HOUR,
  getStatistics,
  invalidate,
  nextRefresh
}
