'use strict'

// 驗證 record_facts 與 analysis.csv 逐格相等。
//
// 用法：node server/scripts/verifyRecordFacts.js
// 離開碼 0 代表相等、1 代表有差異。

const fs = require('fs')
const path = require('path')
const db = require('../db')
const config = require('../config')
const groups = require('../../shared/cohort')
const analyticsFields = require('../../shared/analyticsFields')

const COLUMNS = [
  'pid', 'year', 'ga_week_birth', 'birth_weight_g', 'gender',
  'day_of_life', 'cga_week', 'bw_g',
  'kcal_ent', 'kcal_par', 'kcal_total',
  'pro_ent', 'pro_par', 'pro_total',
  'fluid_par', 'pn_volume', 'gir', 'osm', 'te_per_kg', 'na_per_kg',
  'lipid_recorded', 'feed_matched', 'aa_source'
]

const TEXT_COLUMNS = new Set(['gender', 'aa_source'])

const SEP = ' | '

function normalize (column, value) {
  if (TEXT_COLUMNS.has(column)) {
    return value === null || value === undefined ? '' : String(value)
  }
  if (value === null || value === undefined || value === '') {
    return ''
  }
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : ''
}

function parseCsvLine (line) {
  const cells = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        current += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      cells.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current)
  return cells
}

function readCsv () {
  const target = path.join(config.figures.dir, 'analysis.csv')
  if (!fs.existsSync(target)) {
    throw new Error('找不到 ' + target + '，請先跑 node server/scripts/exportFigureData.js')
  }
  const lines = fs.readFileSync(target, 'utf8').trim().split('\n')
  const header = parseCsvLine(lines[0])
  if (header.join(',') !== COLUMNS.join(',')) {
    throw new Error(
      'CSV 的欄位與這支腳本認得的不一致：\n' +
      '  CSV  ' + header.join(',') + '\n' +
      '  預期 ' + COLUMNS.join(',')
    )
  }
  return lines.slice(1).map(line => {
    const cells = parseCsvLine(line)
    return COLUMNS.map((column, index) => normalize(column, cells[index])).join(SEP)
  })
}

async function readFacts () {
  const rows = await db.query(
    'SELECT ' + COLUMNS.map(column => '`' + column + '`').join(',') + ' FROM record_facts'
  )
  return rows.map(row => COLUMNS.map(column => normalize(column, row[column])).join(SEP))
}

async function readVersions () {
  return db.query(
    'SELECT nutrition_version, COUNT(*) AS rows_count FROM record_facts' +
    ' GROUP BY nutrition_version ORDER BY rows_count DESC'
  )
}

async function verifyDimensions () {
  const problems = []

  const columns = await db.query(
    'SELECT COUNT(*) AS n FROM information_schema.COLUMNS' +
    " WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'dim_patient' AND COLUMN_NAME = 'ga_group'"
  )
  if (!Number(columns[0] ? columns[0].n : 0)) {
    console.log('dim_patient    還沒有維度欄位，略過維度檢查（migration 009）')
    return null
  }

  const orphans = await db.query(
    'SELECT COUNT(*) AS n FROM record_facts f' +
    ' LEFT JOIN dim_patient d ON d.pid = f.pid WHERE d.pid IS NULL'
  )
  if (Number(orphans[0].n)) {
    problems.push('有 ' + orphans[0].n + ' 列事實找不到對應的 dim_patient')
  }

  const summary = await db.query(
    'SELECT d.pid, d.records, d.first_dol, d.last_dol, d.span_days,' +
    '  d.ga_week_birth, d.ga_group, d.preterm, d.bw_group, d.bw_source,' +
    '  d.first_weight_g, d.first_weight_dol, d.first_year,' +
    '  COUNT(f.dkey) AS fact_records,' +
    '  MIN(f.day_of_life) AS fact_first, MAX(f.day_of_life) AS fact_last,' +
    '  COUNT(DISTINCT f.ga_week_birth) AS ga_variants' +
    ' FROM dim_patient d JOIN record_facts f ON f.pid = d.pid' +
    ' GROUP BY d.pid, d.records, d.first_dol, d.last_dol, d.span_days,' +
    '  d.ga_week_birth, d.ga_group, d.preterm, d.bw_group, d.bw_source,' +
    '  d.first_weight_g, d.first_weight_dol, d.first_year'
  )

  let checked = 0
  for (const row of summary) {
    const label = 'pid ' + row.pid + ': '

    if (Number(row.records) !== Number(row.fact_records)) {
      problems.push(label + 'records ' + row.records + ' 但事實表有 ' + row.fact_records + ' 列')
    }
    if (row.fact_first !== null && Number(row.first_dol) !== Number(row.fact_first)) {
      problems.push(label + 'first_dol ' + row.first_dol + ' 但事實表最小是 ' + row.fact_first)
    }
    if (row.fact_last !== null && Number(row.last_dol) !== Number(row.fact_last)) {
      problems.push(label + 'last_dol ' + row.last_dol + ' 但事實表最大是 ' + row.fact_last)
    }
    if (row.first_dol !== null && row.last_dol !== null) {
      const expected = Number(row.last_dol) - Number(row.first_dol) + 1
      if (Number(row.span_days) !== expected) {
        problems.push(label + 'span_days ' + row.span_days + ' 但首末推出來是 ' + expected)
      }
    }

    const expectedGaGroup = groups.gaGroup(row.ga_week_birth)
    if ((row.ga_group || '') !== expectedGaGroup) {
      problems.push(label + "ga_group '" + row.ga_group + "' 但 GA " + row.ga_week_birth +
        " 應該是 '" + expectedGaGroup + "'")
    }

    const expectedPreterm = groups.isPreterm(row.ga_week_birth)
    const storedPreterm = row.preterm === null ? null : Boolean(Number(row.preterm))
    if (storedPreterm !== expectedPreterm) {
      problems.push(label + 'preterm ' + storedPreterm + ' 但 GA ' + row.ga_week_birth +
        ' 應該是 ' + expectedPreterm)
    }

    const birth = groups.resolveBirthWeight(null, row.first_weight_g, row.first_weight_dol)
    const expectedBwGroup = groups.bwGroup(birth.grams)
    if (row.bw_source !== 'recorded') {
      if ((row.bw_group || '') !== expectedBwGroup) {
        problems.push(label + "bw_group '" + row.bw_group + "' 但首日體重推出來是 '" + expectedBwGroup + "'")
      }
      if (row.bw_source !== birth.source) {
        problems.push(label + "bw_source '" + row.bw_source + "' 但應該是 '" + birth.source + "'")
      }
    }

    if (Number(row.ga_variants) > 1) {
      problems.push(label + '事實表裡有 ' + row.ga_variants + ' 種 ga_week_birth')
    }

    checked += 1
  }

  console.log('dim_patient    ', checked, '位病人的維度已交叉比對')
  return problems
}

async function verifyFieldOptions () {
  const problems = []

  for (const field of analyticsFields.filterable()) {
    if (field.kind !== 'categorical') {
      continue
    }

    const column = analyticsFields.columnFor(field)
    const rows = await db.query(
      'SELECT DISTINCT ' + column + ' AS value' +
      ' FROM record_facts f JOIN dim_patient d ON d.pid = f.pid'
    )
    const actual = new Set(rows.map(row => (row.value === null ? '' : String(row.value))))
    const declared = new Set(field.options.map(option => String(option.value)))

    const undeclared = Array.from(actual).filter(value => !declared.has(value))
    if (undeclared.length) {
      problems.push(field.key + ' 的資料裡有沒宣告的值：' +
        undeclared.map(one => JSON.stringify(one)).join('、'))
    }

    const unused = Array.from(declared).filter(value => !actual.has(value))
    if (unused.length) {
      console.warn('[提醒] ' + field.key + ' 宣告了但資料裡沒有：' +
        unused.map(one => JSON.stringify(one)).join('、'))
    }
  }

  console.log('欄位選項      ', '分類欄位已與實際資料比對')
  return problems
}

function show (key) {
  return key
    .split(SEP)
    .map((value, index) => COLUMNS[index] + '=' + (value === '' ? '(空)' : value))
    .join(' ')
}

async function main () {
  const csv = readCsv()
  const facts = await readFacts()
  const versions = await readVersions()

  console.log('analysis.csv  ', csv.length, '列')
  console.log('record_facts  ', facts.length, '列')

  for (const row of versions) {
    console.log('係數版本      ', row.nutrition_version, '→', row.rows_count, '列')
  }
  if (versions.length > 1) {
    console.warn('[警告] 表裡有多個係數版本，代表上一次重建沒跑完。重跑 exportFigureData.js。')
  }

  const metaPath = path.join(config.figures.dir, 'cohort.json')
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    const tableVersion = versions.length === 1 ? versions[0].nutrition_version : null
    if (!meta.nutritionVersion) {
      console.warn('[警告] cohort.json 沒有 nutritionVersion：這份 CSV 是加上版本戳記之前產的。')
    } else if (tableVersion && meta.nutritionVersion !== tableVersion) {
      console.warn('[警告] CSV 是 ' + meta.nutritionVersion + ' 算的，表是 ' + tableVersion + '，有一邊過期了。')
    }
  }

  const optionProblems = await verifyFieldOptions()
  for (const problem of optionProblems) {
    console.error('[選項] ' + problem)
  }

  const dimensionProblems = await verifyDimensions()
  const dimensionsChecked = dimensionProblems !== null
  const dimensionFailures = dimensionsChecked ? dimensionProblems : []

  for (const problem of dimensionFailures.slice(0, 10)) {
    console.error('[維度] ' + problem)
  }
  if (dimensionFailures.length > 10) {
    console.error('[維度] 另有 ' + (dimensionFailures.length - 10) + ' 項未列出')
  }

  const left = csv.slice().sort()
  const right = facts.slice().sort()

  const equal = left.length === right.length && left.every((value, index) => value === right[index])

  if (optionProblems.length) {
    console.error('')
    console.error('[失敗] 分類欄位的選項與資料對不上 ' + optionProblems.length + ' 項')
    console.error('       改 shared/analyticsFields.js 的 options，不要改資料。')
    return 1
  }

  if (equal && !dimensionFailures.length) {
    console.log('')
    console.log('[通過] 兩邊逐格相等（' + COLUMNS.length + ' 欄 × ' + left.length + ' 列）' +
      (dimensionsChecked ? '，維度一致' : '。維度未檢查'))
    return 0
  }

  if (equal) {
    console.error('')
    console.error('[失敗] 事實表逐格相等，但維度有 ' + dimensionFailures.length + ' 項不一致')
    return 1
  }

  console.error('')
  console.error('[失敗] 兩邊不一致')

  const rightSet = new Set(right)
  const leftSet = new Set(left)
  const onlyCsv = left.filter(value => !rightSet.has(value))
  const onlyTable = right.filter(value => !leftSet.has(value))

  console.error('  只在 CSV 有：', onlyCsv.length, '列')
  console.error('  只在表裡有：', onlyTable.length, '列')
  for (const key of onlyCsv.slice(0, 3)) {
    console.error('  CSV  ', show(key))
  }
  for (const key of onlyTable.slice(0, 3)) {
    console.error('  表    ', show(key))
  }
  return 1
}

main()
  .then(async code => {
    await db.closePool()
    process.exit(code)
  })
  .catch(async error => {
    console.error(error.message)
    await db.closePool()
    process.exit(1)
  })
