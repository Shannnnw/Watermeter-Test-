'use strict'

// 從資料庫產生 shared/nutritionData.json。
//
// 用法：node server/scripts/exportNutritionData.js
//      改完資料庫的成分之後跑一次，然後 commit 產出的 JSON。

const fs = require('fs')
const path = require('path')
const db = require('../db')
const config = require('../config')

const OUTPUT = path.join(config.rootDir, 'shared', 'nutritionData.json')

function today () {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
}

async function main () {
  const nutrients = await db.query(
    'SELECT nutrient_key, name_en, name_zh, unit, category, display_order' +
    ' FROM nutrients ORDER BY display_order, nutrient_key'
  )
  const products = await db.query(
    'SELECT product_key, label, product_type, in_use, verified, source_note, source_url' +
    ' FROM formula_products ORDER BY product_key'
  )
  const values = await db.query(
    'SELECT product_key, nutrient_key, basis, value, value_min, value_max, qualifier' +
    ' FROM formula_nutrients'
  )

  const byProduct = new Map()
  for (const row of values) {
    if (!byProduct.has(row.product_key)) {
      byProduct.set(row.product_key, {})
    }
    const bases = byProduct.get(row.product_key)
    if (!bases[row.basis]) {
      bases[row.basis] = {}
    }
    const entry = {
      value: Number(row.value),
      qualifier: row.qualifier
    }
    if (row.value_min !== null && row.value_min !== undefined) {
      entry.min = Number(row.value_min)
      entry.max = Number(row.value_max)
    }
    bases[row.basis][row.nutrient_key] = entry
  }

  const payload = {
    _comment: '由 server/scripts/exportNutritionData.js 從資料庫產生，不要手改。' +
      '資料庫是主檔，見 database/migrations/003-formula-composition.sql',
    generatedAt: today(),
    nutrients: nutrients.map(row => ({
      key: row.nutrient_key,
      nameEn: row.name_en,
      nameZh: row.name_zh,
      unit: row.unit,
      category: row.category,
      order: Number(row.display_order)
    })),
    products: products.map(row => ({
      key: row.product_key,
      label: row.label,
      type: row.product_type,
      inUse: Boolean(row.in_use),
      verified: Boolean(row.verified),
      sourceNote: row.source_note || '',
      sourceUrl: row.source_url || '',
      values: byProduct.get(row.product_key) || {}
    }))
  }

  fs.writeFileSync(OUTPUT, JSON.stringify(payload, null, 1) + '\n', 'utf8')
  console.log('wrote', OUTPUT)
  console.log(payload.products.length, 'products,', payload.nutrients.length, 'nutrients,', values.length, 'values')
  console.log('記得 commit 產出的 JSON，並重新 build 才會進到畫面。')
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
