'use strict'

const { isNumeta, numetaVolume, numetaSupply } = require('./numeta')
const { roundTo } = require('./round')
const { guessBolusRoute } = require('./drugs')

const fortifiers = {
  aptamil: { label: '愛他美', source: 'Aptamil Nutriprem HMF 產品資料表', verified: true, kcalPerPack: 4.31, proteinPerPack: 0.33 },
  nestle: { label: '雀巢', source: '香港商品表（PreNAN Human Milk Fortifier）', verified: true, kcalPerPack: 4.35, proteinPerPack: 0.36 }
}

const DEFAULT_FORTIFIER = 'aptamil'

function fortifierFor (brand) {
  const key = String(brand === undefined || brand === null ? '' : brand).toLowerCase()
  return fortifiers[key] || fortifiers[DEFAULT_FORTIFIER]
}

const parenteral = {
  dextroseKcalPerGram: 3.4,
  aminoAcidKcalPerGram: 4,
  lipidKcalPerGram: 10,
  lipidMlPerGram: 5
}

const formulas = {
  bm: {
    label: 'BM', source: '母乳成分參考表：產後 28 天以後；蛋白質由病房指定', verified: true,
    kcalPerMl: 0.67, proteinPer100ml: 1.2, humanMilk: true
  },

  'bm(colostrum)': {
    label: 'BM(colostrum)', source: '母乳成分參考表：初乳（僅供歷史紀錄）', legacy: true,
    kcalPerMl: 0.575, proteinPer100ml: 2.4, humanMilk: true
  },
  'bm(7-28d)': {
    label: 'BM(7-28d)', source: '母乳成分參考表：產後 7-28 天（僅供歷史紀錄）', legacy: true,
    kcalPerMl: 0.70, proteinPer100ml: 1.35, humanMilk: true
  },
  'bm(>28d)': {
    label: 'BM(>28d)', source: '母乳成分參考表：產後 28 天以後（僅供歷史紀錄）', legacy: true,
    kcalPerMl: 0.67, proteinPer100ml: 1.05, humanMilk: true
  },
  'bm+1/2f': {
    label: 'BM+1/2F', source: '半量＝50 ml 一包（僅供歷史紀錄）', legacy: true,
    kcalPerMl: 0.70, proteinPer100ml: 1.35, fortifierPacksPer100ml: 2, humanMilk: true
  },
  'bm+f': {
    label: 'BM+F', source: '全量＝25 ml 一包（僅供歷史紀錄）', legacy: true,
    kcalPerMl: 0.70, proteinPer100ml: 1.35, fortifierPacksPer100ml: 4, humanMilk: true
  },

  prenan1: {
    label: 'PreNAN1', source: '病房提供；查不到台灣成分表（希臘站未列）',
    kcalPerMl: 0.8, proteinPer100ml: 2.9
  },
  'illuma-lbw': {
    label: 'Illuma LBW', source: '病房提供；查不到成分表',
    kcalPerMl: 0.8, proteinPer100ml: 2.9
  },
  prenan2: {
    label: 'PreNAN2', source: '罐身營養標示', verified: true,
    kcalPerMl: 0.73, proteinPer100ml: 2.0
  },
  alfare: {
    label: 'Alfare', source: '北榮營養資訊網站（標準沖泡 15%）', verified: true,
    kcalPerMl: 0.72, proteinPer100ml: 2.46
  },
  nutramigen: {
    label: 'Nutramigen', source: 'Mead Johnson 產品手冊（A+ with LGG）', verified: true,
    kcalPerMl: 0.68, proteinPer100ml: 1.9
  },
  pregestimil: {
    label: 'Pregestimil', source: '北榮營養資訊網站', verified: true,
    kcalPerMl: 0.67, proteinPer100ml: 1.9
  },
  ha1: {
    label: 'HA1', source: '罐身營養標示。同時是「其他」的預設值', verified: true,
    kcalPerMl: 0.67, proteinPer100ml: 1.3
  },

  d5w: {
    label: 'D5W', source: '算術：5 g/100 ml × 3.4 kcal/g', verified: true,
    kcalPerMl: 0.17, proteinPer100ml: 0
  },
  d10w: {
    label: 'D10W', source: '算術：10 g/100 ml × 3.4 kcal/g', verified: true,
    kcalPerMl: 0.34, proteinPer100ml: 0
  },

  ssc20: { label: 'SSC20', source: '已無使用；kcal 為 kcal/oz 換算、蛋白質為推估', legacy: true, kcalPerMl: 0.68, proteinPer100ml: 2.0 },
  ssc24: { label: 'SSC24', source: '已無使用；同上', legacy: true, kcalPerMl: 0.81, proteinPer100ml: 2.4 },
  ssc27: { label: 'SSC27', source: '已無使用；同上', legacy: true, kcalPerMl: 0.91, proteinPer100ml: 2.7 },
  ssc30: { label: 'SSC30', source: '已無使用；同上', legacy: true, kcalPerMl: 1.01, proteinPer100ml: 3.0 }
}

const FALLBACK_FORMULA = { kcalPerMl: 0.67, proteinPer100ml: 1.3 }

const FORTIFIER_ML_PER_PACK = { half: 50, full: 25 }

function fortifierPacks (input) {
  const options = input || {}
  const level = String(options.level || 'none')
  if (level === 'custom') {
    return (Number(options.packsPerMeal) || 0) * (Number(options.breastMilkFreq) || 0)
  }
  const mlPerPack = FORTIFIER_ML_PER_PACK[level]
  if (!mlPerPack) {
    return 0
  }
  return (Number(options.breastMilkVolume) || 0) / mlPerPack
}

const concentrationOptions = [0.35, 0.7, 0.8, 0.9, 1.0, 1.35]

const aliases = {
  'b.m': 'bm',
  'b/m': 'bm',
  breastmilk: 'bm',
  'bm(early)': 'bm(7-28d)',
  bmearly: 'bm(7-28d)',
  'bm-early': 'bm(7-28d)',
  'bm(mature)': 'bm(>28d)',
  bmmature: 'bm(>28d)',
  'bm-mature': 'bm(>28d)',
  'bm成熟': 'bm(>28d)',
  'bm(colostrum)': 'bm(colostrum)',
  colostrum: 'bm(colostrum)',
  初乳: 'bm(colostrum)',
  'ha1及其他': 'ha1',
  'ha1和其他': 'ha1',
  其他: 'ha1',
  'bm+1/2hmf': 'bm+1/2f',
  'bm+hmf': 'bm+f',
  'bm+fortifier': 'bm+f',
  'prenan-s1': 'prenan1',
  prenans1: 'prenan1',
  'prenan-1': 'prenan1',
  'prenan-2': 'prenan2',
  'illumalbw': 'illuma-lbw',
  'illuma': 'illuma-lbw'
}

function normalize (feedType) {
  return String(feedType === undefined || feedType === null ? '' : feedType)
    .toLowerCase()
    .replace(/\s+/g, '')
    .trim()
}

function resolveFormulaKey (feedType) {
  const key = normalize(feedType)
  if (!key) {
    return ''
  }
  const resolved = aliases[key] || key
  return formulas[resolved] ? resolved : ''
}

function lookupFormula (feedType) {
  const key = normalize(feedType)
  if (!key) {
    return null
  }
  return formulas[aliases[key] || key] || null
}

function resolveFormula (feedType) {
  const formula = lookupFormula(feedType)
  return formula
    ? { formula: formula, matched: true }
    : { formula: FALLBACK_FORMULA, matched: false }
}

function isBreastMilk (row) {
  const key = resolveFormulaKey((row || {}).item)
  return key === 'bm' || key === 'bm(colostrum)' || key === 'bm(7-28d)' ||
    key === 'bm(>28d)' || key === 'bm+f' || key === 'bm+1/2f'
}

function feedRowItem (row) {
  const item = String((row || {}).item || '').trim()
  if (!isBreastMilk(row)) {
    return item
  }
  const key = resolveFormulaKey(item)
  if (key === 'bm(colostrum)' || key === 'bm(7-28d)' || key === 'bm(>28d)') {
    return formulas[key].label
  }
  return 'BM'
}

function acceptsFortifier (feedType) {
  const formula = lookupFormula(feedType)
  return formula ? Boolean(formula.humanMilk) : true
}

function enteralNutrition (input) {
  const options = input || {}
  const resolved = resolveFormula(options.feedType)
  const base = resolved.formula

  const ml = Number(options.volume) || 0
  const target = Number(options.concentration) || 0
  const scale = target > 0 && base.kcalPerMl > 0 ? target / base.kcalPerMl : 1
  const kcalPerMl = target > 0 ? target : base.kcalPerMl
  const proteinPer100ml = base.proteinPer100ml * scale

  const brand = fortifierFor(options.fortifierBrand)
  const explicitPacks = base.humanMilk
    ? (Number(options.packsPerFeed) || 0) * (Number(options.feedFreq) || 0)
    : 0
  const embeddedPacks = options.suppressEmbeddedPacks
    ? 0
    : ((base.fortifierPacksPer100ml || 0) * ml) / 100
  const packs = explicitPacks > 0 ? explicitPacks : embeddedPacks

  return {
    kcal: ml * kcalPerMl + packs * brand.kcalPerPack,
    protein: (ml * proteinPer100ml) / 100 + packs * brand.proteinPerPack,
    packs: packs,
    matched: resolved.matched
  }
}

function enteralNutritionTotal (input) {
  const options = input || {}
  const rows = Array.isArray(options.rows) ? options.rows : []
  const packs = options.packsPerDay !== undefined && options.packsPerDay !== null
    ? Number(options.packsPerDay) || 0
    : (Number(options.packsPerMeal) || 0) * (Number(options.mealsPerDay) || 0)
  const brand = fortifierFor(options.fortifierBrand)

  let kcal = 0
  let protein = 0
  let volume = 0
  let matched = true

  for (const row of rows) {
    const ml = (Number(row.amount) || 0) * (Number(row.freq) || 0)
    const one = enteralNutrition({
      feedType: row.item,
      volume: ml,
      concentration: row.concentration,
      suppressEmbeddedPacks: packs > 0
    })
    kcal += one.kcal
    protein += one.protein
    volume += ml
    if (!one.matched && String(row.item === undefined ? '' : row.item).trim()) {
      matched = false
    }
  }

  return {
    kcal: kcal + packs * brand.kcalPerPack,
    protein: protein + packs * brand.proteinPerPack,
    volume: volume,
    packs: packs,
    matched: matched
  }
}

const compositionData = require('./nutritionData.json')

const COMPOSITION_KEYS = {
  bm: 'bm_over_28d',
  'bm(colostrum)': 'bm_colostrum',
  'bm(7-28d)': 'bm_7_28d',
  'bm(>28d)': 'bm_over_28d',
  'bm+1/2f': 'bm_7_28d',
  'bm+f': 'bm_7_28d',
  prenan1: 'prenan1',
  prenan2: 'prenan2',
  'illuma-lbw': 'illuma_lbw',
  alfare: 'alfare',
  nutramigen: 'nutramigen',
  pregestimil: 'pregestimil',
  ha1: 'ha1',
  ssc20: 'ssc20',
  ssc24: 'ssc24',
  ssc27: 'ssc27',
  ssc30: 'ssc30',
  d5w: 'd5w',
  d10w: 'd10w'
}

const nutrientIndex = compositionData.nutrients.reduce(function (index, nutrient) {
  index[nutrient.key] = nutrient
  return index
}, {})

const productIndex = compositionData.products.reduce(function (index, product) {
  index[product.key] = product
  return index
}, {})

function compositionForFeed (feedType) {
  const key = normalize(feedType)
  if (!key) {
    return null
  }
  const formulaKey = aliases[key] || key
  return productIndex[COMPOSITION_KEYS[formulaKey]] || null
}

function compositionForFortifier (brand) {
  const key = String(brand === undefined || brand === null ? '' : brand).toLowerCase()
  return productIndex['hmf_' + (fortifiers[key] ? key : DEFAULT_FORTIFIER)] || null
}

function compositionRows (product, basis) {
  if (!product) {
    return []
  }
  const useBasis = basis || (product.type === 'fortifier' ? 'per_pack' : 'per_100ml')
  const values = product.values[useBasis] || {}
  return Object.keys(values)
    .map(function (key) {
      const nutrient = nutrientIndex[key] || { key: key, nameEn: key, nameZh: key, unit: '', category: 'other_nutrient', order: 9999 }
      return {
        key: key,
        nameEn: nutrient.nameEn,
        nameZh: nutrient.nameZh,
        unit: nutrient.unit,
        category: nutrient.category,
        order: nutrient.order,
        value: values[key].value,
        min: values[key].min,
        max: values[key].max,
        qualifier: values[key].qualifier
      }
    })
    .sort(function (a, b) {
      return a.order - b.order
    })
}

const FORMULA_ORDER = [
  'bm', 'bm(colostrum)', 'bm(7-28d)', 'bm(>28d)', 'bm+1/2f', 'bm+f',
  'prenan1', 'prenan2', 'illuma-lbw', 'alfare', 'nutramigen', 'pregestimil', 'ha1',
  'ssc20', 'ssc24', 'ssc27', 'ssc30',
  'd5w', 'd10w'
]

function formulaTable () {
  return FORMULA_ORDER.map(function (key) {
    const formula = formulas[key]
    return {
      key: key,
      label: formula.label || key,
      kcalPerMl: formula.kcalPerMl,
      proteinPer100ml: formula.proteinPer100ml,
      fortifierPacksPer100ml: formula.fortifierPacksPer100ml || 0,
      humanMilk: Boolean(formula.humanMilk),
      legacy: Boolean(formula.legacy),
      verified: Boolean(formula.verified),
      source: formula.source || ''
    }
  })
}

function fortifierTable () {
  return Object.keys(fortifiers).map(function (key) {
    const item = fortifiers[key]
    return {
      key: key,
      label: item.label,
      kcalPerPack: item.kcalPerPack,
      proteinPerPack: item.proteinPerPack,
      verified: Boolean(item.verified),
      source: item.source || '',
      isDefault: key === DEFAULT_FORTIFIER
    }
  })
}

function dailyNutrition (record) {
  const source = record || {}
  const wm = source.wm || {}
  const pn = source.pn || {}
  const bw = Number(source.bw || wm.bw || pn.bw) || 0

  const perKg = function (value) {
    if (value === null || value === undefined || bw <= 0) {
      return null
    }
    return Math.round((value / bw) * 1000 * 10) / 10
  }

  const continuous = parseRows(wm.continuousVolume)
  let glucoseGram = 0
  let parenteralFluid = 0
  let pnVolume = 0
  for (const row of continuous) {
    const perDay = Number(row.perDay) || 0
    parenteralFluid += perDay
    if (isNumeta(row.item)) {
      continue
    }
    glucoseGram += (perDay * (Number(row.dex) || 0)) / 100
    if (String(row.item === undefined ? '' : row.item).toLowerCase().trim() === 'pn') {
      pnVolume += perDay
    }
  }
  const numeta = numetaSupply(numetaVolume(continuous))
  const bolus = bolusFluidByRoute(parseRows(wm.bolusVolume))
  parenteralFluid += bolus.iv
  const lipidPerKg = numberOrNull(wm.lipid_perKg)
  parenteralFluid += Number(wm.lipid_perDay) || 0

  const lipidGram = lipidPerKg === null ? 0 : (bw * lipidPerKg) / 1000

  let aaGram = 0
  let aaSource = 'none'
  if (pnVolume > 0) {
    const conc = numberOrNull(pn.aa_conc)
    const perKgDose = numberOrNull(pn.aa_perKg)
    if (conc !== null) {
      aaGram = (pnVolume * conc) / 100
      aaSource = 'aa_conc'
    } else if (perKgDose !== null && bw > 0) {
      aaGram = Math.max(0, (bw * perKgDose) / 1000 - numeta.aminoAcidG)
      aaSource = 'aa_perKg'
    } else {
      aaGram = null
      aaSource = 'unknown'
    }
  }

  const ent = enteralFromRecord(wm)

  const parenteralKcal = aaGram === null ? null : (
    glucoseGram * parenteral.dextroseKcalPerGram +
    aaGram * parenteral.aminoAcidKcalPerGram +
    lipidGram * parenteral.lipidKcalPerGram +
    numeta.kcal
  )

  return {
    bw: bw || null,
    kcalEntPerKg: perKg(ent.kcal),
    kcalParPerKg: perKg(parenteralKcal),
    proteinEntPerKg: perKg(ent.protein),
    proteinParPerKg: aaGram === null ? null : perKg(aaGram + numeta.aminoAcidG),
    fluidEntPerKg: perKg((Number(wm.feed_total) || 0) + bolus.oral),
    fluidParPerKg: perKg(parenteralFluid),
    pnVolume: pnVolume,
    lipidRecorded: lipidPerKg !== null,
    feedMatched: ent.matched,
    feedTyped: ent.typed,
    aaSource: aaSource,
    girMgKgMin: numberOrNull(pn.pn_summary_gir !== undefined && pn.pn_summary_gir !== '' ? pn.pn_summary_gir : wm.wm_summary_gir),
    osmolarity: numberOrNull(pn.pn_summary_osm),
    traceElementPerKg: numberOrNull(pn.te_perKg),
    sodiumPerKg: numberOrNull(pn.na_perKg)
  }
}

function parseRows (value) {
  if (Array.isArray(value)) {
    return value.filter(row => row && typeof row === 'object')
  }
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!text || text === '[]') {
    return []
  }
  try {
    const parsed = JSON.parse(text)
    return Array.isArray(parsed) ? parsed.filter(row => row && typeof row === 'object') : []
  } catch (error) {
    return []
  }
}

const BOLUS_ROUTES = ['IV', 'PO']

function bolusRoute (row) {
  const route = String((row && row.route) || '').trim().toUpperCase()
  if (route) {
    return route === 'PO' ? 'PO' : 'IV'
  }
  return guessBolusRoute(row && row.item)
}

function bolusFluidByRoute (rows) {
  const total = { iv: 0, oral: 0 }
  for (const row of rows || []) {
    const perDay = Number(row && row.perDay) || 0
    if (bolusRoute(row) === 'PO') {
      total.oral += perDay
    } else {
      total.iv += perDay
    }
  }
  return total
}

const ONCE_A_DAY = ['qd', 'qpm', 'qam', 'qn', 'hs', 'qhs', 'daily', 'once', 'stat', 'st']

const TIMES_A_DAY = { bid: 2, tid: 3, qid: 4 }

function bolusDosesPerDay (freq) {
  const text = String(freq === undefined || freq === null ? '' : freq).toLowerCase().replace(/\s+/g, '').replace(/hrs?$/, 'h')
  if (!text || text.indexOf('prn') !== -1) {
    return null
  }
  if (ONCE_A_DAY.indexOf(text) !== -1) {
    return 1
  }
  if (TIMES_A_DAY[text]) {
    return TIMES_A_DAY[text]
  }
  const hourly = text.match(/^q(\d+(?:\.\d+)?)h$/)
  if (hourly) {
    const hours = Number(hourly[1])
    return hours > 0 && hours <= 24 ? 24 / hours : null
  }
  return null
}

const ML_DOSE = /(\d+(?:\.\d+)?|\.\d+)\s*(?:ml|cc)(?:\s*\/\s*([a-z]+))?/gi
const FREQ_TOKEN = /(?:^|[^a-z])(?:(q\s*\d+(?:\.\d+)?\s*h(?:rs?)?|q\d+(?![\d.]*\s*[a-gi-z])|qd|bid|tid|qid|qpm|qam|qn|qod|biw|tiw|q\d+d|qw\d*)|(qhs|hs|daily|once|stat|st)(?![a-z]))/gi
const MULTIPLIER = /(?:^|[^a-z])[x*×]\s*\d|\d\s*\+\s*\d/i
const HOURLY_PRN = /(?:^|[^a-z])q\s*\d+(?:\.\d+)?\s*h(?:rs?)?\s*[-_/]?\s*prn|prn\s*[-_/]?\s*q\s*\d+(?:\.\d+)?\s*h/i

function frequencyCount (token) {
  const text = token.toLowerCase().replace(/\s+/g, '')
  return bolusDosesPerDay(/^q\d+(?:\.\d+)?$/.test(text) ? text + 'h' : text)
}

function parseBolusItem (item, bwGram) {
  const text = String(item === undefined || item === null ? '' : item).toLowerCase()
  if (HOURLY_PRN.test(text)) {
    return { perDose: 0, dosesPerDay: 0, perDay: 0 }
  }
  if (!text || text.indexOf('prn') !== -1 || MULTIPLIER.test(text)) {
    return null
  }
  const doses = []
  let match
  ML_DOSE.lastIndex = 0
  while ((match = ML_DOSE.exec(text))) {
    if (match[2] && match[2] !== 'kg') {
      continue
    }
    doses.push({ value: Number(match[1]), perKg: match[2] === 'kg' })
  }
  if (doses.length !== 1 || !(doses[0].value > 0)) {
    return null
  }
  const counts = []
  FREQ_TOKEN.lastIndex = 0
  while ((match = FREQ_TOKEN.exec(text))) {
    counts.push(frequencyCount(match[1] || match[2]))
  }
  if (!counts.length || counts.some(count => count === null || count !== counts[0])) {
    return null
  }
  const bw = Number(bwGram)
  if (doses[0].perKg && !(bw > 0)) {
    return null
  }
  const perDose = doses[0].perKg ? roundTo((doses[0].value * bw) / 1000, 1) : doses[0].value
  return { perDose: perDose, dosesPerDay: counts[0], perDay: roundTo(perDose * counts[0], 2) }
}

function numberOrNull (value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!text || text === '-') {
    return null
  }
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

function enteralFromRecord (wm) {
  const rows = parseRows(wm.feedVolume)
  if (rows.length) {
    return Object.assign(
      enteralNutritionTotal({
        rows: rows,
        packsPerDay: numberOrNull(wm.feed_fortifier_packs) || undefined,
        fortifierBrand: wm.feed_fortifier_brand
      }),
      { typed: true }
    )
  }

  const feedType = String(wm.feed_type === undefined || wm.feed_type === null ? '' : wm.feed_type).trim()
  const volume = Number(wm.feed_total) || 0
  if (!feedType || volume <= 0) {
    return { kcal: 0, protein: 0, volume: 0, packs: 0, matched: true, typed: Boolean(feedType) }
  }

  const whole = enteralNutrition({ feedType: feedType, volume: volume })
  if (whole.matched) {
    return Object.assign(whole, { typed: true })
  }

  const parts = feedType.split('+').map(part => part.trim()).filter(Boolean)
  if (parts.length < 2) {
    return Object.assign(whole, { typed: true })
  }

  let kcal = 0
  let protein = 0
  for (const part of parts) {
    const one = enteralNutrition({ feedType: part, volume: volume / parts.length })
    kcal += one.kcal
    protein += one.protein
  }
  return { kcal: kcal, protein: protein, volume: volume, packs: 0, matched: false, typed: true }
}

const COEFFICIENT_DATE = '2026-09-09'

function fnv1a (text) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = (hash + (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function coefficientVersion () {
  const payload = JSON.stringify([
    formulas, fortifiers, parenteral,
    FORTIFIER_ML_PER_PACK, FALLBACK_FORMULA, DEFAULT_FORTIFIER
  ])
  return COEFFICIENT_DATE + '/' + fnv1a(payload)
}

module.exports = {
  fortifiers: fortifiers,
  compositionData: compositionData,
  compositionForFeed: compositionForFeed,
  compositionForFortifier: compositionForFortifier,
  compositionRows: compositionRows,
  formulaTable: formulaTable,
  fortifierTable: fortifierTable,
  FALLBACK_FORMULA: FALLBACK_FORMULA,
  DEFAULT_FORTIFIER: DEFAULT_FORTIFIER,
  fortifierFor: fortifierFor,
  parenteral: parenteral,
  concentrationOptions: concentrationOptions,
  FORTIFIER_ML_PER_PACK: FORTIFIER_ML_PER_PACK,
  fortifierPacks: fortifierPacks,
  lookupFormula: lookupFormula,
  resolveFormulaKey: resolveFormulaKey,
  resolveFormula: resolveFormula,
  isBreastMilk: isBreastMilk,
  feedRowItem: feedRowItem,
  acceptsFortifier: acceptsFortifier,
  enteralNutrition: enteralNutrition,
  enteralNutritionTotal: enteralNutritionTotal,
  dailyNutrition: dailyNutrition,
  BOLUS_ROUTES: BOLUS_ROUTES,
  bolusRoute: bolusRoute,
  bolusFluidByRoute: bolusFluidByRoute,
  bolusDosesPerDay: bolusDosesPerDay,
  parseBolusItem: parseBolusItem,
  COEFFICIENT_DATE: COEFFICIENT_DATE,
  coefficientVersion: coefficientVersion
}
