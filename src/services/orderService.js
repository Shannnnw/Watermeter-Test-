import orders from '@shared/order'
import { apiRequest } from './apiClient'

function toBuilderInput(context) {
  return {
    patient: context.patient || {},
    record: Object.assign({}, context.record, {
      pn: context.pn,
      wm: Object.assign({}, context.wm, {
        continuousVolume: JSON.stringify(context.continuous || []),
        bolusVolume: JSON.stringify(context.bolus || [])
      })
    }),
    patientKey: context.patientKey,
    recordKey: context.recordKey,
    author: context.author,
    extraWarnings: context.extraWarnings,
    generatedAt: new Date()
  }
}

export function buildProposal(context) {
  return orders.buildOrderProposal(toBuilderInput(context))
}

export function summarizeProposal(context) {
  return orders.normalizeProposal(toBuilderInput(context))
}

export async function copyToClipboard(content) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(content)
      return true
    } catch (error) {
      // fall through to the textarea fallback below
    }
  }

  const textarea = document.createElement('textarea')
  textarea.value = content
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '-1000px'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)

  try {
    textarea.select()
    textarea.setSelectionRange(0, content.length)
    return document.execCommand('copy')
  } catch (error) {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}

export function fetchChannel() {
  return apiRequest('/order-channel').catch(() => ({
    mode: 'manual',
    writeBackEnabled: false,
    description: '建議與複製'
  }))
}

export function dispatchProposal(pkey, dkey) {
  return apiRequest(
    '/watermeter/' + encodeURIComponent(pkey) +
    '/watermeterData/' + encodeURIComponent(dkey) +
    '/order-proposal/dispatch',
    { method: 'POST', body: {} }
  )
}
