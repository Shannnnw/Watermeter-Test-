'use strict'

// 產生 R 批次繪圖用的分析檔（CSV），並整批重建 record_facts。
//
// 產物有兩份：
//   analysis.csv  逐日紀錄，Figure 01-04 用
//   monthly.csv   已經聚合好的月計數（year, month, patients），Figure 05 用
//
// 用法：node server/scripts/exportFigureData.js             CSV + record_facts
//      node server/scripts/exportFigureData.js --csv-only  只出 CSV，不動資料庫
//      產出 var/figures/analysis.csv 與 monthly.csv，接著跑 Rscript analysis/figures.R
//      寫完表後可以用 node server/scripts/verifyRecordFacts.js 驗證兩邊逐格相等

const fs = require('fs')
const path = require('path')
const db = require('../db')
const config = require('../config')
const deid = require('../../shared/deidentify')
const { dailyNutrition, coefficientVersion } = require('../../shared/nutrition')
const groups = require('../../shared/cohort')
const drugs = require('../../shared/drugs')

const COLUMNS = [
  'pid', 'year', 'ga_week_birth', 'birth_weight_g', 'gender',
  'day_of_life', 'cga_week', 'bw_g',
  'kcal_ent', 'kcal_par', 'kcal_total',
  'pro_ent', 'pro_par', 'pro_total',
  'fluid_par', 'pn_volume', 'gir', 'osm', 'te_per_kg', 'na_per_kg',
  'lipid_recorded', 'feed_matched', 'aa_source'
]

const FACT_COLUMNS = ['dkey'].concat(COLUMNS).concat(['nutrition_version'])

const TEXT_COLUMNS = new Set(['gender', 'aa_source'])

const COLUMN_AT = {
  year: COLUMNS.indexOf('year'),
  dayOfLife: COLUMNS.indexOf('day_of_life'),
  bw: COLUMNS.indexOf('bw_g')
}

function dbValue (column, value) {
  if (TEXT_COLUMNS.has(column)) {
    return value === null || value === undefined ? '' : String(value)
  }
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function cgaWeeks (text) {
  const match = String(text || '').match(/^(\d+)\+(\d+)$/)
  return match ? Number(match[1]) + Number(match[2]) / 7 : null
}

function gaAtBirth (week, day) {
  const w = Number(week)
  if (!Number.isFinite(w) || w <= 0) {
    return null
  }
  const d = Number(day)
  return w + (Number.isFinite(d) ? d : 0) / 7
}

function csvCell (value) {
  if (value === null || value === undefined || value === '') {
    return ''
  }
  const text = String(value)
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

function round (value, digits) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return null
  }
  const factor = Math.pow(10, digits)
  return Math.round(Number(value) * factor) / factor
}

function parseJson (value) {
  if (value === undefined || value === null || value === '') {
    return {}
  }
  if (typeof value === 'object') {
    return value
  }
  try {
    return JSON.parse(value)
  } catch (error) {
    return {}
  }
}

async function loadCohort () {
  const patients = await db.query(
    'SELECT p.pkey, p.birthdate, p.ga_week, p.ga_day, p.gender,' +
    '  p.birth_weight, p.delete_date, p.last_update,' +
    "  MAX(NULLIF(r.date_value, '')) AS last_record" +
    ' FROM patients p LEFT JOIN watermeter_records r ON r.pkey = p.pkey' +
    ' WHERE p.archived = 1' +
    ' GROUP BY p.pkey, p.birthdate, p.ga_week, p.ga_day, p.gender,' +
    '  p.birth_weight, p.delete_date, p.last_update'
  )

  const options = { bufferDays: config.deidentify.bufferDays }
  const cohort = new Map()
  for (const row of patients) {
    const anchor = deid.dischargeAnchor({
      lastRecordDate: row.last_record,
      deleteDate: row.delete_date,
      lastUpdate: row.last_update
    })
    if (!deid.isPastBuffer(anchor, options)) {
      continue
    }
    cohort.set(row.pkey, {
      pid: null,
      records: 0,
      firstDol: null,
      lastDol: null,
      firstWeight: null,
      firstYear: null,
      birthdate: deid.toDateOnly(row.birthdate),
      gaWeek: row.ga_week,
      gaDay: row.ga_day,
      gender: row.gender || '',
      birthWeight: row.birth_weight || ''
    })
  }
  return cohort
}

function assignSequentialPids (cohort) {
  let pid = 0
  for (const patient of cohort.values()) {
    pid += 1
    patient.pid = pid
  }
}

async function allocatePids (cohort) {
  const pkeys = Array.from(cohort.keys())
  const CHUNK = 500

  for (let i = 0; i < pkeys.length; i += CHUNK) {
    const chunk = pkeys.slice(i, i + CHUNK)
    await db.query(
      'INSERT IGNORE INTO dim_patient (pkey) VALUES ' + chunk.map(() => '(?)').join(','),
      chunk
    )
  }

  for (let i = 0; i < pkeys.length; i += CHUNK) {
    const chunk = pkeys.slice(i, i + CHUNK)
    const rows = await db.query(
      'SELECT pid, pkey FROM dim_patient WHERE pkey IN (' + chunk.map(() => '?').join(',') + ')',
      chunk
    )
    for (const row of rows) {
      cohort.get(row.pkey).pid = Number(row.pid)
    }
  }

  const missing = pkeys.filter(pkey => !cohort.get(pkey).pid)
  if (missing.length) {
    throw new Error('有 ' + missing.length + ' 位病人配不到 pid，第一個是 ' + missing[0])
  }
}

function cellNumber (value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function trackPatient (patient, cells) {
  const dayOfLife = cellNumber(cells[COLUMN_AT.dayOfLife])
  const weight = cellNumber(cells[COLUMN_AT.bw])
  const year = cellNumber(cells[COLUMN_AT.year])

  patient.records += 1

  if (dayOfLife !== null) {
    if (patient.firstDol === null || dayOfLife < patient.firstDol) {
      patient.firstDol = dayOfLife
      patient.firstWeight = weight
    }
    if (patient.lastDol === null || dayOfLife > patient.lastDol) {
      patient.lastDol = dayOfLife
    }
  }
  if (patient.firstYear === null && year !== null) {
    patient.firstYear = year
  }
}

async function hasDimensionColumns () {
  const rows = await db.query(
    'SELECT COUNT(*) AS n FROM information_schema.COLUMNS' +
    ' WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    ['dim_patient', 'ga_group']
  )
  return Number(rows[0] ? rows[0].n : 0) > 0
}

async function hasDrugTable () {
  const rows = await db.query(
    'SELECT COUNT(*) AS n FROM information_schema.TABLES' +
    ' WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
    ['record_drugs']
  )
  return Number(rows[0] ? rows[0].n : 0) > 0
}

const DRUG_COLUMNS = ['dkey', 'pid', 'drug_key', 'route', 'match_kind', 'raw_item']

const RAW_ITEM_MAX = 255

const DIMENSION_COLUMNS = [
  'pkey', 'gender', 'ga_week_birth', 'ga_group', 'preterm',
  'birth_weight_g', 'bw_group', 'bw_source', 'first_weight_g', 'first_weight_dol',
  'first_year', 'first_dol', 'last_dol', 'span_days', 'records', 'built_at'
]

async function writeDimensions (connection, cohort) {
  const now = new Date()
  const rows = []

  for (const [pkey, patient] of cohort) {
    if (!patient.records) {
      continue
    }

    const gaWeeks = groups.gaAtBirth(patient.gaWeek, patient.gaDay)
    const birth = groups.resolveBirthWeight(patient.birthWeight, patient.firstWeight, patient.firstDol)
    const preterm = groups.isPreterm(gaWeeks)
    const span = patient.firstDol !== null && patient.lastDol !== null
      ? patient.lastDol - patient.firstDol + 1
      : null

    rows.push([
      pkey,
      patient.gender || '',
      gaWeeks,
      groups.gaGroup(gaWeeks),
      preterm === null ? null : (preterm ? 1 : 0),
      birth.source === 'recorded' ? birth.grams : null,
      groups.bwGroup(birth.grams),
      birth.source,
      patient.firstWeight,
      patient.firstWeight === null ? null : patient.firstDol,
      patient.firstYear,
      patient.firstDol,
      patient.lastDol,
      span,
      patient.records,
      now
    ])
  }

  const columns = DIMENSION_COLUMNS.map(name => '`' + name + '`').join(',')
  const updates = DIMENSION_COLUMNS.slice(1)
    .map(name => '`' + name + '` = VALUES(`' + name + '`)')
    .join(',')
  const tuple = '(' + new Array(DIMENSION_COLUMNS.length).fill('?').join(',') + ')'

  const CHUNK = 300
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK)
    await connection.query(
      'INSERT INTO dim_patient (' + columns + ') VALUES ' +
        chunk.map(() => tuple).join(',') +
        ' ON DUPLICATE KEY UPDATE ' + updates,
      chunk.reduce((all, one) => all.concat(one), [])
    )
  }

  return rows.length
}

async function writeFacts (rows, cohort, withDimensions, drugRows) {
  const CHUNK = 500
  const columns = FACT_COLUMNS.map(name => '`' + name + '`').join(',')

  let dimensions = 0
  await db.transaction(async connection => {
    if (withDimensions) {
      dimensions = await writeDimensions(connection, cohort)
    }
    if (drugRows) {
      await connection.query('DELETE FROM record_drugs')
    }
    await connection.query('DELETE FROM record_facts')
    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK)
      const tuple = '(' + new Array(FACT_COLUMNS.length).fill('?').join(',') + ')'
      await connection.query(
        'INSERT INTO record_facts (' + columns + ') VALUES ' + chunk.map(() => tuple).join(','),
        chunk.reduce((all, one) => all.concat(one), [])
      )
    }
    if (drugRows) {
      const drugColumns = DRUG_COLUMNS.map(name => '`' + name + '`').join(',')
      const drugTuple = '(' + new Array(DRUG_COLUMNS.length).fill('?').join(',') + ')'
      for (let i = 0; i < drugRows.length; i += CHUNK) {
        const chunk = drugRows.slice(i, i + CHUNK)
        await connection.query(
          'INSERT INTO record_drugs (' + drugColumns + ') VALUES ' +
            chunk.map(() => drugTuple).join(','),
          chunk.reduce((all, one) => all.concat(one), [])
        )
      }
    }
  })
  return dimensions
}

async function main () {
  const csvOnly = process.argv.includes('--csv-only')
  const version = coefficientVersion()

  const cohort = await loadCohort()
  if (!cohort.size) {
    throw new Error('母體是空的：封存區沒有任何已過實名緩衝期的病人')
  }

  let degraded = false
  try {
    await allocatePids(cohort)
  } catch (error) {
    if (error && error.code === 'ER_NO_SUCH_TABLE') {
      degraded = true
      assignSequentialPids(cohort)
      console.warn('️ 找不到 dim_patient，改用舊的流水號 pid 並略過 record_facts。')
      console.warn(' 請套用 database/migrations/008-record-facts.sql 後重跑。')
    } else {
      throw error
    }
  }

  const records = await db.query(
    'SELECT r.dkey, r.pkey, r.date_value, r.bw, r.pn, r.wm' +
    ' FROM watermeter_records r JOIN patients p ON p.pkey = r.pkey' +
    " WHERE p.archived = 1 AND r.date_value IS NOT NULL AND r.date_value <> ''" +
    ' ORDER BY r.pkey, r.date_value'
  )

  const lines = [COLUMNS.join(',')]
  const factRows = []
  const drugRows = []
  const seen = new Set()
  let kept = 0
  let skipped = 0

  const monthlySeen = new Set()
  const monthly = new Map()

  for (const row of records) {
    const patient = cohort.get(row.pkey)
    if (!patient) {
      skipped += 1
      continue
    }

    const date = deid.toDateOnly(row.date_value)
    if (date) {
      const ym = date.slice(0, 7)
      const once = ym + '|' + row.pkey
      if (!monthlySeen.has(once)) {
        monthlySeen.add(once)
        monthly.set(ym, (monthly.get(ym) || 0) + 1)
      }
    }

    const record = { bw: row.bw, pn: parseJson(row.pn), wm: parseJson(row.wm) }
    const nutrition = dailyNutrition(record)

    const kcalTotal = nutrition.kcalEntPerKg === null || nutrition.kcalParPerKg === null
      ? null
      : nutrition.kcalEntPerKg + nutrition.kcalParPerKg
    const proTotal = nutrition.proteinEntPerKg === null || nutrition.proteinParPerKg === null
      ? null
      : nutrition.proteinEntPerKg + nutrition.proteinParPerKg

    const cells = [
      patient.pid,
      date ? date.slice(0, 4) : '',
      round(gaAtBirth(patient.gaWeek, patient.gaDay), 2),
      patient.birthWeight,
      patient.gender,
      patient.birthdate && date ? deid.daySpan(patient.birthdate, date) : '',
      round(cgaWeeks(deid.correctedGa(date, patient.birthdate, patient.gaWeek, patient.gaDay)), 3),
      nutrition.bw,
      nutrition.kcalEntPerKg,
      nutrition.kcalParPerKg,
      round(kcalTotal, 1),
      nutrition.proteinEntPerKg,
      nutrition.proteinParPerKg,
      round(proTotal, 2),
      nutrition.fluidParPerKg,
      round(nutrition.pnVolume, 1),
      nutrition.girMgKgMin,
      nutrition.osmolarity,
      nutrition.traceElementPerKg,
      nutrition.sodiumPerKg,
      nutrition.lipidRecorded ? 1 : 0,
      nutrition.feedMatched ? 1 : 0,
      nutrition.aaSource
    ]

    for (const drug of drugs.drugRowsFromRecord(record.wm)) {
      drugRows.push([
        row.dkey, patient.pid, drug.drugKey, drug.route, drug.matchKind,
        String(drug.rawItem).slice(0, RAW_ITEM_MAX)
      ])
    }

    lines.push(cells.map(csvCell).join(','))
    factRows.push(
      [row.dkey]
        .concat(cells.map((value, index) => dbValue(COLUMNS[index], value)))
        .concat([version])
    )

    trackPatient(patient, cells)
    seen.add(row.pkey)
    kept += 1
  }

  fs.mkdirSync(config.figures.dir, { recursive: true })
  const target = path.join(config.figures.dir, 'analysis.csv')
  fs.writeFileSync(target, lines.join('\n') + '\n', 'utf8')

  const monthlyLines = ['year,month,patients']
  for (const ym of Array.from(monthly.keys()).sort()) {
    monthlyLines.push([ym.slice(0, 4), Number(ym.slice(5, 7)), monthly.get(ym)].join(','))
  }
  const monthlyTarget = path.join(config.figures.dir, 'monthly.csv')
  fs.writeFileSync(monthlyTarget, monthlyLines.join('\n') + '\n', 'utf8')

  if (csvOnly || degraded) {
    console.log('略過 record_facts（' + (degraded ? '缺 dim_patient' : '--csv-only') + '）')
  } else {
    const withDimensions = await hasDimensionColumns()
    const withDrugs = await hasDrugTable()
    const dimensions = await writeFacts(
      factRows, cohort, withDimensions, withDrugs ? drugRows : null
    )
    console.log('record_facts', factRows.length, '列，係數版本', version)
    if (withDimensions) {
      console.log('dim_patient', dimensions, '列填了維度')
    } else {
      console.warn('️ dim_patient 還沒有維度欄位，只寫了事實表。')
      console.warn(' 請套用 database/migrations/009-dim-patient-attributes.sql 後重跑。')
    }
    if (withDrugs) {
      const unmatched = drugRows.filter(one => !one[2]).length
      console.log(
        'record_drugs', drugRows.length, '列，其中對不到品項的',
        unmatched, '(' + (drugRows.length ? (unmatched / drugRows.length * 100).toFixed(1) : '0') + '%)'
      )
    } else {
      console.warn(' 找不到 record_drugs，略過藥品橋接表。')
      console.warn('  請套用 database/migrations/010-record-drugs.sql 後重跑。')
    }
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    nutritionVersion: version,
    facts: csvOnly || degraded ? 0 : factRows.length,
    bufferDays: config.deidentify.bufferDays,
    patients: cohort.size,
    patientsWithRecords: seen.size,
    records: kept,
    recordsOutsideCohort: skipped,
    months: monthly.size
  }
  fs.writeFileSync(path.join(config.figures.dir, 'cohort.json'), JSON.stringify(meta, null, 2) + '\n', 'utf8')

  console.log('wrote', target, '及', monthlyTarget)
  console.log(meta.patients, '位病人（有紀錄者', meta.patientsWithRecords + '）,', meta.records, '筆紀錄,',
    meta.months, '個月份')
  console.log('接著跑：Rscript analysis/figures.R')
}

main()
  .then(() => db.closePool())
  .then(() => process.exit(0))
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
