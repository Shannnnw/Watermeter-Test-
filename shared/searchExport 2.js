'use strict'

const DISCLAIMER = '提醒：此為程式篩選結果，統計資料細節需人工核對。'

const FILE_NAME = 'search-records.csv'

const DIGITS = {
  day_of_life: 0, bw_g: 0, osm: 0, fluid_par: 0, pn_volume: 1,
  span_days: 0, records: 0, first_year: 0, te_per_kg: 2, na_per_kg: 1
}

function isBlank (value) {
  return value === null || value === undefined || value === ''
}

function formatWeeks (weeks) {
  if (isBlank(weeks) || !Number.isFinite(Number(weeks))) {
    return ''
  }
  const days = Math.round(Number(weeks) * 7)
  return Math.floor(days / 7) + '+' + (days % 7)
}

function optionLabel (field, value) {
  const text = isBlank(value) ? '' : String(value)
  const option = ((field && field.options) || []).find(one => String(one.value) === text)
  return option ? option.label : text
}

function booleanLabel (field, value) {
  if (value === null || value === undefined) {
    return field && field.nullable ? (field.nullLabel || '無法判定') : ''
  }
  return value ? '是' : '否'
}

function displayValue (field, value) {
  if (!field) {
    return isBlank(value) ? '' : String(value)
  }
  if (field.kind === 'boolean') {
    return booleanLabel(field, value)
  }
  if (field.kind !== 'numeric') {
    return optionLabel(field, value)
  }
  if (isBlank(value)) {
    return ''
  }
  if (field.key === 'cga_week' || field.key === 'ga_week_birth') {
    return formatWeeks(value)
  }
  const digits = DIGITS[field.key] !== undefined ? DIGITS[field.key] : 1
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: field.key !== 'first_year'
  })
}

function scopeText (population) {
  const p = population || {}
  return '已去識別病人，n=' + (p.patients || 0) + ' 人，' + (p.records || 0) + ' 筆水表紀錄'
}

function cohortText (cohort) {
  const c = cohort || {}
  return 'n=' + (c.patients || 0) + ' 人，' + (c.records || 0) + ' 筆水表紀錄'
}

function summarizeFilter (field, filter) {
  if (!field || !filter) {
    return ''
  }
  if (field.kind === 'numeric') {
    const unit = field.unit ? ' ' + field.unit : ''
    if (!isBlank(filter.min) && !isBlank(filter.max)) {
      return filter.min + '–' + filter.max + unit
    }
    return (!isBlank(filter.min) ? '≥ ' + filter.min : '≤ ' + filter.max) + unit
  }
  if (field.kind === 'categorical' || field.kind === 'multi') {
    const names = (filter.values || []).map(value => optionLabel(field, value)).join('、')
    if (field.kind !== 'multi') {
      return names
    }
    const scope = (field.scopes || []).find(one => one.value === filter.scope)
    return names + '（' + (scope ? scope.label : filter.scope) + '）'
  }
  return booleanLabel(field, filter.value)
}

function csvCell (cell) {
  if (cell === null || cell === undefined) {
    return ''
  }
  let text = String(cell)
  if (typeof cell === 'string' && /^[=+\-@]/.test(text)) {
    text = "'" + text
  }
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

function csvValue (field, value) {
  if (field.kind === 'boolean') {
    return booleanLabel(field, value)
  }
  if (field.kind !== 'numeric') {
    return optionLabel(field, value)
  }
  return isBlank(value) ? '' : Number(Number(value).toFixed(4))
}

function buildCsv (input) {
  const result = input.result || {}
  const dataRows = result.rows || []
  const columns = (input.fields || []).filter(field => field.source === 'patient' || field.source === 'fact')
  const showsHisid = dataRows.some(row => row && 'hisid' in row)

  const rows = []
  rows.push([DISCLAIMER])
  rows.push(['1. 搜尋範圍', scopeText(result.population)])
  rows.push(['2. 符合', cohortText(result.cohort)])
  rows.push(['3. 排序', result.sortLabel || ''])
  rows.push(['4. 產生時間', input.generatedAt || new Date().toISOString()])
  rows.push([])

  rows.push(['5. 篩選項目', 'Remain', 'Excluded'])
  for (const step of result.steps || []) {
    rows.push([step.label, step.remain, step.excluded === undefined ? '' : step.excluded])
  }
  rows.push([])

  rows.push(['研究代號']
    .concat(showsHisid ? ['病歷號'] : [])
    .concat(['年份'])
    .concat(columns.map(field => field.label + (field.unit ? ' (' + field.unit + ')' : '')))
    .concat(['水表bolus/continuous品項']))
  for (const row of dataRows) {
    const values = row.values || {}
    rows.push([row.studyId]
      .concat(showsHisid ? [row.hisid || ''] : [])
      .concat([row.year === null || row.year === undefined ? '' : row.year])
      .concat(columns.map(field => csvValue(field, values[field.key])))
      .concat([(row.drugs || []).map(drug => drug.label).join('、')]))
  }

  return '\ufeff' + rows.map(row => row.map(csvCell).join(',')).join('\n')
}

module.exports = {
  DISCLAIMER: DISCLAIMER,
  FILE_NAME: FILE_NAME,
  formatWeeks: formatWeeks,
  optionLabel: optionLabel,
  displayValue: displayValue,
  scopeText: scopeText,
  cohortText: cohortText,
  summarizeFilter: summarizeFilter,
  buildCsv: buildCsv
}
