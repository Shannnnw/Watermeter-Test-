const crypto = require('crypto')
const { promisify } = require('util')
const config = require('./config')
const { normalizeAvatarId } = require('../shared/avatar')

const HASH_PREFIX = 'scrypt'
const SCRYPT_KEY_LENGTH = 64

const scrypt = promisify(crypto.scrypt)

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function fromBase64Url(input) {
  const padded = input + '='.repeat((4 - input.length % 4) % 4)
  return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
}

function safeCompare(a, b) {
  const left = Buffer.from(String(a), 'utf8')
  const right = Buffer.from(String(b), 'utf8')

  if (left.length !== right.length) {
    return false
  }

  return crypto.timingSafeEqual(left, right)
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, SCRYPT_KEY_LENGTH)
  return `${HASH_PREFIX}$${salt}$${hash.toString('hex')}`
}

async function verifyPassword(password, storedHash) {
  const [prefix, salt, hash] = String(storedHash || '').split('$')
  if (prefix !== HASH_PREFIX || !salt || !hash) {
    return false
  }

  const candidate = await scrypt(password, salt, SCRYPT_KEY_LENGTH)
  const expected = Buffer.from(hash, 'hex')
  return expected.length === candidate.length && crypto.timingSafeEqual(expected, candidate)
}

function sign(value) {
  return crypto
    .createHmac('sha256', config.auth.tokenSecret)
    .update(value)
    .digest('base64url')
}

function nextDailyExpiry(now) {
  const { hour, minute } = config.auth.tokenExpireAt
  const expiry = new Date(now)
  expiry.setHours(hour, minute, 0, 0)
  if (expiry <= now) {
    expiry.setDate(expiry.getDate() + 1)
  }
  return Math.floor(expiry.getTime() / 1000)
}

function createToken(user, options = {}) {
  const payload = {
    sub: user.id
  }
  const now = Math.floor(Date.now() / 1000)
  if (config.auth.tokenTtlSeconds > 0) {
    payload.exp = now + config.auth.tokenTtlSeconds
  }
  if (options.ttlSeconds > 0) {
    payload.exp = Math.min(payload.exp || Infinity, now + options.ttlSeconds)
  }
  if (options.source) {
    payload.src = options.source
  }
  if (config.auth.tokenExpireAt) {
    payload.exp = Math.min(payload.exp || Infinity, nextDailyExpiry(new Date()))
  }
  const encodedPayload = base64Url(JSON.stringify(payload))
  return `${encodedPayload}.${sign(encodedPayload)}`
}

function verifyToken(token) {
  const [encodedPayload, signature] = String(token || '').split('.')
  if (!encodedPayload || !signature || !safeCompare(sign(encodedPayload), signature)) {
    return null
  }

  let payload
  try {
    payload = JSON.parse(fromBase64Url(encodedPayload).toString('utf8'))
  } catch (error) {
    return null
  }

  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
    return null
  }
  if (config.auth.tokenExpireAt && !payload.exp) {
    return null
  }

  return payload
}

function publicUser(user) {
  if (!user) {
    return null
  }

  return {
    id: user.id,
    email: user.email,
    displayName: user.display_name || user.displayName || '',
    avatar: normalizeAvatarId(user.avatar),
    role: user.role
  }
}

function isReadOnly(user) {
  const emailId = String(user.email || '').split('@')[0]
  return user.role === 'read_only' || emailId === 'phar.vghtpe'
}

function isAdmin(user) {
  return Boolean(user && user.role === 'admin') && !isReadOnly(user)
}

module.exports = {
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  publicUser,
  isReadOnly,
  isAdmin
}
