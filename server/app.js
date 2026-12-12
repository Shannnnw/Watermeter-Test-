const fs = require('fs')
const path = require('path')
const express = require('express')
const config = require('./config')
const users = require('./repositories/usersRepository')
const watermeter = require('./repositories/watermeterRepository')
const calculator = require('./repositories/calculatorRepository')
const orders = require('../shared/order')
const deid = require('../shared/deidentify')
const orderChannel = require('./orderChannel')
const rosterSource = require('./rosterSource')
const statistics = require('./statistics')
const figures = require('./figures')
const analytics = require('./analytics')
const search = require('./search')
const roster = require('./roster')
const changeFeed = require('./changeFeed')
const avatars = require('../shared/avatar')
const {
  createToken,
  verifyPassword,
  verifyToken,
  publicUser,
  isReadOnly,
  isAdmin
} = require('./auth')

const app = express()

if (config.trustProxy !== false) {
  app.set('trust proxy', config.trustProxy)
}

app.use(express.json({ limit: '25mb' }))

app.use((request, response, next) => {
  response.setHeader('Access-Control-Allow-Origin', config.corsOrigin)
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  if (request.method === 'OPTIONS') {
    response.status(204).end()
    return
  }
  next()
})

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next)
  }
}

function httpError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}

async function requireAuth(request, response, next) {
  try {
    const header = request.get('authorization') || ''
    const token = header.replace(/^Bearer\s+/i, '')
    const payload = verifyToken(token)
    if (!payload) {
      throw httpError(401, 'Authentication required')
    }

    const user = await users.findById(payload.sub)
    if (!user) {
      throw httpError(401, 'Authentication required')
    }

    request.user = user
    request.tokenPayload = payload
    next()
  } catch (error) {
    next(error)
  }
}

function requireWrite(request, response, next) {
  if (isReadOnly(request.user)) {
    next(httpError(403, 'Read-only users cannot change watermeter data'))
    return
  }
  next()
}

app.use('/api', (request, response, next) => {
  response.setHeader('Cache-Control', 'no-store')
  next()
})

app.get('/api/health', (request, response) => {
  response.json({ ok: true })
})

app.post('/api/auth/sign-in', asyncRoute(async (request, response) => {
  const email = users.normalizeEmail(request.body.email)
  const password = request.body.password || ''
  const user = await users.findByEmail(email)

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    throw httpError(401, 'Invalid email or password')
  }

  const handoff = request.body.handoff === true
  response.json({
    token: createToken(user, handoff
      ? { ttlSeconds: config.picuHandoff.tokenTtlSeconds, source: 'handoff' }
      : {}),
    user: publicUser(user)
  })
}))

app.post('/api/auth/renew', requireAuth, asyncRoute(async (request, response) => {
  if (request.tokenPayload.src !== 'handoff') {
    throw httpError(400, 'Only handoff logins can be renewed')
  }

  response.json({
    token: createToken(request.user, {
      ttlSeconds: config.picuHandoff.tokenTtlSeconds,
      source: 'handoff'
    })
  })
}))

app.post('/api/auth/sign-up', asyncRoute(async (request, response) => {
  if (!config.auth.allowSignup) {
    throw httpError(403, 'Sign-up is disabled')
  }

  const user = await users.createOrUpdateUser({
    email: request.body.email,
    password: request.body.password,
    role: request.body.role || 'read_write',
    displayName: request.body.displayName || ''
  })

  response.status(201).json({
    token: createToken(user),
    user: publicUser(user)
  })
}))

app.post('/api/auth/handoff', requireAuth, asyncRoute(async (request, response) => {
  if (!config.picuHandoff.enabled) {
    throw httpError(403, 'Handoff is disabled')
  }

  const hisid = String((request.body || {}).hisid || '').trim()
  if (!hisid) {
    throw httpError(400, 'hisid is required')
  }

  const result = {
    hisid: hisid,
    found: false,
    archived: []
  }

  const active = await watermeter.findActiveByHisid(hisid)
  if (active) {
    result.found = true
    result.pkey = active.pkey
    result.patient = { name: active.name || '', bedno: active.bedno || '' }
    response.json(result)
    return
  }

  const matches = (await watermeter.findArchivedByHisids([hisid])).get(hisid) || []
  result.archived = matches.filter(match => !deid.isPastBuffer(
    deid.dischargeAnchor(match),
    { bufferDays: config.deidentify.bufferDays }
  ))

  response.json(result)
}))

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: publicUser(request.user) })
})

app.patch('/api/auth/me/avatar', requireAuth, asyncRoute(async (request, response) => {
  const requested = String((request.body || {}).avatar || '')
  if (requested && !avatars.normalizeAvatarId(requested)) {
    throw httpError(400, 'Unknown avatar')
  }

  if (requested === avatars.UPLOAD_AVATAR_ID && !(await users.findAvatarImage(request.user.id))) {
    throw httpError(409, 'No uploaded avatar to use')
  }

  const updated = await users.updateAvatar(request.user.id, avatars.normalizeAvatarId(requested))
  response.json({ user: publicUser(updated) })
}))

function decodeAvatarImage(value) {
  const parsed = avatars.parseImageDataUrl(value)
  if (!parsed) {
    throw httpError(400, 'Unsupported image format')
  }

  const buffer = Buffer.from(parsed.base64, 'base64')
  if (!buffer.length) {
    throw httpError(400, 'Empty image')
  }
  if (buffer.length > avatars.AVATAR_IMAGE.maxBytes) {
    throw httpError(413, 'Image is too large')
  }

  const mimeType = avatars.sniffImageMime(buffer)
  if (!mimeType) {
    throw httpError(400, 'Unsupported image format')
  }

  return { mimeType, buffer }
}

function toDataUrl(row) {
  return row ? `data:${row.mime_type};base64,${row.bytes.toString('base64')}` : null
}

app.get('/api/auth/me/avatar/image', requireAuth, asyncRoute(async (request, response) => {
  const row = await users.findAvatarImage(request.user.id)
  response.json({ image: toDataUrl(row), updatedAt: row ? row.updated_at : null })
}))

app.put('/api/auth/me/avatar/image', requireAuth, asyncRoute(async (request, response) => {
  const { mimeType, buffer } = decodeAvatarImage((request.body || {}).image)
  const updated = await users.saveAvatarImage(request.user.id, mimeType, buffer)
  const row = await users.findAvatarImage(request.user.id)
  response.json({ user: publicUser(updated), image: toDataUrl(row) })
}))

app.delete('/api/auth/me/avatar/image', requireAuth, asyncRoute(async (request, response) => {
  const updated = await users.deleteAvatarImage(request.user.id)
  response.json({ user: publicUser(updated), image: null })
}))

app.get('/api/watermeter', requireAuth, asyncRoute(async (request, response) => {
  response.json(await watermeter.getPatientsSnapshot())
}))

app.post('/api/watermeter/events/ticket', requireAuth, (request, response) => {
  const token = (request.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const payload = verifyToken(token) || {}
  response.json({ ticket: changeFeed.issueTicket(request.user, payload.exp) })
})

app.get('/api/watermeter/events', (request, response, next) => {
  const entry = changeFeed.redeemTicket(request.query.ticket)
  if (!entry) {
    next(httpError(401, 'Authentication required'))
    return
  }
  changeFeed.attach(request, response, entry)
})

app.use('/api/watermeter', changeFeed.notifyOnSuccess)
app.use('/api/roster/apply', changeFeed.notifyOnSuccess)

app.post('/api/watermeter', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const pkey = await watermeter.createPatient(request.body || {})
  response.status(201).json({ key: pkey, pkey })
}))

app.get('/api/watermeter/archived', requireAuth, asyncRoute(async (request, response) => {
  const requested = String(request.query.window || 'recent')
  const page = await watermeter.listPatients({
    archived: true,
    window: requested === 'deidentified' ? 'deidentified' : 'recent',
    search: request.query.search || '',
    limit: request.query.limit,
    offset: request.query.offset,
    revealHisid: isAdmin(request.user)
  })
  response.json(page)
}))

app.get('/api/watermeter/archived/statistics', requireAuth, asyncRoute(async (request, response) => {
  response.json(await statistics.getStatistics({ force: request.query.refresh === '1' }))
}))

app.get('/api/watermeter/archived/figures', requireAuth, (request, response) => {
  response.json(figures.getFigures())
})

const REBUILD_MESSAGES = {
  'too-soon': 'A rebuild was just started. Try again in a minute.',
  'no-systemctl': 'This host has no systemctl, so the rebuild batch cannot be started here.',
  'unit-missing': 'The rebuild batch is not installed on this host.',
  'not-authorised': 'This service is not allowed to start the rebuild batch (polkit rule missing).',
  failed: 'Could not start the rebuild batch.'
}

app.get('/api/analytics/fields', requireAuth, asyncRoute(async (request, response) => {
  response.json(await analytics.describeFields())
}))

app.post('/api/analytics/aggregate', requireAuth, asyncRoute(async (request, response) => {
  response.json(await analytics.aggregate(request.body || {}, {
    revealHisid: isAdmin(request.user)
  }))
}))

app.get('/api/analytics/figures', requireAuth, asyncRoute(async (request, response) => {
  try {
    const figures = await analytics.liveFigures()
    response.json(figures.length ? { available: true, figures: figures } : { available: false })
  } catch (error) {
    if (error && error.code === 'ER_NO_SUCH_TABLE') {
      response.json({ available: false, reason: 'no-fact-table' })
      return
    }
    throw error
  }
}))

app.post('/api/search/steps', requireAuth, asyncRoute(async (request, response) => {
  response.json(await search.steps(request.body || {}))
}))

app.post('/api/search/records', requireAuth, asyncRoute(async (request, response) => {
  response.json(await search.records(request.body || {}, {
    revealHisid: isAdmin(request.user)
  }))
}))

app.post('/api/search/export', requireAuth, asyncRoute(async (request, response) => {
  response.json(await search.exportRows(request.body || {}, {
    revealHisid: isAdmin(request.user)
  }))
}))

app.get('/api/calculator/patient/:hisid', requireAuth, asyncRoute(async (request, response) => {
  const patient = await calculator.findPatientByHisid(request.params.hisid)
  if (!patient) {
    throw httpError(404, 'Patient not found')
  }
  response.json(patient)
}))

app.get('/api/calculator/drafts/:hisid', requireAuth, asyncRoute(async (request, response) => {
  const draft = await calculator.latestDraft(request.params.hisid)
  if (!draft) {
    throw httpError(404, 'Draft not found')
  }
  response.json(draft)
}))

app.post('/api/calculator/drafts', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const body = request.body || {}
  if (!String(body.hisid || '').trim()) {
    throw httpError(400, 'hisid is required')
  }
  const draft = await calculator.saveDraft(body.payload, {
    id: body.id,
    hisid: body.hisid,
    createdBy: request.user.email
  })
  response.json(draft)
}))

app.delete('/api/calculator/drafts/:id', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  await calculator.deleteDraft(request.params.id)
  response.status(204).end()
}))

app.post('/api/watermeter/archived/figures/rebuild', requireAuth, asyncRoute(async (request, response) => {
  const result = await figures.requestRebuild()
  if (result.started) {
    response.status(202).json(result)
    return
  }
  response.status(result.reason === 'too-soon' ? 429 : 503).json({
    started: false,
    reason: result.reason,
    error: REBUILD_MESSAGES[result.reason] || REBUILD_MESSAGES.failed
  })
}))

app.get('/api/watermeter/:pkey', requireAuth, asyncRoute(async (request, response) => {
  const patient = await watermeter.getPatient(request.params.pkey)
  if (!patient) {
    throw httpError(404, 'Patient not found')
  }
  response.json(patient)
}))

app.patch('/api/watermeter/:pkey', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const body = request.body || {}
  const version = await watermeter.updatePatient(request.params.pkey, body, { baseVersion: body.baseVersion })
  response.json({ version })
}))

app.delete('/api/watermeter/:pkey', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  await watermeter.deletePatient(request.params.pkey)
  response.status(204).end()
}))

app.post('/api/watermeter/:pkey/archive', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  await watermeter.archivePatient(request.params.pkey, request.body || {})
  response.status(204).end()
}))

app.post('/api/watermeter/:pkey/unarchive', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const restored = await watermeter.unarchivePatient(request.params.pkey, {
    updateBy: request.user.display_name || request.user.email
  })
  if (!restored) {
    throw httpError(404, 'Archived patient not found')
  }
  response.status(204).end()
}))

app.post('/api/watermeter/:pkey/watermeterData', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const dkey = await watermeter.createRecord(request.params.pkey, request.body || {})
  response.status(201).json({ key: dkey, dkey })
}))

app.patch('/api/watermeter/:pkey/watermeterData/:dkey', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const body = request.body || {}
  const version = await watermeter.updateRecord(request.params.pkey, request.params.dkey, body, {
    baseVersion: body.baseVersion
  })
  response.json({ version })
}))

app.delete('/api/watermeter/:pkey/watermeterData/:dkey', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  await watermeter.deleteRecord(request.params.pkey, request.params.dkey)
  response.status(204).end()
}))

async function loadProposal(pkey, dkey, user) {
  const patient = await watermeter.getPatient(pkey)
  if (!patient) {
    throw httpError(404, 'Patient not found')
  }

  if (patient.deidentified) {
    throw httpError(409, '此病人已去識別化，請先取回在院再產生處方建議')
  }

  const record = (patient.watermeterData || {})[dkey]
  if (!record) {
    throw httpError(404, 'Watermeter record not found')
  }

  return orders.buildOrderProposal({
    patient,
    record,
    patientKey: pkey,
    recordKey: dkey,
    author: record.updateBy || (user && user.display_name) || (user && user.email),
    generatedAt: new Date()
  })
}

app.get('/api/roster/source', requireAuth, (request, response) => {
  response.json(rosterSource.describe())
})

app.post('/api/roster/preview', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  response.json(await roster.buildDiff())
}))

app.post('/api/roster/apply', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const body = request.body || {}
  const result = await roster.applyDiff({
    fingerprint: body.fingerprint,
    add: Array.isArray(body.add) ? body.add : [],
    restore: Array.isArray(body.restore) ? body.restore : [],
    update: Array.isArray(body.update) ? body.update : [],
    archive: Array.isArray(body.archive) ? body.archive : []
  }, {
    user: request.user,
    confirmBulkArchive: Boolean(body.confirmBulkArchive)
  })
  response.json(result)
}))

app.get('/api/order-channel', requireAuth, (request, response) => {
  response.json(orderChannel.describe())
})

app.get('/api/watermeter/:pkey/watermeterData/:dkey/order-proposal', requireAuth, asyncRoute(async (request, response) => {
  const proposal = await loadProposal(request.params.pkey, request.params.dkey, request.user)
  const format = String(request.query.format || 'text').toLowerCase()

  if (format === 'fhir') {
    response.type('application/fhir+json')
    response.send(JSON.stringify(proposal.bundle))
    return
  }

  response.json({
    channel: orderChannel.describe(),
    format,
    text: format === 'compact' ? proposal.compact : proposal.text,
    warnings: proposal.warnings,
    blockers: proposal.blockers
  })
}))

app.post('/api/watermeter/:pkey/watermeterData/:dkey/order-proposal/dispatch', requireAuth, requireWrite, asyncRoute(async (request, response) => {
  const proposal = await loadProposal(request.params.pkey, request.params.dkey, request.user)
  const result = await orderChannel.dispatch(proposal, { user: request.user })
  response.status(result.delivered ? 201 : 200).json(Object.assign({
    warnings: proposal.warnings,
    blockers: proposal.blockers
  }, result))
}))

if (fs.existsSync(config.publicDir)) {
  app.use(express.static(config.publicDir, {
    setHeaders: (response, filePath) => {
      if (path.basename(filePath) === 'index.html') {
        response.setHeader('Cache-Control', 'no-store')
      }
    }
  }))
  app.get('*', (request, response, next) => {
    if (request.path.startsWith('/api/')) {
      next()
      return
    }
    response.setHeader('Cache-Control', 'no-store')
    response.sendFile(path.join(config.publicDir, 'index.html'))
  })
}

app.use((error, request, response, next) => {
  const status = error.status || 500
  if (status >= 500) {
    console.error(error)
  }
  if (!error.status) {
    response.status(500).json({ error: 'Internal server error' })
    return
  }
  response.status(status).json({
    error: error.message || 'Internal server error',
    detail: error.detail
  })
})

module.exports = app
