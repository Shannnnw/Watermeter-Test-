import { apiRequest } from './apiClient'

export function fetchSearchSteps(filters) {
  return apiRequest('/search/steps', { method: 'POST', body: { filters } })
}

export function fetchSearchRecords(query) {
  return apiRequest('/search/records', { method: 'POST', body: query })
}

export function fetchSearchExport(query) {
  return apiRequest('/search/export', { method: 'POST', body: query })
}
