const DEFAULT_AVATAR_ID = 'bear-doctor'

const UPLOAD_AVATAR_ID = 'upload'
const UPLOAD_PRESET = { id: UPLOAD_AVATAR_ID, kind: 'upload', label: '自己的圖片', color: '#6b6b6b' }

const AVATAR_IMAGE = {
  size: 256,
  maxBytes: 256 * 1024,
  maxSourceBytes: 12 * 1024 * 1024,
  mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  outputMime: 'image/jpeg',
  outputQuality: 0.85
}

const AVATAR_PRESETS = [
  { id: 'bear-doctor', kind: 'image', label: '小熊醫師', color: '#a07a52' },
  { id: 'steel', kind: 'color', label: '鋼藍', color: '#5f7686' }
]

function accountName(email) {
  return String(email || '').split('@')[0]
}

function normalizeAvatarId(value) {
  const id = String(value || '').trim()
  if (id === UPLOAD_AVATAR_ID) {
    return id
  }
  return AVATAR_PRESETS.some(preset => preset.id === id) ? id : ''
}

function resolveAvatarId(avatar) {
  return normalizeAvatarId(avatar) || DEFAULT_AVATAR_ID
}

function avatarPreset(id) {
  const wanted = resolveAvatarId(id)
  if (wanted === UPLOAD_AVATAR_ID) {
    return UPLOAD_PRESET
  }
  return AVATAR_PRESETS.find(preset => preset.id === wanted) || AVATAR_PRESETS[0]
}

function avatarColor(id) {
  return avatarPreset(id).color
}

function avatarInitial(seed) {
  const key = String(seed || '').trim()
  return key ? key.charAt(0).toUpperCase() : '?'
}

function sniffImageMime(bytes) {
  const data = bytes || []
  const at = index => data[index]

  if (data.length > 3 && at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff) {
    return 'image/jpeg'
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (data.length > png.length && png.every((byte, index) => at(index) === byte)) {
    return 'image/png'
  }
  if (data.length > 12 &&
    at(0) === 0x52 && at(1) === 0x49 && at(2) === 0x46 && at(3) === 0x46 &&
    at(8) === 0x57 && at(9) === 0x45 && at(10) === 0x42 && at(11) === 0x50) {
    return 'image/webp'
  }
  return ''
}

function parseImageDataUrl(value) {
  const match = /^data:([a-z/+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(value || '').trim())
  if (!match || AVATAR_IMAGE.mimeTypes.indexOf(match[1]) === -1) {
    return null
  }
  return { mimeType: match[1], base64: match[2] }
}

module.exports = {
  DEFAULT_AVATAR_ID,
  UPLOAD_AVATAR_ID,
  AVATAR_IMAGE,
  AVATAR_PRESETS,
  sniffImageMime,
  parseImageDataUrl,
  accountName,
  normalizeAvatarId,
  resolveAvatarId,
  avatarPreset,
  avatarColor,
  avatarInitial
}
