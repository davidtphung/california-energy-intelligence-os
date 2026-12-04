import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BA_ANCHORS } from '../../data/baAnchors'
import { REFRESH } from '../../data/refreshRates'
import { useApp } from '../../context/AppContext'
import { EiaBlocked, fmtNum, LiveStamp } from './LiveStamp'
import { useEia, type EiaHistory } from './useEia'

function msOf(iso: string | null | undefined): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : null
}

export function EiaHistoryPanel({ kind }: { kind: 'demand' | 'balance' }) {
  const { theme } = useApp()
  const [ba, setBa] = useState('')
  const types = kind === 'demand' ? 'D,DF' : 'D,NG,TI'
  const path = `/api/live/eia/history?types=${types}${ba ? `&respondent=${ba}` : ''}`
  const history = useEia<EiaHistory>(path)
  void history.tick

  const tick = theme === 'dark' ? '#8a8478' : '#7a7468'
  const grid = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
  const tipBg = theme === 'dark' ? '#000000' : '#ffffff'
  const series = history.body?.ok ? history.body.series ?? [] : []
  const measured = useMemo(
    () =>
      series.map((p) => ({
        time: p.period.slice(5),
        demand: p.demandMw,
        generation: p.generationMw,
        flow: p.interchangeAbsMw,
        bas: p.demandBaCount,
      })),
    [series]
  )
  const forecast = useMemo(
    () =>
      series
        .filter((p) => p.forecastMw != null)
        .map((p) => ({ time: p.period.slice(5), forecast: p.forecastMw, bas: p.forecastBaCount })),
    [series]
  )
  const latest = series.length ? series[series.length - 1] : null
  const sourceUrl = history.body?.sourceUrl || 'https://www.eia.gov/electricity/gridmonitor/about'
  const blocked = Boolean(history.error) || history.body?.ok === false

  return (
    <div className="fadein t1" id={kind === 'demand' ? 'demand' : 'balance'}>
      <header className="mapcentric-head">
        <div>
          <p className="kicker">{kind === 'demand' ? 'Demand' : 'Balance'}</p>
          <h1 className="page-h2" style={{ marginBottom: 4 }}>
            {kind === 'demand' ? 'Measured hourly demand' : 'Measured demand and generation'}
          </h1>
          <p className="mapcentric-lede">
            {kind === 'demand'
              ? 'History is Form EIA-930 demand (type D). The day-ahead forecast (type DF) is in its own chart and is not mixed into the measured line.'
              : 'History is Form EIA-930 demand (type D) and net generation (type NG). Absolute total interchange is a separate measured series. There is no sample pathway on this page.'}{' '}
            EIA-930 hourly, lag ~1-2h.
            {ba
              ? ` One balancing authority: ${ba}.`
              : ' Sum of reporting balancing authorities. The count on each hour is how many authorities were in that sum.'}
          </p>
        </div>
      </header>

      <label className="sub" style={{ display: 'block', marginBottom: '0.75rem' }}>
        Balancing authority{' '}
        <select value={ba} onChange={(e) => setBa(e.target.value)} aria-label="Balancing authority">
          <option value="">All reporting authorities</option>
          {BA_ANCHORS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id} · {b.name}
            </option>
          ))}
        </select>
      </label>

      <EiaBlocked loading={history.loading && !history.body} error={history.error} code={history.code} />

      {!blocked && latest ? (
        <>
          <div className="metric-strip">
            <div className="metric" style={{ cursor: 'default' }}>
              <span className="metric-label">Latest demand</span>
              <span className="metric-value">
                {latest.demandMw != null ? (
                  <>
                    {fmtNum(latest.demandMw, 0)}
                    <span className="metric-unit">MW</span>
                  </>
                ) : (
                  'EMPTY'
                )}
              </span>
              <span className="metric-hint">{latest.demandBaCount} authorities</span>
            </div>
            {kind === 'balance' ? (
              <div className="metric" style={{ cursor: 'default' }}>
                <span className="metric-label">Latest net generation</span>
                <span className="metric-value">
                  {latest.generationMw != null ? (
                    <>
                      {fmtNum(latest.generationMw, 0)}
                      <span className="metric-unit">MW</span>
                    </>
                  ) : (
                    'EMPTY'
                  )}
                </span>
                <span className="metric-hint">{latest.generationBaCount} authorities</span>
              </div>
            ) : null}
          </div>
          <LiveStamp
            source="EIA-930 region-data"
            href={sourceUrl}
            asOfMs={msOf(latest.periodUtc)}
            staleAfterMs={REFRESH.eiaStaleMs}
            cadence="EIA-930 hourly, lag ~1-2h"
          />
          {history.body?.unitNote ? <p className="sub">{history.body.unitNote}</p> : null}

          <section className="block">
            <p className="kicker">Measured</p>
            <h2 className="page-h2">{kind === 'demand' ? 'Demand' : 'Demand, generation, |interchange|'}</h2>
            <div className="chart-box" style={{ height: 300 }}>
              {measured.length ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={measured} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                    <XAxis dataKey="time" tick={{ fill: tick, fontSize: 10 }} minTickGap={24} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: tick, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={56}
                      tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      contentStyle={{ background: tipBg, border: `1px solid ${grid}`, borderRadius: 2, fontSize: 12 }}
                      formatter={(v, name) => [`${fmtNum(Number(v), 0)} MW`, String(name)]}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="demand" name="Demand" stroke="var(--highlight)" strokeWidth={1.75} dot={false} connectNulls={false} />
                    {kind === 'balance' ? (
                      <Line type="monotone" dataKey="generation" name="Net generation" stroke="#0369a1" strokeWidth={1.5} dot={false} connectNulls={false} />
                    ) : null}
                    {kind === 'balance' ? (
                      <Line type="monotone" dataKey="flow" name="|Interchange| sum" stroke="#78716c" strokeWidth={1.25} dot={false} connectNulls={false} />
                    ) : null}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="empty-figure">EMPTY</p>
              )}
            </div>
          </section>

          {kind === 'demand' ? (
            <section className="block">
              <p className="kicker">Forecast</p>
              <h2 className="page-h2">Day-ahead demand forecast</h2>
              <p className="sub">
                Forecast. Source: EIA-930 type DF, day-ahead demand forecast. This is not a
                measurement and it is not added to the demand line above.
              </p>
              <div className="chart-box" style={{ height: 240 }}>
                {forecast.length ? (
                  <ResponsiveContainer width="100%" height={240}>
                    <LineChart data={forecast} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                      <XAxis dataKey="time" tick={{ fill: tick, fontSize: 10 }} minTickGap={24} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: tick, fontSize: 10 }} axisLine={false} tickLine={false} width={56} />
                      <Tooltip
                        contentStyle={{ background: tipBg, border: `1px solid ${grid}`, borderRadius: 2, fontSize: 12 }}
                        formatter={(v) => [`${fmtNum(Number(v), 0)} MW`, 'Forecast']}
                      />
                      <Line type="monotone" dataKey="forecast" name="Day-ahead forecast" stroke="#b45309" strokeWidth={1.5} strokeDasharray="4 3" dot={false} connectNulls={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="empty-block">
                    <strong className="empty-figure">EMPTY</strong>
                    <span> No day-ahead forecast rows in this pull.</span>
                  </p>
                )}
              </div>
              {forecast.length && latest?.forecastMw != null ? (
                <LiveStamp
                  source="EIA-930 day-ahead demand forecast"
                  href={sourceUrl}
                  asOfMs={msOf(latest.periodUtc)}
                  staleAfterMs={REFRESH.eiaStaleMs}
                  cadence="Forecast. EIA-930 hourly, lag ~1-2h"
                />
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}

      {!blocked && !history.loading && series.length === 0 ? (
        <p className="empty-block">
          <strong className="empty-figure">EMPTY</strong>
          <span> EIA returned no hourly rows for this request.</span>
        </p>
      ) : null}
    </div>
  )
}
