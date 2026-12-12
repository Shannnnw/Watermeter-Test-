'use strict'

const catalog = require('./catalog')
const normalize = require('./normalize')
const fhir = require('./fhir')
const text = require('./text')

function writeBackBlockers(summary) {
  const blockers = []

  if (!summary.patient.hisid) {
    blockers.push('病人沒有病歷號，無法對應 HIS 的 Patient')
  }

  if (!summary.meta.author) {
    blockers.push('沒有開方者資訊')
  } else {
    blockers.push('開方者仍是帳號字串（' + summary.meta.author +
      '），需換成院內醫師代號並建成 Practitioner')
  }

  const prescribedKeys = summary.ingredients.map(function (ingredient) { return ingredient.key })
  const missing = catalog.missingLocalCodes(prescribedKeys)
  if (missing.length) {
    blockers.push('下列品項尚未對應院內藥品碼：' + missing.join('、'))
  }

  summary.warnings
    .filter(function (warning) { return warning.severity === 'error' })
    .forEach(function (warning) {
      blockers.push(warning.message)
    })

  return blockers
}

function buildOrderProposal(input) {
  const summary = normalize.normalizeProposal(input)
  const bundle = fhir.toBundle(summary, { intent: fhir.INTENT.PROPOSAL })

  return {
    summary: summary,
    text: text.render(summary, 'text'),
    compact: text.render(summary, 'compact'),
    bundle: bundle,
    warnings: summary.warnings,
    blockers: writeBackBlockers(summary)
  }
}

module.exports = {
  buildOrderProposal,
  writeBackBlockers,
  normalizeProposal: normalize.normalizeProposal,
  toBundle: fhir.toBundle,
  toTransactionBundle: fhir.toTransactionBundle,
  render: text.render,
  THRESHOLD: normalize.THRESHOLD,
  INTENT: fhir.INTENT,
  FHIR_VERSION: fhir.FHIR_VERSION,
  SYSTEM: catalog.SYSTEM,
  PN_ITEMS: catalog.PN_ITEMS
}
