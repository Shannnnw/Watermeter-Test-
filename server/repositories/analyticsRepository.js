'use strict'

const db = require('../db')
const config = require('../config')
const deid = require('../../shared/deidentify')
const fields = require('../../shared/analyticsFields')

const MAX_ROWS = 200000

const FROM = 'FROM record_facts f JOIN dim_patient d ON d.pid = f.pid'

function studyIdFor (pkey) {
  return deid.studyId(pkey, config.deidentify.salt)
}

function clauseFor (filter) {
  if (filter.op === 'has_drug') {
    const link = filter.scope === 'patient' ? 'rd.pid = f.pid' : 'rd.dkey = f.dkey'
    return {
      sql: '(EXISTS (SELECT 1 FROM record_drugs rd WHERE ' + link +
        ' AND rd.drug_key IN (' + filter.values.map(() => '?').join(',') + ')))',
      params: filter.values.slice()
    }
  }

  const column = fields.columnFor(filter.field)

  if (filter.op === 'range') {
    const parts = []
    const params = []
    if (filter.min !== null) {
      parts.push(column + ' >= ?')
      params.push(filter.min)
    }
    if (filter.max !== null) {
      parts.push(column + ' <= ?')
      params.push(filter.max)
    }
    return { sql: '(' + parts.join(' AND ') + ')', params: params }
  }

  if (filter.op === 'in') {
    return {
      sql: '(' + column + ' IN (' + filter.values.map(() => '?').join(',') + '))',
      params: filter.values.slice()
    }
  }

  if (filter.value === null) {
    return { sql: '(' + column + ' IS NULL)', params: [] }
  }
  return { sql: '(' + column + ' = ?)', params: [filter.value ? 1 : 0] }
}

function buildWhere (filters) {
  const parts = []
  const params = []
  for (const filter of filters) {
    const clause = clauseFor(filter)
    parts.push(clause.sql)
    params.push(...clause.params)
  }
  return {
    sql: parts.length ? ' WHERE ' + parts.join(' AND ') : '',
    params: params
  }
}

async function countCohort (filters) {
  const where = buildWhere(filters)
  const rows = await db.query(
    'SELECT COUNT(*) AS records, COUNT(DISTINCT f.pid) AS patients ' + FROM + where.sql,
    where.params
  )
  return {
    records: Number(rows[0] ? rows[0].records : 0),
    patients: Number(rows[0] ? rows[0].patients : 0)
  }
}

async function exclusionSteps (filters, labels) {
  const steps = []
  const base = await db.query('SELECT COUNT(*) AS n ' + FROM)
  steps.push({ label: '全部水表紀錄', remain: Number(base[0].n) })

  const applied = []
  for (let i = 0; i < filters.length; i += 1) {
    applied.push(filters[i])
    const where = buildWhere(applied)
    const rows = await db.query('SELECT COUNT(*) AS n ' + FROM + where.sql, where.params)
    const remain = Number(rows[0].n)
    steps.push({
      label: labels[i],
      remain: remain,
      excluded: steps[steps.length - 1].remain - remain
    })
  }
  return steps
}

async function fetchValues ({ metric, x, groupBy, filters }) {
  const where = buildWhere(filters)
  const metricColumn = fields.columnFor(metric)
  const xColumn = fields.columnFor(x)
  const groupColumn = groupBy ? fields.columnFor(groupBy) : null

  const select = [
    xColumn + ' AS x',
    metricColumn + ' AS v',
    groupColumn ? groupColumn + ' AS g' : "'' AS g",
    'f.pid AS pid'
  ].join(', ')

  const notNull = (where.sql ? ' AND ' : ' WHERE ') +
    metricColumn + ' IS NOT NULL AND ' + xColumn + ' IS NOT NULL'

  const rows = await db.query(
    'SELECT ' + select + ' ' + FROM + where.sql + notNull +
    ' LIMIT ' + (MAX_ROWS + 1),
    where.params
  )

  if (rows.length > MAX_ROWS) {
    throw Object.assign(
      new Error('篩選後的資料>' + MAX_ROWS + '列，請再加條件'),
      { status: 400 }
    )
  }
  return rows
}

async function studyIds (filters, options) {
  const reveal = Boolean(options && options.revealHisid)
  const where = buildWhere(filters)

  const rows = await db.query(
    'SELECT DISTINCT d.pkey' + (reveal ? ', p.hisid' : '') + ' ' + FROM +
    (reveal ? ' JOIN patients p ON p.pkey = d.pkey' : '') +
    where.sql + ' ORDER BY d.pkey',
    where.params
  )

  return rows
    .map(row => {
      const one = { studyId: studyIdFor(row.pkey) }
      if (reveal) {
        one.hisid = row.hisid || ''
      }
      return one
    })
    .sort((a, b) => a.studyId.localeCompare(b.studyId))
}

async function monthlyCounts () {
  const rows = await db.query(
    "SELECT LEFT(r.date_value, 4) AS y, SUBSTRING(r.date_value, 6, 2) AS m," +
    '  COUNT(DISTINCT f.pid) AS patients' +
    ' FROM record_facts f JOIN watermeter_records r ON r.dkey = f.dkey' +
    " WHERE r.date_value <> '' AND r.date_value IS NOT NULL" +
    ' GROUP BY y, m ORDER BY y, m'
  )
  return rows.map(row => ({
    year: String(row.y),
    month: Number(row.m),
    patients: Number(row.patients)
  }))
}

async function hasDrugTable () {
  const rows = await db.query(
    'SELECT COUNT(*) AS n FROM information_schema.TABLES' +
    ' WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
    ['record_drugs']
  )
  return Number(rows[0] ? rows[0].n : 0) > 0
}

async function drugCounts () {
  const rows = await db.query(
    'SELECT rd.drug_key AS value, COUNT(DISTINCT rd.pid) AS patients,' +
    '  COUNT(DISTINCT rd.dkey) AS records' +
    ' FROM record_drugs rd JOIN record_facts f ON f.dkey = rd.dkey' +
    ' GROUP BY rd.drug_key'
  )
  return rows.map(row => ({
    value: row.value === null || row.value === undefined ? '' : String(row.value),
    patients: Number(row.patients),
    records: Number(row.records)
  }))
}

async function distinctValues (field) {
  const column = fields.columnFor(field)
  const rows = await db.query(
    'SELECT ' + column + ' AS value, COUNT(DISTINCT f.pid) AS patients ' + FROM +
    ' GROUP BY ' + column + ' ORDER BY patients DESC'
  )
  return rows.map(row => ({ value: row.value, patients: Number(row.patients) }))
}

async function bounds (field) {
  const column = fields.columnFor(field)
  const rows = await db.query(
    'SELECT MIN(' + column + ') AS lo, MAX(' + column + ') AS hi ' + FROM
  )
  const row = rows[0] || {}
  return {
    min: row.lo === null || row.lo === undefined ? null : Number(row.lo),
    max: row.hi === null || row.hi === undefined ? null : Number(row.hi)
  }
}

module.exports = {
  MAX_ROWS: MAX_ROWS,
  studyIdFor: studyIdFor,
  buildWhere: buildWhere,
  countCohort: countCohort,
  monthlyCounts: monthlyCounts,
  exclusionSteps: exclusionSteps,
  fetchValues: fetchValues,
  studyIds: studyIds,
  distinctValues: distinctValues,
  bounds: bounds,
  hasDrugTable: hasDrugTable,
  drugCounts: drugCounts
}
