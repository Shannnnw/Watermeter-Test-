'use strict'

// 修正 Bolus Infusion 已存成 IV、依品名應為 PO 的列。
//
// 用法
//   node server/scripts/fixBolusRoutes.js                      只列清單，不寫入
//   node server/scripts/fixBolusRoutes.js --bed ICN-5555       只看這個床號
//   node server/scripts/fixBolusRoutes.js --since 2026-12-07   只看這天以後的紀錄
//   node server/scripts/fixBolusRoutes.js --apply [篩選]       寫入，先備份到 var/route-fix/
//   node server/scripts/fixBolusRoutes.js --restore <備份檔>   照備份還原

const fs = require('fs')
const path = require('path')
const db = require('../db')
const { guessBolusRoute } = require('../../shared/drugs')

const BACKUP_DIR = path.join(__dirname, '..', '..', 'var', 'route-fix')
const VALUE_FLAGS = ['--bed', '--pkey', '--since', '--restore']

function parseArgs (argv) {
  const args = { apply: false, bed: '', pkey: '', since: '', restore: '' }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--apply') {
      args.apply = true
    } else if (VALUE_FLAGS.includes(arg)) {
      const value = argv[i + 1]
      if (!value || value.startsWith('--')) {
        throw new Error(arg + ' 後面要接值')
      }
      args[arg.slice(2)] = value
      i++
    } else {
      throw new Error('不認得的參數 ' + arg)
    }
  }
  if (args.since && !/^\d{4}-\d{2}-\d{2}$/.test(args.since)) {
    throw new Error('--since 要寫成 YYYY-MM-DD')
  }
  if (args.restore && (args.apply || args.bed || args.pkey || args.since)) {
    throw new Error('--restore 不能和其他參數一起用')
  }
  return args
}

function parseWm (value) {
  if (value && typeof value === 'object') {
    return value
  }
  try {
    const parsed = JSON.parse(String(value || '{}'))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch (error) {
    return null
  }
}

function bolusRows (wm) {
  const raw = wm && wm.bolusVolume
  if (Array.isArray(raw)) {
    return { rows: raw, asString: false }
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return null
  }
  try {
    const rows = JSON.parse(raw)
    return Array.isArray(rows) ? { rows: rows, asString: true } : null
  } catch (error) {
    return null
  }
}

function findFixes (rows) {
  const fixes = []
  rows.forEach(function (row, index) {
    if (!row || typeof row !== 'object') {
      return
    }
    const stored = String(row.route || '').trim().toUpperCase()
    if (!stored) {
      return
    }
    const guess = guessBolusRoute(row.item)
    const wrong = row.routeAuto ? stored !== guess : stored === 'IV' && guess === 'PO'
    if (wrong) {
      fixes.push({ index: index, item: String(row.item === undefined || row.item === null ? '' : row.item), from: stored, to: guess, auto: Boolean(row.routeAuto) })
    }
  })
  return fixes
}

async function loadCandidates (args) {
  const where = ["CAST(r.wm AS CHAR) LIKE '%route%'"]
  const params = []
  if (args.bed) {
    where.push('p.bedno = ?')
    params.push(args.bed)
  }
  if (args.pkey) {
    where.push('r.pkey = ?')
    params.push(args.pkey)
  }
  if (args.since) {
    where.push('r.date_value >= ?')
    params.push(args.since)
  }
  const records = await db.query(
    'SELECT r.dkey, r.pkey, r.date_value, r.version, r.wm, p.bedno, p.archived' +
    ' FROM watermeter_records r JOIN patients p ON p.pkey = r.pkey' +
    ' WHERE ' + where.join(' AND ') +
    ' ORDER BY p.archived, p.bedno, r.pkey, r.date_value, r.dkey',
    params
  )
  const candidates = []
  for (const record of records) {
    const parsed = bolusRows(parseWm(record.wm))
    const fixes = parsed ? findFixes(parsed.rows) : []
    if (fixes.length) {
      candidates.push(Object.assign({}, record, { fixes: fixes, bolusVolume: parseWm(record.wm).bolusVolume }))
    }
  }
  return candidates
}

function pad (text, width) {
  let length = 0
  for (const char of String(text)) {
    length += char.charCodeAt(0) > 0x2e7f ? 2 : 1
  }
  return String(text) + ' '.repeat(Math.max(1, width - length))
}

function printCandidates (candidates) {
  console.log(pad('床號', 12) + pad('區', 6) + pad('日期', 12) + pad('品項', 42) + pad('存的', 6) + pad('改成', 6) + '來源')
  for (const record of candidates) {
    for (const fix of record.fixes) {
      const item = fix.item.length > 40 ? fix.item.slice(0, 39) + '…' : fix.item
      console.log(
        pad(record.bedno || '-', 12) + pad(Number(record.archived) ? '封存' : '在院', 6) +
        pad(record.date_value || '-', 12) + pad(item, 42) + pad(fix.from, 6) + pad(fix.to, 6) +
        (fix.auto ? '自動帶的' : '存的值（可能是人選的）')
      )
    }
  }
  const rows = candidates.reduce((sum, record) => sum + record.fixes.length, 0)
  const stored = candidates.reduce((sum, record) => sum + record.fixes.filter(fix => !fix.auto).length, 0)
  const patients = new Set(candidates.map(record => record.pkey)).size
  console.log('')
  console.log('共 ' + rows + ' 列（存的值 ' + stored + '、自動帶的 ' + (rows - stored) + '），' + candidates.length + ' 筆紀錄，' + patients + ' 位病人')
}

async function updateRecord (dkey, expectedVersion, change) {
  return db.transaction(async function (connection) {
    const [rows] = await connection.execute(
      'SELECT wm, version FROM watermeter_records WHERE dkey = ? FOR UPDATE', [dkey]
    )
    if (!rows.length || Number(rows[0].version) !== Number(expectedVersion)) {
      return false
    }
    const wm = parseWm(rows[0].wm)
    if (!wm || !change(wm)) {
      return false
    }
    await connection.execute(
      'UPDATE watermeter_records SET wm = ?, version = version + 1 WHERE dkey = ?',
      [JSON.stringify(wm), dkey]
    )
    return true
  })
}

async function applyFixes (candidates) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  const file = path.join(BACKUP_DIR, 'bolus-routes-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json')
  const backup = candidates.map(record => ({ dkey: record.dkey, pkey: record.pkey, version: Number(record.version), bolusVolume: record.bolusVolume }))
  fs.writeFileSync(file, JSON.stringify(backup, null, 2))
  console.log('備份：' + file)

  let written = 0
  const skipped = []
  for (const record of candidates) {
    const done = await updateRecord(record.dkey, record.version, function (wm) {
      const parsed = bolusRows(wm)
      const fixes = parsed ? findFixes(parsed.rows) : []
      if (!fixes.length) {
        return false
      }
      for (const fix of fixes) {
        parsed.rows[fix.index].route = fix.to
        parsed.rows[fix.index].routeAuto = true
      }
      wm.bolusVolume = parsed.asString ? JSON.stringify(parsed.rows) : parsed.rows
      return true
    })
    if (done) {
      written++
    } else {
      skipped.push(record)
    }
  }
  console.log('已寫入 ' + written + ' 筆紀錄')
  if (skipped.length) {
    console.log('略過 ' + skipped.length + ' 筆（剛好有人存過），再跑一次即可：' + skipped.map(record => (record.bedno || '-') + ' ' + record.date_value).join('、'))
  }
}

async function restore (file) {
  const backup = JSON.parse(fs.readFileSync(file, 'utf8'))
  let restored = 0
  const skipped = []
  for (const entry of backup) {
    const done = await updateRecord(entry.dkey, entry.version + 1, function (wm) {
      wm.bolusVolume = entry.bolusVolume
      return true
    })
    if (done) {
      restored++
    } else {
      skipped.push(entry.dkey)
    }
  }
  console.log('已還原 ' + restored + ' 筆紀錄')
  if (skipped.length) {
    console.log('略過 ' + skipped.length + ' 筆（修正後又有人存過，要手動處理）：' + skipped.join('、'))
  }
}

async function main () {
  const args = parseArgs(process.argv.slice(2))
  if (args.restore) {
    await restore(args.restore)
    return
  }
  const candidates = await loadCandidates(args)
  if (!candidates.length) {
    console.log('沒有要修正的列')
    return
  }
  printCandidates(candidates)
  if (args.apply) {
    await applyFixes(candidates)
  } else {
    console.log('只列清單，沒有寫入。確認後用同樣的篩選加 --apply。')
  }
}

main()
  .then(() => db.closePool())
  .then(() => process.exit(0))
  .catch(error => {
    console.error(error.message || error)
    process.exit(1)
  })
