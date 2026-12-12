'use strict'

// 水表品項的對照報表。
//
// 用法
//   node server/scripts/reportDrugItems.js                 讀資料庫（封存母體）
//   node server/scripts/reportDrugItems.js --top 50        另外印出前 50 名
//   node server/scripts/reportDrugItems.js --from-json <匯出檔>
//                                                          讀 Firebase 匯出的 JSON
//   node server/scripts/reportDrugItems.js --kind scan       只列某一種判定
//   node server/scripts/reportDrugItems.js --kind scan,none  多種用逗號隔開
//   node server/scripts/reportDrugItems.js --unmatched       --kind none 的舊寫法
//
// 產出 var/figures/drug-items.csv（欄位見 CSV_HEADER）。加了 --kind 時檔名會帶上
// 判定（drug-items-scan.csv），不會蓋掉完整的那一份。

const fs = require('fs')
const path = require('path')
const config = require('../config')
const drugs = require('../../shared/drugs')

const CSV_HEADER = [
  '名次', '正規化後', '出現次數', '紀錄數', '途徑',
  '目前判定', '對到的品項', '原始寫法範例', '病房確認（這是什麼藥）'
]

const SAMPLE_LIMIT = 3

const MATCH_LABEL = {
  exact: '完全對到',
  split: '拆＋後對到',
  scan: '掃字對到（近似）',
  none: '對不到',
  placeholder: '沒寫藥'
}

function parseRows (value) {
  if (Array.isArray(value)) {
    return value.filter(row => row && typeof row === 'object')
  }
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!text || text === '[]') {
    return []
  }
  try {
    const parsed = JSON.parse(text)
    return Array.isArray(parsed) ? parsed.filter(row => row && typeof row === 'object') : []
  } catch (error) {
    return []
  }
}

function parseJson (value) {
  if (value === undefined || value === null || value === '') {
    return {}
  }
  if (typeof value === 'object') {
    return value
  }
  try {
    return JSON.parse(value)
  } catch (error) {
    return {}
  }
}

function collect (groups, wm, recordId) {
  const source = wm || {}
  const fields = [
    ['continuousVolume', 'continuous'],
    ['bolusVolume', 'bolus']
  ]
  for (const [field, route] of fields) {
    for (const row of parseRows(source[field])) {
      const raw = String(row.item === undefined || row.item === null ? '' : row.item).trim()
      if (!raw) {
        continue
      }
      const found = drugs.drugsInItem(raw)
      const key = found.normalized || raw.toLowerCase()
      let group = groups.get(key)
      if (!group) {
        group = {
          normalized: key,
          count: 0,
          records: new Set(),
          routes: new Set(),
          samples: [],
          match: found.match,
          keys: found.keys.slice()
        }
        groups.set(key, group)
      }
      group.count += 1
      group.records.add(recordId)
      group.routes.add(route)
      if (group.samples.length < SAMPLE_LIMIT && group.samples.indexOf(raw) === -1) {
        group.samples.push(raw)
      }
    }
  }
}

function loadFromJson (file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'))
  const store = data.watermeter_store || {}
  const groups = new Map()
  let records = 0
  for (const pkey of Object.keys(store)) {
    const tree = (store[pkey] || {}).watermeterData || {}
    for (const dkey of Object.keys(tree)) {
      const record = tree[dkey] || {}
      if (!record.date) {
        continue
      }
      records += 1
      collect(groups, record.wm, dkey)
    }
  }
  return { groups: groups, records: records, source: path.basename(file) }
}

async function loadFromDatabase () {
  const db = require('../db')
  const rows = await db.query(
    'SELECT dkey, wm FROM watermeter_records' +
    " WHERE date_value IS NOT NULL AND date_value <> ''"
  )
  const groups = new Map()
  for (const row of rows) {
    collect(groups, parseJson(row.wm), row.dkey)
  }
  return { groups: groups, records: rows.length, source: '資料庫' }
}

function csvCell (value) {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text
}

function labelFor (key) {
  const found = drugs.DRUGS.find(one => one.key === key)
  return found ? found.label : key
}

async function main () {
  const argv = process.argv.slice(2)
  const jsonAt = argv.indexOf('--from-json')
  const topAt = argv.indexOf('--top')
  const kindAt = argv.indexOf('--kind')
  const top = topAt === -1 ? 30 : Math.max(1, Number(argv[topAt + 1]) || 30)

  const wanted = new Set(
    kindAt === -1
      ? (argv.includes('--unmatched') ? ['none'] : [])
      : String(argv[kindAt + 1] || '').split(',').map(one => one.trim()).filter(Boolean)
  )
  const known = new Set(drugs.MATCH_KINDS.concat(['placeholder']))
  for (const kind of wanted) {
    if (!known.has(kind)) {
      throw new Error('不認得的判定：' + kind + '（可用：' + Array.from(known).join('／') + '）')
    }
  }

  const loaded = jsonAt === -1
    ? loadFromDatabase()
    : Promise.resolve(loadFromJson(argv[jsonAt + 1]))

  return loaded.then(function (result) {
    const all = Array.from(result.groups.values())
      .sort((a, b) => b.count - a.count)
    const rows = wanted.size ? all.filter(group => wanted.has(group.match)) : all

    const total = all.reduce((sum, group) => sum + group.count, 0)
    const byMatch = {}
    for (const group of all) {
      byMatch[group.match] = (byMatch[group.match] || 0) + group.count
    }

    const lines = [CSV_HEADER.join(',')]
    rows.forEach(function (group, index) {
      lines.push([
        index + 1,
        group.normalized,
        group.count,
        group.records.size,
        Array.from(group.routes).sort().join('／'),
        MATCH_LABEL[group.match] || group.match,
        group.keys.map(labelFor).join('／'),
        group.samples.join(' ｜ '),
        ''
      ].map(csvCell).join(','))
    })

    fs.mkdirSync(config.figures.dir, { recursive: true })
    const suffix = wanted.size ? '-' + Array.from(wanted).sort().join('-') : ''
    const target = path.join(config.figures.dir, 'drug-items' + suffix + '.csv')
    fs.writeFileSync(target, '﻿' + lines.join('\n') + '\n', 'utf8')

    console.log('來源：' + result.source + '，' + result.records + ' 筆水表紀錄')
    console.log('品項列 ' + total + '，正規化後 ' + all.length + ' 種寫法')
    for (const kind of drugs.MATCH_KINDS.concat(['placeholder'])) {
      const n = byMatch[kind] || 0
      if (n) {
        console.log(
          '  ' + (MATCH_LABEL[kind] || kind).padEnd(10, '　') +
          String(n).padStart(7) + '  ' + (n / total * 100).toFixed(1) + '%'
        )
      }
    }
    console.log('目錄品項 ' + drugs.DRUGS.length + ' 個')
    console.log('寫出 ' + target + '（' + rows.length + ' 列）')

    console.log('')
    console.log(
      '前 ' + top + ' 名' +
      (wanted.size ? '（只列 ' + Array.from(wanted).join('／') + '）' : '') + '：'
    )
    for (const group of rows.slice(0, top)) {
      console.log(
        String(group.count).padStart(6) + '  ' +
        (MATCH_LABEL[group.match] || group.match).padEnd(8, '　') + '  ' +
        group.normalized +
        (group.keys.length ? '  → ' + group.keys.map(labelFor).join('／') : '')
      )
    }
  })
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch(error => {
      console.error(error.message)
      process.exit(1)
    })
}

module.exports = { collect: collect, loadFromJson: loadFromJson }
