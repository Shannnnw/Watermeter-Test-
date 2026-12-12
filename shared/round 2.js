function roundTo (number, digit) {
  const pow10 = Math.pow(10, digit)
  const result = Math.round(number * pow10) / pow10
  return result ? result : ''
}

module.exports = {
  roundTo: roundTo
}
