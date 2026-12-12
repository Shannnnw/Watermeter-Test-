'use strict'

const PRETERM_GA_MAX = 37

const GA_GROUPS = [
  { key: 'extremely_preterm', label: '< 28w', upper: 28 },
  { key: 'very_preterm', label: '28–31w', upper: 32 },
  { key: 'moderate_preterm', label: '32–33w', upper: 34 },
  { key: 'late_preterm', label: '34–36w', upper: PRETERM_GA_MAX },
  { key: 'term', label: '≥ 37w', upper: Infinity }
]

const BW_GROUPS = [
  { key: 'elbw', label: '< 1000g', upper: 1000 },
  { key: 'vlbw', label: '1000–1499g', upper: 1500 },
  { key: 'lbw', label: '1500–2499g', upper: 2500 },
  { key: 'nbw', label: '≥ 2500g', upper: Infinity }
]

const BW_SOURCE_MIN_DOL = 1
const BW_SOURCE_MAX_DOL = 1

function numberOrNull (value) {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function gaAtBirth (week, day) {
  const weeks = numberOrNull(week)
  if (weeks === null || weeks <= 0) {
    return null
  }
  const days = numberOrNull(day)
  return weeks + (days === null ? 0 : days) / 7
}

function groupFor (groups, value) {
  if (value === null || !Number.isFinite(value)) {
    return ''
  }
  for (const group of groups) {
    if (value < group.upper) {
      return group.key
    }
  }
  return ''
}

function gaGroup (weeks) {
  return groupFor(GA_GROUPS, numberOrNull(weeks))
}

function bwGroup (grams) {
  return groupFor(BW_GROUPS, numberOrNull(grams))
}

function isPreterm (weeks) {
  const value = numberOrNull(weeks)
  return value === null ? null : value < PRETERM_GA_MAX
}

function resolveBirthWeight (recorded, firstWeight, firstDayOfLife) {
  const declared = numberOrNull(recorded)
  if (declared !== null && declared > 0) {
    return { grams: declared, source: 'recorded' }
  }

  const proxy = numberOrNull(firstWeight)
  const dol = numberOrNull(firstDayOfLife)
  if (proxy !== null && proxy > 0 && dol !== null &&
      dol >= BW_SOURCE_MIN_DOL && dol <= BW_SOURCE_MAX_DOL) {
    return { grams: proxy, source: 'day1' }
  }

  return { grams: null, source: 'none' }
}

module.exports = {
  PRETERM_GA_MAX: PRETERM_GA_MAX,
  BW_SOURCE_MIN_DOL: BW_SOURCE_MIN_DOL,
  BW_SOURCE_MAX_DOL: BW_SOURCE_MAX_DOL,
  GA_GROUPS: GA_GROUPS,
  BW_GROUPS: BW_GROUPS,
  gaAtBirth: gaAtBirth,
  gaGroup: gaGroup,
  bwGroup: bwGroup,
  isPreterm: isPreterm,
  resolveBirthWeight: resolveBirthWeight
}
