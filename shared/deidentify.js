'use strict'

const crypto = require('crypto')

const BUFFER_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE_LENGTH = 8

function toDateOnly (value) {
  const match = String(value === undefined || value === null ? '' : value)
    .trim()
    .match(/^\d{4}-\d{2}-\d{2}/)
  return match ? match[0] : ''
}

function formatDate (date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

function todayText (now) {
  return formatDate(now instanceof Date ? now : new Date())
}

function dischargeAnchor (source) {
  const patient = source || {}
  return toDateOnly(patient.lastRecordDate) ||
    toDateOnly(patient.deleteDate) ||
    toDateOnly(patient.lastUpdate) ||
    ''
}

function cutoffDate (options) {
  const opts = options || {}
  const days = Number.isFinite(Number(opts.bufferDays)) ? Number(opts.bufferDays) : BUFFER_DAYS
  const base = new Date(todayText(opts.now) + 'T00:00:00Z')
  base.setUTCDate(base.getUTCDate() - days)
  return base.toISOString().slice(0, 10)
}

function isPastBuffer (anchor, options) {
  const date = toDateOnly(anchor)
  if (!date) {
    return true
  }
  return date <= cutoffDate(options)
}

function studyId (pkey, salt) {
  const digest = crypto
    .createHmac('sha256', String(salt === undefined || salt === null ? '' : salt))
    .update(String(pkey === undefined || pkey === null ? '' : pkey))
    .digest()

  let code = ''
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[digest[index] % CODE_ALPHABET.length]
  }
  return 'P-' + code
}

function bedPrefix (bedno) {
  const match = String(bedno === undefined || bedno === null ? '' : bedno)
    .trim()
    .match(/^[A-Za-z]+/)
  return match ? match[0].toUpperCase() : ''
}

function yearOf (value) {
  const date = toDateOnly(value)
  return date ? date.slice(0, 4) : ''
}

function dayDiff (left, right) {
  const a = toDateOnly(left)
  const b = toDateOnly(right)
  if (!a || !b) {
    return null
  }
  return Math.ceil(Math.abs(new Date(a) - new Date(b)) / DAY_MS)
}

function daySpan (from, to) {
  const diff = dayDiff(to, from)
  return diff === null ? null : diff + 1
}

function correctedGa (recordDate, birthdate, gaWeek, gaDay) {
  const date = toDateOnly(recordDate)
  const birth = toDateOnly(birthdate)
  if (!date || !birth || birth > date || !gaWeek) {
    return ''
  }
  const ageInDay = Number(gaWeek) * 7 + Number(gaDay || 0) + dayDiff(date, birth) - 1
  return Math.floor(ageInDay / 7) + '+' + (ageInDay % 7)
}

function maskPatientSummary (patient, options) {
  const source = patient || {}
  const opts = options || {}
  const masked = {
    pkey: source.pkey,
    studyId: opts.studyId,
    deidentified: true,
    archived: source.archived,
    active: source.active,
    bedno: bedPrefix(source.bedno),
    gender: source.gender || '',
    ga_week: source.ga_week || '',
    ga_day: source.ga_day || '',
    birthWeight: source.birthWeight || '',
    birthWeightUnknown: Boolean(source.birthWeightUnknown),
    number: source.number,
    lastRecordYear: yearOf(source.lastRecordDate),
    deleteYear: yearOf(source.deleteDate),
    lastUpdateYear: yearOf(source.lastUpdate)
  }

  if (opts.hisid) {
    masked.hisid = opts.hisid
  }

  return masked
}

function maskRecord (record, context) {
  const source = record || {}
  const scope = context || {}
  const date = toDateOnly(source.date)
  const dayIndex = scope.firstDate && date ? dayDiff(date, scope.firstDate) + 1 : null
  const dayOfLife = scope.birthdate && date ? dayDiff(date, scope.birthdate) + 1 : null

  return {
    deidentified: true,
    active: source.active,
    bw: source.bw,
    bw_measure: source.bw_measure,
    dex: source.dex,
    pn: source.pn,
    wm: source.wm,
    dayIndex: dayIndex,
    dayOfLife: dayOfLife,
    cga: correctedGa(date, scope.birthdate, scope.gaWeek, scope.gaDay),
    year: date ? date.slice(0, 4) : ''
  }
}

function maskPatientTree (patient, options) {
  const source = patient || {}
  const opts = options || {}
  const data = source.watermeterData || {}

  const dates = Object.keys(data)
    .map(dkey => toDateOnly((data[dkey] || {}).date))
    .filter(Boolean)
    .sort()
  const firstDate = dates.length ? dates[0] : ''

  const watermeterData = {}
  for (const dkey of Object.keys(data)) {
    watermeterData[dkey] = maskRecord(data[dkey], {
      firstDate: firstDate,
      birthdate: source.birthdate,
      gaWeek: source.ga_week,
      gaDay: source.ga_day
    })
  }

  return {
    studyId: opts.studyId,
    deidentified: true,
    archived: source.archived,
    active: source.active,
    bedno: bedPrefix(source.bedno),
    gender: source.gender || '',
    ga_week: source.ga_week || '',
    ga_day: source.ga_day || '',
    birthWeight: source.birthWeight || '',
    birthWeightUnknown: Boolean(source.birthWeightUnknown),
    deleteYear: yearOf(source.deleteDate),
    lastUpdateYear: yearOf(source.lastUpdate),
    watermeterData: watermeterData
  }
}

module.exports = {
  BUFFER_DAYS,
  toDateOnly,
  todayText,
  cutoffDate,
  dischargeAnchor,
  isPastBuffer,
  daySpan,
  studyId,
  bedPrefix,
  correctedGa,
  maskPatientSummary,
  maskRecord,
  maskPatientTree
}
