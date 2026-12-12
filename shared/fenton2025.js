'use strict'

const FIRST_WEEK = 22
const LAST_WEEK = 42
const CENTILES = [3, 10, 90, 97]

const TABLE = {
  female: {
    3: [359, 423, 492, 570, 658, 753, 854, 964, 1086, 1220, 1366, 1524, 1691, 1863, 2034, 2213, 2410, 2590, 2736, 2828, 2859],
    10: [392, 464, 542, 631, 729, 834, 944, 1062, 1194, 1340, 1501, 1673, 1856, 2042, 2229, 2419, 2620, 2801, 2953, 3051, 3087],
    90: [558, 662, 774, 902, 1044, 1197, 1359, 1536, 1735, 1958, 2199, 2447, 2699, 2954, 3204, 3436, 3645, 3828, 4002, 4128, 4184],
    97: [603, 713, 832, 968, 1120, 1285, 1463, 1660, 1882, 2130, 2394, 2663, 2932, 3203, 3468, 3707, 3916, 4098, 4276, 4410, 4470]
  },
  male: {
    3: [367, 436, 511, 594, 684, 785, 899, 1025, 1159, 1300, 1450, 1616, 1792, 1970, 2141, 2317, 2494, 2655, 2801, 2927, 2973],
    10: [411, 488, 571, 665, 767, 877, 996, 1125, 1263, 1413, 1577, 1757, 1949, 2143, 2330, 2523, 2714, 2888, 3040, 3171, 3215],
    90: [599, 704, 820, 953, 1102, 1263, 1436, 1623, 1826, 2046, 2282, 2535, 2796, 3056, 3306, 3558, 3791, 4000, 4178, 4324, 4352],
    97: [643, 754, 876, 1018, 1177, 1352, 1544, 1757, 1990, 2237, 2496, 2766, 3044, 3317, 3579, 3838, 4075, 4288, 4471, 4620, 4643]
  }
}

function column(sex, centile) {
  const bySex = TABLE[sex]
  const values = bySex && bySex[centile]
  if (!values) {
    throw new Error(`fenton2025: 沒有 ${sex} 的 p${centile}`)
  }
  return values
}

function curve(sex, centile) {
  return column(sex, centile).map((y, index) => ({ x: FIRST_WEEK + index, y }))
}

function centileAt(sex, centile, ga) {
  const values = column(sex, centile)
  const clamped = Math.min(Math.max(Number(ga), FIRST_WEEK), LAST_WEEK)
  const position = clamped - FIRST_WEEK
  const index = Math.floor(position)
  if (index >= values.length - 1) {
    return values[values.length - 1]
  }
  return values[index] + (values[index + 1] - values[index]) * (position - index)
}

function percentile(sex, ga, bw) {
  const weight = Number(bw)
  const lines = CENTILES.map(centile => centileAt(sex, centile, ga))
  if (weight < lines[0]) {
    return '<3'
  }
  if (weight > lines[lines.length - 1]) {
    return '>97'
  }
  for (let index = 1; index < lines.length; index += 1) {
    if (weight <= lines[index]) {
      const lower = CENTILES[index - 1]
      const upper = CENTILES[index]
      const value = lower + (weight - lines[index - 1]) / (lines[index] - lines[index - 1]) * (upper - lower)
      return Math.round(value)
    }
  }
  return '>97'
}

module.exports = {
  FIRST_WEEK,
  LAST_WEEK,
  CENTILES,
  TABLE,
  curve,
  centileAt,
  percentile
}
