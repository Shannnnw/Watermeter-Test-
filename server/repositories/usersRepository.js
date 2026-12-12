const db = require('../db')
const { hashPassword } = require('../auth')
const { UPLOAD_AVATAR_ID } = require('../../shared/avatar')

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

async function findByEmail(email) {
  const rows = await db.query(
    'SELECT * FROM users WHERE email = ? AND active = 1 LIMIT 1',
    [normalizeEmail(email)]
  )
  return rows[0] || null
}

async function findById(id) {
  const rows = await db.query(
    'SELECT * FROM users WHERE id = ? AND active = 1 LIMIT 1',
    [id]
  )
  return rows[0] || null
}

async function createOrUpdateUser({ email, password, role = 'read_write', displayName = '' }) {
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail || !password) {
    const error = new Error('Email and password are required')
    error.status = 400
    throw error
  }

  const passwordHash = await hashPassword(password)
  await db.query(
    `INSERT INTO users (email, password_hash, role, display_name, active)
     VALUES (?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
       password_hash = VALUES(password_hash),
       role = VALUES(role),
       display_name = VALUES(display_name),
       active = 1`,
    [normalizedEmail, passwordHash, role, displayName]
  )

  return findByEmail(normalizedEmail)
}

async function updateAvatar(id, avatar) {
  await db.query(
    'UPDATE users SET avatar = ? WHERE id = ? AND active = 1',
    [String(avatar || ''), id]
  )
  return findById(id)
}

async function findAvatarImage(userId) {
  const rows = await db.query(
    'SELECT mime_type, bytes, byte_size, updated_at FROM user_avatars WHERE user_id = ? LIMIT 1',
    [userId]
  )
  return rows[0] || null
}

async function saveAvatarImage(userId, mimeType, buffer) {
  await db.transaction(async connection => {
    await connection.execute(
      `INSERT INTO user_avatars (user_id, mime_type, bytes, byte_size)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         mime_type = VALUES(mime_type),
         bytes = VALUES(bytes),
         byte_size = VALUES(byte_size)`,
      [userId, mimeType, buffer, buffer.length]
    )
    await connection.execute(
      'UPDATE users SET avatar = ? WHERE id = ? AND active = 1',
      [UPLOAD_AVATAR_ID, userId]
    )
  })
  return findById(userId)
}

async function deleteAvatarImage(userId) {
  await db.transaction(async connection => {
    await connection.execute('DELETE FROM user_avatars WHERE user_id = ?', [userId])
    await connection.execute(
      'UPDATE users SET avatar = \'\' WHERE id = ? AND avatar = ?',
      [userId, UPLOAD_AVATAR_ID]
    )
  })
  return findById(userId)
}

module.exports = {
  normalizeEmail,
  findByEmail,
  findById,
  createOrUpdateUser,
  updateAvatar,
  findAvatarImage,
  saveAvatarImage,
  deleteAvatarImage
}
