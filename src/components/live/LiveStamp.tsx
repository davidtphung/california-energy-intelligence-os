import { ageState, formatPacific } from '../../lib/time'

export function fmtNum(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return 'EMPTY'
  return n.toLocaleString(undefined, { maximumFractionDigits: digits })
}

export function LiveStamp({
  source,
  href,
  asOfMs,
  staleAfterMs,
  cadence,
}: {
  source: string
  href: string
  asOfMs: number | null
  staleAfterMs: number
  cadence: string
}) {
  const state = ageState(asOfMs, staleAfterMs)
  return (
    <p className="live-stamp">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {source}
      </a>
      {' · as of '}
      {formatPacific(asOfMs)}
      {' · '}
      {cadence}
      {state === 'stale' ? <span className="stale-badge">stale</span> : null}
      {state === 'unknown' ? <span className="stale-badge">time unknown</span> : null}
    </p>
  )
}

export function EiaBlocked({
  loading,
  error,
  code,
}: {
  loading: boolean
  error: string | null
  code: string | null
}) {
  if (loading && !error) return <p className="sub">Loading EIA.</p>
  if (code === 'EIA_KEY_MISSING' || error === 'EIA key not set') {
    return (
      <p className="empty-block">
        <strong className="empty-figure">EMPTY</strong>
        <span>
          {' '}
          EIA key not set. Set the server environment variable EIA_API_KEY. No sample numbers are
          shown.
        </span>
      </p>
    )
  }
  if (error) {
    return (
      <p className="empty-block">
        <strong className="empty-figure">EMPTY</strong>
        <span> EIA request failed: {error}</span>
      </p>
    )
  }
  return null
}
