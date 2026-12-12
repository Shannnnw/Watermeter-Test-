'use strict'

// 去識別化頁的 R 產圖。伺服器只把 analysis/figures.R 產好的結果讀出來。
//
// 產圖流程（離線，一天一次或改完資料後手動跑）：
//   node server/scripts/exportFigureData.js   → var/figures/analysis.csv + monthly.csv
//   Rscript analysis/figures.R                → var/figures/figures.json

const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
const config = require('./config')

const MANIFEST = 'figures.json'

let cache = null

function manifestPath () {
  return path.join(config.figures.dir, MANIFEST)
}

function numberList (value, length) {
  if (!Array.isArray(value) || value.length !== length) {
    return null
  }
  const out = value.map(Number)
  return out.some(n => !Number.isFinite(n)) ? null : out
}

function routePair (value, length) {
  if (!value || typeof value !== 'object') {
    return null
  }
  const par = numberList(value.par, length)
  const ent = numberList(value.ent, length)
  return par && ent ? { par: par, ent: ent } : null
}

function referenceOf (entry) {
  const ref = entry.reference
  if (!ref || typeof ref !== 'object' || !Array.isArray(ref.bands) || ref.bands.length < 2) {
    return null
  }
  const bands = numberList(ref.bands, ref.bands.length)
  if (!bands) {
    return null
  }
  const cells = bands.length - 1
  const protein = routePair(ref.protein, cells)
  const kcal = routePair(ref.kcal, cells)
  const ratio = routePair(ref.ratio, cells)
  if (!protein || !kcal || !ratio) {
    return null
  }
  return { bands: bands, protein: protein, kcal: kcal, ratio: ratio }
}

function withReference (figure, entry) {
  const reference = referenceOf(entry)
  if (reference) {
    figure.reference = reference
  }
  return figure
}

function filterStep (value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  const label = typeof value.label === 'string' ? value.label.trim() : ''
  const remain = Number(value.remain)
  if (!label || !Number.isFinite(remain)) {
    return null
  }
  const step = { label: label, remain: remain }
  if (value.excluded !== undefined && value.excluded !== null) {
    const excluded = Number(value.excluded)
    if (!Number.isFinite(excluded)) {
      return null
    }
    step.excluded = excluded
  }
  return step
}

function filtersOf (entry) {
  if (!Array.isArray(entry.filters) || !entry.filters.length) {
    return null
  }
  const steps = entry.filters.map(filterStep)
  return steps.every(Boolean) ? steps : null
}

function withFilters (figure, entry) {
  const filters = filtersOf(entry)
  if (filters) {
    figure.filters = filters
  }
  if (typeof entry.filterNote === 'string' && entry.filterNote.trim()) {
    figure.filterNote = entry.filterNote.trim()
  }
  return figure
}

function sameLength (a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length
}

const CHART_SHAPES = {
  lines: chart => Array.isArray(chart.x) && chart.x.length > 0 &&
    Array.isArray(chart.series) && chart.series.length > 0 &&
    chart.series.every(one => sameLength(one.data, chart.x)) &&
    (!chart.band || (sameLength(chart.band.lo, chart.x) && sameLength(chart.band.hi, chart.x))) &&
    (!chart.dashed || (Array.isArray(chart.dashed) &&
      chart.dashed.every(one => sameLength(one.data, chart.x)))),
  scatter: chart => sameLength(chart.px, chart.py) && chart.px.length > 0 &&
    sameLength(chart.fx, chart.fy) && sameLength(chart.fx, chart.lo) &&
    sameLength(chart.fx, chart.hi) && chart.fx.length > 0,
  histogram: chart => Array.isArray(chart.breaks) && Array.isArray(chart.counts) &&
    chart.counts.length > 0 && chart.breaks.length === chart.counts.length + 1,
  monthly: chart => Array.isArray(chart.counts) && chart.counts.length === 12
}

function chartOf (value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  const shape = CHART_SHAPES[String(value.kind || '')]
  return shape && shape(value) ? value : null
}

function build () {
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath(), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { available: false, reason: 'not-generated' }
    }
    console.error('figures: ' + manifestPath() + ' 讀不進來：' + error.message)
    return { available: false, reason: 'invalid-manifest' }
  }

  const figures = []
  for (const entry of Array.isArray(manifest.figures) ? manifest.figures : []) {
    const id = String(entry.id || '')

    if (Array.isArray(entry.variants) && entry.variants.length) {
      const variants = []
      for (const variant of entry.variants) {
        const chart = chartOf(variant.chart)
        if (!chart) {
          continue
        }
        variants.push(withFilters({
          key: String(variant.key || ''),
          label: String(variant.label || ''),
          caption: String(variant.caption || ''),
          chart: chart
        }, variant))
      }
      if (variants.length) {
        figures.push(withFilters(withReference({
          id: id, title: String(entry.title || ''), variants: variants
        }, entry), entry))
      }
      continue
    }

    const chart = chartOf(entry.chart)
    if (!chart) {
      continue
    }
    figures.push(withFilters(withReference({
      id: id,
      title: String(entry.title || ''),
      caption: String(entry.caption || ''),
      chart: chart
    }, entry), entry))
  }

  if (!figures.length) {
    return { available: false, reason: 'no-figures' }
  }

  return {
    available: true,
    generatedAt: manifest.generatedAt || '',
    patients: manifest.patients || null,
    rowsRead: manifest.rowsRead || null,
    rowsDropped: manifest.rowsDropped || null,
    figures: figures
  }
}

function getFigures () {
  let mtimeMs = 0
  try {
    mtimeMs = fs.statSync(manifestPath()).mtimeMs
  } catch (error) {
    cache = null
    return { available: false, reason: 'not-generated' }
  }

  if (cache && cache.mtimeMs === mtimeMs) {
    return cache.payload
  }

  const payload = build()
  cache = { mtimeMs: mtimeMs, payload: payload }
  return payload
}

const REBUILD_MIN_INTERVAL_MS = 60 * 1000

let lastRebuildAt = 0

function rebuildFailure (error, detail) {
  if (error.code === 'ENOENT') {
    return 'no-systemctl'
  }
  if (/not[- ]found|could not be found/i.test(detail)) {
    return 'unit-missing'
  }
  if (/authentication|access denied|not authorized|interactive/i.test(detail)) {
    return 'not-authorised'
  }
  return 'failed'
}

function requestRebuild ({ now = Date.now() } = {}) {
  if (now - lastRebuildAt < REBUILD_MIN_INTERVAL_MS) {
    return Promise.resolve({ started: false, reason: 'too-soon' })
  }
  const unit = config.figures.rebuildUnit
  return new Promise(resolve => {
    execFile('systemctl', ['start', '--no-block', unit], { timeout: 15000 },
      (error, stdout, stderr) => {
        if (!error) {
          lastRebuildAt = now
          resolve({ started: true })
          return
        }
        const detail = String(stderr || error.message || '').trim()
        console.error('figures: 觸發 ' + unit + ' 失敗：' + detail)
        resolve({ started: false, reason: rebuildFailure(error, detail) })
      })
  })
}

function invalidate () {
  cache = null
}

module.exports = {
  requestRebuild,
  getFigures,
  invalidate
}
