'use strict'

const crypto = require('crypto')
const config = require('./config')
const rosterSource = require('./rosterSource')
const watermeter = require('./repositories/watermeterRepository')

function nowText(date = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds())
}

function failure(status, message, detail) {
  const error = new Error(message)
  error.status = status
  if (detail) {
    error.detail = detail
  }
  return error
}

function fingerprint(rosterEntries, activePatients) {
  const rosterPart = rosterEntries
    .map(entry => [entry.hisid, entry.bedno])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  const activePart = activePatients
    .map(patient => [patient.pkey, patient.hisid, patient.bedno])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  return crypto.createHash('sha256')
    .update(JSON.stringify({ roster: rosterPart, active: activePart }))
    .digest('hex')
    .slice(0, 32)
}

async function loadActivePatients() {
  return watermeter.listPatients({ archived: false, limit: 200, offset: 0 })
}

function dedupeRoster(entries) {
  const seen = new Map()
  const duplicates = []
  const withoutHisid = []

  for (const entry of entries) {
    const hisid = String(entry.hisid || '').trim()
    if (!hisid) {
      withoutHisid.push(entry)
      continue
    }
    if (seen.has(hisid)) {
      duplicates.push(hisid)
      continue
    }
    seen.set(hisid, Object.assign({}, entry, { hisid }))
  }

  return { byHisid: seen, duplicates, withoutHisid }
}

async function buildDiff() {
  const fetched = await rosterSource.fetchRoster()
  const page = await loadActivePatients()
  const activePatients = page.patients

  const { byHisid, duplicates, withoutHisid } = dedupeRoster(fetched.entries)

  const warnings = []
  const blockers = []

  if (page.total > activePatients.length) {
    warnings.push('在院病人超過單次載入上限（' + page.total + ' 位），比對可能不完整')
  }

  if (!fetched.entries.length) {
    blockers.push('名單來源回傳空清單。套用會把所有在院病人封存，因此擋下——請先確認來源是否正常。')
  } else if (!byHisid.size) {
    blockers.push('名單中沒有任何可辨識的病歷號（共 ' + fetched.entries.length +
      ' 筆）。請確認來源的欄位名稱，見 server/rosterSource.js 的 FIELD_ALIASES。')
  }

  if (duplicates.length) {
    warnings.push('名單中有重複病歷號，已只取第一筆：' + duplicates.join('、'))
  }
  if (withoutHisid.length) {
    warnings.push('名單中有 ' + withoutHisid.length + ' 筆沒有病歷號，無法比對，已略過')
  }

  const toAdd = []
  const toRestore = []
  const toUpdate = []
  const toArchive = []
  const unmatchable = []

  const activeByHisid = new Map()
  for (const patient of activePatients) {
    const hisid = String(patient.hisid || '').trim()
    if (!hisid) {
      unmatchable.push({
        pkey: patient.pkey,
        name: patient.name,
        bedno: patient.bedno,
        number: patient.number,
        reason: '沒有病歷號，無法與名單比對（不會自動封存）'
      })
      continue
    }
    activeByHisid.set(hisid, patient)
  }

  const notInWard = []
  for (const hisid of byHisid.keys()) {
    if (!activeByHisid.has(hisid)) {
      notInWard.push(hisid)
    }
  }
  const archivedByHisid = await watermeter.findArchivedByHisids(notInWard)

  for (const [hisid, entry] of byHisid) {
    const existing = activeByHisid.get(hisid)
    if (!existing) {
      const candidates = archivedByHisid.get(hisid) || []
      if (candidates.length) {
        toRestore.push({ hisid: hisid, entry: entry, candidates: candidates })
      } else {
        toAdd.push(entry)
      }
      continue
    }
    const nextBed = String(entry.bedno || '').trim()
    if (nextBed && nextBed !== String(existing.bedno || '').trim()) {
      toUpdate.push({
        pkey: existing.pkey,
        hisid: hisid,
        name: existing.name,
        from: { bedno: existing.bedno },
        to: { bedno: nextBed }
      })
    }
  }

  for (const [hisid, patient] of (blockers.length ? [] : activeByHisid)) {
    if (!byHisid.has(hisid)) {
      toArchive.push({
        pkey: patient.pkey,
        hisid: hisid,
        name: patient.name,
        bedno: patient.bedno,
        number: patient.number
      })
    }
  }

  const ratio = activeByHisid.size ? toArchive.length / activeByHisid.size : 0
  const requiresConfirmation = !blockers.length &&
    toArchive.length > 0 &&
    ratio > config.roster.maxArchiveRatio

  if (toRestore.length) {
    warnings.push('有 ' + toRestore.length + ' 位在名單上、但同病歷號的資料在封存區。' +
      '請逐筆選擇要取回舊資料還是另開新的——直接開新的會讓同一個病歷號散成多筆。')
  }

  if (requiresConfirmation) {
    warnings.push('本次要封存 ' + toArchive.length + ' 位（佔可比對在院病人的 ' +
      Math.round(ratio * 100) + '%），超過 ' +
      Math.round(config.roster.maxArchiveRatio * 100) + '% 的門檻，需要再確認一次')
  }

  return {
    source: fetched.source,
    fetchedAt: fetched.fetchedAt,
    fingerprint: fingerprint(Array.from(byHisid.values()), activePatients),
    summary: {
      rosterCount: fetched.entries.length,
      rosterMatchable: byHisid.size,
      activeCount: activePatients.length,
      activeMatchable: activeByHisid.size,
      add: toAdd.length,
      restore: toRestore.length,
      update: toUpdate.length,
      archive: toArchive.length,
      unmatchable: unmatchable.length
    },
    toAdd: toAdd,
    toRestore: toRestore,
    toUpdate: toUpdate,
    toArchive: toArchive,
    unmatchable: unmatchable,
    warnings: warnings,
    blockers: blockers,
    requiresConfirmation: requiresConfirmation
  }
}

async function applyDiff(selection = {}, context = {}) {
  const diff = await buildDiff()

  if (diff.blockers.length) {
    throw failure(409, '名單比對未通過安全檢查', diff.blockers)
  }

  if (!selection.fingerprint) {
    throw failure(400, '缺少比對識別碼，請重新比對')
  }
  if (selection.fingerprint !== diff.fingerprint) {
    throw failure(409, '名單或在院資料已變動，請重新比對後再套用')
  }

  const addSet = new Set((selection.add || []).map(value => String(value).trim()))
  const restoreSet = new Set(selection.restore || [])
  const updateSet = new Set(selection.update || [])
  const archiveSet = new Set(selection.archive || [])

  for (const item of diff.toRestore) {
    const picked = item.candidates.filter(candidate => restoreSet.has(candidate.pkey))
    if (picked.length && addSet.has(item.hisid)) {
      throw failure(400, '病歷號 ' + item.hisid + ' 同時被選為「取回」與「開新的」，請只選一種')
    }
    if (picked.length > 1) {
      throw failure(400, '病歷號 ' + item.hisid + ' 選了 ' + picked.length +
        ' 筆封存資料要取回，只能取回其中一筆')
    }
  }

  const selectedArchiveCount = diff.toArchive
    .filter(item => archiveSet.has(item.pkey)).length
  const matchable = diff.summary.activeMatchable
  const archiveRatio = matchable ? selectedArchiveCount / matchable : 0

  if (selectedArchiveCount > 0 &&
    archiveRatio > config.roster.maxArchiveRatio &&
    !context.confirmBulkArchive) {
    throw failure(409,
      '本次要封存 ' + selectedArchiveCount + ' 位（佔可比對在院病人的 ' +
      Math.round(archiveRatio * 100) + '%），超過安全門檻，需要明確確認',
      diff.warnings)
  }

  const timestamp = nowText()
  const updateBy = (context.user && (context.user.display_name || context.user.email)) || 'roster-sync'

  const applied = { added: [], restored: [], updated: [], archived: [], failed: [] }

  for (const item of diff.toRestore) {
    const candidate = item.candidates.find(one => restoreSet.has(one.pkey))
    if (!candidate) {
      continue
    }
    try {
      const restored = await watermeter.unarchivePatient(candidate.pkey, { updateBy: updateBy })
      if (!restored) {
        applied.failed.push({ action: 'restore', pkey: candidate.pkey, error: '該筆已不是封存狀態' })
        continue
      }
      const bedno = String(item.entry.bedno || '').trim()
      await watermeter.updatePatient(candidate.pkey, Object.assign(
        { lastUpdate: timestamp, updateBy: updateBy },
        bedno ? { bedno: bedno } : {}
      ))
      applied.restored.push({
        pkey: candidate.pkey,
        hisid: item.hisid,
        name: candidate.name,
        bedno: bedno || candidate.bedno,
        number: candidate.number
      })
    } catch (error) {
      applied.failed.push({ action: 'restore', pkey: candidate.pkey, error: error.message })
    }
  }

  const creatable = diff.toAdd.concat(diff.toRestore.map(item => item.entry))
  for (const entry of creatable) {
    if (!addSet.has(entry.hisid)) {
      continue
    }
    try {
      const pkey = await watermeter.createPatient({
        hisid: entry.hisid,
        name: entry.name || '新病人',
        bedno: entry.bedno || '',
        gender: entry.gender || '',
        ga_week: entry.ga_week || '',
        ga_day: entry.ga_day || '',
        birthdate: entry.birthdate || '',
        active: true,
        lastUpdate: timestamp,
        updateBy: updateBy
      })
      applied.added.push({ pkey: pkey, hisid: entry.hisid, name: entry.name, bedno: entry.bedno })
    } catch (error) {
      applied.failed.push({ action: 'add', hisid: entry.hisid, error: error.message })
    }
  }

  for (const item of diff.toUpdate) {
    if (!updateSet.has(item.pkey)) {
      continue
    }
    try {
      await watermeter.updatePatient(item.pkey, {
        bedno: item.to.bedno,
        lastUpdate: timestamp,
        updateBy: updateBy
      })
      applied.updated.push(item)
    } catch (error) {
      applied.failed.push({ action: 'update', pkey: item.pkey, error: error.message })
    }
  }

  for (const item of diff.toArchive) {
    if (!archiveSet.has(item.pkey)) {
      continue
    }
    try {
      const changed = await watermeter.archiveByKey(item.pkey, {
        deleteDate: timestamp,
        updateBy: updateBy
      })
      if (changed) {
        applied.archived.push(item)
      }
    } catch (error) {
      applied.failed.push({ action: 'archive', pkey: item.pkey, error: error.message })
    }
  }

  return {
    appliedAt: timestamp,
    source: diff.source,
    summary: {
      added: applied.added.length,
      restored: applied.restored.length,
      updated: applied.updated.length,
      archived: applied.archived.length,
      failed: applied.failed.length
    },
    applied: applied
  }
}

module.exports = {
  buildDiff,
  applyDiff,
  nowText,
  fingerprint
}
