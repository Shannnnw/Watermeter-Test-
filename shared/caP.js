'use strict'

const CA_P_CHECK_COLUMNS = {
  aa1: [
    { from: 15, ca: 15, p: 3 },
    { from: 12, ca: 12, p: 3 },
    { from: 10, ca: 10, p: 5 },
    { from: 8, ca: 8, p: 7 },
    { from: 5, ca: 5, p: 12 },
    { from: 3, ca: 3, p: 20 },
    { from: 0, ca: 2, p: 30 }
  ],
  aa2: [
    { from: 15, ca: 18, p: 5 },
    { from: 12, ca: 15, p: 5 },
    { from: 10, ca: 12, p: 8 },
    { from: 8, ca: 10, p: 10 },
    { from: 5, ca: 8, p: 15 },
    { from: 0, ca: 5, p: 40 }
  ],
  aa3: [
    { from: 15, ca: 20, p: 5 },
    { from: 12, ca: 15, p: 8 },
    { from: 10, ca: 12, p: 10 },
    { from: 8, ca: 10, p: 15 },
    { from: 5, ca: 8, p: 20 },
    { from: 3, ca: 6, p: 30 },
    { from: 0, ca: 5, p: 40 }
  ],
  aa4: [
    { from: 15, ca: 25, p: 5 },
    { from: 12, ca: 20, p: 7 },
    { from: 10, ca: 15, p: 9 },
    { from: 8, ca: 12, p: 15 },
    { from: 5, ca: 10, p: 20 },
    { from: 0, ca: 5, p: 40 }
  ]
}

const PHOSPHATE_P_PER_K = 3 / 4.4

const ORGANIC_P_LIMIT = 25
const ORGANIC_CA_LIMIT = 50

function caPCheckCell (aaConc, caConc) {
  const aa = Number(aaConc) || 0
  const ca = Number(caConc) || 0
  const rows =
    aa >= 1 && aa < 2.1
      ? CA_P_CHECK_COLUMNS.aa1
      : aa >= 2.1 && aa < 3.1
        ? CA_P_CHECK_COLUMNS.aa2
        : aa >= 3.1 && aa <= 4
          ? CA_P_CHECK_COLUMNS.aa3
          : aa > 4
            ? CA_P_CHECK_COLUMNS.aa4
            : null
  if (!rows) {
    return null
  }
  for (let i = 0; i < rows.length; i += 1) {
    if (ca >= rows[i].from) {
      return rows[i]
    }
  }
  return null
}

function phosphorusLimit (aaConc, caConc) {
  const ca = Number(caConc) || 0
  const cell = caPCheckCell(aaConc, ca)
  if (!cell || ca <= 0) {
    return null
  }
  return Math.floor(((cell.ca * cell.p) / ca) * 10) / 10
}

function checkCaP (input) {
  const values = input || {}
  const aaConc = Number(values.aa_conc) || 0
  const pConc = Number(values.p_conc) || 0
  const caConc = Number(values.ca_conc) || 0
  const orgpConc = Number(values.orgp_conc) || 0

  if ((pConc === 0 && orgpConc === 0) || caConc === 0) {
    return false
  }
  if (pConc > 0 && orgpConc > 0) {
    return false
  }

  if (pConc > 0) {
    if (aaConc < 1) {
      return 'AA需大於1%才可同時開立Ca/P'
    }
    const limit = phosphorusLimit(aaConc, caConc)
    if (limit === null) {
      return false
    }
    return pConc > limit ? '鈣磷沉積，無機磷濃度上限:' + limit + 'mmol/L' : false
  }

  if (aaConc < 1) {
    return 'AA需大於1%才可同時開立Ca/P'
  }
  if (orgpConc >= ORGANIC_P_LIMIT) {
    return '鈣磷沉積，有機磷濃度上限:' + ORGANIC_P_LIMIT + 'mmol/L'
  }
  if (caConc >= ORGANIC_CA_LIMIT) {
    return '鈣磷沉積，鈣濃度上限:' + ORGANIC_CA_LIMIT + 'mEq/L'
  }
  return false
}

function checkPotassiumPhosphate (input) {
  const values = input || {}
  const pConc = Number(values.p_conc) || 0
  const kConc = Number(values.k_conc) || 0
  if (pConc <= 0) {
    return false
  }
  return pConc / (kConc + 0.001) > PHOSPHATE_P_PER_K ? '鉀不足，無法開立磷' : false
}

function potassiumForPhosphate (pConc) {
  const value = Number(pConc) || 0
  return value > 0 ? Math.ceil((value / PHOSPHATE_P_PER_K) * 10) / 10 : 0
}

function caPReference (input) {
  const values = input || {}
  if (Number(values.orgp_conc) > 0 || !(Number(values.ca_conc) > 0)) {
    return false
  }
  const cell = caPCheckCell(values.aa_conc, values.ca_conc)
  if (!cell) {
    return false
  }
  return '當前AA濃度' + values.aa_conc + '%，院內鈣|無機磷檢查值：' +
    cell.ca + 'Meq/L | ' + cell.p + 'mM/L'
}

module.exports = {
  CA_P_CHECK_COLUMNS: CA_P_CHECK_COLUMNS,
  ORGANIC_P_LIMIT: ORGANIC_P_LIMIT,
  ORGANIC_CA_LIMIT: ORGANIC_CA_LIMIT,
  PHOSPHATE_P_PER_K: PHOSPHATE_P_PER_K,
  caPCheckCell: caPCheckCell,
  checkPotassiumPhosphate: checkPotassiumPhosphate,
  potassiumForPhosphate: potassiumForPhosphate,
  phosphorusLimit: phosphorusLimit,
  checkCaP: checkCaP,
  caPReference: caPReference
}
