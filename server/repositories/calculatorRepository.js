const db = require('../db')
const watermeter = require('./watermeterRepository')
const pnCalculator = require('../../shared/pnCalculator')

const DRAFT_TTL_DAYS = 7

function textOrNull(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return text ? text : null
}

async function purgeExpiredDrafts() {
  const result = await db.query('DELETE FROM calculator_drafts WHERE expires_at <= NOW()')
  return result && result.affectedRows ? result.affectedRows : 0
}

function asObject(value) {
  if (!value) {
    return {}
  }
  if (typeof value !== 'string') {
    return value
  }
  try {
    return JSON.parse(value) || {}
  } catch (error) {
    return {}
  }
}

function osmolarityOf(pn) {
  const parsed = asObject(pn)
  const value = Number(parsed && parsed.pn_summary_osm)
  return Number.isFinite(value) && value > 0 ? value : null
}

async function findPatientByHisid(hisid) {
  const value = String(hisid || '').trim()
  if (!value) {
    return null
  }

  const rows = await db.query(
    'SELECT pkey, hisid, name, bedno, birthdate, ga_week, ga_day, gender,' +
    ' birth_weight, birth_weight_unknown, archived' +
    ' FROM patients WHERE hisid = ? ORDER BY archived ASC, last_update DESC LIMIT 1',
    [value]
  )
  const patient = rows[0]
  if (!patient) {
    return null
  }

  const records = await db.query(
    'SELECT dkey, date_value, bw, bw_measure, pn, wm FROM watermeter_records' +
    " WHERE pkey = ? ORDER BY date_value DESC LIMIT 1",
    [patient.pkey]
  )
  const latest = records[0] || null

  return {
    source: 'watermeter',
    pkey: patient.pkey,
    hisid: patient.hisid || '',
    name: patient.name || '',
    bedno: patient.bedno || '',
    archived: Boolean(patient.archived),
    birthdate: patient.birthdate || '',
    gaWeek: patient.ga_week || '',
    gaDay: patient.ga_day || '',
    gender: patient.gender || '',
    birthWeight: patient.birth_weight || '',
    birthWeightUnknown: Boolean(patient.birth_weight_unknown),
    latestRecord: latest
      ? {
        dkey: latest.dkey,
        date: latest.date_value || '',
        bw: latest.bw || '',
        bwMeasure: latest.bw_measure || '',
        osm: osmolarityOf(latest.pn),
        prefill: pnCalculator.prefillFromRecord({
          bw: latest.bw,
          pn: asObject(latest.pn),
          wm: asObject(latest.wm)
        })
      }
      : null
  }
}

async function saveDraft(payload, options) {
  const settings = options || {}
  const hisid = String(settings.hisid || '').trim()
  const id = settings.id || watermeter.generateKey()

  await purgeExpiredDrafts()
  await db.query(
    'INSERT INTO calculator_drafts (id, hisid, payload, created_by, expires_at)' +
    ' VALUES (?, ?, CAST(? AS JSON), ?, DATE_ADD(NOW(), INTERVAL ? DAY))' +
    ' ON DUPLICATE KEY UPDATE hisid = VALUES(hisid), payload = VALUES(payload),' +
    ' created_by = VALUES(created_by), expires_at = VALUES(expires_at)',
    [id, hisid, JSON.stringify(payload || {}), textOrNull(settings.createdBy), DRAFT_TTL_DAYS]
  )

  const rows = await db.query(
    'SELECT id, hisid, created_by, created_at, updated_at, expires_at FROM calculator_drafts WHERE id = ?',
    [id]
  )
  return rows[0] ? describeDraft(rows[0]) : null
}

function describeDraft(row, includePayload) {
  const draft = {
    id: row.id,
    hisid: row.hisid || '',
    createdBy: row.created_by || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    expiresAt: row.expires_at
  }
  if (includePayload) {
    draft.payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload
  }
  return draft
}

async function latestDraft(hisid) {
  const value = String(hisid || '').trim()
  if (!value) {
    return null
  }
  await purgeExpiredDrafts()
  const rows = await db.query(
    'SELECT id, hisid, payload, created_by, created_at, updated_at, expires_at FROM calculator_drafts' +
    ' WHERE hisid = ? AND expires_at > NOW() ORDER BY updated_at DESC LIMIT 1',
    [value]
  )
  return rows[0] ? describeDraft(rows[0], true) : null
}

async function getDraft(id) {
  const rows = await db.query(
    'SELECT id, hisid, payload, created_by, created_at, updated_at, expires_at FROM calculator_drafts' +
    ' WHERE id = ? AND expires_at > NOW() LIMIT 1',
    [id]
  )
  return rows[0] ? describeDraft(rows[0], true) : null
}

async function deleteDraft(id) {
  await db.query('DELETE FROM calculator_drafts WHERE id = ?', [id])
}

module.exports = {
  DRAFT_TTL_DAYS,
  findPatientByHisid,
  saveDraft,
  latestDraft,
  getDraft,
  deleteDraft,
  purgeExpiredDrafts
}
