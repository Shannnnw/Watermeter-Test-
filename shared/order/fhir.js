'use strict'

const catalog = require('./catalog')

const FHIR_VERSION = '4.0.1'

const INTENT = {
  PROPOSAL: 'proposal',
  ORDER: 'order'
}

const SYSTEM = {
  ucum: 'http://unitsofmeasure.org',
  loinc: 'http://loinc.org',
  snomed: 'http://snomed.info/sct',
  medicationRequestCategory: 'http://terminology.hl7.org/CodeSystem/medicationrequest-category',
  observationCategory: 'http://terminology.hl7.org/CodeSystem/observation-category',
  identifierType: 'http://terminology.hl7.org/CodeSystem/v2-0203'
}

function uuid() {
  const globalScope = typeof globalThis !== 'undefined' ? globalThis : null
  if (globalScope && globalScope.crypto && typeof globalScope.crypto.randomUUID === 'function') {
    try {
      return globalScope.crypto.randomUUID()
    } catch (error) {
      // fall through to the fallback below
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (char) {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : ((random & 0x3) | 0x8)
    return value.toString(16)
  })
}

function quantity(value, unit, ucumCode) {
  if (value === null || value === undefined) {
    return null
  }
  return {
    value: value,
    unit: unit,
    system: SYSTEM.ucum,
    code: ucumCode || unit
  }
}

function instant(date) {
  return (date instanceof Date ? date : new Date(date)).toISOString()
}

function buildPatient(summary) {
  const patient = {
    resourceType: 'Patient',
    id: uuid()
  }

  if (summary.patient.hisid) {
    patient.identifier = [{
      use: 'usual',
      type: {
        coding: [{ system: SYSTEM.identifierType, code: 'MR', display: 'Medical record number' }]
      },
      system: catalog.SYSTEM.mrn,
      value: summary.patient.hisid
    }]
  }

  if (summary.patient.name) {
    patient.name = [{ use: 'usual', text: summary.patient.name }]
  }

  const gender = summary.patient.gender.toLowerCase()
  patient.gender = ['male', 'female', 'other'].indexOf(gender) !== -1 ? gender : 'unknown'

  if (summary.patient.birthDate) {
    patient.birthDate = summary.patient.birthDate
  }

  return patient
}

function buildMedication(summary) {
  const medication = {
    resourceType: 'Medication',
    id: 'pn-admixture',
    status: 'active',
    code: { text: summary.formula.label },
    form: {
      text: 'Parenteral nutrition admixture'
    },
    ingredient: summary.ingredients.map(function (ingredient) {
      const entry = {
        itemCodeableConcept: { text: ingredient.label },
        isActive: true
      }

      if (ingredient.localCode) {
        entry.itemCodeableConcept.coding = [{
          system: catalog.SYSTEM.drug,
          code: ingredient.localCode,
          display: ingredient.label
        }]
      }

      if (ingredient.totalVolumeMl) {
        entry.strength = {
          numerator: quantity(ingredient.amount, ingredient.unit, ingredient.ucum),
          denominator: quantity(ingredient.totalVolumeMl, 'mL', 'mL')
        }
      }

      return entry
    })
  }

  if (summary.formula.totalVolumeMl) {
    medication.amount = {
      numerator: quantity(summary.formula.totalVolumeMl, 'mL', 'mL'),
      denominator: { value: 1 }
    }
  }

  return medication
}

function buildMedicationRequest(summary, patientRef, intent) {
  const isOrder = intent === INTENT.ORDER
  const request = {
    resourceType: 'MedicationRequest',
    id: uuid(),
    status: isOrder ? 'active' : 'draft',
    intent: isOrder ? INTENT.ORDER : INTENT.PROPOSAL,
    contained: [buildMedication(summary)],
    category: [{
      coding: [{
        system: SYSTEM.medicationRequestCategory,
        code: 'inpatient',
        display: 'Inpatient'
      }]
    }],
    medicationReference: { reference: '#pn-admixture', display: summary.formula.label },
    subject: { reference: patientRef, display: summary.patient.name || undefined },
    authoredOn: instant(summary.meta.generatedAt)
  }

  if (summary.meta.recordKey) {
    request.identifier = [{
      system: catalog.SYSTEM.recordId,
      value: summary.meta.patientKey + '/' + summary.meta.recordKey
    }]
  }

  if (summary.meta.author) {
    request.requester = { display: summary.meta.author }
  }

  const dosageText = [
    summary.formula.label,
    summary.formula.totalVolumeMl ? '總體積 ' + summary.formula.totalVolumeMl + ' ml' : null,
    summary.formula.rateMlPerHour ? summary.formula.rateMlPerHour + ' ml/hr' : null,
    summary.formula.route
  ].filter(Boolean).join('，')

  const dosage = {
    text: dosageText,
    route: {
      coding: [{ system: SYSTEM.snomed, code: '47625008', display: 'Intravenous route' }],
      text: summary.formula.route
    }
  }

  if (summary.formula.rateMlPerHour) {
    dosage.doseAndRate = [{
      rateQuantity: quantity(summary.formula.rateMlPerHour, 'mL/h', 'mL/h')
    }]
  }

  request.dosageInstruction = [dosage]

  if (summary.formula.totalVolumeMl) {
    request.dispenseRequest = {
      quantity: quantity(summary.formula.totalVolumeMl, 'mL', 'mL'),
      expectedSupplyDuration: quantity(1, 'day', 'd')
    }
  }

  const extensions = []
  if (summary.formula.osmolarityMOsmKg !== null) {
    extensions.push({
      url: catalog.SYSTEM.extension + '/pn-osmolarity',
      valueQuantity: quantity(summary.formula.osmolarityMOsmKg, 'mOsm/kg', 'mosm/kg')
    })
  }
  if (summary.formula.lightProtection) {
    extensions.push({
      url: catalog.SYSTEM.extension + '/pn-light-protection',
      valueBoolean: summary.formula.lightProtection === 'Y'
    })
  }
  if (extensions.length) {
    request.extension = extensions
  }

  const notes = []
  if (summary.record.note) {
    notes.push({ text: summary.record.note })
  }
  if (!isOrder) {
    notes.push({ text: '本內容為 WaterMeter 產生之處方建議（intent=proposal），非正式醫囑。' })
  }
  if (notes.length) {
    request.note = notes
  }

  return request
}

function buildObservations(summary, patientRef) {
  const observations = []
  const effective = summary.record.date || undefined

  const add = function (code, value, categoryCode) {
    if (value === null || value === undefined) {
      return
    }
    const observation = {
      resourceType: 'Observation',
      id: uuid(),
      status: 'final',
      category: [{
        coding: [{ system: SYSTEM.observationCategory, code: categoryCode || 'vital-signs' }]
      }],
      code: code.coding,
      subject: { reference: patientRef },
      valueQuantity: quantity(value, code.unit, code.ucum)
    }
    if (effective) {
      observation.effectiveDateTime = effective
    }
    observations.push(observation)
  }

  const codes = catalog.OBSERVATION_CODES

  add({
    coding: {
      coding: [{ system: SYSTEM.loinc, code: codes.bodyWeight.loinc, display: codes.bodyWeight.display }],
      text: '計算體重'
    },
    unit: 'g',
    ucum: codes.bodyWeight.ucum
  }, summary.record.weightGram, 'vital-signs')

  add({
    coding: {
      coding: [{ system: catalog.SYSTEM.local, code: codes.dailyIntakePerKg.local, display: codes.dailyIntakePerKg.display }],
      text: codes.dailyIntakePerKg.display
    },
    unit: 'mL/kg/day',
    ucum: codes.dailyIntakePerKg.ucum
  }, summary.fluid.dailyIntakePerKg, 'therapy')

  add({
    coding: {
      coding: [{ system: catalog.SYSTEM.local, code: codes.gir.local, display: codes.gir.display }],
      text: 'GIR'
    },
    unit: 'mg/kg/min',
    ucum: codes.gir.ucum
  }, summary.fluid.girMgKgMin, 'therapy')

  add({
    coding: {
      coding: [{ system: catalog.SYSTEM.local, code: codes.sodiumLoad.local, display: codes.sodiumLoad.display }],
      text: codes.sodiumLoad.display
    },
    unit: 'mEq/kg/day',
    ucum: codes.sodiumLoad.ucum
  }, summary.fluid.sodiumPerKg, 'therapy')

  return observations
}

function buildProvenance(summary, targets) {
  return {
    resourceType: 'Provenance',
    id: uuid(),
    target: targets.map(function (reference) { return { reference: reference } }),
    recorded: instant(summary.meta.generatedAt),
    agent: [{
      type: {
        coding: [{
          system: 'http://terminology.hl7.org/CodeSystem/provenance-participant-type',
          code: 'author'
        }]
      },
      who: { display: summary.meta.author || 'unknown' }
    }],
    entity: summary.meta.recordKey ? [{
      role: 'source',
      what: {
        identifier: {
          system: catalog.SYSTEM.recordId,
          value: summary.meta.patientKey + '/' + summary.meta.recordKey
        },
        display: summary.meta.source
      }
    }] : undefined
  }
}

function toBundle(summary, options) {
  const intent = (options && options.intent) || INTENT.PROPOSAL
  const patient = buildPatient(summary)
  const patientFullUrl = 'urn:uuid:' + patient.id
  const medicationRequest = buildMedicationRequest(summary, patientFullUrl, intent)
  const observations = buildObservations(summary, patientFullUrl)

  const entries = [patient, medicationRequest].concat(observations)
  const provenance = buildProvenance(summary, ['urn:uuid:' + medicationRequest.id])
  entries.push(provenance)

  return {
    resourceType: 'Bundle',
    id: uuid(),
    type: 'collection',
    timestamp: instant(summary.meta.generatedAt),
    entry: entries.map(function (resource) {
      return {
        fullUrl: 'urn:uuid:' + resource.id,
        resource: resource
      }
    })
  }
}

function toTransactionBundle(bundle) {
  const transaction = JSON.parse(JSON.stringify(bundle))
  transaction.type = 'transaction'
  transaction.entry = (transaction.entry || []).map(function (entry) {
    const resource = entry.resource
    if (resource.resourceType === 'MedicationRequest') {
      resource.intent = INTENT.ORDER
      resource.status = 'active'
      resource.note = (resource.note || []).filter(function (note) {
        return note.text.indexOf('處方建議') === -1
      })
      if (!resource.note.length) {
        delete resource.note
      }
    }
    entry.request = { method: 'POST', url: resource.resourceType }
    return entry
  })
  return transaction
}

module.exports = {
  FHIR_VERSION,
  INTENT,
  toBundle,
  toTransactionBundle,
  uuid
}
