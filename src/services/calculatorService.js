import { apiRequest } from './apiClient'

export function fetchCalculatorPatient(hisid) {
  return apiRequest('/calculator/patient/' + encodeURIComponent(hisid))
}

export function fetchCalculatorDraft(hisid) {
  return apiRequest('/calculator/drafts/' + encodeURIComponent(hisid))
}

export function saveCalculatorDraft(body) {
  return apiRequest('/calculator/drafts', { method: 'POST', body })
}

export function deleteCalculatorDraft(id) {
  return apiRequest('/calculator/drafts/' + encodeURIComponent(id), { method: 'DELETE' })
}
