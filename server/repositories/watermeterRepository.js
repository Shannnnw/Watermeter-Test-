const crypto = require('crypto')
const db = require('../db')
const config = require('../config')
const deid = require('../../shared/deidentify')

const ANCHOR_SQL =
  "COALESCE(NULLIF((SELECT MAX(r.date_value) FROM watermeter_records r WHERE r.pkey = p.pkey), '')," +
  " LEFT(NULLIF(p.delete_date, ''), 10), LEFT(NULLIF(p.last_update, ''), 10))"

function deidOptions() {
  return { bufferDays: config.deidentify.bufferDays }
}

function studyIdFor(pkey) {
  return deid.studyId(pkey, config.deidentify.salt)
}

const KEY_CHARS = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'

const patientColumns = {
  active: 'active',
  bedno: 'bedno',
  birthdate: 'birthdate',
  deleteDate: 'delete_date',
  ga_day: 'ga_day',
  ga_week: 'ga_week',
  gender: 'gender',
  birthWeight: 'birth_weight',
  birthWeightUnknown: 'birth_weight_unknown',
  hisid: 'hisid',
  lastUpdate: 'last_update',
  name: 'name',
  updateBy: 'update_by'
}

const recordColumns = {
  active: 'active',
  bw: 'bw',
  bw_measure: 'bw_measure',
  date: 'date_value',
  dex: 'dex',
  lastUpdate: 'last_update',
  note: 'note',
  updateBy: 'update_by'
}

function generateKey() {
  const random = crypto.randomBytes(16)
  let value = '-'
  for (let index = 0; index < 19; index += 1) {
    value += KEY_CHARS[random[index % random.length] % KEY_CHARS.length]
  }
  return value
}

function dbBool(value) {
  if (value === undefined || value === null || value === '') {
    return null
  }
  return value ? 1 : 0
}

function apiBool(value) {
  if (value === undefined || value === null) {
    return value
  }
  return Boolean(value)
}

function textOrNull(value) {
  if (value === undefined || value === null) {
    return null
  }
  return String(value)
}

function parseJson(value, fallback = {}) {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  if (typeof value === 'object') {
    return value
  }
  try {
    return JSON.parse(value)
  } catch (error) {
    return fallback
  }
}

function normalizeJson(value) {
  if (value === undefined || value === null || value === '') {
    return {}
  }
  return value
}

async function describeActiveHisidConflict(hisid) {
  const rows = await db.query(
    'SELECT pkey, name, bedno FROM patients WHERE archived = 0 AND hisid = ? LIMIT 1',
    [hisid]
  )
  return rows[0] || null
}

function isDuplicateActiveHisid(error) {
  return error && error.errno === 1062 && String(error.message).includes('uq_patients_active_hisid')
}

const DUPLICATE_HISID_ADVICE = {
  create: '請直接編輯該筆，或先將它封存後再新增。',
  update: '請改用其他病歷號，或先封存該筆。',
  unarchive: '請先封存在院的那筆，再取回這一筆。'
}

async function rejectDuplicateActiveHisid(error, hisid, action = 'create') {
  const conflict = await describeActiveHisidConflict(hisid)
  const advice = DUPLICATE_HISID_ADVICE[action] || DUPLICATE_HISID_ADVICE.create
  const conflictError = new Error(
    conflict
      ? '病歷號 ' + hisid + ' 已有在院病人：' + (conflict.name || '(未命名)') +
        '@' + (conflict.bedno || '未填床號') + '。' + advice
      : '病歷號 ' + hisid + ' 已有在院病人'
  )
  conflictError.status = 409
  conflictError.detail = conflict ? { pkey: conflict.pkey, name: conflict.name, bedno: conflict.bedno } : undefined
  conflictError.cause = error
  return conflictError
}

function hasBaseVersion(value) {
  return value !== undefined && value !== null && value !== ''
}

function versionConflict(row) {
  const error = new Error('此筆已被他人修改')
  error.status = 409
  error.detail = {
    conflict: 'version',
    version: Number(row.version) || 0,
    updateBy: row.update_by || '',
    lastUpdate: row.last_update || ''
  }
  return error
}

async function lockVersion(connection, table, where, params, baseVersion) {
  const [rows] = await connection.execute(
    `SELECT version, update_by, last_update FROM ${table} WHERE ${where} FOR UPDATE`,
    params
  )
  const row = rows[0]
  if (!row) {
    return null
  }
  if (hasBaseVersion(baseVersion) && Number(baseVersion) !== Number(row.version)) {
    throw versionConflict(row)
  }
  return Number(row.version) || 0
}

function patientValue(apiName, value) {
  if (apiName === 'active') {
    return dbBool(value)
  }
  if (apiName === 'birthWeightUnknown') {
    const flag = dbBool(value)
    return flag === null ? 0 : flag
  }
  return textOrNull(value)
}

function patientToParams(pkey, payload, archived = false) {
  return [
    pkey,
    archived ? 1 : 0,
    dbBool(payload.active),
    textOrNull(payload.bedno),
    textOrNull(payload.birthdate),
    textOrNull(payload.deleteDate),
    textOrNull(payload.ga_day),
    textOrNull(payload.ga_week),
    textOrNull(payload.gender),
    textOrNull(payload.birthWeight),
    patientValue('birthWeightUnknown', payload.birthWeightUnknown),
    textOrNull(payload.hisid),
    textOrNull(payload.lastUpdate),
    textOrNull(payload.name),
    textOrNull(payload.updateBy)
  ]
}

function recordToParams(dkey, pkey, payload) {
  return [
    dkey,
    pkey,
    dbBool(payload.active),
    textOrNull(payload.bw),
    textOrNull(payload.bw_measure),
    textOrNull(payload.date),
    textOrNull(payload.dex),
    textOrNull(payload.lastUpdate),
    textOrNull(payload.note),
    textOrNull(payload.updateBy),
    JSON.stringify(normalizeJson(payload.pn)),
    JSON.stringify(normalizeJson(payload.wm))
  ]
}

function rowToRecord(row) {
  return {
    active: apiBool(row.active),
    bw: row.bw || '',
    bw_measure: row.bw_measure || '',
    date: row.date_value || '',
    dex: row.dex || '',
    lastUpdate: row.last_update || '',
    note: row.note || '',
    pn: parseJson(row.pn, {}),
    updateBy: row.update_by || '',
    version: Number(row.version) || 0,
    wm: parseJson(row.wm, {})
  }
}

function rowToPatient(row, records = []) {
  const patient = {
    active: apiBool(row.active),
    archived: Boolean(row.archived),
    bedno: row.bedno || '',
    birthdate: row.birthdate || '',
    ga_day: row.ga_day || '',
    ga_week: row.ga_week || '',
    gender: row.gender || '',
    birthWeight: row.birth_weight || '',
    birthWeightUnknown: Boolean(row.birth_weight_unknown),
    hisid: row.hisid || '',
    lastUpdate: row.last_update || '',
    name: row.name || '',
    updateBy: row.update_by || '',
    version: Number(row.version) || 0,
    watermeterData: {}
  }

  if (row.delete_date) {
    patient.deleteDate = row.delete_date
  }

  for (const record of records) {
    patient.watermeterData[record.dkey] = rowToRecord(record)
  }

  return patient
}

async function upsertPatient(connection, pkey, payload, archived = false) {
  await connection.execute(
    `INSERT INTO patients (
       pkey, archived, active, bedno, birthdate, delete_date, ga_day, ga_week,
       gender, birth_weight, birth_weight_unknown, hisid, last_update, name, update_by
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       archived = VALUES(archived),
       active = VALUES(active),
       bedno = VALUES(bedno),
       birthdate = VALUES(birthdate),
       delete_date = VALUES(delete_date),
       ga_day = VALUES(ga_day),
       ga_week = VALUES(ga_week),
       gender = VALUES(gender),
       birth_weight = VALUES(birth_weight),
       birth_weight_unknown = VALUES(birth_weight_unknown),
       hisid = VALUES(hisid),
       last_update = VALUES(last_update),
       name = VALUES(name),
       update_by = VALUES(update_by),
       version = version + 1`,
    patientToParams(pkey, payload, archived)
  )
}

async function upsertRecord(connection, pkey, dkey, payload) {
  await connection.execute(
    `INSERT INTO watermeter_records (
       dkey, pkey, active, bw, bw_measure, date_value, dex, last_update,
       note, update_by, pn, wm
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       pkey = VALUES(pkey),
       active = VALUES(active),
       bw = VALUES(bw),
       bw_measure = VALUES(bw_measure),
       date_value = VALUES(date_value),
       dex = VALUES(dex),
       last_update = VALUES(last_update),
       note = VALUES(note),
       update_by = VALUES(update_by),
       pn = VALUES(pn),
       wm = VALUES(wm),
       version = version + 1`,
    recordToParams(dkey, pkey, payload)
  )
}

function normalizeWatermeterData(payload) {
  if (!payload || Array.isArray(payload)) {
    return {}
  }

  return payload
}

async function upsertPatientTree(pkey, payload, archived = false) {
  await db.transaction(async connection => {
    await upsertPatient(connection, pkey, payload, archived)
    const watermeterData = normalizeWatermeterData(payload.watermeterData)
    for (const [dkey, record] of Object.entries(watermeterData)) {
      await upsertRecord(connection, pkey, dkey, record || {})
    }
  })
}

async function getPatientsSnapshot({ archived = false } = {}) {
  const patients = await db.query(
    'SELECT * FROM patients WHERE archived = ? ORDER BY bedno IS NULL, bedno, last_update DESC',
    [archived ? 1 : 0]
  )

  if (!patients.length) {
    return {}
  }

  const pkeys = patients.map(patient => patient.pkey)
  const placeholders = pkeys.map(() => '?').join(',')
  const records = await db.query(
    `SELECT * FROM watermeter_records WHERE pkey IN (${placeholders})`,
    pkeys
  )

  const recordsByPatient = new Map()
  for (const record of records) {
    if (!recordsByPatient.has(record.pkey)) {
      recordsByPatient.set(record.pkey, [])
    }
    recordsByPatient.get(record.pkey).push(record)
  }

  const snapshot = {}
  for (const patient of patients) {
    snapshot[patient.pkey] = rowToPatient(patient, recordsByPatient.get(patient.pkey) || [])
  }
  return snapshot
}

async function getPatient(pkey) {
  const patients = await db.query('SELECT * FROM patients WHERE pkey = ? LIMIT 1', [pkey])
  const row = patients[0]
  if (!row) {
    return null
  }

  const records = await db.query('SELECT * FROM watermeter_records WHERE pkey = ?', [pkey])
  const patient = rowToPatient(row, records)
  patient.studyId = studyIdFor(pkey)

  if (!row.archived) {
    return patient
  }

  const lastRecordDate = records.reduce(
    (latest, record) => (record.date_value > latest ? record.date_value : latest),
    ''
  )
  const anchor = deid.dischargeAnchor({
    lastRecordDate: lastRecordDate,
    deleteDate: row.delete_date,
    lastUpdate: row.last_update
  })
  if (!deid.isPastBuffer(anchor, deidOptions())) {
    return patient
  }

  return deid.maskPatientTree(patient, { studyId: patient.studyId })
}

async function createPatient(payload) {
  const pkey = generateKey()
  try {
    await db.transaction(async connection => {
      await upsertPatient(connection, pkey, payload, false)
    })
  } catch (error) {
    if (isDuplicateActiveHisid(error)) {
      throw await rejectDuplicateActiveHisid(error, textOrNull(payload.hisid), 'create')
    }
    throw error
  }
  return pkey
}

async function updatePatient(pkey, payload, { baseVersion } = {}) {
  const fields = []
  const params = []

  for (const [apiName, columnName] of Object.entries(patientColumns)) {
    if (Object.prototype.hasOwnProperty.call(payload, apiName)) {
      fields.push(`${columnName} = ?`)
      params.push(patientValue(apiName, payload[apiName]))
    }
  }

  if (!fields.length) {
    return null
  }

  fields.push('version = version + 1')
  params.push(pkey)
  try {
    return await db.transaction(async connection => {
      const current = await lockVersion(connection, 'patients', 'pkey = ?', [pkey], baseVersion)
      if (current === null) {
        return null
      }
      await connection.execute(`UPDATE patients SET ${fields.join(', ')} WHERE pkey = ?`, params)
      return current + 1
    })
  } catch (error) {
    if (isDuplicateActiveHisid(error)) {
      throw await rejectDuplicateActiveHisid(error, textOrNull(payload.hisid), 'update')
    }
    throw error
  }
}

async function deletePatient(pkey) {
  await db.query('DELETE FROM patients WHERE pkey = ?', [pkey])
}

async function archivePatient(pkey, payload = {}) {
  await db.transaction(async connection => {
    await upsertPatient(connection, pkey, payload, true)
    const watermeterData = normalizeWatermeterData(payload.watermeterData)
    for (const [dkey, record] of Object.entries(watermeterData)) {
      await upsertRecord(connection, pkey, dkey, record || {})
    }
    await connection.execute('UPDATE patients SET archived = 1, version = version + 1 WHERE pkey = ?', [pkey])
  })
}

async function createRecord(pkey, payload) {
  const dkey = generateKey()
  await db.transaction(async connection => {
    await upsertRecord(connection, pkey, dkey, payload)
  })
  return dkey
}

async function updateRecord(pkey, dkey, payload, { baseVersion } = {}) {
  const fields = []
  const params = []

  for (const [apiName, columnName] of Object.entries(recordColumns)) {
    if (Object.prototype.hasOwnProperty.call(payload, apiName)) {
      fields.push(`${columnName} = ?`)
      params.push(apiName === 'active' ? dbBool(payload[apiName]) : textOrNull(payload[apiName]))
    }
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'pn')) {
    fields.push('pn = ?')
    params.push(JSON.stringify(normalizeJson(payload.pn)))
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'wm')) {
    fields.push('wm = ?')
    params.push(JSON.stringify(normalizeJson(payload.wm)))
  }

  if (!fields.length) {
    return null
  }

  fields.push('version = version + 1')
  params.push(dkey, pkey)
  return db.transaction(async connection => {
    const current = await lockVersion(
      connection, 'watermeter_records', 'dkey = ? AND pkey = ?', [dkey, pkey], baseVersion
    )
    if (current === null) {
      return null
    }
    await connection.execute(
      `UPDATE watermeter_records SET ${fields.join(', ')} WHERE dkey = ? AND pkey = ?`,
      params
    )
    return current + 1
  })
}

async function deleteRecord(pkey, dkey) {
  await db.query('DELETE FROM watermeter_records WHERE pkey = ? AND dkey = ?', [pkey, dkey])
}

async function listPatients({ archived = true, search = '', limit = 50, offset = 0, window = 'all', revealHisid = false } = {}) {
  const requestedLimit = parseInt(limit, 10)
  const safeLimit = Number.isFinite(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 200)
    : 50
  const requestedOffset = parseInt(offset, 10)
  const safeOffset = Number.isFinite(requestedOffset) && requestedOffset > 0 ? requestedOffset : 0
  const archivedFlag = archived ? 1 : 0

  const filters = ['p.archived = ?']
  const params = [archivedFlag]

  const windowName = archivedFlag && (window === 'recent' || window === 'deidentified')
    ? window
    : 'all'
  if (windowName === 'recent') {
    filters.push('(' + ANCHOR_SQL + ' > ?)')
    params.push(deid.cutoffDate(deidOptions()))
  } else if (windowName === 'deidentified') {
    filters.push('(' + ANCHOR_SQL + ' IS NULL OR ' + ANCHOR_SQL + ' <= ?)')
    params.push(deid.cutoffDate(deidOptions()))
  }

  const keyword = String(search || '').trim()
  if (keyword && windowName === 'deidentified') {
    const candidates = await db.query(
      'SELECT p.pkey FROM patients p WHERE ' + filters.join(' AND '),
      params.slice()
    )
    const needle = keyword.toUpperCase().replace(/\s+/g, '')
    const matched = candidates
      .map(row => row.pkey)
      .filter(pkey => studyIdFor(pkey).indexOf(needle) !== -1)

    if (!matched.length) {
      return { total: 0, limit: safeLimit, offset: safeOffset, patients: [] }
    }
    filters.push('p.pkey IN (' + matched.map(() => '?').join(',') + ')')
    params.push(...matched)
  } else if (keyword) {
    filters.push('(p.hisid LIKE ? OR p.name LIKE ? OR p.bedno LIKE ?)')
    const like = '%' + keyword.replace(/[%_\\]/g, '\\$&') + '%'
    params.push(like, like, like)
  }

  const where = filters.join(' AND ')

  const totals = await db.query(
    'SELECT COUNT(*) AS total FROM patients p WHERE ' + where,
    params
  )
  const total = Number(totals[0] ? totals[0].total : 0)

  const rows = await db.query(
    'SELECT p.pkey, p.archived, p.active, p.bedno, p.birthdate, p.delete_date,' +
    ' p.ga_day, p.ga_week, p.gender, p.birth_weight, p.birth_weight_unknown,' +
    ' p.hisid, p.last_update, p.name, p.update_by,' +
    ' (SELECT MAX(r.date_value) FROM watermeter_records r WHERE r.pkey = p.pkey)' +
    ' AS last_record_date' +
    ' FROM patients p WHERE ' + where +
    (archivedFlag
      ? ' ORDER BY last_record_date IS NULL, last_record_date DESC,' +
        ' p.delete_date DESC, p.last_update DESC'
      : ' ORDER BY p.bedno IS NULL, p.bedno, p.last_update DESC') +
    ' LIMIT ' + safeLimit + ' OFFSET ' + safeOffset,
    params
  )

  const counts = new Map()
  if (rows.length) {
    const placeholders = rows.map(() => '?').join(',')
    const countRows = await db.query(
      'SELECT pkey, COUNT(*) AS record_count FROM watermeter_records' +
      ' WHERE pkey IN (' + placeholders + ') GROUP BY pkey',
      rows.map(row => row.pkey)
    )
    for (const row of countRows) {
      counts.set(row.pkey, Number(row.record_count))
    }
  }

  const patients = rows.map(row => {
    const patient = {
      pkey: row.pkey,
      studyId: studyIdFor(row.pkey),
      archived: Boolean(row.archived),
      active: apiBool(row.active),
      bedno: row.bedno || '',
      birthdate: row.birthdate || '',
      deleteDate: row.delete_date || '',
      ga_day: row.ga_day || '',
      ga_week: row.ga_week || '',
      gender: row.gender || '',
      birthWeight: row.birth_weight || '',
      birthWeightUnknown: Boolean(row.birth_weight_unknown),
      hisid: row.hisid || '',
      lastUpdate: row.last_update || '',
      name: row.name || '',
      updateBy: row.update_by || '',
      lastRecordDate: row.last_record_date || '',
      number: counts.get(row.pkey) || 0
    }

    if (!patient.archived || !deid.isPastBuffer(deid.dischargeAnchor(patient), deidOptions())) {
      return patient
    }
    return deid.maskPatientSummary(patient, {
      studyId: patient.studyId,
      hisid: revealHisid ? patient.hisid : ''
    })
  })

  return {
    total,
    limit: safeLimit,
    offset: safeOffset,
    patients
  }
}

async function getArchivedStatistics() {
  const options = deidOptions()

  const rows = await db.query(
    'SELECT p.pkey, p.delete_date, p.last_update,' +
    "  MIN(NULLIF(r.date_value, '')) AS first_record," +
    "  MAX(NULLIF(r.date_value, '')) AS last_record," +
    '  COUNT(r.dkey) AS records' +
    ' FROM patients p LEFT JOIN watermeter_records r ON r.pkey = p.pkey' +
    ' WHERE p.archived = 1' +
    ' GROUP BY p.pkey, p.delete_date, p.last_update'
  )

  const cohort = new Set()
  let records = 0
  let staySum = 0
  let stayCount = 0

  for (const row of rows) {
    const anchor = deid.dischargeAnchor({
      lastRecordDate: row.last_record,
      deleteDate: row.delete_date,
      lastUpdate: row.last_update
    })
    if (!deid.isPastBuffer(anchor, options)) {
      continue
    }
    cohort.add(row.pkey)
    records += Number(row.records) || 0

    const span = deid.daySpan(row.first_record, row.last_record)
    if (span !== null) {
      staySum += span
      stayCount += 1
    }
  }

  return {
    patients: cohort.size,
    records: records,
    averageStayDays: stayCount ? Math.round((staySum / stayCount) * 10) / 10 : null
  }
}

async function findActiveByHisid(hisid) {
  const value = String(hisid || '').trim()
  if (!value) {
    return null
  }
  const rows = await db.query(
    'SELECT pkey, bedno, name, hisid FROM patients WHERE archived = 0 AND hisid = ? LIMIT 1',
    [value]
  )
  return rows[0] || null
}

async function findArchivedByHisids(hisids) {
  const values = Array.from(new Set(
    (hisids || []).map(value => String(value || '').trim()).filter(Boolean)
  ))
  if (!values.length) {
    return new Map()
  }

  const placeholders = values.map(() => '?').join(',')
  const rows = await db.query(
    'SELECT p.pkey, p.hisid, p.name, p.bedno, p.delete_date, p.last_update,' +
    ' (SELECT MAX(r.date_value) FROM watermeter_records r WHERE r.pkey = p.pkey)' +
    ' AS last_record_date' +
    ' FROM patients p' +
    ' WHERE p.archived = 1 AND p.hisid IN (' + placeholders + ')' +
    ' ORDER BY p.delete_date IS NULL, p.delete_date DESC',
    values
  )

  const counts = new Map()
  if (rows.length) {
    const keyPlaceholders = rows.map(() => '?').join(',')
    const countRows = await db.query(
      'SELECT pkey, COUNT(*) AS record_count FROM watermeter_records' +
      ' WHERE pkey IN (' + keyPlaceholders + ') GROUP BY pkey',
      rows.map(row => row.pkey)
    )
    for (const row of countRows) {
      counts.set(row.pkey, Number(row.record_count))
    }
  }

  const byHisid = new Map()
  for (const row of rows) {
    if (!byHisid.has(row.hisid)) {
      byHisid.set(row.hisid, [])
    }
    byHisid.get(row.hisid).push({
      pkey: row.pkey,
      hisid: row.hisid,
      name: row.name || '',
      bedno: row.bedno || '',
      deleteDate: row.delete_date || '',
      lastUpdate: row.last_update || '',
      lastRecordDate: row.last_record_date || '',
      number: counts.get(row.pkey) || 0
    })
  }
  return byHisid
}

async function archiveByKey(pkey, { deleteDate = null, updateBy = null } = {}) {
  const result = await db.query(
    'UPDATE patients SET archived = 1, delete_date = COALESCE(?, delete_date),' +
    ' update_by = COALESCE(?, update_by), version = version + 1 WHERE pkey = ? AND archived = 0',
    [textOrNull(deleteDate), textOrNull(updateBy), pkey]
  )
  return result.affectedRows > 0
}

async function unarchivePatient(pkey, { updateBy = null } = {}) {
  const rows = await db.query('SELECT hisid FROM patients WHERE pkey = ? LIMIT 1', [pkey])
  if (!rows.length) {
    return false
  }

  try {
    const result = await db.query(
      'UPDATE patients SET archived = 0, delete_date = NULL,' +
      ' update_by = COALESCE(?, update_by), version = version + 1 WHERE pkey = ? AND archived = 1',
      [textOrNull(updateBy), pkey]
    )
    return result.affectedRows > 0
  } catch (error) {
    if (isDuplicateActiveHisid(error)) {
      throw await rejectDuplicateActiveHisid(error, rows[0].hisid, 'unarchive')
    }
    throw error
  }
}

async function truncateAll() {
  await db.transaction(async connection => {
    await connection.query('SET FOREIGN_KEY_CHECKS = 0')
    await connection.query('TRUNCATE TABLE watermeter_records')
    await connection.query('TRUNCATE TABLE patients')
    await connection.query('SET FOREIGN_KEY_CHECKS = 1')
  })
}

module.exports = {
  generateKey,
  upsertPatientTree,
  getPatientsSnapshot,
  listPatients,
  getArchivedStatistics,
  findActiveByHisid,
  findArchivedByHisids,
  archiveByKey,
  unarchivePatient,
  getPatient,
  createPatient,
  updatePatient,
  deletePatient,
  archivePatient,
  createRecord,
  updateRecord,
  deleteRecord,
  truncateAll
}
