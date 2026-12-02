/*
 * Dates as the API sends them. A plain module, so server code can use it too.
 */

/**
 * A date from the API. Version dates come without a zone
 * ("2026-11-20 21:35:20.427703"), which JavaScript reads as local time; the
 * API's clock is UTC, so those are read as UTC.
 */
export function apiDate(value: string) {
  const zoneless = value.match(
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(\.\d{1,3})?\d*$/
  )
  return new Date(
    zoneless ? `${zoneless[1]}T${zoneless[2]}${zoneless[3] ?? ""}Z` : value
  )
}

/** The same date in ISO form, which the server and every browser read alike. */
export function isoDate(value: string) {
  const date = apiDate(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString()
}
