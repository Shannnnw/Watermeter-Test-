'use strict'

const reference = require('./pnReference')
const nutrition = require('./nutrition')
const caP = require('./caP')
const orderThreshold = require('./order/normalize').THRESHOLD

const ML_PER_ORDER_STEP = 5
const HOURS_PER_DAY = 24
const GIR_GRAM_PER_MG = 1.44
const NITROGEN_PER_PROTEIN = 6.25
const STANDALONE_KEYS = ['lyopovigent', 'trace', 'zinc']
const MMOL_TO_MEQ = 2
const AMP_ML = 10
const ML_PER_P_TYPE = 100
const MAX_P_TYPE = 12
const MAX_LIGHT_PROTECTED_P_TYPE = 6
const LIPID_LABEL = 'SMOF Lipid 20%'

function toNumber (value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

function round (value, digits) {
  const factor = Math.pow(10, digits || 0)
  return Math.round(value * factor) / factor
}

function ratio (value, total) {
  return total > 0 ? value / total : 0
}

// 體重在畫面上是公克、算式吃公斤。濃度那幾條刻意用公克去算，跟水表
// pnSummary 的算式順序完全一樣，否則同一張處方兩邊會差在小數最後一位。
function gramWeight (input) {
  const gram = toNumber(input.weightGram)
  return gram > 0 ? gram : toNumber(input.weightKg) * 1000
}

function toMilliequivalent (value) {
  return value === null || value === undefined ? null : value * MMOL_TO_MEQ
}

function midpoint (range) {
  if (!range) return null
  if (range.lo === null || range.lo === undefined) return range.hi === undefined ? null : range.hi
  if (range.hi === null || range.hi === undefined) return range.lo
  return (range.lo + range.hi) / 2
}

function status (value, range, max) {
  if (!range && (max === null || max === undefined)) return 'none'
  const number = toNumber(value)
  if (max !== null && max !== undefined && number > max) return 'over'
  if (!range) return 'ok'
  if (range.hi !== null && range.hi !== undefined && number > range.hi) return 'high'
  if (range.lo !== null && range.lo !== undefined && number < range.lo) return 'low'
  return 'ok'
}

function effectivePrimingMl (input) {
  return toNumber(input.pnVolumeMl) > 0 ? toNumber(input.primingMl) : 0
}

function buildRecommendation (input) {
  const ageRow = reference.findAgeRow(input.ageKey, input.birthWeightGram)
  const aaRow = reference.findAaRow(input.ageKey, input.birthWeightGram)
  const girRow = reference.findGirRow(input.ageKey, input.weightKg, input.phase)
  const energy = reference.energyRange(ageRow, input.phase)

  const glucose = girRow
    ? {
      lo: girRow.lo * GIR_GRAM_PER_MG,
      hi: girRow.hi * GIR_GRAM_PER_MG,
      max: girRow.max * GIR_GRAM_PER_MG,
      girLo: girRow.lo,
      girHi: girRow.hi,
      girMax: girRow.max
    }
    : null

  const product = reference.traceProduct(input.weightKg, input.ageKey)
  const weightKg = toNumber(input.weightKg)

  return {
    ageRow: ageRow,
    aaRow: aaRow,
    girRow: girRow,
    fluid: ageRow ? { lo: ageRow.fluidLo, hi: ageRow.fluidHi } : null,
    energy: energy,
    glucose: glucose,
    aminoAcid: aaRow ? { lo: aaRow.aaLo, hi: aaRow.aaHi } : null,
    lipid: { lo: 1, hi: 3 },
    lipidMax: 4,
    na: ageRow ? { lo: ageRow.naLo, hi: ageRow.naHi } : null,
    naMax: ageRow ? ageRow.naMax : null,
    k: ageRow ? { lo: ageRow.kLo, hi: ageRow.kHi } : null,
    cl: ageRow ? { lo: ageRow.clLo, hi: ageRow.clHi } : null,
    ca: aaRow ? { lo: toMilliequivalent(aaRow.caLo), hi: toMilliequivalent(aaRow.caHi) } : null,
    p: aaRow ? { lo: aaRow.pLo, hi: aaRow.pHi } : null,
    mg: aaRow ? { lo: toMilliequivalent(aaRow.mgLo), hi: toMilliequivalent(aaRow.mgHi) } : null,
    lyopovigent: aaRow ? { lo: aaRow.lpLo, hi: aaRow.lpHi } : null,
    traceProduct: product,
    trace: product.perKgLo !== undefined
      ? { lo: product.perKgLo, hi: product.perKgHi }
      : (weightKg > 0 ? { lo: product.perDayLo / weightKg, hi: product.perDayHi / weightKg } : null),
    zinc: null
  }
}

function zincTarget (recommend, traceProduct) {
  const target = reference.traceRows[0]
  const perMl = reference.products.zincSulfate.trace.zn
  const fromTrace = traceProduct && traceProduct.trace ? traceProduct.trace.zn : 0
  const deficit = Math.max(0, midpoint({ lo: target.lo, hi: target.hi }) - fromTrace * (recommend.trace ? midpoint(recommend.trace) : 0))
  return deficit > 0 ? { lo: deficit / perMl, hi: deficit / perMl } : { lo: 0, hi: 0 }
}

function oralIntake (input) {
  const feedMl = toNumber(input.feedMl)
  const empty = {
    kcal: 0, protein: 0, packs: 0, fortifierKcal: 0, fortifierProtein: 0,
    macros: { lipid: null, glucose: null, aminoAcid: null },
    supply: {}
  }
  if (feedMl <= 0 || !input.feedType) return empty

  const packs = nutrition.fortifierPacks({
    level: input.fortifierLevel,
    breastMilkVolume: nutrition.acceptsFortifier(input.feedType) ? feedMl : 0
  })
  const call = function (packsPerFeed) {
    return nutrition.enteralNutrition({
      feedType: input.feedType,
      volume: feedMl,
      packsPerFeed: packsPerFeed,
      feedFreq: 1,
      fortifierBrand: input.fortifierBrand,
      suppressEmbeddedPacks: true
    })
  }

  const withFortifier = call(packs)
  const milkOnly = call(0)
  const macros = oralMacros(input, packs)
  const supply = Object.assign({}, macros)
  Object.keys(FEED_ELECTROLYTE_KEYS).forEach(function (key) {
    supply[key] = feedNutrient(input, packs, FEED_ELECTROLYTE_KEYS[key])
  })
  return {
    kcal: withFortifier.kcal,
    protein: withFortifier.protein,
    packs: packs,
    fortifierKcal: withFortifier.kcal - milkOnly.kcal,
    fortifierProtein: withFortifier.protein - milkOnly.protein,
    macros: macros,
    supply: supply
  }
}

function nutrientValue (product, basis, key) {
  if (!product) return null
  const rows = nutrition.compositionRows(product, basis)
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].key === key) {
      return rows[i].value === undefined || rows[i].value === null ? null : Number(rows[i].value)
    }
  }
  return null
}

function oralMacros (input, packs) {
  const feedMl = toNumber(input.feedMl)
  const feed = nutrition.compositionForFeed(input.feedType)
  const fortifier = packs > 0 ? nutrition.compositionForFortifier(input.fortifierBrand) : null

  const total = function (keys) {
    let perHundred = null
    let used = null
    for (let i = 0; i < keys.length && perHundred === null; i += 1) {
      perHundred = nutrientValue(feed, 'per_100ml', keys[i])
      used = keys[i]
    }
    if (perHundred === null) return null
    const perPack = nutrientValue(fortifier, 'per_pack', used)
    return (perHundred * feedMl) / 100 + (perPack === null ? 0 : perPack * packs)
  }

  return {
    lipid: total(['fat']),
    glucose: total(['carbohydrate', 'lactose']),
    aminoAcid: total(['protein'])
  }
}

const FEED_VITAMIN_KEYS = {
  VitA: [{ key: 'vitamin_a', factor: 3.33 }, { key: 'vitamin_a_iu', factor: 1 }],
  VitD: [{ key: 'vitamin_d', factor: 40 }, { key: 'vitamin_d_iu', factor: 1 }],
  VitE: [{ key: 'vitamin_e', factor: 1 }, { key: 'vitamin_e_iu', factor: 0.67 }],
  VitK: { key: 'vitamin_k', factor: 1 },
  VitB1: { key: 'vitamin_b1', factor: 0.001 },
  VitB2: { key: 'vitamin_b2', factor: 0.001 },
  VitB3: { key: 'niacin', factor: 1 },
  VitB5: { key: 'pantothenic_acid', factor: 1 },
  VitB6: { key: 'vitamin_b6', factor: 0.001 },
  VitB12: { key: 'vitamin_b12', factor: 1 },
  VitC: { key: 'vitamin_c', factor: 1 },
  Biotin: { key: 'biotin', factor: 1 },
  'Folic acid': [{ key: 'folic_acid', factor: 1 }, { key: 'folate', factor: 1 }]
}

const FEED_ELECTROLYTE_KEYS = {
  na: { key: 'sodium', factor: 1 / 22.99 },
  k: { key: 'potassium', factor: 1 / 39.1 },
  cl: { key: 'chloride', factor: 1 / 35.45 },
  ca: { key: 'calcium', factor: 2 / 40.08 },
  p: { key: 'phosphorus', factor: 1 / 30.97 },
  mg: { key: 'magnesium', factor: 2 / 24.31 }
}

const FEED_TRACE_KEYS = {
  zn: { key: 'zinc', factor: 1000 },
  cu: { key: 'copper', factor: 1 },
  mn: { key: 'manganese', factor: 1 },
  se: { key: 'selenium', factor: 1 },
  i: { key: 'iodine', factor: 1 },
  fe: { key: 'iron', factor: 1000 }
}

function mappedValue (product, basis, mapping) {
  const options = [].concat(mapping)
  for (let i = 0; i < options.length; i += 1) {
    const value = nutrientValue(product, basis, options[i].key)
    if (value !== null) return { value: value, factor: options[i].factor }
  }
  return null
}

function feedNutrient (input, packs, mapping) {
  if (!mapping) return null
  const feedMl = toNumber(input.feedMl)
  if (feedMl <= 0 || !input.feedType) return null
  const feed = nutrition.compositionForFeed(input.feedType)
  const perHundred = mappedValue(feed, 'per_100ml', mapping)
  if (perHundred === null) return null
  const fortifier = packs > 0 ? nutrition.compositionForFortifier(input.fortifierBrand) : null
  const perPack = mappedValue(fortifier, 'per_pack', mapping)
  const fromFeed = (perHundred.value * feedMl) / 100
  if (perPack === null) return fromFeed * perHundred.factor
  if (perPack.factor === perHundred.factor) return (fromFeed + perPack.value * packs) * perHundred.factor
  return fromFeed * perHundred.factor + perPack.value * packs * perPack.factor
}

function buildItems (input, volume) {
  const bw = toNumber(input.weightKg)
  const bwGram = gramWeight(input)
  const perKg = input.perKg || {}
  const aqueous = volume.aqueousMl
  const order = volume.orderMl

  const make = function (key, label, unit, concUnit, concFactor, digits) {
    const amountPerKg = toNumber(perKg[key])
    const total = amountPerKg * bw
    const raw = aqueous > 0
      ? (concFactor === 1000
        ? (amountPerKg * bwGram) / aqueous
        : ((amountPerKg * bwGram) / 1000 / aqueous) * concFactor)
      : 0
    const conc = round(raw, digits)
    return {
      key: key,
      label: label,
      unit: unit,
      concUnit: concUnit,
      concDigits: digits,
      perKg: amountPerKg,
      total: total,
      conc: conc,
      prescribe: aqueous > 0
        ? (conc * order) / concFactor
        : (STANDALONE_KEYS.indexOf(key) >= 0 ? total : 0)
    }
  }

  return {
    lipid: {
      key: 'lipid',
      label: '脂肪',
      unit: 'g',
      concUnit: '%',
      perKg: toNumber(perKg.lipid),
      total: toNumber(perKg.lipid) * bw,
      conc: 20,
      prescribe: volume.lipidMl,
      prescribeUnit: 'ml'
    },
    glucose: make('glucose', '糖', 'g', '%', 100, 1),
    aminoAcid: make('aminoAcid', '胺基酸', 'g', '%', 100, 1),
    na: make('na', 'Na', 'mEq', 'mEq/L', 1000, 0),
    k: make('k', 'K', 'mEq', 'mEq/L', 1000, 0),
    cl: make('cl', 'Cl', 'mEq', 'mEq/L', 1000, 0),
    ca: make('ca', 'Ca', 'mEq', 'mEq/L', 1000, 2),
    p: make('p', 'P', 'mmol', 'mmol/L', 1000, 2),
    orgp: make('orgp', 'Org_P', 'ml', 'mmol/L', 1000, 2),
    mg: make('mg', 'Mg', 'mEq', 'mEq/L', 1000, 2),
    lyopovigent: make('lyopovigent', 'Lyo-povigent', 'ml', '', 1, 4),
    trace: make('trace', 'Peditrace', 'ml', '', 1, 4),
    zinc: make('zinc', 'Zinc. Sulfate', 'ml', '', 1, 4)
  }
}

function parseRows (value) {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    return []
  }
}

function prefillFromRecord (record) {
  const source = record || {}
  const wm = source.wm || {}
  const pn = source.pn || {}
  const bwGram = toNumber(source.bw || wm.bw || pn.bw)

  let lineMl = 0
  parseRows(wm.continuousVolume).forEach(function (row) {
    if (String(row.item === undefined ? '' : row.item).toLowerCase().trim() !== 'pn') {
      lineMl += toNumber(row.perDay)
    }
  })
  parseRows(wm.bolusVolume).forEach(function (row) {
    lineMl += toNumber(row.perDay)
  })

  let feedMl = toNumber(wm.feed_total)
  if (feedMl <= 0) {
    parseRows(wm.feedVolume).forEach(function (row) {
      feedMl += toNumber(row.amount) * toNumber(row.freq)
    })
  }

  const bwKg = bwGram / 1000
  let lipidPerKg = toNumber(wm.lipid_perKg)
  const lipidPerDay = toNumber(wm.lipid_perDay)
  if (lipidPerKg <= 0 && lipidPerDay > 0 && bwKg > 0) {
    lipidPerKg = lipidPerDay / nutrition.parenteral.lipidMlPerGram / bwKg
  }
  const lipidMl = lipidPerKg * bwKg * nutrition.parenteral.lipidMlPerGram

  const feedTypes = String(wm.feed_type || '').split('+')
    .map(function (value) { return value.trim() })
    .filter(Boolean)

  return {
    weightGram: bwGram > 0 ? round(bwGram, 0) : null,
    feedMl: round(feedMl, 2),
    lineMl: round(lineMl, 2),
    totalFluidMl: round(toNumber(wm.wm_summary_volume), 2),
    pnVolumeMl: round(toNumber(pn.pn_desired) + lipidMl, 2),
    feedType: feedTypes.length === 1 ? feedTypes[0] : '',
    fortifierBrand: wm.feed_fortifier_brand || '',
    fortifierLevel: wm.feed_fortifier_level || '',
    perKg: {
      lipid: round(lipidPerKg, 2),
      glucose: toNumber(pn.glu_perKg),
      aminoAcid: toNumber(pn.aa_perKg),
      na: toNumber(pn.na_perKg),
      k: toNumber(pn.k_perKg),
      ca: toNumber(pn.ca_perKg),
      p: toNumber(pn.p_perKg),
      orgp: toNumber(pn.orgp_perKg),
      mg: toNumber(pn.mg_perKg),
      lyopovigent: toNumber(pn.lyop_perKg),
      trace: toNumber(pn.te_perKg),
      zinc: toNumber(pn.zinc_perKg)
    }
  }
}

function orderEntry (key, label, value, unit, digits) {
  const rounded = round(value, digits)
  return {
    key: key,
    label: label,
    value: rounded,
    unit: unit,
    display: rounded > 0 ? rounded.toFixed(digits) : ''
  }
}

function buildOrder (input, result) {
  const items = result.items
  const volume = result.volume
  const checks = result.checks
  const product = result.recommend.traceProduct
  const aminoAcid = reference.aminoAcidProduct(input.aminoAcidProduct)
  const pType = volume.orderMl > 0
    ? Math.min(Math.floor(volume.orderMl / ML_PER_P_TYPE) + 1, MAX_P_TYPE)
    : null
  const lightProtection = pType !== null && pType > MAX_LIGHT_PROTECTED_P_TYPE ? 'N' : 'Y'
  const route = checks.needsCentral
    ? 'Central'
    : (items.ca.prescribe > 0 ? 'Central(for Ca)' : 'Peripheral')

  const aa = Object.assign(
    { product: aminoAcid.key },
    orderEntry('aminoAcid', aminoAcid.name, items.aminoAcid.prescribe, 'gm', 1)
  )
  const left = [
    orderEntry('glucose', '50% Dextrose', items.glucose.prescribe, 'gm', 1),
    orderEntry('na', 'Na', items.na.prescribe, 'mEq', 2),
    orderEntry('k', 'K', items.k.prescribe, 'mEq', 2)
  ]
  const right = [
    orderEntry('ca', 'Ca', items.ca.prescribe, 'mEq', 2),
    orderEntry('mg', 'Mg', items.mg.prescribe, 'mEq', 2),
    orderEntry('p', 'P', items.p.prescribe + items.orgp.prescribe, 'mmol', 2),
    orderEntry('orgp', 'Glycophos', items.orgp.prescribe, 'ml', 2),
    orderEntry('lyopovigent', 'Lyopovigent-VK', items.lyopovigent.prescribe, 'ml', 2),
    orderEntry('trace', product.label, items.trace.prescribe, 'ml', 2),
    orderEntry('zinc', 'Zinc. Sulfate', items.zinc.prescribe, 'ml', 2)
  ]

  const amps = []
  if (volume.lipidMl > 0) {
    amps.push({
      label: LIPID_LABEL,
      value: round(volume.lipidMl, 1),
      unit: 'ml',
      rate: round(volume.lipidRateMlPerHour, 2)
    })
  }
  if (items.trace.prescribe > 0) {
    amps.push({
      label: product.label,
      value: Math.ceil(items.trace.prescribe / AMP_ML),
      unit: 'amp'
    })
  }

  return {
    label: pType === null ? 'TPN' : 'TPN P-' + pType,
    pType: pType,
    totalMl: volume.orderMl,
    pnVolumeMl: round(volume.aqueousMl, 1),
    rateMlPerHour: round(volume.rateAqueousMlPerHour, 1),
    gir: volume.aqueousMl > 0 ? round(checks.gir, 1) : 0,
    osm: Math.round(checks.osm),
    route: route,
    lightProtection: lightProtection,
    aminoAcid: aa,
    left: left.concat([{
      key: 'lightProtection',
      label: 'Light-Protection',
      value: lightProtection,
      unit: '',
      display: lightProtection
    }]),
    right: right,
    lipid: {
      label: LIPID_LABEL,
      ml: round(volume.lipidMl, 1),
      rateMlPerHour: round(volume.lipidRateMlPerHour, 2)
    },
    totalKcal: Math.round(result.energy.pnKcal),
    totalFluidMl: round(volume.pnVolumeMl, 1),
    warnings: [checks.pnVolumeWarning, checks.caPWarning, checks.potassiumWarning].filter(Boolean),
    lines: [aa].concat(left, right).filter(function (entry) { return entry.value > 0 }),
    amps: amps
  }
}

function buildVolume (input) {
  const bw = toNumber(input.weightKg)
  const perKg = input.perKg || {}
  const pnVolumeMl = toNumber(input.pnVolumeMl)
  const lipidMl = toNumber(perKg.lipid) * bw * nutrition.parenteral.lipidMlPerGram
  const aqueousMl = Math.max(0, pnVolumeMl - lipidMl)
  const primingMl = effectivePrimingMl(input)
  const orderMl = aqueousMl > 0
    ? Math.ceil((aqueousMl + primingMl) / ML_PER_ORDER_STEP) * ML_PER_ORDER_STEP
    : 0
  const totalFluidMl = toNumber(input.totalFluidMl)

  return {
    totalFluidMl: totalFluidMl,
    oralPercent: toNumber(input.oralPercent),
    feedMl: toNumber(input.feedMl),
    lineMl: toNumber(input.lineMl),
    suggestedPnMl: totalFluidMl - toNumber(input.feedMl) - toNumber(input.lineMl),
    pnVolumeMl: pnVolumeMl,
    primingMl: primingMl,
    lipidMl: lipidMl,
    aqueousMl: aqueousMl,
    orderMl: orderMl,
    rateMlPerHour: pnVolumeMl / HOURS_PER_DAY,
    rateAqueousMlPerHour: aqueousMl / HOURS_PER_DAY,
    lipidRateMlPerHour: lipidMl / input.lipidHours
  }
}

function buildEnergy (input, items, oral, volume) {
  const bw = toNumber(input.weightKg)
  const delivered = volume.aqueousMl > 0
  const glucoseKcal = delivered ? items.glucose.total * nutrition.parenteral.dextroseKcalPerGram : 0
  const aaGram = delivered ? items.aminoAcid.total : 0
  const aaKcal = aaGram * nutrition.parenteral.aminoAcidKcalPerGram
  const lipidKcal = items.lipid.total * nutrition.parenteral.lipidKcalPerGram
  const pnKcal = glucoseKcal + aaKcal + lipidKcal
  const totalKcal = pnKcal + oral.kcal
  const nonProtein = glucoseKcal + lipidKcal
  const nitrogen = aaGram / NITROGEN_PER_PROTEIN

  return {
    glucoseKcal: glucoseKcal,
    aaKcal: aaKcal,
    lipidKcal: lipidKcal,
    pnKcal: pnKcal,
    oralKcal: oral.kcal,
    totalKcal: totalKcal,
    perKg: bw > 0 ? totalKcal / bw : 0,
    choShare: ratio(glucoseKcal, pnKcal),
    aaShare: ratio(aaKcal, pnKcal),
    lipidShare: ratio(lipidKcal, pnKcal),
    oralShare: ratio(oral.kcal, totalKcal),
    lipidOfNonProtein: ratio(lipidKcal, nonProtein),
    nonProteinToNitrogen: nitrogen > 0 ? nonProtein / nitrogen : null
  }
}

function buildOsmolarity (items) {
  return items.glucose.conc * 50 +
    items.aminoAcid.conc * 100 +
    items.na.conc * 2 +
    items.k.conc * 2 +
    (items.ca.conc * 1.4) / 2 +
    items.p.conc * 2 +
    items.orgp.conc * 2 +
    items.mg.conc / 2
}

function buildVitamins (input, items, packs) {
  const bw = toNumber(input.weightKg)
  const group = reference.vitaminGroup(input.ageKey)
  const totalMl = items.lyopovigent.total

  return reference.vitaminRows.map(function (row) {
    const target = row[group]
    const perDay = totalMl * row.perMl
    const feedDay = feedNutrient(input, packs, FEED_VITAMIN_KEYS[row.name])
    const scale = function (value) {
      if (value === null) return null
      return target.per === 'day' ? value : (bw > 0 ? value / bw : 0)
    }
    const given = scale(perDay)
    const feed = scale(feedDay)
    const total = given + (feed === null ? 0 : feed)
    const range = { lo: target.lo, hi: target.hi }
    const reach = target.lo > 0 ? total / target.lo : null
    return {
      name: row.name,
      unit: row.unit,
      given: given,
      feed: feed,
      total: total,
      per: target.per,
      lo: target.lo,
      hi: target.hi,
      perSet: row.perSet,
      reach: reach,
      status: status(total, range)
    }
  })
}

function buildTrace (input, items, recommend, packs) {
  const bw = toNumber(input.weightKg)
  const product = recommend.traceProduct
  const zincPerMl = reference.products.zincSulfate.trace.zn

  return reference.traceRows.map(function (row) {
    const fromProduct = product.trace ? (product.trace[row.key] || 0) * items.trace.total : 0
    const fromZinc = row.key === 'zn' ? zincPerMl * items.zinc.total : 0
    const perDay = fromProduct + fromZinc
    const given = bw > 0 ? perDay / bw : 0
    const feedDay = feedNutrient(input, packs, FEED_TRACE_KEYS[row.key])
    const feed = feedDay === null ? null : (bw > 0 ? feedDay / bw : 0)
    const total = given + (feed === null ? 0 : feed)
    const range = row.lo === null && row.hi === null ? null : { lo: row.lo, hi: row.hi }
    return {
      key: row.key,
      label: row.label,
      unit: row.unit,
      given: given,
      feed: feed,
      total: total,
      fromProduct: bw > 0 ? fromProduct / bw : 0,
      fromZinc: bw > 0 ? fromZinc / bw : 0,
      lo: row.lo,
      hi: row.hi,
      reach: row.lo > 0 ? total / row.lo : null,
      status: range ? status(total, range) : 'none'
    }
  })
}

function buildBmr (input) {
  const ageRow = reference.findAgeRow(input.ageKey, input.birthWeightGram)
  const bw = toNumber(input.weightKg)
  if (!ageRow || bw < 3) return { who: null, schofield: null, tee: null, schofieldTee: null }

  const male = String(input.sex).toLowerCase() === 'male'
  const who = (male ? ageRow.whoMaleC : ageRow.whoFemaleC) * bw +
    (male ? ageRow.whoMaleK : ageRow.whoFemaleK)
  const schofield = (male ? ageRow.schoMaleC : ageRow.schoFemaleC) * bw +
    (male ? ageRow.schoMaleK : ageRow.schoFemaleK)
  const factor = reference.activityFactor(input.activity)

  return {
    who: who,
    schofield: schofield,
    tee: who * factor,
    schofieldTee: schofield * factor,
    activityFactor: factor
  }
}

function buildChecks (input, items, volume, energy, recommend) {
  const route = reference.routeFor(input.route)
  const osm = buildOsmolarity(items)
  const gir = items.glucose.perKg / GIR_GRAM_PER_MG
  const potassiumWarning = caP.checkPotassiumPhosphate({
    p_conc: items.p.conc,
    k_conc: items.k.conc
  })
  const caPWarning = caP.checkCaP({
    aa_conc: items.aminoAcid.conc,
    p_conc: items.p.conc,
    ca_conc: items.ca.conc,
    orgp_conc: items.orgp.conc
  })
  const caPReference = caP.caPReference({
    aa_conc: round(items.aminoAcid.conc, 2),
    ca_conc: items.ca.conc,
    orgp_conc: items.orgp.conc
  })
  const caPMessage = caPWarning && items.p.conc > 0 && items.aminoAcid.conc >= 1 && caPReference
    ? caPReference
    : caPWarning
  const lipidRatePerKgHour = toNumber(input.weightKg) > 0
    ? items.lipid.perKg / input.lipidHours
    : 0

  return {
    gir: gir,
    girStatus: recommend.glucose
      ? status(gir, { lo: recommend.glucose.girLo, hi: recommend.glucose.girHi }, recommend.glucose.girMax)
      : 'none',
    osm: osm,
    osmStatus: route.maxOsm !== null && osm >= route.maxOsm ? 'over' : 'ok',
    needsCentral: osm >= 900,
    dextroseStatus: items.glucose.conc > route.maxDextrose ? 'over' : 'ok',
    aminoAcidStatus: items.aminoAcid.conc > route.maxAminoAcid ? 'over' : 'ok',
    caPWarning: caPMessage,
    potassiumWarning: potassiumWarning,
    potassiumNeeded: caP.potassiumForPhosphate(items.p.conc),
    caPReference: caPReference,
    maxPhosphorus: caP.phosphorusLimit(items.aminoAcid.conc, items.ca.conc),
    phosphorusStatus: (caPWarning && items.p.conc > 0) || potassiumWarning ? 'over' : 'ok',
    potassiumStatus: potassiumWarning ? 'over' : 'ok',
    organicPhosphorusStatus: caPWarning && items.orgp.conc > 0 ? 'over' : 'ok',
    calciumStatus: caPWarning ? 'over' : 'ok',
    totalPhosphorusPerKg: items.p.perKg + items.orgp.perKg,
    lipidRatePerKgHour: lipidRatePerKgHour,
    lipidRateStatus: lipidRatePerKgHour > 0.15 ? 'over' : 'ok',
    energyStatus: recommend.energy ? status(energy.perKg, recommend.energy) : 'none',
    pnVolumeWarning: volume.orderMl > 0 && volume.orderMl < orderThreshold.minPnVolumeMl
      ? 'PN 開立量 < ' + orderThreshold.minPnVolumeMl + ' ml'
      : '',
    lipidShareStatus: status(energy.lipidOfNonProtein * 100, { lo: 25, hi: 35 })
  }
}

function oralPerKg (input, oral) {
  const bw = toNumber(input.weightKg)
  const perKg = {}
  Object.keys(oral.supply).forEach(function (key) {
    const value = oral.supply[key]
    perKg[key] = value === null || value === undefined || bw <= 0 ? null : value / bw
  })
  return perKg
}

function defaults (input) {
  const recommend = buildRecommendation(input)
  const product = recommend.traceProduct
  const supplied = oralPerKg(input, oralIntake(input))
  const net = function (key) {
    const mid = midpoint(recommend[key])
    if (mid === null) return null
    return Math.max(0, mid - (supplied[key] || 0))
  }
  const perKg = {
    lipid: net('lipid'),
    glucose: net('glucose'),
    aminoAcid: net('aminoAcid'),
    na: net('na'),
    k: net('k'),
    cl: net('cl'),
    ca: net('ca'),
    p: net('p'),
    mg: net('mg'),
    orgp: 0,
    lyopovigent: midpoint(recommend.lyopovigent),
    trace: midpoint(recommend.trace),
    zinc: midpoint(zincTarget(recommend, product))
  }
  Object.keys(perKg).forEach(function (key) {
    perKg[key] = perKg[key] === null ? 0 : round(perKg[key], 2)
  })
  return { perKg: perKg, primingMl: 30 }
}

function calculate (raw) {
  const input = Object.assign({ lipidHours: 20 }, raw || {})
  const recommend = buildRecommendation(input)
  const volume = buildVolume(input)
  const items = buildItems(input, volume)
  const oral = oralIntake(input)
  oral.supplyPerKg = oralPerKg(input, oral)
  const energy = buildEnergy(input, items, oral, volume)
  const checks = buildChecks(input, items, volume, energy, recommend)

  const result = {
    rowKey: reference.rowKey(input.ageKey, input.birthWeightGram),
    recommend: recommend,
    volume: volume,
    items: items,
    oral: oral,
    energy: energy,
    checks: checks,
    bmr: buildBmr(input),
    vitamins: buildVitamins(input, items, oral.packs),
    trace: buildTrace(input, items, recommend, oral.packs),
    zincRecommend: zincTarget(recommend, recommend.traceProduct)
  }
  result.order = buildOrder(input, result)
  return result
}

module.exports = {
  calculate: calculate,
  prefillFromRecord: prefillFromRecord,
  defaults: defaults,
  buildRecommendation: buildRecommendation,
  midpoint: midpoint,
  status: status,
  round: round,
  ML_PER_ORDER_STEP: ML_PER_ORDER_STEP,
  GIR_GRAM_PER_MG: GIR_GRAM_PER_MG
}
