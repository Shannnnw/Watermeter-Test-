'use strict'

const catalog = require('./catalog')
const { bolusRoute } = require('../nutrition')
const { NUMETA, FLOOR_FIELDS, numetaVolume, numetaFloors } = require('../numeta')

const EXTRA_LABELS = { aa: 'AA', na: 'Na', k: 'K', ca: 'Ca', orgp: 'Org.P', mg: 'Mg' }

const THRESHOLD = {
  minWeightGram: 400,
  minDailyIntakePerKg: 60,
  maxDailyIntakePerKg: 160,
  maxGir: 15,
  centralLineOsm: 900,
  minPnVolumeMl: 50
}

function toNumber(value) {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '' || trimmed === '-') {
      return null
    }
    value = trimmed
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function toText(value) {
  if (value === null || value === undefined) {
    return ''
  }
  return String(value).trim()
}

function parseRows(value) {
  if (Array.isArray(value)) {
    return value
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return []
  }
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    return []
  }
}

function correctedGestationalAge(date, birthdate, gaWeek, gaDay) {
  const week = toNumber(gaWeek)
  const day = toNumber(gaDay)
  if (week === null || !birthdate || !date) {
    return ''
  }
  const diffMs = new Date(date) - new Date(birthdate)
  if (!Number.isFinite(diffMs) || diffMs < 0) {
    return ''
  }
  const days = Math.ceil(diffMs / (1000 * 3600 * 24))
  const total = week * 7 + (day || 0) + days - 1
  return Math.floor(total / 7) + '+' + (total % 7)
}

function buildIngredients(pn, totalVolumeMl) {
  const included = []
  const omitted = []

  catalog.PN_ITEMS.forEach(function (item) {
    const amount = toNumber(pn[item.amountField])
    if (!item.enabled) {
      omitted.push({ label: item.label, reason: '尚未啟用' })
      return
    }
    if (amount === null || amount === 0) {
      omitted.push({ label: item.label, reason: '未開立' })
      return
    }

    const concentration = item.concField ? toNumber(pn[item.concField]) : null
    included.push({
      key: item.key,
      label: item.label,
      amount: amount,
      unit: item.unit,
      ucum: item.ucum,
      concentration: concentration,
      concentrationUnit: item.concUnit || null,
      concentrationUcum: item.concUcum || null,
      totalVolumeMl: totalVolumeMl,
      localCode: item.localCode,
      nhiCode: item.nhiCode,
      role: item.role
    })
  })

  return { included: included, omitted: omitted }
}

function buildWarnings(context) {
  const warnings = []
  const push = function (severity, message) {
    warnings.push({ severity: severity, message: message })
  }

  if (context.weightGram === null || context.weightGram === 0) {
    push('error', '未輸入計算體重，所有 per-kg 數值皆不可信')
  } else if (context.weightGram < THRESHOLD.minWeightGram) {
    push('warning', '計算體重 < ' + THRESHOLD.minWeightGram + ' g，請確認是否輸入錯誤')
  }

  if (context.totalVolumeMl === null || context.totalVolumeMl === 0) {
    if (!context.numeta) {
      push('error', 'PN 總體積為 0，沒有可開立的處方')
    } else if (context.numeta.extraNeeded.length) {
      push('warning', context.numeta.extraNeeded.join('、') + ' 超過 Numeta 提供量，但 PN 總體積為 0')
    }
  } else if (context.totalVolumeMl < THRESHOLD.minPnVolumeMl) {
    push('warning', 'PN 總體積 < ' + THRESHOLD.minPnVolumeMl + ' ml，配製上可能不可行')
  }

  if (context.osmolarity !== null && context.osmolarity >= THRESHOLD.centralLineOsm) {
    push('warning', 'Osmolarity ' + context.osmolarity + ' mOsm/L ≥ ' +
      THRESHOLD.centralLineOsm + '，需經 central line 給予')
  }

  if (context.girMgKgMin !== null && context.girMgKgMin > THRESHOLD.maxGir) {
    push('warning', 'GIR ' + context.girMgKgMin + ' mg/kg/min > ' + THRESHOLD.maxGir + '，偏高')
  }

  if (context.dailyIntakePerKg !== null) {
    if (context.dailyIntakePerKg > THRESHOLD.maxDailyIntakePerKg) {
      push('warning', '每日總入量 ' + context.dailyIntakePerKg + ' ml/kg/day > ' +
        THRESHOLD.maxDailyIntakePerKg)
    } else if (context.dailyIntakePerKg < THRESHOLD.minDailyIntakePerKg) {
      push('warning', '每日總入量 ' + context.dailyIntakePerKg + ' ml/kg/day < ' +
        THRESHOLD.minDailyIntakePerKg)
    }
  }

  if (!context.hisid) {
    push('warning', '此病人沒有病歷號，無法與 HIS 對應')
  }

  (context.extraWarnings || []).forEach(function (warning) {
    if (!warning) {
      return
    }
    if (typeof warning === 'string') {
      push('warning', warning)
    } else if (warning.message) {
      push(warning.severity || 'warning', warning.message)
    }
  })

  return warnings
}

function numetaOrder(continuousRows, pn, weightGram) {
  const volumeMl = numetaVolume(continuousRows)
  if (!(volumeMl > 0)) {
    return null
  }
  const floors = numetaFloors(volumeMl, weightGram)
  const extraNeeded = FLOOR_FIELDS.filter(function (key) {
    const target = toNumber(pn[key + '_perKg'])
    return target !== null && target - floors[key] > 0.005
  }).map(function (key) {
    return EXTRA_LABELS[key]
  })
  return {
    label: NUMETA.label,
    volumeMl: Math.round(volumeMl * 10) / 10,
    rateMlPerHour: Math.round((volumeMl / 24) * 100) / 100,
    osmolarity: NUMETA.osmolarity,
    route: 'Central',
    extraNeeded: extraNeeded
  }
}

function normalizeProposal(input) {
  const patient = input.patient || {}
  const record = input.record || {}
  const pn = record.pn || {}
  const wm = record.wm || {}

  const generatedAt = input.generatedAt instanceof Date ? input.generatedAt : new Date()
  const weightGram = toNumber(record.bw !== undefined ? record.bw : pn.bw)
  const totalVolumeMl = toNumber(pn.pn_prescribe)
  const osmolarity = toNumber(pn.pn_summary_osm)
  const girMgKgMin = toNumber(pn.pn_summary_gir)
  const dailyIntakePerKg = toNumber(wm.wm_summary_daily)
  const hisid = toText(patient.hisid)

  const ingredients = buildIngredients(pn, totalVolumeMl)
  const pType = toNumber(pn.p_type)
  const numeta = numetaOrder(parseRows(wm.continuousVolume), pn, weightGram)

  const inorganicP = toNumber(pn.p_prescribe) || 0
  const organicP = toNumber(pn.orgp_prescribe) || 0
  const totalPhosphateMmol = inorganicP + organicP

  return {
    meta: {
      patientKey: toText(input.patientKey),
      recordKey: toText(input.recordKey),
      author: toText(input.author) || toText(record.updateBy),
      generatedAt: generatedAt,
      recordLastUpdate: toText(record.lastUpdate),
      source: 'WaterMeter'
    },
    patient: {
      name: toText(patient.name),
      hisid: hisid,
      bedno: toText(patient.bedno),
      birthDate: toText(patient.birthdate),
      gender: toText(patient.gender),
      gaWeek: toNumber(patient.ga_week),
      gaDay: toNumber(patient.ga_day),
      cga: correctedGestationalAge(record.date, patient.birthdate, patient.ga_week, patient.ga_day)
    },
    record: {
      date: toText(record.date),
      weightGram: weightGram,
      measuredWeightGram: toNumber(record.bw_measure),
      note: toText(record.note)
    },
    formula: {
      pType: pType,
      label: pType === null ? 'TPN' : 'TPN P-' + pType,
      totalVolumeMl: totalVolumeMl,
      desiredVolumeMl: toNumber(pn.pn_desired),
      primingVolumeMl: toNumber(pn.pn_priming),
      rateMlPerHour: toNumber(pn.pn_summary_rate),
      girMgKgMin: girMgKgMin,
      osmolarityMOsmKg: osmolarity,
      totalPhosphateMmol: totalPhosphateMmol > 0 ? totalPhosphateMmol : null,
      route: osmolarity !== null && osmolarity >= THRESHOLD.centralLineOsm
        ? 'Central'
        : (toNumber(pn.ca_conc) ? 'Central (for Ca)' : 'Peripheral'),
      lightProtection: pType !== null && pType > 6 ? 'N' : 'Y'
    },
    numeta: numeta,
    ingredients: ingredients.included,
    omitted: ingredients.omitted,
    fluid: {
      dailyTotalMl: toNumber(wm.wm_summary_volume),
      dailyIntakePerKg: dailyIntakePerKg,
      girMgKgMin: toNumber(wm.wm_summary_gir),
      sodiumPerKg: toNumber(wm.wm_summary_na),
      feed: {
        type: toText(wm.feed_type),
        amount: toNumber(wm.feed_amount),
        frequency: toNumber(wm.feed_freq),
        total: toNumber(wm.feed_total)
      },
      continuous: parseRows(wm.continuousVolume).map(function (row) {
        return {
          item: toText(row.item),
          perHour: toNumber(row.perHour),
          perDay: toNumber(row.perDay),
          dextrose: toNumber(row.dex),
          sodium: toNumber(row.na)
        }
      }),
      bolus: parseRows(wm.bolusVolume).map(function (row) {
        return {
          item: toText(row.item),
          route: bolusRoute(row),
          perDay: toNumber(row.perDay),
          sodium: toNumber(row.na)
        }
      })
    },
    warnings: buildWarnings({
      weightGram: weightGram,
      totalVolumeMl: totalVolumeMl,
      osmolarity: osmolarity,
      girMgKgMin: girMgKgMin,
      dailyIntakePerKg: dailyIntakePerKg,
      hisid: hisid,
      numeta: numeta,
      extraWarnings: input.extraWarnings
    })
  }
}

module.exports = {
  THRESHOLD,
  normalizeProposal,
  toNumber,
  parseRows
}
