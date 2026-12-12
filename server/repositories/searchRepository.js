'use strict'

const db = require('../db')
const fields = require('../../shared/analyticsFields')
const analyticsRepository = require('./analyticsRepository')

const FROM = 'FROM record_facts f JOIN dim_patient d ON d.pid = f.pid'

const DRUG_COLUMNS = 'x.dkey, x.route, x.drug_key, x.raw_item'

function tooMany () {
  return Object.assign(
    new Error('篩選後的資料>' + analyticsRepository.MAX_ROWS + '列，請再加條件'),
    { status: 400 }
  )
}

function valueColumns () {
  return fields.FIELDS
    .filter(field => field.source === 'fact' || field.source === 'patient')
    .map(field => fields.columnFor(field) + ' AS `' + field.key + '`')
}

async function matchingKeys (filters) {
  const where = analyticsRepository.buildWhere(filters)
  const rows = await db.query(
    'SELECT f.dkey, d.pkey, f.`year` AS year, f.day_of_life ' + FROM + where.sql +
    ' LIMIT ' + (analyticsRepository.MAX_ROWS + 1),
    where.params
  )
  if (rows.length > analyticsRepository.MAX_ROWS) {
    throw tooMany()
  }
  return rows
}

function selectRows (reveal) {
  return 'SELECT f.dkey, d.pkey, f.`year` AS year, ' + valueColumns().join(', ') +
    (reveal ? ', p.hisid' : '') + ' ' + FROM +
    (reveal ? ' JOIN patients p ON p.pkey = d.pkey' : '')
}

async function rowsByDkeys (dkeys, options) {
  if (!dkeys.length) {
    return []
  }
  const reveal = Boolean(options && options.revealHisid)
  return db.query(
    selectRows(reveal) + ' WHERE f.dkey IN (' + dkeys.map(() => '?').join(',') + ')',
    dkeys.slice()
  )
}

async function rowsByFilters (filters, options) {
  const reveal = Boolean(options && options.revealHisid)
  const where = analyticsRepository.buildWhere(filters)
  const rows = await db.query(
    selectRows(reveal) + where.sql + ' LIMIT ' + (analyticsRepository.MAX_ROWS + 1),
    where.params
  )
  if (rows.length > analyticsRepository.MAX_ROWS) {
    throw tooMany()
  }
  return rows
}

async function drugsByDkeys (dkeys) {
  if (!dkeys.length) {
    return []
  }
  return db.query(
    'SELECT ' + DRUG_COLUMNS + ' FROM record_drugs x WHERE x.dkey IN (' +
    dkeys.map(() => '?').join(',') + ') ORDER BY x.dkey, x.route, x.drug_key',
    dkeys.slice()
  )
}

async function drugsByFilters (filters) {
  const where = analyticsRepository.buildWhere(filters)
  return db.query(
    'SELECT ' + DRUG_COLUMNS + ' FROM record_drugs x JOIN record_facts f ON f.dkey = x.dkey' +
    ' JOIN dim_patient d ON d.pid = f.pid' + where.sql + ' ORDER BY x.dkey, x.route, x.drug_key',
    where.params
  )
}

module.exports = {
  valueColumns: valueColumns,
  matchingKeys: matchingKeys,
  rowsByDkeys: rowsByDkeys,
  rowsByFilters: rowsByFilters,
  drugsByDkeys: drugsByDkeys,
  drugsByFilters: drugsByFilters
}
