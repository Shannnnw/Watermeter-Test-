'use strict'

const COLORS = {
  par: '#2b6ca3',
  ent: '#c0392b',
  total: '#474747'
}

const DOL_RANGE = [1, 400]
const BW_RANGE = [300, 8000]

const VALUE_LIMITS = {
  kcal_total: [0, 200],
  pro_total: [0, 8],
  osm: [200, 2000]
}

const BANDS = [500, 700, 900, 1200, 1500, 1800, 2200]
const BAND_XAT = [500, 900, 1200, 1500, 1800, 2200]

const REFERENCE = {
  kcal: { par: [89, 92, 101, 108, 109, 111], ent: [105, 108, 119, 127, 128, 131] },
  protein: { par: [3.5, 3.5, 3.5, 3.4, 3.2, 3.0], ent: [4.0, 4.0, 4.0, 3.9, 3.6, 3.4] },
  ratio: { par: [3.9, 4.1, 3.5, 3.1, 2.9, 2.7], ent: [3.8, 3.7, 3.4, 3.1, 2.8, 2.6] }
}

const BAND_VARIANTS = [
  {
    key: 'energy', label: 'Energy',
    par: 'kcal_par', ent: 'kcal_ent', tot: 'kcal_total',
    ylab: 'kcal/kg/day', ylim: [0, 90], yat: [0, 25, 50, 75], digits: 1,
    lead: 'Mean energy delivered',
    note: 'Each point = days in that band, not patients.'
  },
  {
    key: 'protein', label: 'Protein',
    par: 'pro_par', ent: 'pro_ent', tot: 'pro_total',
    ylab: 'g/kg/day', ylim: [0, 3.2], yat: [0, 1, 2, 3], digits: 2,
    lead: 'Mean protein delivered',
    note: 'Each point = days in that band, not patients.'
  },
  {
    key: 'ratio', label: 'Protein / energy',
    par: ['pro_par', 'kcal_par'], ent: ['pro_ent', 'kcal_ent'],
    tot: ['pro_total', 'kcal_total'], ref: 'ratio',
    ylab: 'g protein / 100 kcal',
    ylim: [0, 5.5], yat: [0, 1, 2, 3, 4, 5], digits: 2,
    lead: 'Protein-to-energy ratio',
    note: 'Dashed = recommended (PN and enteral are alternatives).'
  }
]

const DAILY_VARIANTS = [
  {
    key: 'energy', label: 'Energy',
    par: 'kcal_par', ent: 'kcal_ent', tot: 'kcal_total',
    ylab: 'kcal/kg/day', ylim: [0, 110], yat: [0, 25, 50, 75, 100], digits: 1
  },
  {
    key: 'protein', label: 'Protein',
    par: 'pro_par', ent: 'pro_ent', tot: 'pro_total',
    ylab: 'g/kg/day', ylim: [0, 3.6], yat: [0, 1, 2, 3], digits: 2
  }
]

const DAILY_DAYS = 28
const DAILY_XAT = [1, 7, 14, 21, 28]

const RATIO_MIN_KCAL = 5
const RATIO_MIN_ROWS = 20

const SERIES_DIGITS = 3

module.exports = {
  COLORS: COLORS,
  DOL_RANGE: DOL_RANGE,
  BW_RANGE: BW_RANGE,
  VALUE_LIMITS: VALUE_LIMITS,
  BANDS: BANDS,
  BAND_XAT: BAND_XAT,
  REFERENCE: REFERENCE,
  BAND_VARIANTS: BAND_VARIANTS,
  DAILY_VARIANTS: DAILY_VARIANTS,
  DAILY_DAYS: DAILY_DAYS,
  DAILY_XAT: DAILY_XAT,
  RATIO_MIN_KCAL: RATIO_MIN_KCAL,
  RATIO_MIN_ROWS: RATIO_MIN_ROWS,
  SERIES_DIGITS: SERIES_DIGITS,
  bandLabels: function () {
    return BANDS.slice(0, -1).map((low, index) => low + '-' + BANDS[index + 1] + ' g')
  },
  bandMids: function () {
    return BANDS.slice(0, -1).map((low, index) => (low + BANDS[index + 1]) / 2)
  }
}
