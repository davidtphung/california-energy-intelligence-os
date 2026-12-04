/** America/Los_Angeles wall clock to UTC milliseconds. */

export function pacificWallToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): number {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0)
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const read = (ms: number) => {
    const parts = fmt.formatToParts(new Date(ms))
    const g = (t: string) => Number(parts.find((p) => p.type === t)?.value)
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'))
  }
  const shown = read(utcGuess)
  let utc = utcGuess - (shown - utcGuess)
  const shown2 = read(utc)
  const want = Date.UTC(year, month - 1, day, hour, minute)
  if (shown2 !== want) utc -= shown2 - want
  return utc
}

/** "12/04/2026 09:04" as Pacific time. */
export function parseCaisoLocal(value: string | null | undefined): number | null {
  if (!value) return null
  const m = value.trim().match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/)
  if (!m) return null
  return pacificWallToUtc(+m[3], +m[1], +m[2], +m[4], +m[5])
}

/** Open-Meteo local time requested with timezone=America/Los_Angeles, no offset. */
export function parsePacificIsoLocal(value: string | null | undefined): number | null {
  if (!value) return null
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (!m) return null
  return pacificWallToUtc(+m[1], +m[2], +m[3], +m[4], +m[5])
}

/** Combine a CAISO produced date with an HH:MM interval clock. */
export function caisoIntervalMs(
  produced: string | null | undefined,
  clock: string | null | undefined
): number | null {
  const direct = parseCaisoLocal(clock) ?? parseCaisoLocal(produced)
  if (direct != null && clock && clock.includes('/')) return direct
  const date = produced?.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  const hm = clock?.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!date || !hm) return parseCaisoLocal(produced)
  return pacificWallToUtc(+date[3], +date[1], +date[2], +hm[1], +hm[2])
}

export function formatPacific(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return 'unknown'
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
    hourCycle: 'h23',
  }).format(new Date(ms))
}

export function ageState(
  asOfMs: number | null,
  maxAgeMs: number,
  now = Date.now()
): 'fresh' | 'stale' | 'unknown' {
  if (asOfMs == null || !Number.isFinite(asOfMs)) return 'unknown'
  return now - asOfMs > maxAgeMs ? 'stale' : 'fresh'
}
