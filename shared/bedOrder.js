'use strict'

const GROUP = {
  NI: 0,
  PI: 1,
  OTHER: 2
}

function bedGroup(bedno) {
  const text = String(bedno || '').trim()
  if (!text) {
    return GROUP.OTHER
  }
  if (/^ni/i.test(text)) {
    return GROUP.NI
  }
  if (/^pi/i.test(text)) {
    return GROUP.PI
  }
  return GROUP.OTHER
}

function bedNumber(bedno) {
  const match = String(bedno || '').match(/\d+/)
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER
}

function compareBed(a, b) {
  const groupDiff = bedGroup(a) - bedGroup(b)
  if (groupDiff !== 0) {
    return groupDiff
  }

  const numberDiff = bedNumber(a) - bedNumber(b)
  if (numberDiff !== 0) {
    return numberDiff
  }

  return String(a || '').localeCompare(String(b || ''), 'zh-Hant')
}

module.exports = {
  GROUP,
  bedGroup,
  bedNumber,
  compareBed
}
