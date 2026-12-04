import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLiveGrid } from '../../hooks/useLiveGrid'
import { cleanShareFromFuel } from '../../data/liveSources'
import { ageLabel, formatRefreshHuman, REFRESH } from '../../data/refreshRates'
import { caisoIntervalMs, parseCaisoLocal, parsePacificIsoLocal } from '../../lib/time'
import { useApp } from '../../context/AppContext'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { LiveStamp } from '../live/LiveStamp'
import { RefreshCw } from 'lucide-react'

const CAISO_OUTLOOK = 'https://www.caiso.com/outlook/current'
const OPEN_METEO = 'https://open-meteo.com/'

function fmtMw(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return 'EMPTY'
  return `${Math.round(n).toLocaleString()} MW`
}

function fmtGw(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return 'EMPTY'
  return `${(n / 1000).toFixed(2)} GW`
}

export function LiveGridPanel() {
  const { data, loading, error, lastOk, ageTick, refreshIntervalMs, refresh } = useLiveGrid(true)
  const { theme } = useApp()
  const tick = theme === 'dark' ? '#8a8478' : '#7a7468'
  const grid = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
  const tipBg = theme === 'dark' ? '#000000' : '#ffffff'
  void ageTick

  const caiso = data?.caiso
  const fuel = caiso?.fuel
  const clean = fuel ? cleanShareFromFuel(fuel) : null
  const demandMs = parseCaisoLocal(caiso?.asOf)
  const fuelMs = caisoIntervalMs(caiso?.produced, fuel?.time)
  const co2Ms = caisoIntervalMs(caiso?.produced, caiso?.co2?.time)
  const netMs = caisoIntervalMs(caiso?.produced, caiso?.netDemandTime)
  const weatherMs = parsePacificIsoLocal(data?.weather?.asOf)
  const producedMs = parseCaisoLocal(caiso?.produced)
  const fuelError = data?.sources.find((s) => s.id === 'caiso-fuelsource' && s.status === 'error')

  const demandSeries = useMemo(() => {
    if (!caiso?.series.demand?.length) return []
    // Show points that have any demand signal; keep chart readable
    return caiso.series.demand
      .filter((d) => d.current != null || d.hourAhead != null || d.dayAhead != null)
      .map((d) => ({
        time: d.time,
        current: d.current,
        hourAhead: d.hourAhead,
        dayAhead: d.dayAhead,
      }))
  }, [caiso])

  const fuelSeries = useMemo(() => {
    if (!caiso?.series.fuel?.length) return []
    // Downsample if dense
    const s = caiso.series.fuel
    const step = s.length > 120 ? 2 : 1
    return s.filter((_, i) => i % step === 0)
  }, [caiso])

  const okCount = data?.sources.filter((s) => s.status === 'ok').length ?? 0
  const errCount = data?.sources.filter((s) => s.status === 'error').length ?? 0

  return (
    <div className="live-panel fadein t2">
      <div className="block-head">
        <div>
          <p className="kicker">Live · California ISO</p>
          <h2 className="page-h2">Today&apos;s grid</h2>
          <p className="sub" style={{ marginBottom: 0 }}>
            CAISO Today&apos;s Outlook CSVs
            {caiso?.produced ? ` · file produced ${caiso.produced}` : ''}. Pull every{' '}
            {formatRefreshHuman(refreshIntervalMs)} when the tab is open (backs off to{' '}
            {formatRefreshHuman(REFRESH.caisoHiddenMs)} when hidden). Last pull:{' '}
            {ageLabel(lastOk)}. Edge cache about {REFRESH.edgeSMaxAgeSec}s.
          </p>
        </div>
        <div className="btn-row">
          <Badge variant={errCount && !caiso ? 'danger' : okCount ? 'success' : 'warning'}>
            {loading ? 'refreshing' : caiso ? 'live' : 'offline'}
          </Badge>
          <Button size="sm" onClick={() => void refresh()} disabled={loading} icon={<RefreshCw className={`h-3.5 w-3.5${loading ? ' spin' : ''}`} />}>
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <p className="mono" style={{ color: 'var(--danger)', marginBottom: '0.75rem' }}>
          {error}
        </p>
      )}

      <div className="metric-strip">
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Current demand</span>
          <span className="metric-value">
            {caiso?.currentDemandMw != null ? (caiso.currentDemandMw / 1000).toFixed(2) : 'EMPTY'}
            {caiso?.currentDemandMw != null ? <span className="metric-unit">GW</span> : null}
          </span>
          <span className="metric-hint">{fmtMw(caiso?.currentDemandMw)}</span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={demandMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Today&apos;s peak</span>
          <span className="metric-value">
            {caiso?.todaysPeakMw != null ? (caiso.todaysPeakMw / 1000).toFixed(2) : 'EMPTY'}
            {caiso?.todaysPeakMw != null ? <span className="metric-unit">GW</span> : null}
          </span>
          <span className="metric-hint">{fmtMw(caiso?.todaysPeakMw)}</span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={demandMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Net demand</span>
          <span className="metric-value">
            {caiso?.netDemandMw != null ? (caiso.netDemandMw / 1000).toFixed(2) : 'EMPTY'}
            {caiso?.netDemandMw != null ? <span className="metric-unit">GW</span> : null}
          </span>
          <span className="metric-hint">{fmtMw(caiso?.netDemandMw)}</span>
          <LiveStamp
            source="CAISO netdemand.csv"
            href={`${CAISO_OUTLOOK}/netdemand.csv`}
            asOfMs={netMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Clean share</span>
          <span className="metric-value">
            {clean != null ? clean.toFixed(1) : 'EMPTY'}
            {clean != null ? <span className="metric-unit">%</span> : null}
          </span>
          <span className="metric-hint">solar, wind, geo, bio, hydro, nuclear over that plus gas, coal, other, and positive imports</span>
          <LiveStamp
            source="CAISO fuelsource.csv"
            href={`${CAISO_OUTLOOK}/fuelsource.csv`}
            asOfMs={fuelMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">CO2 rate</span>
          <span className="metric-value">
            {caiso?.co2 ? Math.round(caiso.co2.total).toLocaleString() : 'EMPTY'}
            {caiso?.co2 ? <span className="metric-unit">t/h</span> : null}
          </span>
          <span className="metric-hint">{caiso?.co2?.time ? `interval ${caiso.co2.time}` : 'CAISO co2.csv'}</span>
          <LiveStamp
            source="CAISO co2.csv"
            href={`${CAISO_OUTLOOK}/co2.csv`}
            asOfMs={co2Ms}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Forecasted peak</span>
          <span className="metric-value">
            {caiso?.forecastedPeakMw != null ? fmtMw(caiso.forecastedPeakMw) : 'EMPTY'}
          </span>
          <span className="metric-hint">Forecast. A reported 0 is left blank.</span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={producedMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="forecast, not a measurement"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Tomorrow forecast peak</span>
          <span className="metric-value">
            {caiso?.tomorrowPeakMw != null ? fmtMw(caiso.tomorrowPeakMw) : 'EMPTY'}
          </span>
          <span className="metric-hint">Forecast. A reported 0 is left blank.</span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={producedMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="forecast, not a measurement"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Capacity</span>
          <span className="metric-value">
            {caiso?.capacity ? fmtMw(caiso.capacity.mw) : 'EMPTY'}
          </span>
          <span className="metric-hint">
            {caiso?.capacity?.label ?? 'Not in the current systemstatus.csv'}
          </span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={parseCaisoLocal(caiso?.capacity?.asOf) ?? producedMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
        <div className="metric" style={{ cursor: 'default' }}>
          <span className="metric-label">Reserves</span>
          <span className="metric-value">
            {caiso?.reserves ? fmtMw(caiso.reserves.mw) : 'EMPTY'}
          </span>
          <span className="metric-hint">
            {caiso?.reserves?.label ?? 'Not in the current systemstatus.csv'}
          </span>
          <LiveStamp
            source="CAISO systemstatus.csv"
            href={`${CAISO_OUTLOOK}/systemstatus.csv`}
            asOfMs={parseCaisoLocal(caiso?.reserves?.asOf) ?? producedMs}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        </div>
      </div>

      {fuel && (
        <>
        <table className="list-table" style={{ marginBottom: '1.1rem' }}>
          <tbody>
            {(
              [
                ['Natural gas', fuel.naturalGas, false],
                ['Coal', fuel.coal, false],
                ['Nuclear', fuel.nuclear, true],
                ['Large hydro', fuel.largeHydro, true],
                ['Small hydro', fuel.smallHydro, true],
                ['Geothermal', fuel.geothermal, true],
                ['Biomass', fuel.biomass, true],
                ['Biogas', fuel.biogas, true],
                ['Wind', fuel.wind, true],
                ['Solar', fuel.solar, true],
                ['Batteries', fuel.batteries, true],
                ['Imports', fuel.imports, false],
                ['Other', fuel.other, false],
              ] as const
            ).map(([label, mw, highlight]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td className="mono" style={highlight ? { color: 'var(--highlight)' } : undefined}>
                  {fmtMw(mw)}
                  {label === 'Batteries' && (
                    <span className="muted">
                      {' '}
                      (
                      {mw < 0 ? 'charging' : mw > 0 ? 'discharging' : 'flat'}
                      )
                    </span>
                  )}
                  <span className="muted" style={{ marginLeft: 8 }}>
                    {fmtGw(mw)}
                  </span>
                </td>
              </tr>
            ))}
            {caiso?.storage && (
              <tr>
                <th scope="row">Storage telemetry</th>
                <td className="mono">
                  total {fmtMw(caiso.storage.total)} · stand-alone {fmtMw(caiso.storage.standalone)} ·
                  hybrid {fmtMw(caiso.storage.hybrid)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <LiveStamp
          source="CAISO fuelsource.csv"
          href={`${CAISO_OUTLOOK}/fuelsource.csv`}
          asOfMs={fuelMs}
          staleAfterMs={REFRESH.caisoStaleMs}
          cadence="about every 5 min"
        />
        {caiso?.storage ? (
          <LiveStamp
            source="CAISO storage.csv"
            href={`${CAISO_OUTLOOK}/storage.csv`}
            asOfMs={caisoIntervalMs(caiso.produced, caiso.storage.time)}
            staleAfterMs={REFRESH.caisoStaleMs}
            cadence="about every 5 min"
          />
        ) : null}
        </>
      )}

      {!fuel && (
        <p className="empty-block">
          <strong className="empty-figure">EMPTY</strong>
          <span>
            {' '}
            Fuel mix is not shown.
            {fuelError?.message ? ` fuelsource.csv: ${fuelError.message}.` : ' fuelsource.csv has no usable table.'}
          </span>
        </p>
      )}

      {data?.weather ? (
        <section className="block">
          <p className="kicker">Weather</p>
          <h3 className="page-h2">Open-Meteo, Central Valley</h3>
          <p>
            {data.weather.tempC.toFixed(1)}°C · wind {data.weather.windKmh.toFixed(1)} km/h · solar{' '}
            {data.weather.solarWm2.toFixed(0)} W/m² · {data.weather.location}
          </p>
          <LiveStamp
            source="Open-Meteo"
            href={OPEN_METEO}
            asOfMs={weatherMs}
            staleAfterMs={REFRESH.weatherStaleMs}
            cadence="current conditions"
          />
        </section>
      ) : (
        <p className="empty-block">
          <strong className="empty-figure">EMPTY</strong>
          <span> Weather is not shown. Open-Meteo did not return a current observation.</span>
        </p>
      )}

      <div className="grid-2">
        <section className="block">
          <p className="kicker">Demand</p>
          <h3 className="page-h2">Load, with forecasts kept separate</h3>
          <p className="sub">
            Current demand is measured. Hour ahead and day ahead are CAISO forecasts, drawn as their
            own lines.
          </p>
          <div className="chart-box chart-box-legend" style={{ height: 280 }}>
            {demandSeries.length ? (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={demandSeries} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: tick, fontSize: 10 }}
                    interval="preserveStartEnd"
                    minTickGap={28}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tick, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}`}
                    unit=" GW"
                  />
                  <Tooltip
                    contentStyle={{ background: tipBg, border: `1px solid ${grid}`, borderRadius: 2, fontSize: 12 }}
                    formatter={(v) => [`${Number(v).toLocaleString()} MW`, '']}
                  />
                  <Legend
                    verticalAlign="bottom"
                    align="center"
                    iconType="plainline"
                    iconSize={12}
                    wrapperStyle={{ fontSize: 11, paddingTop: 10, width: '100%' }}
                  />
                  <Line type="monotone" dataKey="current" name="Current" stroke="var(--highlight)" strokeWidth={1.75} dot={false} connectNulls />
                  <Line type="monotone" dataKey="hourAhead" name="Hour ahead" stroke="#0369a1" strokeWidth={1.25} dot={false} connectNulls />
                  <Line type="monotone" dataKey="dayAhead" name="Day ahead" stroke="#b45309" strokeWidth={1.25} dot={false} strokeDasharray="4 3" connectNulls />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty-figure">{loading ? 'Loading demand.' : 'EMPTY'}</p>
            )}
          </div>
        </section>

        <section className="block">
          <p className="kicker">Supply</p>
          <h3 className="page-h2">All fuels · today</h3>
          <div className="chart-box chart-box-legend" style={{ height: 340 }}>
            {fuelSeries.length ? (
              <ResponsiveContainer width="100%" height={340}>
                <AreaChart data={fuelSeries} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fill: tick, fontSize: 10 }}
                    interval="preserveStartEnd"
                    minTickGap={28}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tick, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}`}
                  />
                  <Tooltip
                    contentStyle={{ background: tipBg, border: `1px solid ${grid}`, borderRadius: 2, fontSize: 12 }}
                    formatter={(v) => [`${Number(v).toLocaleString()} MW`, '']}
                  />
                  <Legend
                    verticalAlign="bottom"
                    align="center"
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 11, paddingTop: 10, width: '100%', lineHeight: '1.6' }}
                  />
                  <Area type="monotone" dataKey="coal" name="Coal" stackId="1" stroke="#44403c" fill="#44403c" fillOpacity={0.55} />
                  <Area type="monotone" dataKey="gas" name="Gas" stackId="1" stroke="#78716c" fill="#78716c" fillOpacity={0.5} />
                  <Area type="monotone" dataKey="nuclear" name="Nuclear" stackId="1" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.45} />
                  <Area type="monotone" dataKey="hydro" name="Hydro" stackId="1" stroke="#0e7490" fill="#0e7490" fillOpacity={0.45} />
                  <Area type="monotone" dataKey="geothermal" name="Geothermal" stackId="1" stroke="#c2410c" fill="#c2410c" fillOpacity={0.4} />
                  <Area type="monotone" dataKey="biomass" name="Biomass" stackId="1" stroke="#65a30d" fill="#65a30d" fillOpacity={0.4} />
                  <Area type="monotone" dataKey="biogas" name="Biogas" stackId="1" stroke="#4d7c0f" fill="#4d7c0f" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="wind" name="Wind" stackId="1" stroke="#0369a1" fill="#0369a1" fillOpacity={0.5} />
                  <Area type="monotone" dataKey="solar" name="Solar" stackId="1" stroke="#b45309" fill="#b45309" fillOpacity={0.55} />
                  <Area type="monotone" dataKey="batteries" name="Batteries" stackId="1" stroke="#15803d" fill="#15803d" fillOpacity={0.4} />
                  <Area type="monotone" dataKey="imports" name="Imports" stackId="1" stroke="#a8a29e" fill="#a8a29e" fillOpacity={0.35} />
                  <Area type="monotone" dataKey="other" name="Other" stackId="1" stroke="#57534e" fill="#57534e" fillOpacity={0.35} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="empty-figure">{loading ? 'Loading fuel mix.' : 'EMPTY'}</p>
            )}
          </div>
        </section>
      </div>

      <section className="block" style={{ marginTop: '0.5rem' }}>
        <p className="kicker">Sources</p>
        <h3 className="page-h2">All feeds</h3>
        <p className="sub">
          CAISO and Open-Meteo are fetched in the browser through the same-origin proxy. EIA-930 is
          requested from /api/live/eia with the server environment variable EIA_API_KEY. That key is
          not shipped to the browser.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Org</th>
                <th>Status</th>
                <th>Latency</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {(data?.sources ?? []).map((s) => (
                <tr key={s.id}>
                  <td>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 500 }}>
                      {s.name}
                    </a>
                  </td>
                  <td className="muted">{s.organization}</td>
                  <td>
                    <Badge
                      variant={
                        s.status === 'ok'
                          ? 'success'
                          : s.status === 'error'
                            ? 'danger'
                            : s.status === 'skipped'
                              ? 'default'
                              : 'warning'
                      }
                    >
                      {s.status}
                    </Badge>
                  </td>
                  <td className="mono muted">{s.latencyMs != null ? `${s.latencyMs} ms` : '-'}</td>
                  <td className="muted" style={{ fontSize: '0.82rem' }}>
                    {s.message ?? (s.records != null ? `${s.records} rows` : '-')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="footer-line" style={{ marginTop: '1rem' }}>
          Data: California ISO Today&apos;s Outlook and Open-Meteo. EIA-930 is on the national map.
        </p>
      </section>
    </div>
  )
}
