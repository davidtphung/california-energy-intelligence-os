import { useMemo, useState } from 'react'
import { projectUS } from '../../data/usStates'
import { baAnchor } from '../../data/baAnchors'
import { REFRESH } from '../../data/refreshRates'
import { UsBasemap } from '../grid/UsBasemap'
import { LiveGridPanel } from '../panels/LiveGridPanel'
import { EiaBlocked, fmtNum, LiveStamp } from './LiveStamp'
import { useEia, type EiaInterchange, type EiaRegions } from './useEia'

const W = 1100
const H = 620

function msOf(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : null
}

export function EiaNationalMap() {
  const regions = useEia<EiaRegions>('/api/live/eia/regions')
  const flows = useEia<EiaInterchange>('/api/live/eia/interchange')
  const [selected, setSelected] = useState<string | null>(null)
  void regions.tick
  void flows.tick

  const bas = regions.body?.ok ? regions.body.balancingAuthorities ?? [] : []
  const hour = regions.body?.ok ? regions.body.sharedHour : null
  const sourceUrl = regions.body?.sourceUrl || 'https://www.eia.gov/electricity/gridmonitor/about'
  const blocked = Boolean(regions.error) || regions.body?.ok === false

  const placed = useMemo(
    () =>
      bas
        .map((ba) => {
          const anchor = baAnchor(ba.id)
          if (!anchor || ba.demand == null) return null
          const { x, y } = projectUS(anchor.lon, anchor.lat, W, H)
          return { ba, x, y }
        })
        .filter((d): d is NonNullable<typeof d> => d != null),
    [bas]
  )

  const maxDemand = Math.max(...placed.map((d) => d.ba.demand?.value ?? 0), 1)

  const lines = useMemo(() => {
    const pairs = flows.body?.ok ? flows.body.pairs ?? [] : []
    return [...pairs]
      .filter((p) => baAnchor(p.from) && baAnchor(p.to))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      .slice(0, 40)
      .map((p) => {
        const a = baAnchor(p.from)!
        const b = baAnchor(p.to)!
        return {
          ...p,
          x1: projectUS(a.lon, a.lat, W, H).x,
          y1: projectUS(a.lon, a.lat, W, H).y,
          x2: projectUS(b.lon, b.lat, W, H).x,
          y2: projectUS(b.lon, b.lat, W, H).y,
        }
      })
  }, [flows.body])

  const focus = bas.find((b) => b.id === selected) ?? null
  const asOf = msOf(hour?.periodUtc)

  return (
    <div className="gmap mapcentric fadein t1" id="grid-map">
      <header className="mapcentric-head">
        <div>
          <p className="kicker">Live map</p>
          <h1 className="page-h2" style={{ marginBottom: 4 }}>
            US balancing authorities
          </h1>
          <p className="mapcentric-lede">
            Latest hour from Form EIA-930 for each reporting balancing authority. EIA-930 hourly,
            lag ~1-2h. Dots are map anchors, not substations. California ISO 5-minute fuels are
            below this map.
          </p>
        </div>
      </header>

      <EiaBlocked loading={regions.loading && !regions.body} error={regions.error} code={regions.code} />

      <div className="gmap-kpi" role="region" aria-label="EIA-930 shared hour">
        <div className="gmap-kpi-item">
          <span className="gmap-kpi-label">Load</span>
          <span className="gmap-kpi-value">
            {blocked || hour?.demandMw == null ? 'EMPTY' : fmtNum(hour.demandMw, 0)}
            {hour?.demandMw != null && !blocked ? <span className="gmap-kpi-unit">MW</span> : null}
          </span>
          <span className="gmap-kpi-hint">
            {hour ? `sum of demand, ${hour.demandBaCount} balancing authorities` : 'shared hour'}
          </span>
        </div>
        <div className="gmap-kpi-item">
          <span className="gmap-kpi-label">Gen</span>
          <span className="gmap-kpi-value">
            {blocked || hour?.generationMw == null ? 'EMPTY' : fmtNum(hour.generationMw, 0)}
            {hour?.generationMw != null && !blocked ? <span className="gmap-kpi-unit">MW</span> : null}
          </span>
          <span className="gmap-kpi-hint">
            {hour ? `sum of net generation, ${hour.generationBaCount} authorities` : 'type NG'}
          </span>
        </div>
        <div className="gmap-kpi-item">
          <span className="gmap-kpi-label">|Flow|</span>
          <span className="gmap-kpi-value">
            {blocked || hour?.interchangeAbsMw == null ? 'EMPTY' : fmtNum(hour.interchangeAbsMw, 0)}
            {hour?.interchangeAbsMw != null && !blocked ? (
              <span className="gmap-kpi-unit">MW</span>
            ) : null}
          </span>
          <span className="gmap-kpi-hint">sum of absolute total interchange. Each tie is reported twice.</span>
        </div>
      </div>
      {!blocked && hour ? (
        <LiveStamp
          source="EIA-930 region-data"
          href={sourceUrl}
          asOfMs={asOf}
          staleAfterMs={REFRESH.eiaStaleMs}
          cadence="EIA-930 hourly, lag ~1-2h"
        />
      ) : null}
      {regions.body?.unitNote ? <p className="sub">{regions.body.unitNote}</p> : null}

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Balancing authorities on a US map" className="us-live-map">
        <UsBasemap w={W} h={H} />
        {lines.map((ln) => (
          <line
            key={`${ln.from}-${ln.to}`}
            x1={ln.x1}
            y1={ln.y1}
            x2={ln.x2}
            y2={ln.y2}
            stroke="var(--highlight)"
            strokeOpacity={0.35}
            strokeWidth={1}
          >
            <title>{`${ln.fromName} to ${ln.toName}: ${fmtNum(ln.value, 0)} MW`}</title>
          </line>
        ))}
        {placed.map(({ ba, x, y }) => {
          const r = 3 + 12 * Math.sqrt((ba.demand?.value ?? 0) / maxDemand)
          return (
            <g key={ba.id} onClick={() => setSelected(ba.id)} style={{ cursor: 'pointer' }}>
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={selected === ba.id ? 'var(--highlight)' : 'var(--ink, currentColor)'}
                fillOpacity={0.75}
              />
              <title>{`${ba.name}: ${fmtNum(ba.demand?.value, 0)} MW`}</title>
            </g>
          )
        })}
      </svg>
      {lines.length > 0 ? (
        <p className="sub">
          Up to 40 largest interchange ties are drawn. The table lists every pair returned for the
          hour.{' '}
          <a href={flows.body?.sourceUrl} target="_blank" rel="noopener noreferrer">
            EIA-930 interchange
          </a>
          {flows.body?.periodUtc ? ` · as of ${flows.body.periodUtc}` : ''}. Positive MW means the
          from authority is exporting.
        </p>
      ) : null}

      {focus ? (
        <section className="block">
          <p className="kicker">{focus.id}</p>
          <h2 className="page-h2">{focus.name}</h2>
          <table className="list-table">
            <tbody>
              <tr>
                <th scope="row">Demand</th>
                <td className="mono">{fmtNum(focus.demand?.value, 0)} MW</td>
              </tr>
              <tr>
                <th scope="row">Net generation</th>
                <td className="mono">{fmtNum(focus.generation?.value, 0)} MW</td>
              </tr>
              <tr>
                <th scope="row">Total interchange</th>
                <td className="mono">{fmtNum(focus.interchange?.value, 0)} MW</td>
              </tr>
              <tr>
                <th scope="row">Day-ahead demand forecast</th>
                <td className="mono">
                  {focus.forecast ? `${fmtNum(focus.forecast.value, 0)} MW` : 'EMPTY'}
                  <span className="muted"> Forecast. Not a measurement.</span>
                </td>
              </tr>
            </tbody>
          </table>
          <LiveStamp
            source={`EIA-930 ${focus.id}`}
            href={sourceUrl}
            asOfMs={msOf(focus.demand?.periodUtc)}
            staleAfterMs={REFRESH.eiaStaleMs}
            cadence="EIA-930 hourly, lag ~1-2h"
          />
        </section>
      ) : null}

      {bas.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Balancing authority</th>
                <th>Demand MW</th>
                <th>Generation MW</th>
                <th>Interchange MW</th>
                <th>Hour (UTC start)</th>
              </tr>
            </thead>
            <tbody>
              {bas.map((ba) => (
                <tr key={ba.id} onClick={() => setSelected(ba.id)}>
                  <td>
                    {ba.id} · {ba.name}
                  </td>
                  <td className="mono">{ba.demand ? fmtNum(ba.demand.value, 0) : 'EMPTY'}</td>
                  <td className="mono">{ba.generation ? fmtNum(ba.generation.value, 0) : 'EMPTY'}</td>
                  <td className="mono">{ba.interchange ? fmtNum(ba.interchange.value, 0) : 'EMPTY'}</td>
                  <td className="mono">{ba.demand?.period ?? ba.generation?.period ?? 'EMPTY'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {flows.error && flows.code !== regions.code ? (
        <p className="empty-block">
          <strong className="empty-figure">EMPTY</strong>
          <span> Interchange: {flows.error}</span>
        </p>
      ) : null}

      <LiveGridPanel />
    </div>
  )
}
