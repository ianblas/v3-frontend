// Use local calendar dates so the scene changes at the visitor's midnight.
export function seasonalTheme(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 10)
    ? 'Holiday'
    : 'Default'
}

/** @returns {'Auto'|'Default'|'Holiday'|'Matrix'} */
export function themeChoice(saved) {
  // Earlier versions wrote Default for every visitor, including first visits.
  if (saved?.theme === 'Default') return saved.manualTheme === true ? 'Default' : 'Auto'
  if (saved?.theme === 'Matrix' || saved?.theme === 'Holiday') return saved.theme
  return saved?.winter === true ? 'Holiday' : 'Auto'
}

export function nextMidnight(date) {
  return (
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime() - date.getTime()
  )
}
