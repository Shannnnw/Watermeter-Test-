const fs = require('fs')
const path = require('path')
const mysql = require('mysql2/promise')
const config = require('../config')
const db = require('../db')
const watermeter = require('../repositories/watermeterRepository')

const args = process.argv.slice(2)
const exportPath = args.find(arg => !arg.startsWith('--')) ||
  path.join(config.rootDir, '250626vghtpepedutil-export.json')
const shouldInitSchema = !args.includes('--skip-schema')
const shouldTruncate = args.includes('--truncate')

async function initSchema() {
  const schemaPath = path.join(config.rootDir, 'database', 'schema.sql')
  const schema = fs.readFileSync(schemaPath, 'utf8')
  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
    charset: 'utf8mb4'
  })

  try {
    await connection.query(schema)
  } finally {
    await connection.end()
  }
}

async function importGroup(group, archived) {
  let count = 0
  if (!group) {
    return count
  }

  for (const [pkey, patient] of Object.entries(group)) {
    await watermeter.upsertPatientTree(pkey, patient || {}, archived)
    count += 1
  }

  return count
}

async function main() {
  if (shouldInitSchema) {
    await initSchema()
  }

  const resolvedPath = path.resolve(exportPath)
  const data = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'))

  if (shouldTruncate) {
    await watermeter.truncateAll()
  }

  const activeCount = await importGroup(data.watermeter, false)
  const archivedCount = await importGroup(data.watermeter_store, true)

  console.log(`Imported ${activeCount} active patients`)
  console.log(`Imported ${archivedCount} archived patients`)
}

main()
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.closePool()
  })
