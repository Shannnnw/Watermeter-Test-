const users = require('../repositories/usersRepository')
const db = require('../db')

async function main() {
  const email = process.env.DEFAULT_ADMIN_EMAIL || 'vghtpenb'
  const password = process.env.DEFAULT_ADMIN_PASSWORD || '111111'
  const role = process.env.DEFAULT_ADMIN_ROLE || 'admin'
  const displayName = process.env.DEFAULT_ADMIN_DISPLAY_NAME || 'vghtpenb'

  const user = await users.createOrUpdateUser({
    email,
    password,
    role,
    displayName
  })

  console.log(`Default user ready: ${user.email} (${user.role})`)
}

main()
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.closePool()
  })
