/** Minimal CSV parser for CAISO outlook files (no quoted multiline) */

export function parseCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => line.split(',').map((c) => c.trim()))
}

export function csvToObjects(text: string): Record<string, string>[] {
  const rows = parseCsv(text)
  if (rows.length < 2) return []
  const headers = rows[0]
  return rows.slice(1).map((row) => {
    const obj: Record<string, string> = {}
    headers.forEach((h, i) => {
      obj[h] = row[i] ?? ''
    })
    return obj
  })
}

export function num(v: string | undefined | null): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/**
 * A forecast of 0 MW from CAISO systemstatus is a placeholder, not a peak.
 * Missing and non-positive values stay empty.
 */
export function forecastMw(n: number | null | undefined): number | null {
  if (n == null || !Number.isFinite(n) || n <= 0) return null
  return n
}

/** First cell CAISO puts on a real outlook file. Matched after HTTP status. */
const CAISO_FIRST_CELL: Record<string, readonly string[]> = {
  systemstatus: ['produced'],
  demand: ['time'],
  fuelsource: ['time'],
  storage: ['time'],
  renewables: ['time'],
  co2: ['time'],
  netdemand: ['time'],
}

export type CsvCheck = { ok: true } | { ok: false; reason: string }

/**
 * Accept a CAISO outlook body from status and shape.
 * Do not scan the whole file for the digits 404: real MW values contain them
 * (batteries -4044, CO2 3404).
 */
export function assertCaisoCsv(text: string, file: string): CsvCheck {
  const body = text.replace(/^\uFEFF/, '')
  const trimmed = body.trim()
  if (!trimmed) return { ok: false, reason: 'Empty body' }
  if (trimmed.startsWith('<')) return { ok: false, reason: 'HTML body' }
  const expected = CAISO_FIRST_CELL[file]
  if (!expected) return { ok: false, reason: 'Unknown CAISO file' }
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? ''
  const firstCell = (firstLine.split(',')[0] ?? '').trim().toLowerCase()
  if (!expected.includes(firstCell)) return { ok: false, reason: 'Unexpected header' }
  return { ok: true }
}

export function contentTypeIsHtml(contentType: string | null | undefined): boolean {
  const c = (contentType ?? '').toLowerCase()
  return c.includes('text/html') || c.includes('application/xhtml')
}

export type StatusFigure = { label: string; mw: number; asOf: string | null }

/** Capacity or reserves rows when CAISO includes them. Zero and blanks stay empty. */
export function caisoStatusFigures(rows: string[][]): {
  capacity: StatusFigure | null
  reserves: StatusFigure | null
} {
  let capacity: StatusFigure | null = null
  let reserves: StatusFigure | null = null
  for (const r of rows) {
    const label = (r[0] ?? '').trim()
    const low = label.toLowerCase()
    if (!label || low.includes('forecast')) continue
    const mw = num(r[1])
    if (mw == null || mw <= 0) continue
    const figure: StatusFigure = { label, mw, asOf: (r[2] ?? '').trim() || null }
    if (!capacity && low.includes('capacity')) capacity = figure
    if (!reserves && low.includes('reserve')) reserves = figure
  }
  return { capacity, reserves }
}

/** Last row where at least one of the keys is a finite number */
export function latestWithValues(
  rows: Record<string, string>[],
  keys: string[]
): Record<string, string> | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i]
    if (keys.some((k) => num(r[k]) != null)) return r
  }
  return null
}
