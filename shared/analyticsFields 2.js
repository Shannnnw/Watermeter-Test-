'use strict'

const groups = require('./cohort')
const drugCatalog = require('./drugs')

function categorical (key, label, options, extra) {
  return Object.assign({
    key: key, label: label, kind: 'categorical', options: options,
    filter: true, axis: true, metric: false
  }, extra || {})
}

function numeric (key, label, unit, extra) {
  return Object.assign({
    key: key, label: label, kind: 'numeric', unit: unit || '',
    filter: true, axis: false, metric: true
  }, extra || {})
}

function labelOrder (left, right) {
  const NUMBER = /(\d+(?:\.\d+)?)/
  const a = String(left).split(NUMBER)
  const b = String(right).split(NUMBER)
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i] === b[i]) {
      continue
    }
    const diff = i % 2 === 1
      ? Number(a[i]) - Number(b[i])
      : a[i].localeCompare(b[i], 'en', { sensitivity: 'base' })
    if (diff !== 0) {
      return diff
    }
  }
  return a.length - b.length
}

const FIELDS = [
  categorical('ga_group', '出生GA',
    groups.GA_GROUPS.map(group => ({ value: group.key, label: group.label }))
      .concat([{ value: '', label: '無GA' }]),
    { source: 'patient' }),
  categorical('bw_group', '出生體重',
    groups.BW_GROUPS.map(group => ({ value: group.key, label: group.label }))
      .concat([{ value: '', label: 'unknown' }]),
    { source: 'patient' }),
  categorical('gender', '性別',
    [{ value: 'male', label: '男' }, { value: 'female', label: '女' }, { value: '', label: 'unknown' }],
    { source: 'patient' }),
  categorical('bw_source', '出生體重出處',
    [{ value: 'recorded', label: '有記錄' }, { value: 'day1', label: '生日當天計算體重' },
      { value: 'none', label: 'unknown' }],
    { source: 'patient' }),
  {
    key: 'preterm',
    label: '早產（出生 GA < ' + groups.PRETERM_GA_MAX + 'w）',
    kind: 'boolean',
    source: 'patient',
    nullable: true,
    nullLabel: '無 GA，無法判定',
    filter: true, axis: true, metric: false
  },
  numeric('ga_week_birth', '彈性出生GA(週)', '週', { source: 'patient', metric: false }),
  numeric('span_days', '病人水表天數', '天', { source: 'patient', metric: false }),
  numeric('records', '病人水表紀錄數', '筆', { source: 'patient', metric: false }),
  numeric('first_year', '首筆紀錄年份', '', { source: 'patient', metric: false, axis: true }),

  numeric('day_of_life', '日齡', '天', { source: 'fact', metric: false, axis: true }),
  numeric('cga_week', '矯正年齡(GA+日-1)', '週', { source: 'fact', metric: false, axis: true }),
  numeric('bw_g', '當日計算體重', 'g', { source: 'fact', axis: true }),

  numeric('kcal_total', '總熱量', 'kcal/kg/day', { source: 'fact' }),
  numeric('kcal_ent', 'Enteral熱量', 'kcal/kg/day', { source: 'fact' }),
  numeric('kcal_par', 'Parenteral熱量', 'kcal/kg/day', { source: 'fact' }),
  numeric('pro_total', 'Total protein', 'g/kg/day', { source: 'fact' }),
  numeric('pro_ent', 'Enteral protein', 'g/kg/day', { source: 'fact' }),
  numeric('pro_par', 'Parenteral protein', 'g/kg/day', { source: 'fact' }),
  numeric('fluid_par', 'Parenteral fluid', 'ml/kg/day', { source: 'fact' }),
  numeric('pn_volume', 'PN量', 'ml', { source: 'fact' }),
  numeric('gir', 'GIR', 'mg/kg/min', { source: 'fact' }),
  numeric('osm', 'Osm', 'mOsm/L', { source: 'fact' }),
  numeric('te_per_kg', 'Peditrace', 'ml/kg/day', { source: 'fact' }),
  numeric('na_per_kg', '鈉', 'mEq/kg/day', { source: 'fact' }),

  categorical('aa_source', 'aa計算來源',
    [{ value: 'none', label: '無PN紀錄' }, { value: 'aa_conc', label: '濃度' },
      { value: 'aa_perKg', label: '每公斤劑量' }, { value: 'unknown', label: 'unknown(有PN未填aa)' }],
    { source: 'fact' }),
  {
    key: 'lipid_recorded',
    label: 'Lipid有紀錄',
    kind: 'boolean', source: 'fact',
    filter: true, axis: true, metric: false
  },
  {
    key: 'feed_matched',
    label: 'Feeding種類有對應的成分表',
    kind: 'boolean', source: 'fact',
    filter: true, axis: true, metric: false
  },

  {
    key: 'drug',
    label: '水表bolus/continuous有',
    kind: 'multi', source: 'drug',
    filter: true, axis: false, metric: false,
    scopes: [
      { value: 'day', label: '該筆水表有' },
      { value: 'patient', label: '該病人在任一天有使用' }
    ],
    defaultScope: 'patient',
    options: drugCatalog.drugTable()
      .map(drug => ({ value: drug.key, label: drug.label, group: '', sortKey: drug.sortKey }))
      .sort((a, b) => labelOrder(a.sortKey, b.sortKey))
      .concat([{ value: '', label: '分不出來努力中', group: '其他' }])
  }
]

const BY_KEY = new Map(FIELDS.map(field => [field.key, field]))

const TABLE_ALIAS = { fact: 'f', patient: 'd' }

function fieldFor (key) {
  return BY_KEY.get(String(key === undefined || key === null ? '' : key)) || null
}

function columnFor (field) {
  const alias = TABLE_ALIAS[field.source]
  if (!alias) {
    throw new Error('欄位 ' + field.key + ' 的 source（' + field.source + '）沒有對應的資料表別名')
  }
  return alias + '.`' + field.key + '`'
}

function filterable () {
  return FIELDS.filter(field => field.filter)
}

function metrics () {
  return FIELDS.filter(field => field.metric)
}

function axes () {
  return FIELDS.filter(field => field.axis)
}

module.exports = {
  FIELDS: FIELDS,
  fieldFor: fieldFor,
  columnFor: columnFor,
  filterable: filterable,
  metrics: metrics,
  axes: axes,
  labelOrder: labelOrder
}
