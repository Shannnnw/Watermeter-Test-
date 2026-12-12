'use strict'

// 即時查詢的圖 vs analysis/figures.R 產的 figures.json，逐格比對。
//
// 用法（兩邊要吃同一份資料）：
//   node server/scripts/exportFigureData.js
//   Rscript analysis/figures.R
//   node server/scripts/compareFigures.js
//
// 離開碼 0 代表逐格相同，1 代表有差異。

const fs = require('fs')
const path = require('path')
const analytics = require('../analytics')
const config = require('../config')
const db = require('../db')

const diffs = []

function compare (label, expected, actual) {
  if (Array.isArray(expected) && Array.isArray(actual)) {
    if (expected.length !== actual.length) {
      diffs.push(label + ': 長度 R=' + expected.length + ' live=' + actual.length)
      return
    }
    expected.forEach((value, index) => compare(label + '[' + index + ']', value, actual[index]))
    return
  }

  if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
    const keys = new Set(Object.keys(expected).concat(Object.keys(actual)))
    for (const key of keys) {
      compare(label + '.' + key, expected[key], actual[key])
    }
    return
  }

  if (typeof expected === 'number' && typeof actual === 'number') {
    if (Math.abs(expected - actual) > 1e-9) {
      diffs.push(label + ': R=' + expected + ' live=' + actual)
    }
    return
  }

  if (expected !== actual) {
    diffs.push(label + ': R=' + JSON.stringify(expected) + ' live=' + JSON.stringify(actual))
  }
}

async function main () {
  const manifestPath = path.join(config.figures.dir, 'figures.json')
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      '找不到 ' + manifestPath + '\n' +
      '請先跑：node server/scripts/exportFigureData.js && Rscript analysis/figures.R'
    )
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const byId = new Map((manifest.figures || []).map(figure => [figure.id, figure]))
  const live = await analytics.liveFigures()

  console.log('R 產的圖  :', (manifest.figures || []).map(one => one.id).join(', '))
  console.log('即時的圖  :', live.map(one => one.id).join(', '))
  console.log('')

  for (const mine of live) {
    const theirs = byId.get(mine.id)
    if (!theirs) {
      console.log('[略過]', mine.id, '不在 R 的產物裡')
      continue
    }

    const before = diffs.length
    compare(mine.id + '.title', theirs.title, mine.title)
    if (theirs.filters) {
      compare(mine.id + '.filters', theirs.filters, mine.filters)
    }
    if (theirs.reference) {
      compare(mine.id + '.reference', theirs.reference, mine.reference)
    }

    const theirVariants = theirs.variants || []
    const myVariants = mine.variants || []
    compare(mine.id + '.variantKeys',
      theirVariants.map(one => one.key), myVariants.map(one => one.key))

    const shared = Math.min(theirVariants.length, myVariants.length)
    for (let i = 0; i < shared; i += 1) {
      const tag = mine.id + '.' + theirVariants[i].key
      compare(tag + '.label', theirVariants[i].label, myVariants[i].label)
      compare(tag + '.caption', theirVariants[i].caption, myVariants[i].caption)
      compare(tag + '.chart', theirVariants[i].chart, myVariants[i].chart)
      if (theirVariants[i].filters) {
        compare(tag + '.filters', theirVariants[i].filters, myVariants[i].filters)
      }
    }

    const added = diffs.length - before
    console.log(added ? '[失敗] ' + mine.id + '：' + added + ' 項不同'
      : '[通過] ' + mine.id + '：逐格相同')
  }

  if (diffs.length) {
    console.error('')
    console.error('前 25 項差異：')
    diffs.slice(0, 25).forEach(one => console.error('  ', one))
    if (diffs.length > 25) {
      console.error('  另有', diffs.length - 25, '項未列出')
    }
    return 1
  }

  console.log('')
  console.log('[通過] R 與即時查詢逐格相同')
  return 0
}

main()
  .then(async code => {
    await db.closePool()
    process.exit(code)
  })
  .catch(async error => {
    console.error(error.message)
    await db.closePool()
    process.exit(1)
  })
