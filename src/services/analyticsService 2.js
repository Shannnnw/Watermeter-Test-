import { apiRequest } from './apiClient'

export function fetchAnalyticsFields() {
  return apiRequest('/analytics/fields')
}

export function fetchLiveFigures() {
  return apiRequest('/analytics/figures')
}

export function runAggregate(query) {
  return apiRequest('/analytics/aggregate', { method: 'POST', body: query })
}
