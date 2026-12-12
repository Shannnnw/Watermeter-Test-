'use strict'

const db = require('./db')
const spec = require('../shared/figureSpec')
const groups = require('../shared/cohort')

const COLUMNS = [
  'pid', 'day_of_life', 'bw_g', 'ga_week_birth',
  'kcal_par', 'kcal_ent', 'kcal_total',
  'pro_par', 'pro_ent', 'pro_total',
  'osm'
]

function numberOrNull (value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function keepStep (state, label, predicate) {
  const before = state.rows.length
  state.rows = state.rows.filter(row => predicate(row) === true)
  state.steps.push({
    label: label,
    remain: state.rows.length,
    excluded: before - state.rows.length
  })
  return state
}

async function readAnalysis () {
  const rows = await db.query(
    'SELECT ' + COLUMNS.map(name => 'f.`' + name + '`').join(',') +
    ' FROM record_facts f JOIN dim_patient d ON d.pid = f.pid' +
    ' ORDER BY d.pkey, f.day_of_life'
  )

  const parsed = rows.map(row => {
    const out = {}
    for (const column of COLUMNS) {
      out[column] = numberOrNull(row[column])
    }
    return out
  })

  const state = { rows: parsed, steps: [] }
  state.steps.push({ label: 'All daily records', remain: parsed.length })

  keepStep(state, 'Day of life, body weight欄位存在',
    row => row.day_of_life !== null && row.bw_g !== null)

  keepStep(state,
    'Day of life ' + spec.DOL_RANGE[0] + '-' + spec.DOL_RANGE[1] +
    ', BW ' + spec.BW_RANGE[0] + '-' + spec.BW_RANGE[1] + 'g',
    row => row.day_of_life >= spec.DOL_RANGE[0] && row.day_of_life <= spec.DOL_RANGE[1] &&
      row.bw_g >= spec.BW_RANGE[0] && row.bw_g <= spec.BW_RANGE[1])

  for (const row of state.rows) {
    for (const column of Object.keys(spec.VALUE_LIMITS)) {
      const limits = spec.VALUE_LIMITS[column]
      const value = row[column]
      if (value !== null && (value < limits[0] || value > limits[1])) {
        row[column] = null
      }
    }
  }

  return state
}

function pretermLabel () {
  return '出生GA<' + groups.PRETERM_GA_MAX + 'w'
}

function isPretermRow (row) {
  return row.ga_week_birth !== null && row.ga_week_birth < groups.PRETERM_GA_MAX
}

function mean (values) {
  const n = values.length
  let sum = 0
  for (const value of values) {
    sum += value
  }
  sum /= n
  if (!Number.isFinite(sum)) {
    return sum
  }
  let correction = 0
  for (const value of values) {
    correction += value - sum
  }
  return sum + correction / n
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

function round (value, digits) {
  if (value === null || !Number.isFinite(value)) {
    return null
  }
  if (value === 0) {
    return 0
  }

  const sign = value < 0 ? -1 : 1
  const abs = Math.abs(value)

  const text = abs.toFixed(Math.min(20, digits + 17))
  const dot = text.indexOf('.')
  const kept = text.slice(0, dot) + text.slice(dot + 1, dot + 1 + digits)
  const rest = text.slice(dot + 1 + digits)

  let whole = Number(kept)
  const first = rest.charCodeAt(0) - 48
  if (first > 5) {
    whole += 1
  } else if (first === 5) {
    if (/[1-9]/.test(rest.slice(1))) {
      whole += 1
    } else if (whole % 2 !== 0) {
      whole += 1
    }
  }

  return sign * whole / Math.pow(10, digits)
}

function roundAll (values, digits) {
  return values.map(value => round(value, digits))
}

function series (label, color, values) {
  return { label: label, color: color, data: roundAll(values, spec.SERIES_DIGITS) }
}

function bandIndex (weight) {
  for (let i = 0; i < spec.BANDS.length - 1; i += 1) {
    if (weight >= spec.BANDS[i] && weight < spec.BANDS[i + 1]) {
      return i
    }
  }
  return -1
}

function bandFigure (base) {
  const state = { rows: base.rows.slice(), steps: base.steps.slice() }
  keepStep(state, pretermLabel(), isPretermRow)

  const low = spec.BANDS[0]
  const high = spec.BANDS[spec.BANDS.length - 1]
  keepStep(state, 'BW ' + low + '-' + high + 'g',
    row => row.bw_g !== null && row.bw_g >= low && row.bw_g < high)

  const rows = state.rows
  const mids = spec.bandMids()
  const buckets = mids.map(() => [])
  for (const row of rows) {
    const index = bandIndex(row.bw_g)
    if (index >= 0) {
      buckets[index].push(row)
    }
  }

  const meanBy = column => buckets.map(bucket => {
    const values = bucket.map(row => row[column]).filter(value => value !== null)
    return values.length ? mean(values) : null
  })

  const ratioBy = (protein, energy) => buckets.map(bucket => {
    const kept = bucket.filter(row =>
      row[protein] !== null && row[energy] !== null && row[energy] > spec.RATIO_MIN_KCAL)
    if (kept.length < spec.RATIO_MIN_ROWS) {
      return null
    }
    const top = kept.reduce((sum, row) => sum + row[protein], 0)
    const bottom = kept.reduce((sum, row) => sum + row[energy], 0)
    return 100 * top / bottom
  })

  const seriesOf = columns => Array.isArray(columns)
    ? ratioBy(columns[0], columns[1])
    : meanBy(columns)

  const patients = new Set(rows.map(row => row.pid)).size
  const labels = spec.bandLabels()

  const variants = spec.BAND_VARIANTS.map(variant => {
    const dashed = variant.ref
      ? [
        series('PN recommended', spec.COLORS.par, spec.REFERENCE[variant.ref].par),
        series('Enteral recommended', spec.COLORS.ent, spec.REFERENCE[variant.ref].ent)
      ]
      : []

    return {
      key: variant.key,
      label: variant.label,
      caption: variant.lead + ' by body weight, ' + low + '-' + high + 'g. \n' +
        variant.note + ' ' + rows.length + ' records, n=' + patients + '.',
      chart: {
        kind: 'lines',
        xLabel: 'Body weight (g)',
        yLabel: variant.ylab,
        x: mids,
        xLabels: labels,
        xMin: low,
        xMax: high,
        xTicks: spec.BAND_XAT,
        yMin: variant.ylim[0],
        yMax: variant.ylim[1],
        yTicks: variant.yat,
        digits: variant.digits,
        showPoints: true,
        series: [
          series('Total', spec.COLORS.total, seriesOf(variant.tot)),
          series('PN', spec.COLORS.par, seriesOf(variant.par)),
          series('Enteral', spec.COLORS.ent, seriesOf(variant.ent))
        ],
        dashed: dashed
      }
    }
  })

  return {
    id: 'fig01',
    title: '[01 Intake by Body Weight]',
    live: true,
    filters: state.steps,
    reference: {
      bands: spec.BANDS,
      protein: spec.REFERENCE.protein,
      kcal: spec.REFERENCE.kcal,
      ratio: spec.REFERENCE.ratio
    },
    variants: variants
  }
}

function byDay (rows, column, days) {
  return days.map(day => {
    const values = rows
      .filter(row => row.day_of_life === day)
      .map(row => row[column])
      .filter(value => value !== null)
    if (!values.length) {
      return { q25: null, median: null, q75: null, mean: null, n: 0 }
    }
    const sorted = values.slice().sort((a, b) => a - b)
    return {
      q25: quantile(sorted, 0.25),
      median: quantile(sorted, 0.5),
      q75: quantile(sorted, 0.75),
      mean: mean(values),
      n: values.length
    }
  })
}

function dailyFigure (base) {
  const state = { rows: base.rows.slice(), steps: base.steps.slice() }
  keepStep(state, pretermLabel(), isPretermRow)
  keepStep(state, 'Day of life 1-' + spec.DAILY_DAYS,
    row => row.day_of_life <= spec.DAILY_DAYS)

  const rows = state.rows
  const days = []
  for (let day = 1; day <= spec.DAILY_DAYS; day += 1) {
    days.push(day)
  }

  const patients = new Set(rows.map(row => row.pid)).size

  const variants = spec.DAILY_VARIANTS.map(variant => {
    const total = byDay(rows, variant.tot, days)
    const par = byDay(rows, variant.par, days).map(cell => cell.mean)
    const ent = byDay(rows, variant.ent, days).map(cell => cell.mean)

    let crossover = null
    for (let i = 0; i < days.length; i += 1) {
      if (ent[i] !== null && par[i] !== null && ent[i] > par[i]) {
        crossover = days[i]
        break
      }
    }

    return {
      key: variant.key,
      label: variant.label,
      caption: 'Mean daily ' + variant.label.toLowerCase() + ' by route, d1-28. \n' +
        'Shaded band = IQR of total. Enteral overtakes PN on d' +
        (crossover === null ? '-' : String(crossover)) + '. ' +
        rows.length + ' records, n=' + patients + '.',
      chart: {
        kind: 'lines',
        xLabel: 'Day of life',
        yLabel: variant.ylab,
        x: days,
        xLabels: days.map(day => 'Day ' + day),
        xMin: 1,
        xMax: spec.DAILY_DAYS,
        xTicks: spec.DAILY_XAT,
        yMin: variant.ylim[0],
        yMax: variant.ylim[1],
        yTicks: variant.yat,
        digits: variant.digits,
        showPoints: false,
        band: {
          label: 'IQR of total',
          color: spec.COLORS.total,
          lo: roundAll(total.map(cell => cell.q25), spec.SERIES_DIGITS),
          hi: roundAll(total.map(cell => cell.q75), spec.SERIES_DIGITS)
        },
        series: [
          series('PN', spec.COLORS.par, par),
          series('Enteral', spec.COLORS.ent, ent),
          series('Total', spec.COLORS.total, total.map(cell => cell.mean))
        ],
        dashed: []
      }
    }
  })

  return {
    id: 'fig02',
    title: '[02 Daily Intake]',
    live: true,
    filters: state.steps,
    variants: variants
  }
}

async function build () {
  const base = await readAnalysis()
  if (!base.rows.length) {
    return []
  }
  return [bandFigure(base), dailyFigure(base)]
}

module.exports = {
  readAnalysis: readAnalysis,
  bandFigure: bandFigure,
  dailyFigure: dailyFigure,
  byDay: byDay,
  round: round,
  mean: mean,
  bandIndex: bandIndex,
  quantile: quantile,
  build: build
}
