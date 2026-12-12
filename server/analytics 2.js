'use strict'

const fields = require('../shared/analyticsFields')
const repository = require('./repositories/analyticsRepository')
const figureQueries = require('./figureQueries')

const CONFIGURED_MIN_CELL = Number(process.env.WM_ANALYTICS_MIN_CELL) || 0
const MIN_CELL = CONFIGURED_MIN_CELL >= 2 ? CONFIGURED_MIN_CELL : 0

function httpError (status, message) {
  return Object.assign(new Error(message), { status: status })
}

function numberOrNull (value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function parseFilter (raw, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw httpError(400, '第 ' + (index + 1) + ' 個篩選條件不是物件')
  }

  const field = fields.fieldFor(raw.field)
  if (!field || !field.filter) {
    throw httpError(400, '不能用來篩選的欄位：' + raw.field)
  }

  if (field.kind === 'numeric') {
    const min = numberOrNull(raw.min)
    const max = numberOrNull(raw.max)
    if (min === null && max === null) {
      throw httpError(400, field.label + ' 至少要給上界或下界')
    }
    if (min !== null && max !== null && min > max) {
      throw httpError(400, field.label + ' 的下界大於上界')
    }
    const unit = field.unit ? ' ' + field.unit : ''
    const range = min === null ? '≤ ' + max + unit
      : (max === null ? '≥ ' + min + unit : min + '–' + max + unit)
    return {
      filter: { field: field, op: 'range', min: min, max: max },
      label: field.label + ' ' + range
    }
  }

  if (field.kind === 'categorical') {
    const values = Array.isArray(raw.values) ? raw.values.map(value => String(value)) : []
    if (!values.length) {
      throw httpError(400, field.label + ' 至少要選一個值')
    }
    const allowed = new Set(field.options.map(option => String(option.value)))
    for (const value of values) {
      if (!allowed.has(value)) {
        throw httpError(400, field.label + ' 沒有這個選項：' + value)
      }
    }
    const labels = values.map(value => {
      const option = field.options.find(one => String(one.value) === value)
      return option ? option.label : value
    })
    return {
      filter: { field: field, op: 'in', values: values },
      label: field.label + ' 為 ' + labels.join('、')
    }
  }

  if (field.kind === 'multi') {
    const values = Array.isArray(raw.values) ? raw.values.map(value => String(value)) : []
    if (!values.length) {
      throw httpError(400, field.label + ' 至少要選一個品項')
    }
    const allowed = new Set(field.options.map(option => String(option.value)))
    for (const value of values) {
      if (!allowed.has(value)) {
        throw httpError(400, field.label + ' 沒有這個品項：' + value)
      }
    }
    const scopes = field.scopes || []
    const scope = scopes.some(one => one.value === raw.scope)
      ? String(raw.scope)
      : (field.defaultScope || 'day')
    const scopeLabel = (scopes.find(one => one.value === scope) || {}).label || scope
    const labels = values.map(value => {
      const option = field.options.find(one => String(one.value) === value)
      return option ? option.label : value
    })
    return {
      filter: { field: field, op: 'has_drug', values: values, scope: scope },
      label: field.label + ' ' + labels.join('、') + '（' + scopeLabel + '）'
    }
  }

  let value
  if (raw.value === null) {
    value = null
  } else if (raw.value === true || raw.value === false) {
    value = raw.value
  } else {
    throw httpError(400, field.label + ' 只接受 true／false／null')
  }
  if (value === null && !field.nullable) {
    throw httpError(400, field.label + ' 沒有「無法判定」這個狀態')
  }
  const label = value === null ? (field.nullLabel || '無法判定')
    : (value ? '是' : '否')
  return {
    filter: { field: field, op: 'is', value: value },
    label: field.label + '：' + label
  }
}

function parseFilters (raw) {
  const list = Array.isArray(raw) ? raw : []
  if (list.length > 20) {
    throw httpError(400, '篩選條件太多')
  }
  const filters = []
  const labels = []
  for (let i = 0; i < list.length; i += 1) {
    const parsed = parseFilter(list[i], i)
    filters.push(parsed.filter)
    labels.push(parsed.label)
  }
  return { filters: filters, labels: labels }
}

function quantile (sorted, p) {
  if (!sorted.length) {
    return null
  }
  if (sorted.length === 1) {
    return sorted[0]
  }
  const h = (sorted.length - 1) * p
  const lo = Math.floor(h)
  const hi = Math.ceil(h)
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo])
}

function summarize (values) {
  const sorted = values.slice().sort((a, b) => a - b)
  const sum = sorted.reduce((total, value) => total + value, 0)
  return {
    n: sorted.length,
    mean: sum / sorted.length,
    q25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    q75: quantile(sorted, 0.75)
  }
}

function round (value, digits) {
  if (value === null || !Number.isFinite(value)) {
    return null
  }
  const factor = Math.pow(10, digits)
  return Math.round(value * factor) / factor
}

function describe (field) {
  return field ? { key: field.key, label: field.label, unit: field.unit || '' } : null
}

function axisKind (field) {
  return field.kind === 'numeric' ? 'numeric' : 'categorical'
}

function booleanCategories (field) {
  const out = [
    { value: '1', label: '是' },
    { value: '0', label: '否' }
  ]
  if (field.nullable) {
    out.push({ value: '', label: field.nullLabel || '無法判定' })
  }
  return out
}

function axisCategories (field) {
  if (field.kind === 'boolean') {
    return booleanCategories(field)
  }
  if (field.kind === 'categorical') {
    return field.options.map(option => ({
      value: String(option.value),
      label: option.label
    }))
  }
  return null
}

function categoryLabel (field, value) {
  const text = value === null || value === undefined ? '' : String(value)
  const options = axisCategories(field)
  if (options) {
    const option = options.find(one => one.value === text)
    if (option) {
      return option.label
    }
  }
  return text === '' ? (field.nullLabel || '未分組') : text
}

function categoryRank (field, value) {
  const text = value === null || value === undefined ? '' : String(value)
  const options = axisCategories(field)
  if (!options) {
    return Number.MAX_SAFE_INTEGER
  }
  const at = options.findIndex(one => one.value === text)
  return at === -1 ? Number.MAX_SAFE_INTEGER : at
}

function describeAxis (field) {
  if (!field) {
    return null
  }
  const out = describe(field)
  out.kind = axisKind(field)
  const categories = axisCategories(field)
  if (categories) {
    out.categories = categories
  }
  return out
}

async function aggregate (body, options) {
  const input = body || {}
  const revealHisid = Boolean(options && options.revealHisid)

  const metric = fields.fieldFor(input.metric)
  if (!metric || !metric.metric) {
    throw httpError(400, '不能當作指標的欄位：' + input.metric)
  }
  const x = fields.fieldFor(input.x)
  if (!x || !x.axis) {
    throw httpError(400, '不能當作 X 軸的欄位：' + input.x)
  }
  const groupBy = input.groupBy ? fields.fieldFor(input.groupBy) : null
  if (input.groupBy && (!groupBy || !groupBy.axis)) {
    throw httpError(400, '不能用來分組的欄位：' + input.groupBy)
  }

  const { filters, labels } = parseFilters(input.filters)

  const xAxis = describeAxis(x)
  const xKind = xAxis.kind

  const cohort = await repository.countCohort(filters)
  const steps = await repository.exclusionSteps(filters, labels)

  if (!cohort.records) {
    return {
      metric: describe(metric), x: xAxis, groupBy: describeAxis(groupBy),
      cohort: cohort, steps: steps, series: [],
      minCell: MIN_CELL, suppressedPoints: 0,
      studyIds: [], studyIdsSuppressed: false
    }
  }

  const rows = await repository.fetchValues({ metric: metric, x: x, groupBy: groupBy, filters: filters })

  const cells = new Map()
  for (const row of rows) {
    const key = row.g + '\u0000' + row.x
    let cell = cells.get(key)
    if (!cell) {
      cell = {
        group: row.g,
        x: xKind === 'numeric' ? Number(row.x) : String(row.x === null ? '' : row.x),
        values: [],
        patients: new Set()
      }
      cells.set(key, cell)
    }
    cell.values.push(Number(row.v))
    cell.patients.add(row.pid)
  }

  let suppressedPoints = 0
  const bySeries = new Map()
  for (const cell of cells.values()) {
    if (!bySeries.has(cell.group)) {
      bySeries.set(cell.group, [])
    }

    if (MIN_CELL && cell.patients.size < MIN_CELL) {
      suppressedPoints += 1
      bySeries.get(cell.group).push({ x: cell.x, suppressed: true })
      continue
    }

    const stats = summarize(cell.values)
    bySeries.get(cell.group).push({
      x: cell.x,
      n: stats.n,
      patients: cell.patients.size,
      mean: round(stats.mean, 3),
      q25: round(stats.q25, 3),
      median: round(stats.median, 3),
      q75: round(stats.q75, 3)
    })
  }

  if (xKind === 'categorical') {
    const declared = new Set(xAxis.categories.map(one => one.value))
    const extras = []
    for (const cell of cells.values()) {
      const value = String(cell.x)
      if (!declared.has(value) && !extras.includes(value)) {
        extras.push(value)
      }
    }
    for (const value of extras.sort()) {
      xAxis.categories.push({ value: value, label: categoryLabel(x, value) })
    }
  }

  const order = new Map(
    (xAxis.categories || []).map((category, index) => [category.value, index])
  )
  const sortPoints = (a, b) => (xKind === 'numeric'
    ? a.x - b.x
    : (order.has(String(a.x)) ? order.get(String(a.x)) : Number.MAX_SAFE_INTEGER) -
      (order.has(String(b.x)) ? order.get(String(b.x)) : Number.MAX_SAFE_INTEGER))

  const series = Array.from(bySeries.entries())
    .map(([group, points]) => ({
      group: groupBy
        ? { value: group, label: categoryLabel(groupBy, group) }
        : null,
      points: points.sort(sortPoints)
    }))
    .sort((a, b) => {
      if (!groupBy) {
        return 0
      }
      return categoryRank(groupBy, a.group.value) - categoryRank(groupBy, b.group.value)
    })

  const studyIdsSuppressed = Boolean(MIN_CELL) && cohort.patients < MIN_CELL
  const wantStudyIds = input.includeStudyIds !== false
  const studyIds = wantStudyIds && !studyIdsSuppressed
    ? await repository.studyIds(filters, { revealHisid: revealHisid })
    : []

  return {
    metric: describe(metric),
    x: xAxis,
    groupBy: describeAxis(groupBy),
    cohort: cohort,
    steps: steps,
    series: series,
    minCell: MIN_CELL,
    suppressedPoints: suppressedPoints,
    studyIds: studyIds,
    studyIdsSuppressed: studyIdsSuppressed
  }
}

async function monthlyFigure () {
  const rows = await repository.monthlyCounts()
  if (!rows.length) {
    return null
  }

  const byYear = new Map()
  for (const row of rows) {
    if (!byYear.has(row.year)) {
      byYear.set(row.year, new Array(12).fill(0))
    }
    if (row.month >= 1 && row.month <= 12) {
      byYear.get(row.year)[row.month - 1] = row.patients
    }
  }

  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']

  const allMonths = rows.reduce((sum, row) => sum + row.patients, 0)

  const variants = Array.from(byYear.keys()).sort().reverse().map(year => {
    const counts = byYear.get(year)
    const yearTotal = counts.reduce((sum, value) => sum + value, 0)
    return {
      key: year,
      label: year,
      caption: 'Distinct patients with water meter records by month, ' + year +
        ' (' + yearTotal + ' patient-months). \nRe-admission within the same month counts once; ' +
        'a stay spanning two months counts in both, so the twelve months sum to more than ' +
        "the year's patients.",
      filters: [
        { label: 'All patient-months', remain: allMonths },
        {
          label: 'Year ' + year,
          remain: yearTotal,
          excluded: allMonths - yearTotal
        }
      ],
      chart: {
        kind: 'monthly',
        xLabel: 'Month',
        yLabel: 'Patients',
        labels: labels,
        counts: counts
      }
    }
  })

  return {
    id: 'fig05',
    title: '[05 Monthly WM usage]',
    live: true,
    generatedAt: new Date().toISOString(),
    filters: variants[0].filters,
    variants: variants
  }
}

async function liveFigures () {
  const figures = await figureQueries.build()
  const monthly = await monthlyFigure()
  if (monthly) {
    figures.push(monthly)
  }
  return figures
}

async function describeFields () {
  const drugsReady = await repository.hasDrugTable()
  const drugPatients = drugsReady
    ? new Map((await repository.drugCounts()).map(row => [row.value, row]))
    : new Map()

  const out = []
  for (const field of fields.filterable()) {
    if (field.source === 'drug' && !drugsReady) {
      continue
    }
    const entry = {
      key: field.key,
      label: field.label,
      kind: field.kind,
      unit: field.unit || '',
      source: field.source,
      canFilter: true,
      canBeMetric: Boolean(field.metric),
      canBeAxis: Boolean(field.axis)
    }

    if (field.kind === 'multi') {
      entry.scopes = (field.scopes || []).slice()
      entry.defaultScope = field.defaultScope || 'day'
      entry.options = field.options.map(option => {
        const seen = drugPatients.get(String(option.value)) || { patients: 0, records: 0 }
        return {
          value: option.value,
          label: option.label,
          group: option.group || '',
          patients: seen.patients,
          records: seen.records
        }
      })
    } else if (field.kind === 'categorical') {
      const seen = await repository.distinctValues(field)
      const counts = new Map(seen.map(row => [String(row.value), row.patients]))
      entry.options = field.options.map(option => ({
        value: option.value,
        label: option.label,
        patients: counts.get(String(option.value)) || 0
      }))
    } else if (field.kind === 'boolean') {
      entry.nullable = Boolean(field.nullable)
      entry.nullLabel = field.nullLabel || ''
    } else {
      entry.bounds = await repository.bounds(field)
    }

    out.push(entry)
  }

  return {
    fields: out,
    metrics: fields.metrics().map(describe),
    axes: fields.axes().map(field => ({ key: field.key, label: field.label })),
    minCell: MIN_CELL
  }
}

module.exports = {
  MIN_CELL: MIN_CELL,
  parseFilters: parseFilters,
  quantile: quantile,
  summarize: summarize,
  describeAxis: describeAxis,
  categoryLabel: categoryLabel,
  categoryRank: categoryRank,
  aggregate: aggregate,
  monthlyFigure: monthlyFigure,
  liveFigures: liveFigures,
  describeFields: describeFields
}
