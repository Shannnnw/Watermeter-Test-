'use strict'

const NAMESPACE = 'http://vghtpe.gov.tw/fhir'

const SYSTEM = {
  mrn: NAMESPACE + '/sid/mrn',
  bed: NAMESPACE + '/sid/bed',
  recordId: NAMESPACE + '/sid/watermeter-record',
  drug: NAMESPACE + '/CodeSystem/pn-item',
  local: NAMESPACE + '/CodeSystem/watermeter',
  extension: NAMESPACE + '/StructureDefinition'
}

const PN_ITEMS = [
  {
    key: 'glu',
    label: '50%Dextrose',
    amountField: 'glu_prescribe',
    concField: 'glu_conc',
    concUnit: 'g/dL',
    concUcum: 'g/dL',
    unit: 'gm',
    ucum: 'g',
    role: 'macronutrient',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'aa',
    label: '10%Amino-infant',
    amountField: 'aa_prescribe',
    concField: 'aa_conc',
    concUnit: 'g/dL',
    concUcum: 'g/dL',
    unit: 'gm',
    ucum: 'g',
    role: 'macronutrient',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'na',
    label: 'Na',
    amountField: 'na_prescribe',
    concField: 'na_conc',
    concUnit: 'mEq/L',
    concUcum: 'meq/L',
    unit: 'mEq',
    ucum: 'meq',
    role: 'electrolyte',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'k',
    label: 'K',
    amountField: 'k_prescribe',
    concField: 'k_conc',
    concUnit: 'mEq/L',
    concUcum: 'meq/L',
    unit: 'mEq',
    ucum: 'meq',
    role: 'electrolyte',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'ca',
    label: 'Ca',
    amountField: 'ca_prescribe',
    concField: 'ca_conc',
    concUnit: 'mEq/L',
    concUcum: 'meq/L',
    unit: 'mEq',
    ucum: 'meq',
    role: 'electrolyte',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'mg',
    label: 'Mg',
    amountField: 'mg_prescribe',
    concField: 'mg_conc',
    concUnit: 'mEq/L',
    concUcum: 'meq/L',
    unit: 'mEq',
    ucum: 'meq',
    role: 'electrolyte',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'p',
    label: 'P (無機)',
    amountField: 'p_prescribe',
    concField: 'p_conc',
    concUnit: 'mmol/L',
    concUcum: 'mmol/L',
    unit: 'mmol',
    ucum: 'mmol',
    role: 'electrolyte',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'orgp',
    label: 'Glycophos',
    amountField: 'orgp_prescribe',
    concField: 'orgp_conc',
    concUnit: 'mmol/L',
    concUcum: 'mmol/L',
    unit: 'ml',
    ucum: 'mL',
    phosphateMmolPerMl: 1,
    role: 'additive',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'te',
    label: 'Peditrace',
    amountField: 'te_prescribe',
    concField: null,
    unit: 'ml',
    ucum: 'mL',
    role: 'additive',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'lyop',
    label: 'Lyopovigent-VK',
    amountField: 'lyop_prescribe',
    concField: null,
    unit: 'ml',
    ucum: 'mL',
    role: 'additive',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'heparin',
    label: '1/40 Agglutex',
    amountField: 'heparin_prescribe',
    concField: null,
    unit: 'ml',
    ucum: 'mL',
    role: 'additive',
    localCode: null,
    nhiCode: null,
    enabled: true
  },
  {
    key: 'zinc',
    label: 'Zinc. Sulfate',
    amountField: 'zinc_prescribe',
    concField: null,
    unit: 'ml',
    ucum: 'mL',
    role: 'additive',
    localCode: null,
    nhiCode: null,
    enabled: true
  }
]

const OBSERVATION_CODES = {
  bodyWeight: { loinc: '29463-7', display: 'Body weight', ucum: 'g' },
  dailyIntakePerKg: { local: 'wm-daily-intake', display: '每日總入量', ucum: 'mL/(kg.d)' },
  gir: { local: 'wm-gir', display: 'Glucose infusion rate', ucum: 'mg/(kg.min)' },
  sodiumLoad: { local: 'wm-na-load', display: '每日鈉負荷', ucum: 'meq/(kg.d)' }
}

function itemByKey(key) {
  return PN_ITEMS.find(function (item) { return item.key === key }) || null
}

function missingLocalCodes(keys) {
  return PN_ITEMS
    .filter(function (item) {
      return item.enabled && !item.localCode && (!keys || keys.indexOf(item.key) !== -1)
    })
    .map(function (item) { return item.label })
}

module.exports = {
  SYSTEM,
  PN_ITEMS,
  OBSERVATION_CODES,
  itemByKey,
  missingLocalCodes
}
