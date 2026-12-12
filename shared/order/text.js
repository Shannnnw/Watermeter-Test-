'use strict'

const DIVIDER = '────────────────────────────────────────'

const DISCLAIMER = '本內容由 WaterMeter 計算產生，為處方建議而非正式醫囑；正式醫囑以 HIS 為準。'

function displayWidth(text) {
  let width = 0
  for (const char of String(text)) {
    const code = char.codePointAt(0)
    const isWide =
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    width += isWide ? 2 : 1
  }
  return width
}

function pad(text, width) {
  const value = text === null || text === undefined ? '' : String(text)
  const gap = width - displayWidth(value)
  return gap > 0 ? value + ' '.repeat(gap) : value
}

function padStart(text, width) {
  const value = text === null || text === undefined ? '' : String(text)
  const gap = width - displayWidth(value)
  return gap > 0 ? ' '.repeat(gap) + value : value
}

function formatNumber(value) {
  if (value === null || value === undefined) {
    return '-'
  }
  return String(value)
}

function formatTimestamp(date) {
  const pad2 = function (value) { return value < 10 ? '0' + value : String(value) }
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) +
    ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes())
}

function patientLine(summary) {
  const parts = []
  parts.push(summary.patient.name || '(未填姓名)')
  parts.push(summary.patient.hisid ? '病歷號 ' + summary.patient.hisid : '病歷號 (未填)')
  if (summary.patient.bedno) {
    parts.push('床號 ' + summary.patient.bedno)
  }
  return parts.join('  /  ')
}

function recordLine(summary) {
  const parts = []
  parts.push('日期 ' + (summary.record.date || '-'))
  parts.push('計算體重 ' + formatNumber(summary.record.weightGram) + ' g')
  if (summary.patient.cga) {
    parts.push('CGA ' + summary.patient.cga)
  }
  return parts.join('  /  ')
}

function renderText(summary) {
  const lines = []
  const labelWidth = 20
  const valueWidth = 8

  lines.push('【PN 處方建議】非正式醫囑，需醫師覆核後於 HIS 開立')
  lines.push(DIVIDER)
  lines.push(patientLine(summary))
  lines.push(recordLine(summary))
  lines.push(DIVIDER)
  if (summary.numeta) {
    lines.push(
      '1. ' + summary.numeta.label + ' 2-chamber' +
      '   ' + formatNumber(summary.numeta.volumeMl) + ' ml/day' +
      '   Rate ' + formatNumber(summary.numeta.rateMlPerHour) + ' ml/hr'
    )
    lines.push(DIVIDER)
  }

  if (!summary.numeta || summary.formula.totalVolumeMl) {
    lines.push(
      (summary.numeta ? '2. 額外 ' : '') + summary.formula.label +
      '   總體積 ' + formatNumber(summary.formula.totalVolumeMl) + ' ml' +
      '   Rate ' + formatNumber(summary.formula.rateMlPerHour) + ' ml/hr'
    )
    lines.push(pad('Admin Route', labelWidth) + summary.formula.route)
    lines.push(pad('Light-Protection', labelWidth) + summary.formula.lightProtection)
    lines.push(DIVIDER)

    if (!summary.ingredients.length) {
      lines.push('(無可開立品項)')
    } else {
      summary.ingredients.forEach(function (ingredient) {
        lines.push(
          pad(ingredient.label, labelWidth) +
          padStart(formatNumber(ingredient.amount), valueWidth) +
          '  ' + ingredient.unit
        )
      })
    }

    lines.push(DIVIDER)

    const notPrescribed = summary.omitted
      .filter(function (item) { return item.reason === '未開立' })
      .map(function (item) { return item.label })
    const notEnabled = summary.omitted
      .filter(function (item) { return item.reason !== '未開立' })
      .map(function (item) { return item.label })

    if (notPrescribed.length) {
      lines.push('未開立　' + notPrescribed.join('、'))
    }
    if (notEnabled.length) {
      lines.push('尚未啟用　' + notEnabled.join('、'))
    }
    if (summary.formula.totalPhosphateMmol !== null) {
      lines.push('P 總量　' + formatNumber(summary.formula.totalPhosphateMmol) + ' mmol（含 Glycophos）')
    }

    lines.push(
      'GIR ' + formatNumber(summary.formula.girMgKgMin) + ' mg/kg/min' +
      '   Osm ' + formatNumber(summary.formula.osmolarityMOsmKg) + ' mOsm/L'
    )
  }

  lines.push(
    '每日總入量 ' + formatNumber(summary.fluid.dailyIntakePerKg) + ' ml/kg/day' +
    '   Na ' + formatNumber(summary.fluid.sodiumPerKg) + ' mEq/kg/day'
  )

  if (summary.record.note) {
    lines.push('附註　' + summary.record.note)
  }

  if (summary.warnings.length) {
    lines.push(DIVIDER)
    summary.warnings.forEach(function (warning) {
      lines.push((warning.severity === 'error' ? '✗ ' : '！') + warning.message)
    })
  }

  lines.push(DIVIDER)
  lines.push(
    'WaterMeter 產生 ' + formatTimestamp(summary.meta.generatedAt) +
    (summary.meta.author ? ' by ' + summary.meta.author : '')
  )
  lines.push(DISCLAIMER)

  return lines.join('\n')
}

function renderCompact(summary) {
  const items = summary.ingredients.map(function (ingredient) {
    return ingredient.label + ' ' + formatNumber(ingredient.amount) + ingredient.unit
  }).join('; ')

  const numeta = summary.numeta
    ? [summary.numeta.label + ' ' + formatNumber(summary.numeta.volumeMl) + 'ml/day @' + formatNumber(summary.numeta.rateMlPerHour) + 'ml/hr', '|']
    : []

  return numeta.concat([
    summary.formula.label,
    formatNumber(summary.formula.totalVolumeMl) + 'ml',
    '@' + formatNumber(summary.formula.rateMlPerHour) + 'ml/hr',
    summary.formula.route,
    '| ' + (items || '無品項'),
    '| GIR ' + formatNumber(summary.formula.girMgKgMin) +
      ' Osm ' + formatNumber(summary.formula.osmolarityMOsmKg),
    '| 建議非醫囑'
  ]).join(' ')
}

function render(summary, format) {
  return format === 'compact' ? renderCompact(summary) : renderText(summary)
}

function sheetContextLine(context) {
  const parts = []
  if (context.name) {
    parts.push(context.name)
  }
  parts.push(context.hisid ? '病歷號 ' + context.hisid : '病歷號 (未填)')
  if (context.bedno) {
    parts.push('床號 ' + context.bedno)
  }
  parts.push('計算體重 ' + formatNumber(context.weightGram) + ' g')
  return parts.join('  /  ')
}

function renderSheetText(sheet, context) {
  const lines = []
  const labelWidth = 20
  const valueWidth = 8

  lines.push('【PN 處方建議】非正式醫囑，需醫師覆核後於 HIS 開立')
  lines.push(DIVIDER)
  lines.push(sheetContextLine(context))
  lines.push(DIVIDER)
  lines.push(
    sheet.label +
    '   總體積 ' + formatNumber(sheet.totalMl) + ' ml' +
    '   Infusion rate ' + formatNumber(sheet.rateMlPerHour) + ' ml/hr'
  )
  lines.push(pad('Admin Route', labelWidth) + sheet.route)
  lines.push(pad('Light-Protection', labelWidth) + sheet.lightProtection)
  lines.push(DIVIDER)

  if (!sheet.lines.length) {
    lines.push('(無可開立品項)')
  } else {
    sheet.lines.forEach(function (line) {
      lines.push(
        pad(line.label, labelWidth) +
        padStart(line.display, valueWidth) +
        '  ' + line.unit
      )
    })
  }

  lines.push(DIVIDER)
  if (sheet.lipid.ml > 0) {
    lines.push(
      '2. Lipid  ' + sheet.lipid.label + ' ' + formatNumber(sheet.lipid.ml) + ' ml' +
      '   Infusion rate ' + formatNumber(sheet.lipid.rateMlPerHour) + ' ml/hr'
    )
  }
  lines.push(
    '4. Total TPN calorie ' + formatNumber(sheet.totalKcal) + ' Kcal/day' +
    '   Total TPN fluid ' + formatNumber(sheet.totalFluidMl) + ' ml/day'
  )
  lines.push(
    'GIR ' + formatNumber(sheet.gir) + ' mg/kg/min' +
    '   Osm ' + formatNumber(sheet.osm) + ' mOsm/L'
  )

  if (sheet.warnings.length) {
    lines.push(DIVIDER)
    sheet.warnings.forEach(function (message) {
      lines.push('！' + message)
    })
  }

  lines.push(DIVIDER)
  lines.push(
    'WaterMeter 產生 ' + formatTimestamp(context.generatedAt || new Date()) +
    (context.author ? ' by ' + context.author : '')
  )
  lines.push(DISCLAIMER)

  return lines.join('\n')
}

function renderSheet(sheet, context) {
  return renderSheetText(sheet, context || {})
}

module.exports = {
  DISCLAIMER,
  render,
  renderText,
  renderCompact,
  renderSheet
}
