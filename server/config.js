const fs = require('fs')
const path = require('path')

const rootDir = path.resolve(__dirname, '..')

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }

    const index = trimmed.indexOf('=')
    if (index === -1) {
      continue
    }

    const key = trimmed.slice(0, index).trim()
    let value = trimmed.slice(index + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }

    if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
      process.env[key] = value
    }
  }
}

loadEnvFile(path.join(rootDir, '.env'))
loadEnvFile(path.join(rootDir, '.env.local'))

function intFromEnv(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) ? value : fallback
}

function timeOfDayFromEnv(name) {
  const match = String(process.env[name] || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
    return null
  }
  return { hour: Number(match[1]), minute: Number(match[2]) }
}

function trustProxyFromEnv(name) {
  const value = process.env[name]
  if (value === undefined || value === '') {
    return false
  }

  const normalized = String(value).trim().toLowerCase()
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false
  }

  const hops = Number(normalized)
  if (Number.isInteger(hops) && hops > 0) {
    return hops
  }

  return String(value).trim()
}

function floatFromEnv(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) ? value : fallback
}

function boolFromEnv(name, fallback) {
  const value = process.env[name]
  if (value === undefined) {
    return fallback
  }
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase())
}

module.exports = {
  rootDir,
  port: intFromEnv('PORT', 3000),
  bindHost: process.env.BIND_HOST || '0.0.0.0',
  trustProxy: trustProxyFromEnv('TRUST_PROXY'),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  publicDir: path.resolve(rootDir, process.env.PUBLIC_DIR || 'dist'),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: intFromEnv('DB_PORT', 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'watermeter',
    connectionLimit: intFromEnv('DB_CONNECTION_LIMIT', 10)
  },
  auth: {
    tokenSecret: process.env.AUTH_TOKEN_SECRET || 'change-this-token-secret-before-deploy',
    tokenTtlSeconds: intFromEnv('AUTH_TOKEN_TTL_SECONDS', 0),
    tokenExpireAt: timeOfDayFromEnv('AUTH_TOKEN_EXPIRE_AT'),
    allowSignup: boolFromEnv('AUTH_ALLOW_SIGNUP', false)
  },
  picuHandoff: {
    enabled: boolFromEnv('PICU_HANDOFF_ENABLED', false),
    tokenTtlSeconds: intFromEnv('PICU_HANDOFF_TTL_SECONDS', 1800)
  },
  roster: {
    source: process.env.ROSTER_SOURCE || 'disabled',
    filePath: process.env.ROSTER_FILE || '',
    fhirBaseUrl: process.env.ROSTER_FHIR_BASE_URL || '',
    authorization: process.env.ROSTER_FHIR_AUTHORIZATION || '',
    location: process.env.ROSTER_LOCATION || '',
    maxArchiveRatio: floatFromEnv('ROSTER_MAX_ARCHIVE_RATIO', 0.34)
  },
  deidentify: {
    salt: process.env.WM_DEID_SALT || '',
    bufferDays: intFromEnv('WM_DEID_BUFFER_DAYS', 7)
  },
  orderChannel: {
    mode: process.env.ORDER_CHANNEL || 'manual',
    writeBackEnabled: boolFromEnv('ORDER_WRITEBACK_ENABLED', false),
    fhirBaseUrl: process.env.HOSPITAL_FHIR_BASE_URL || '',
    authorization: process.env.HOSPITAL_FHIR_AUTHORIZATION || ''
  },
  figures: {
    dir: path.resolve(rootDir, process.env.WM_FIGURES_DIR || 'var/figures'),
    rebuildUnit: process.env.WM_FIGURES_UNIT || 'watermeter-figures.service'
  }
}
