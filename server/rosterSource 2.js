'use strict'

const fs = require('fs')
const config = require('./config')

const SOURCE = {
  DISABLED: 'disabled',
  FILE: 'file',
  FHIR: 'fhir'
}

function currentSource() {
  const mode = String(config.roster.source || SOURCE.DISABLED).toLowerCase()
  if (mode === SOURCE.FILE || mode === SOURCE.FHIR) {
    return mode
  }
  return SOURCE.DISABLED
}

function failure(status, message, detail) {
  const error = new Error(message)
  error.status = status
  if (detail) {
    error.detail = detail
  }
  return error
}

const FIELD_ALIASES = {
  hisid: ['hisid', 'his_id', 'mrn', 'chartno', 'chart_no', 'patientid', 'patient_id', '病歷號', '病歷號碼'],
  name: ['name', 'patientname', 'patient_name', '姓名', '病人姓名'],
  bedno: ['bedno', 'bed_no', 'bed', 'bedcode', 'bed_code', '床號', '病床號'],
  birthdate: ['birthdate', 'birth_date', 'birthday', 'dob', '出生日期', '生日'],
  gender: ['gender', 'sex', '性別'],
  ga_week: ['ga_week', 'gaweek', 'gestationalweek', '妊娠週數', '週數'],
  ga_day: ['ga_day', 'gaday', 'gestationalday', '妊娠天數', '天數']
}

function normalizeKey(key) {
  return String(key || '').trim().toLowerCase().replace(/[\s_-]/g, '')
}

function pickField(row, field) {
  const aliases = FIELD_ALIASES[field].map(normalizeKey)
  for (const key of Object.keys(row)) {
    if (aliases.includes(normalizeKey(key))) {
      const value = row[key]
      return value === undefined || value === null ? '' : String(value).trim()
    }
  }
  return ''
}

function normalizeGender(value) {
  const text = String(value || '').trim().toLowerCase()
  if (['m', 'male', '男', '1'].includes(text)) {
    return 'male'
  }
  if (['f', 'female', '女', '2'].includes(text)) {
    return 'female'
  }
  return ''
}

function normalizeEntry(row) {
  return {
    hisid: pickField(row, 'hisid'),
    name: pickField(row, 'name'),
    bedno: pickField(row, 'bedno'),
    birthdate: pickField(row, 'birthdate'),
    gender: normalizeGender(pickField(row, 'gender')),
    ga_week: pickField(row, 'ga_week'),
    ga_day: pickField(row, 'ga_day')
  }
}

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') {
        index += 1
      }
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }

  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }

  return rows.filter(cells => cells.some(cell => String(cell).trim() !== ''))
}

function csvToObjects(text) {
  const rows = parseCsv(text)
  if (rows.length < 2) {
    return []
  }
  const header = rows[0].map(cell => String(cell).replace(/^\uFEFF/, '').trim())
  return rows.slice(1).map(cells => {
    const object = {}
    header.forEach((key, index) => {
      object[key] = cells[index] === undefined ? '' : cells[index]
    })
    return object
  })
}

async function fetchFromFile() {
  const filePath = config.roster.filePath
  if (!filePath) {
    throw failure(501, '未設定名單檔案路徑（ROSTER_FILE）')
  }
  if (!fs.existsSync(filePath)) {
    throw failure(502, '找不到名單檔案：' + filePath)
  }

  const raw = fs.readFileSync(filePath, 'utf8')
  const trimmed = raw.replace(/^\uFEFF/, '').trim()
  if (!trimmed) {
    throw failure(502, '名單檔案是空的：' + filePath)
  }

  let rows
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let parsed
    try {
      parsed = JSON.parse(trimmed)
    } catch (error) {
      throw failure(502, '名單檔案不是合法的 JSON：' + error.message)
    }
    rows = Array.isArray(parsed) ? parsed : (parsed.entries || parsed.patients || parsed.data)
    if (!Array.isArray(rows)) {
      throw failure(502, '名單 JSON 需為陣列，或含 entries / patients / data 陣列欄位')
    }
  } else {
    rows = csvToObjects(trimmed)
  }

  return rows.map(normalizeEntry)
}

function extractMrn(patient) {
  const identifiers = (patient && patient.identifier) || []
  const preferred = identifiers.find(identifier => {
    const codings = ((identifier.type || {}).coding) || []
    return codings.some(coding => coding.code === 'MR')
  })
  const chosen = preferred || identifiers[0]
  return chosen && chosen.value ? String(chosen.value).trim() : ''
}

function extractBed(encounter) {
  const locations = (encounter && encounter.location) || []
  for (const entry of locations) {
    const location = entry.location || {}
    if (location.display) {
      return String(location.display).trim()
    }
  }
  return ''
}

async function fetchFromFhir() {
  const baseUrl = String(config.roster.fhirBaseUrl || '').replace(/\/$/, '')
  if (!baseUrl) {
    throw failure(501, '未設定名單 FHIR endpoint（ROSTER_FHIR_BASE_URL）')
  }

  const query = ['status=in-progress', '_include=Encounter:subject', '_count=200']
  const locations = String(config.roster.location || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
  if (locations.length) {
    query.push('location=' + locations.map(encodeURIComponent).join(','))
  }

  const headers = { Accept: 'application/fhir+json' }
  if (config.roster.authorization) {
    headers.Authorization = config.roster.authorization
  }

  const response = await fetch(baseUrl + '/Encounter?' + query.join('&'), { headers })
  const body = await response.text()
  if (!response.ok) {
    throw failure(502, '名單來源回應失敗（HTTP ' + response.status + '）', body.slice(0, 2000))
  }

  let bundle
  try {
    bundle = JSON.parse(body)
  } catch (error) {
    throw failure(502, '名單來源回傳的不是 JSON：' + error.message)
  }

  const entries = (bundle.entry || []).map(entry => entry.resource).filter(Boolean)
  const patientsById = new Map()
  for (const resource of entries) {
    if (resource.resourceType === 'Patient') {
      patientsById.set('Patient/' + resource.id, resource)
    }
  }

  const roster = []
  for (const resource of entries) {
    if (resource.resourceType !== 'Encounter') {
      continue
    }
    const reference = ((resource.subject || {}).reference) || ''
    const patient = patientsById.get(reference)
    if (!patient) {
      continue
    }
    roster.push({
      hisid: extractMrn(patient),
      name: ((patient.name || [])[0] || {}).text ||
        (((patient.name || [])[0] || {}).family || ''),
      bedno: extractBed(resource),
      birthdate: patient.birthDate || '',
      gender: normalizeGender(patient.gender),
      ga_week: '',
      ga_day: ''
    })
  }

  return roster
}

function describe() {
  const mode = currentSource()
  const configured = mode === SOURCE.FILE
    ? Boolean(config.roster.filePath)
    : mode === SOURCE.FHIR
      ? Boolean(config.roster.fhirBaseUrl)
      : false

  return {
    source: mode,
    enabled: mode !== SOURCE.DISABLED,
    configured,
    location: config.roster.location || '',
    maxArchiveRatio: config.roster.maxArchiveRatio,
    description: mode === SOURCE.DISABLED
      ? '名單來源未設定，請先向資訊室取得在院名單介面'
      : mode === SOURCE.FILE
        ? '由檔案讀取在院名單：' + (config.roster.filePath || '(未設定路徑)')
        : '由 FHIR Encounter 查詢在院名單：' + (config.roster.fhirBaseUrl || '(未設定端點)')
  }
}

async function fetchRoster() {
  const mode = currentSource()
  if (mode === SOURCE.DISABLED) {
    throw failure(501, '名單來源未啟用（ROSTER_SOURCE=disabled）')
  }

  const entries = mode === SOURCE.FILE ? await fetchFromFile() : await fetchFromFhir()
  return {
    source: mode,
    fetchedAt: new Date().toISOString(),
    entries
  }
}

module.exports = {
  SOURCE,
  currentSource,
  describe,
  fetchRoster,
  parseCsv,
  csvToObjects,
  normalizeEntry
}
