'use strict'

const config = require('./config')
const orders = require('../shared/order')

const CHANNEL = {
  MANUAL: 'manual',
  FHIR_REST: 'fhir-rest'
}

function currentChannel() {
  const mode = String(config.orderChannel.mode || CHANNEL.MANUAL).toLowerCase()
  return mode === CHANNEL.FHIR_REST ? CHANNEL.FHIR_REST : CHANNEL.MANUAL
}

function describe() {
  const mode = currentChannel()
  return {
    mode: mode,
    writeBackEnabled: mode === CHANNEL.FHIR_REST && config.orderChannel.writeBackEnabled,
    endpointConfigured: Boolean(config.orderChannel.fhirBaseUrl),
    fhirVersion: orders.FHIR_VERSION,
    intent: orders.INTENT.PROPOSAL,
    description: mode === CHANNEL.MANUAL
      ? '建議與複製：系統不對外送出，由醫師複製後貼入 HIS'
      : '回寫模式：建議會被轉為正式醫囑送至醫院 FHIR endpoint'
  }
}

function refuse(status, message, detail) {
  const error = new Error(message)
  error.status = status
  if (detail) {
    error.detail = detail
  }
  return error
}

async function manualDispatch(proposal) {
  return {
    delivered: false,
    mode: CHANNEL.MANUAL,
    requiresManualEntry: true,
    message: '目前為建議模式，請複製內容後於 HIS 開立醫囑',
    payload: {
      text: proposal.text,
      compact: proposal.compact
    }
  }
}

async function fhirRestDispatch(proposal, context) {
  if (!config.orderChannel.writeBackEnabled) {
    throw refuse(501, '回寫通道尚未啟用（ORDER_WRITEBACK_ENABLED=false）')
  }

  const baseUrl = String(config.orderChannel.fhirBaseUrl || '').replace(/\/$/, '')
  if (!baseUrl) {
    throw refuse(501, '未設定醫院 FHIR endpoint（HOSPITAL_FHIR_BASE_URL）')
  }

  if (proposal.blockers.length) {
    throw refuse(409, '回寫前置條件未滿足', proposal.blockers)
  }

  const transaction = orders.toTransactionBundle(proposal.bundle)
  const headers = {
    'Content-Type': 'application/fhir+json',
    Accept: 'application/fhir+json'
  }
  if (config.orderChannel.authorization) {
    headers.Authorization = config.orderChannel.authorization
  }

  const response = await fetch(baseUrl, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(transaction)
  })

  const body = await response.text()
  if (!response.ok) {
    throw refuse(502, '醫院端拒絕此醫囑（HTTP ' + response.status + '）', body.slice(0, 2000))
  }

  return {
    delivered: true,
    mode: CHANNEL.FHIR_REST,
    requiresManualEntry: false,
    intent: orders.INTENT.ORDER,
    submittedBy: context && context.user ? context.user.email : undefined,
    response: body.slice(0, 4000)
  }
}

async function dispatch(proposal, context) {
  if (currentChannel() === CHANNEL.FHIR_REST) {
    return fhirRestDispatch(proposal, context)
  }
  return manualDispatch(proposal, context)
}

module.exports = {
  CHANNEL,
  describe,
  dispatch,
  currentChannel
}
