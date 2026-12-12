const users = require('../repositories/usersRepository')
const db = require('../db')

async function main() {
  const [email, password, role = 'read_write', displayName = ''] = process.argv.slice(2)
  if (!email || !password) {
    console.error('Usage: node server/scripts/createUser.js <email> <password> [admin|read_write|read_only] [displayName]')
    process.exitCode = 1
    return
  }

  const user = await users.createOrUpdateUser({ email, password, role, displayName })
  console.log(`User ready: ${user.email} (${user.role})`)
}

main()
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.closePool()
  })
