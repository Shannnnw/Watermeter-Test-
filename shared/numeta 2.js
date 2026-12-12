'use strict'

const NUMETA = {
  label: 'Numeta G13E',
  bagMl: 240,
  aminoAcidG: 9.4,
  glucoseG: 40.0,
  kcal: 198,
  sodiumMmol: 6.4,
  potassiumMmol: 6.2,
  magnesiumMmol: 0.47,
  calciumMmol: 3.8,
  phosphateMmol: 3.2,
  osmolarity: 1400
}

const FLOOR_FIELDS = ['aa', 'na', 'k', 'ca', 'orgp', 'mg']

function round(value, digits) {
  const pow = Math.pow(10, digits)
  return Math.round(value * pow) / pow
}

const DEXTROSE_PERCENT = round((NUMETA.glucoseG / NUMETA.bagMl) * 100, 1)
const SODIUM_MEQ_PER_L = round((NUMETA.sodiumMmol / NUMETA.bagMl) * 1000, 1)

function isNumeta(item) {
  const text = String(item === undefined || item === null ? '' : item)
  return text.toLowerCase().replace(/[\s\-_%]/g, '').indexOf('numetag13') === 0
}

function numetaVolume(rows) {
  let total = 0
  ;(rows || []).forEach(function (row) {
    if (row && isNumeta(row.item)) {
      total += Number(row.perDay) || 0
    }
  })
  return total
}

function numetaSupply(volumeMl) {
  const ml = Number(volumeMl) || 0
  const share = ml / NUMETA.bagMl
  return {
    volumeMl: ml,
    aminoAcidG: NUMETA.aminoAcidG * share,
    glucoseG: NUMETA.glucoseG * share,
    kcal: NUMETA.kcal * share,
    na: NUMETA.sodiumMmol * share,
    k: NUMETA.potassiumMmol * share,
    ca: NUMETA.calciumMmol * 2 * share,
    mg: NUMETA.magnesiumMmol * 2 * share,
    orgp: NUMETA.phosphateMmol * share
  }
}

function numetaFloors(volumeMl, bwGram) {
  const kg = (Number(bwGram) || 0) / 1000
  const floors = {}
  FLOOR_FIELDS.forEach(function (key) {
    floors[key] = 0
  })
  if (!(Number(volumeMl) > 0) || !(kg > 0)) {
    return floors
  }
  const supply = numetaSupply(volumeMl)
  floors.aa = round(supply.aminoAcidG / kg, 2)
  floors.na = round(supply.na / kg, 2)
  floors.k = round(supply.k / kg, 2)
  floors.ca = round(supply.ca / kg, 2)
  floors.orgp = round(supply.orgp / kg, 2)
  floors.mg = round(supply.mg / kg, 2)
  return floors
}

module.exports = {
  NUMETA,
  FLOOR_FIELDS,
  DEXTROSE_PERCENT,
  SODIUM_MEQ_PER_L,
  isNumeta,
  numetaVolume,
  numetaSupply,
  numetaFloors
}
