import { useMemo, useState } from 'react'
import { US_STATES } from '../../data/usStates'
import { useApp } from '../../context/AppContext'
import { EiaBlocked, fmtNum, LiveStamp } from './LiveStamp'
import { useEia, type EiaStates } from './useEia'

function profileMs(fetchedAt: string | undefined, period: string | null): number | null {
  if (period && /^\d{4}$/.test(period)) {
    return Date.parse(`${period}-12-31T00:00:00Z`)
  }
  if (!fetchedAt) return null
  const t = Date.parse(fetchedAt)
  return Number.isFinite(t) ? t : null
}

export function StatesLivePanel() {
  const { openStateDetail } = useApp()
  const [query, setQuery] = useState('')
  const eia = useEia<EiaStates>('/api/live/eia/states')
  void eia.tick
  const rows = eia.body?.ok ? eia.body.states ?? {} : {}
  const sourceUrl = eia.body?.sourceUrl || 'https://www.eia.gov/electricity/state/'

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return US_STATES.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.abbr.toLowerCase().includes(q)
    )
  }, [query])

  const periods = Object.values(rows)
    .map((r) => r.capacityPeriod)
    .filter((p): p is string => Boolean(p))
  const period = periods.sort().at(-1) ?? null

  return (
    <div id="states" className="fadein t1">
      <header className="mapcentric-head">
        <div>
          <p className="kicker">USA</p>
          <h1 className="page-h2" style={{ marginBottom: 4 }}>
            State electricity profiles
          </h1>
          <p className="mapcentric-lede">
            Annual figures from EIA State Electricity Profiles. Names in the list are geographic
            labels. Megawatts, generation, clean share, and trade come from the EIA response or
            stay empty. This is not an hourly grid reading.
          </p>
        </div>
      </header>

      <EiaBlocked loading={eia.loading && !eia.body} error={eia.error} code={eia.code} />

      {eia.body?.ok ? (
        <LiveStamp
          source="EIA State Electricity Profiles"
          href={sourceUrl}
          asOfMs={profileMs(eia.body.fetchedAt, period)}
          staleAfterMs={400 * 24 * 60 * 60 * 1000}
          cadence={period ? `catalog, as of ${period}, source EIA State Electricity Profiles` : 'annual catalog'}
        />
      ) : null}
      {eia.body?.units ? (
        <ul className="sub">
          {Object.entries(eia.body.units).map(([k, v]) => (
            <li key={k}>
              {k}: {v}
            </li>
          ))}
        </ul>
      ) : null}
      {eia.body?.warnings?.length ? (
        <p className="sub">
          Some EIA datasets did not return: {eia.body.warnings.map((w) => w.dataset).join(', ')}.
          Those columns stay empty.
        </p>
      ) : null}

      <label className="sub" style={{ display: 'block', margin: '0.75rem 0' }}>
        Find a state{' '}
        <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Find a state" />
      </label>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>State</th>
              <th>Summer capacity MW</th>
              <th>Net generation thousand MWh</th>
              <th>Clean share %</th>
              <th>Net interstate trade million kWh</th>
              <th>Period</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const row = rows[s.abbr]
              return (
                <tr key={s.abbr} onClick={() => openStateDetail(s.abbr)} style={{ cursor: 'pointer' }}>
                  <td>
                    {s.abbr} · {s.name}
                  </td>
                  <td className="mono">{row?.capacityMw != null ? fmtNum(row.capacityMw, 0) : 'EMPTY'}</td>
                  <td className="mono">
                    {row?.generationThousandMwh != null ? fmtNum(row.generationThousandMwh, 0) : 'EMPTY'}
                  </td>
                  <td className="mono">{row?.cleanSharePct != null ? fmtNum(row.cleanSharePct, 1) : 'EMPTY'}</td>
                  <td className="mono">
                    {row?.trade?.netInterstateTradeMillionKwh != null
                      ? fmtNum(row.trade.netInterstateTradeMillionKwh, 0)
                      : 'EMPTY'}
                  </td>
                  <td className="mono">{row?.capacityPeriod || row?.cleanSharePeriod || 'EMPTY'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
