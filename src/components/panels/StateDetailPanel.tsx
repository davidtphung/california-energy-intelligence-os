import { stateByAbbr, US_STATES } from '../../data/usStates'
import { STATE_PRIMARY_BA } from '../../data/baAnchors'
import { REFRESH } from '../../data/refreshRates'
import { useApp } from '../../context/AppContext'
import { Button } from '../ui/Button'
import { LiveGridPanel } from './LiveGridPanel'
import { EiaBlocked, fmtNum, LiveStamp } from '../live/LiveStamp'
import { useEia, type EiaHistory, type EiaStates } from '../live/useEia'

function yearMs(period: string | null): number | null {
  if (!period || !/^\d{4}$/.test(period)) return null
  return Date.parse(`${period}-12-31T00:00:00Z`)
}

export function StateDetailPanel() {
  const { selectedStateAbbr, openStateDetail, setView, setDrilldown } = useApp()
  const abbr = (selectedStateAbbr || 'CA').toUpperCase()
  const identity = stateByAbbr(abbr)
  const name = identity?.name || abbr
  const eia = useEia<EiaStates>('/api/live/eia/states')
  void eia.tick
  const row = eia.body?.ok ? eia.body.states?.[abbr] : undefined
  const primary = STATE_PRIMARY_BA[abbr]
  const demand = useEia<EiaHistory>(
    primary ? `/api/live/eia/history?types=D&respondent=${primary.id}` : null
  )
  void demand.tick
  const series = demand.body?.ok ? demand.body.series ?? [] : []
  const latest = series.length ? series[series.length - 1] : null
  const peak = series.reduce<{ mw: number; periodUtc: string | null } | null>((best, p) => {
    if (p.demandMw == null) return best
    if (!best || p.demandMw > best.mw) return { mw: p.demandMw, periodUtc: p.periodUtc }
    return best
  }, null)
  const sourceUrl = eia.body?.sourceUrl || 'https://www.eia.gov/electricity/state/'

  const goCatalog = () => {
    setView('states')
    setDrilldown(null)
    window.history.replaceState(null, '', '#states')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div id="state-detail" className="fadein t1 state-detail">
      <div className="state-detail-nav">
        <Button size="sm" onClick={goCatalog}>
          USA catalog
        </Button>
        <span className="mono muted" style={{ fontSize: '0.75rem' }}>
          #{abbr}
        </span>
      </div>

      <div className="intro">
        <strong>
          {name}{' '}
          <span className="mono muted" style={{ fontWeight: 500, fontSize: '0.95rem' }}>
            {abbr}
          </span>
        </strong>
        <p>Live and annual figures below come from CAISO or EIA. Sample profile stats are not shown.</p>
      </div>

      {abbr === 'CA' ? <LiveGridPanel /> : null}

      <section className="block">
        <p className="kicker">EIA-930 demand</p>
        <h2 className="page-h2">Hourly demand</h2>
        {primary ? (
          <>
            <p className="sub">{primary.note} EIA-930 hourly, lag ~1-2h. This is not an annual state peak.</p>
            <EiaBlocked loading={demand.loading && !demand.body} error={demand.error} code={demand.code} />
            {!demand.error && demand.body?.ok ? (
              <>
                <div className="metric-strip">
                  <div className="metric" style={{ cursor: 'default' }}>
                    <span className="metric-label">Latest hour</span>
                    <span className="metric-value">
                      {fmtNum(latest?.demandMw, 0)}
                      <span className="metric-unit">MW</span>
                    </span>
                  </div>
                  <div className="metric" style={{ cursor: 'default' }}>
                    <span className="metric-label">Max in this pull</span>
                    <span className="metric-value">
                      {fmtNum(peak?.mw, 0)}
                      <span className="metric-unit">MW</span>
                    </span>
                    <span className="metric-hint">highest type D hour returned, not an annual peak</span>
                  </div>
                </div>
                <LiveStamp
                  source={`EIA-930 ${primary.id}`}
                  href={demand.body.sourceUrl || 'https://www.eia.gov/electricity/gridmonitor/about'}
                  asOfMs={latest?.periodUtc ? Date.parse(latest.periodUtc) : null}
                  staleAfterMs={REFRESH.eiaStaleMs}
                  cadence="EIA-930 hourly, lag ~1-2h"
                />
              </>
            ) : null}
          </>
        ) : (
          <p className="empty-block">
            <strong className="empty-figure">EMPTY</strong>
            <span>
              {' '}
              No single EIA-930 balancing authority covers {name}. Hourly demand is not shown as a
              state peak.
            </span>
          </p>
        )}
      </section>

      <section className="block">
        <p className="kicker">Annual profile</p>
        <h2 className="page-h2">EIA state electricity profile</h2>
        <EiaBlocked loading={eia.loading && !eia.body} error={eia.error} code={eia.code} />
        {eia.body?.ok ? (
          <>
            <div className="metric-strip">
              <div className="metric" style={{ cursor: 'default' }}>
                <span className="metric-label">Summer capacity</span>
                <span className="metric-value">
                  {fmtNum(row?.capacityMw, 0)}
                  {row?.capacityMw != null ? <span className="metric-unit">MW</span> : null}
                </span>
                <span className="metric-hint">{row?.capacityPeriod ? `period ${row.capacityPeriod}` : 'Table 1'}</span>
              </div>
              <div className="metric" style={{ cursor: 'default' }}>
                <span className="metric-label">Net generation</span>
                <span className="metric-value">
                  {fmtNum(row?.generationThousandMwh, 0)}
                  {row?.generationThousandMwh != null ? (
                    <span className="metric-unit">thousand MWh</span>
                  ) : null}
                </span>
                <span className="metric-hint">
                  {row?.generationThousandMwh != null
                    ? `${fmtNum(row.generationThousandMwh / 1000, 1)} TWh if the column is thousand MWh`
                    : 'Table 1'}
                </span>
              </div>
              <div className="metric" style={{ cursor: 'default' }}>
                <span className="metric-label">Clean share</span>
                <span className="metric-value">
                  {fmtNum(row?.cleanSharePct, 1)}
                  {row?.cleanSharePct != null ? <span className="metric-unit">%</span> : null}
                </span>
                <span className="metric-hint">
                  {row?.cleanSharePeriod
                    ? `generation mix ${row.cleanSharePeriod}`
                    : 'not in this response'}
                </span>
              </div>
              <div className="metric" style={{ cursor: 'default' }}>
                <span className="metric-label">Prime source</span>
                <span className="metric-value" style={{ fontSize: '1.05rem' }}>
                  {row?.primeSource || 'EMPTY'}
                </span>
                <span className="metric-hint">EIA Table 1 text</span>
              </div>
            </div>
            <LiveStamp
              source="EIA State Electricity Profiles"
              href={sourceUrl}
              asOfMs={yearMs(row?.capacityPeriod || row?.generationPeriod || null)}
              staleAfterMs={400 * 24 * 60 * 60 * 1000}
              cadence={
                row?.capacityPeriod
                  ? `catalog, as of ${row.capacityPeriod}, source EIA State Electricity Profiles`
                  : 'annual catalog'
              }
            />

            <h3 className="page-h2">Source capability</h3>
            {row?.bySource && row.bySource.length ? (
              <table className="list-table">
                <tbody>
                  {row.bySource.map((s) => (
                    <tr key={`${s.id}-${s.name}`}>
                      <th scope="row">{s.name}</th>
                      <td className="mono">{fmtNum(s.capabilityMw, 0)} MW</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="empty-block">
                <strong className="empty-figure">EMPTY</strong>
                <span> {row?.bySourceNote || 'No total-sector capability rows for this state.'}</span>
              </p>
            )}
            {row?.bySourcePeriod ? (
              <LiveStamp
                source="EIA State Electricity Profiles Table 4"
                href="https://www.eia.gov/opendata/browser/electricity/state-electricity-profiles/capability"
                asOfMs={yearMs(row.bySourcePeriod)}
                staleAfterMs={400 * 24 * 60 * 60 * 1000}
                cadence={`catalog, as of ${row.bySourcePeriod}, source EIA-860 capability`}
              />
            ) : null}

            <h3 className="page-h2">Trade</h3>
            {row?.trade ? (
              <table className="list-table">
                <tbody>
                  <tr>
                    <th scope="row">Net interstate trade</th>
                    <td className="mono">
                      {fmtNum(row.trade.netInterstateTradeMillionKwh, 0)} million kWh
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">International imports</th>
                    <td className="mono">
                      {fmtNum(row.trade.internationalImportsMillionKwh, 0)} million kWh
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">International exports</th>
                    <td className="mono">
                      {fmtNum(row.trade.internationalExportsMillionKwh, 0)} million kWh
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="empty-block">
                <strong className="empty-figure">EMPTY</strong>
                <span> No source-disposition row for this state.</span>
              </p>
            )}
            {row?.trade?.period ? (
              <LiveStamp
                source="EIA State Electricity Profiles Table 10"
                href="https://www.eia.gov/opendata/browser/electricity/state-electricity-profiles/source-disposition"
                asOfMs={yearMs(row.trade.period)}
                staleAfterMs={400 * 24 * 60 * 60 * 1000}
                cadence={`catalog, as of ${row.trade.period}, source EIA supply and disposition`}
              />
            ) : null}
          </>
        ) : null}
      </section>

      <section className="block">
        <p className="kicker">Browse</p>
        <h2 className="page-h2">Jump to any state</h2>
        <div className="state-abbr-grid">
          {US_STATES.map((s) => (
            <button
              key={s.abbr}
              type="button"
              className={`state-abbr-btn${s.abbr === abbr ? ' is-on' : ''}`}
              onClick={() => openStateDetail(s.abbr)}
              title={s.name}
            >
              {s.abbr}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
