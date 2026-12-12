const crypto = require('crypto')

const TICKET_TTL_MS = 30 * 1000
const HEARTBEAT_MS = 25 * 1000
const NOTIFY_DELAY_MS = 200

const tickets = new Map()
const clients = new Set()
let notifyTimer = null
let heartbeatTimer = null

function pruneTickets(now) {
  for (const [ticket, entry] of tickets) {
    if (entry.expiresAt <= now) {
      tickets.delete(ticket)
    }
  }
}

function issueTicket(user, tokenExp) {
  const now = Date.now()
  pruneTickets(now)
  const ticket = crypto.randomBytes(24).toString('base64url')
  tickets.set(ticket, {
    userId: user.id,
    tokenExp: tokenExp || null,
    expiresAt: now + TICKET_TTL_MS
  })
  return ticket
}

function redeemTicket(ticket) {
  const entry = tickets.get(String(ticket || ''))
  if (!entry) {
    return null
  }
  tickets.delete(ticket)
  return entry.expiresAt > Date.now() ? entry : null
}

function send(response, text) {
  try {
    response.write(text)
  } catch (error) {
    clients.delete(response)
  }
}

function startHeartbeat() {
  if (!heartbeatTimer) {
    heartbeatTimer = setInterval(() => {
      clients.forEach(response => send(response, ': ping\n\n'))
    }, HEARTBEAT_MS)
    heartbeatTimer.unref()
  }
}

function stopHeartbeatIfIdle() {
  if (!clients.size && heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

function attach(request, response, entry) {
  response.status(200)
  response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Connection', 'keep-alive')
  response.setHeader('X-Accel-Buffering', 'no')
  response.flushHeaders()
  response.write('retry: 5000\n\n')

  clients.add(response)
  startHeartbeat()

  let expiryTimer = null
  if (entry.tokenExp) {
    const remaining = entry.tokenExp * 1000 - Date.now()
    expiryTimer = setTimeout(() => response.end(), Math.max(remaining, 0))
    expiryTimer.unref()
  }

  request.on('close', () => {
    clearTimeout(expiryTimer)
    clients.delete(response)
    stopHeartbeatIfIdle()
  })
}

function notifyChanged() {
  if (notifyTimer) {
    return
  }
  notifyTimer = setTimeout(() => {
    notifyTimer = null
    clients.forEach(response => send(response, 'event: changed\ndata: {}\n\n'))
  }, NOTIFY_DELAY_MS)
}

function notifyOnSuccess(request, response, next) {
  if (request.method !== 'GET') {
    response.on('finish', () => {
      if (response.statusCode < 400) {
        notifyChanged()
      }
    })
  }
  next()
}

function clientCount() {
  return clients.size
}

module.exports = {
  issueTicket,
  redeemTicket,
  attach,
  notifyChanged,
  notifyOnSuccess,
  clientCount
}
