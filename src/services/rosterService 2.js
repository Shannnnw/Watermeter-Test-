import { apiRequest } from './apiClient'

export function getRosterSource() {
  return apiRequest('/roster/source')
}

export function previewRoster() {
  return apiRequest('/roster/preview', { method: 'POST', body: {} })
}

export function applyRoster(selection, confirmBulkArchive = false) {
  return apiRequest('/roster/apply', {
    method: 'POST',
    body: Object.assign({ confirmBulkArchive }, selection)
  })
}
