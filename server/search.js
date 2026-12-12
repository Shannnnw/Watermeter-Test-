'use strict'

const analytics = require('./analytics')
const analyticsRepository = require('./repositories/analyticsRepository')
const repository = require('./repositories/searchRepository')
const fields = require('../shared/analyticsFields')
const drugCatalog = require('../shared/drugs')

const PAGE_SIZES = [10, 25, 50, 100]
const DEFAULT_PAGE_SIZE = 50

const SORTS = [
  { key: 'year_desc', label: '最新' },
  { key: 'year_asc', label: '最舊' }
]
const DEFAULT_SORT = 'year_desc'

const VALUE_FIELDS = fields.FIELDS.filter(field => field.source === 'fact' || field.source === 'patient')
const DRUG_LABELS = new Map(drugCatalog.drugTable().map(drug => [drug.key, drug.label]))

function numberOrNull (value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function parseSort (raw) {
  return SORTS.some(sort => sort.key === raw) ? raw : DEFAULT_SORT
}

function sortLabel (key) {
  return (SORTS.find(sort => sort.key === key) || SORTS[0]).label
}

function parsePage (limit, offset) {
  return {
    limit: PAGE_SIZES.includes(Number(limit)) ? Number(limit) : DEFAULT_PAGE_SIZE,
    offset: Math.max(0, Math.floor(Number(offset) || 0))
  }
}

function compareNullable (a, b, direction) {
  if (a === null && b === null) {
    return 0
  }
  if (a === null) {
    return 1
  }
  if (b === null) {
    return -1
  }
  return direction * (a - b)
}

function normalizeKeys (rows) {
  const ids = new Map()
  return rows.map(row => {
    const pkey = String(row.pkey)
    if (!ids.has(pkey)) {
      ids.set(pkey, analyticsRepository.studyIdFor(pkey))
    }
    return {
      dkey: String(row.dkey),
      pkey: pkey,
      studyId: ids.get(pkey),
      year: numberOrNull(row.year),
      dayOfLife: numberOrNull(row.day_of_life)
    }
  })
}

function orderKeys (keys, sort) {
  const patients = new Map()
  for (const key of keys) {
    let patient = patients.get(key.pkey)
    if (!patient) {
      patient = { pkey: key.pkey, studyId: key.studyId, yearFrom: null, yearTo: null, records: [] }
      patients.set(key.pkey, patient)
    }
    if (key.year !== null) {
      patient.yearFrom = patient.yearFrom === null ? key.year : Math.min(patient.yearFrom, key.year)
      patient.yearTo = patient.yearTo === null ? key.year : Math.max(patient.yearTo, key.year)
    }
    patient.records.push(key)
  }

  const byStudyId = (a, b) => a.studyId.localeCompare(b.studyId) || a.pkey.localeCompare(b.pkey)
  const comparators = {
    year_desc: (a, b) => compareNullable(a.yearTo, b.yearTo, -1) || byStudyId(a, b),
    year_asc: (a, b) => compareNullable(a.yearFrom, b.yearFrom, 1) || byStudyId(a, b)
  }

  const ordered = []
  const sorted = Array.from(patients.values()).sort(comparators[sort] || comparators[DEFAULT_SORT])
  for (const patient of sorted) {
    patient.records.sort((a, b) =>
      compareNullable(a.dayOfLife, b.dayOfLife, 1) || a.dkey.localeCompare(b.dkey))
    patient.records.forEach((record, index) => {
      ordered.push({
        dkey: record.dkey,
        pkey: patient.pkey,
        studyId: patient.studyId,
        index: index + 1,
        matched: patient.records.length,
        yearFrom: patient.yearFrom,
        yearTo: patient.yearTo
      })
    })
  }
  return { ordered: ordered, patients: patients.size }
}

function valuesOf (row) {
  const values = {}
  for (const field of VALUE_FIELDS) {
    const raw = row[field.key]
    if (field.kind === 'numeric') {
      values[field.key] = numberOrNull(raw)
    } else if (field.kind === 'boolean') {
      values[field.key] = raw === null || raw === undefined ? null : Boolean(Number(raw))
    } else {
      values[field.key] = raw === null || raw === undefined ? '' : String(raw)
    }
  }
  return values
}

function groupDrugs (rows) {
  const byDkey = new Map()
  for (const row of rows) {
    const dkey = String(row.dkey)
    if (!byDkey.has(dkey)) {
      byDkey.set(dkey, [])
    }
    const list = byDkey.get(dkey)
    const key = row.drug_key ? String(row.drug_key) : ''
    const label = key ? (DRUG_LABELS.get(key) || key) : String(row.raw_item || '').trim()
    if (label && !list.some(one => one.key === key && one.label === label)) {
      list.push({ key: key, label: label })
    }
  }
  return byDkey
}

function assemble (slice, rows, drugs, reveal) {
  const byDkey = new Map(rows.map(row => [String(row.dkey), row]))
  const out = []
  for (const key of slice) {
    const row = byDkey.get(key.dkey)
    if (!row) {
      continue
    }
    const one = {
      dkey: key.dkey,
      pkey: key.pkey,
      studyId: key.studyId,
      index: key.index,
      matched: key.matched,
      yearFrom: key.yearFrom,
      yearTo: key.yearTo,
      year: numberOrNull(row.year),
      values: valuesOf(row),
      drugs: drugs.get(key.dkey) || []
    }
    if (reveal) {
      one.hisid = row.hisid ? String(row.hisid) : ''
    }
    out.push(one)
  }
  return out
}

async function drugMapFor (loader, hasRows) {
  if (!hasRows || !(await analyticsRepository.hasDrugTable())) {
    return new Map()
  }
  return groupDrugs(await loader())
}

async function steps (body) {
  const { filters, labels } = analytics.parseFilters((body || {}).filters)
  const population = await analyticsRepository.countCohort([])
  const cohort = filters.length ? await analyticsRepository.countCohort(filters) : population
  return {
    population: population,
    cohort: cohort,
    steps: await analyticsRepository.exclusionSteps(filters, labels)
  }
}

async function records (body, options) {
  const input = body || {}
  const reveal = Boolean(options && options.revealHisid)
  const { filters } = analytics.parseFilters(input.filters)
  const sort = parseSort(input.sort)
  const page = parsePage(input.limit, input.offset)

  const { ordered, patients } = orderKeys(normalizeKeys(await repository.matchingKeys(filters)), sort)
  const lastStart = ordered.length ? Math.floor((ordered.length - 1) / page.limit) * page.limit : 0
  const offset = Math.min(page.offset, lastStart)
  const slice = ordered.slice(offset, offset + page.limit)
  const dkeys = slice.map(one => one.dkey)

  const rows = await repository.rowsByDkeys(dkeys, { revealHisid: reveal })
  const drugs = await drugMapFor(() => repository.drugsByDkeys(dkeys), dkeys.length > 0)

  return {
    sort: sort,
    sorts: SORTS,
    limit: page.limit,
    offset: offset,
    cohort: { records: ordered.length, patients: patients },
    rows: assemble(slice, rows, drugs, reveal)
  }
}

async function exportRows (body, options) {
  const input = body || {}
  const reveal = Boolean(options && options.revealHisid)
  const { filters, labels } = analytics.parseFilters(input.filters)
  const sort = parseSort(input.sort)

  const { ordered, patients } = orderKeys(normalizeKeys(await repository.matchingKeys(filters)), sort)
  const rows = ordered.length ? await repository.rowsByFilters(filters, { revealHisid: reveal }) : []
  const drugs = await drugMapFor(() => repository.drugsByFilters(filters), ordered.length > 0)

  return {
    sort: sort,
    sortLabel: sortLabel(sort),
    population: await analyticsRepository.countCohort([]),
    cohort: { records: ordered.length, patients: patients },
    steps: await analyticsRepository.exclusionSteps(filters, labels),
    rows: assemble(ordered, rows, drugs, reveal)
  }
}

module.exports = {
  PAGE_SIZES: PAGE_SIZES,
  SORTS: SORTS,
  parseSort: parseSort,
  parsePage: parsePage,
  orderKeys: orderKeys,
  groupDrugs: groupDrugs,
  steps: steps,
  records: records,
  exportRows: exportRows
}
