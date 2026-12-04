/**
 * About · how EIS works, sources, and donate (aligned with starlinkatlas About/Donate).
 */

import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'

type AboutTab = 'about' | 'how' | 'sources' | 'donate'

const CRYPTO_METHODS = [
  {
    key: 'btc',
    name: 'Bitcoin',
    network: 'Bitcoin Network',
    address: '3LmGHi5gvPbFYrstbBS5MTbLcQuWEBVBQq',
  },
  {
    key: 'cbbtc',
    name: 'cbBTC',
    network: 'Base Network',
    address: '0xF24594C7023A2a0b6dFb97F07ae1c1eb970a9816',
  },
  {
    key: 'usdc',
    name: 'USDC',
    network: 'Base Network',
    address: '0xb25eb698392eaE827b64EEB9cb124C62Be0D3dD7',
  },
  {
    key: 'eth',
    name: 'Ethereum',
    network: 'Ethereum Network',
    address: '0x1A1c37C145a1EaB58C43F003EBB55C18083b5987',
  },
] as const

function CopyAddress({ address, label }: { address: string; label: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* ignore */
    }
  }
  return (
    <div className="donate-address-row">
      <code className="donate-address" title={address}>
        {address}
      </code>
      <button type="button" className="btn btn-sm" onClick={() => void copy()} aria-label={`Copy ${label} address`}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

function tabFromHash(): AboutTab {
  const raw = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
  // #about/donate or #about?tab=donate
  if (raw.includes('donate')) return 'donate'
  if (raw.includes('sources')) return 'sources'
  if (raw.includes('how')) return 'how'
  return 'about'
}

export function AboutPanel() {
  const { setView } = useApp()
  const [tab, setTab] = useState<AboutTab>(() => tabFromHash())

  useEffect(() => {
    const apply = () => setTab(tabFromHash())
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [])

  const goTab = (id: AboutTab) => {
    setTab(id)
    const hash = id === 'about' ? 'about' : `about/${id}`
    window.history.replaceState(null, '', `#${hash}`)
  }

  return (
    <div id="about" className="about-panel fadein t1">
      <header className="mapcentric-head">
        <div>
          <p className="kicker">About</p>
          <h1 className="page-h2" style={{ marginBottom: 4 }}>
            Energy Intelligence System
          </h1>
          <p className="mapcentric-lede">
            Map-first tools for US electricity: live grid metrics, construction pipelines, utility
            footprints, future balance, assets, fuels, and policy.
          </p>
        </div>
      </header>

      <div className="gmap-mode" role="tablist" aria-label="About sections" style={{ marginBottom: '1rem' }}>
        {(
          [
            ['about', 'About'],
            ['how', 'How it works'],
            ['sources', 'Sources'],
            ['donate', 'Donate'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => goTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <section className="block about-section">
          <h2 className="page-h2">What this is</h2>
          <p className="sub" style={{ maxWidth: '40rem' }}>
            EIS is a browser-based energy intelligence workspace. The Map shows Form EIA-930 hourly
            balancing-authority data and the live CAISO outlook. Demand and Balance show that same
            measured history. State pages show EIA annual profiles. A tile with no source is EMPTY.
          </p>
          <p className="sub" style={{ maxWidth: '40rem' }}>
            Nothing here is a substitute for official filings, real-time SCADA, or a utility IRP.
            The thesis library is a catalog with a named source and date. #test is a labeled
            simulator and is not a measurement.
          </p>
          <div className="btn-row" style={{ marginTop: '1rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setView('map')
                window.history.replaceState(null, '', '#map')
              }}
            >
              Open Map
            </button>
            <button type="button" className="btn btn-sm" onClick={() => goTab('how')}>
              How it works
            </button>
            <button type="button" className="btn btn-sm" onClick={() => goTab('sources')}>
              Sources
            </button>
            <button type="button" className="btn btn-sm" onClick={() => goTab('donate')}>
              Donate
            </button>
          </div>
          <p className="footer-line" style={{ marginTop: '1.5rem' }}>
            Built by{' '}
            <a href="https://x.com/davidtphung" target="_blank" rel="noopener noreferrer">
              David T Phung
            </a>
            {' · '}
            <a href="https://eis.davidtphung.com" target="_blank" rel="noopener noreferrer">
              eis.davidtphung.com
            </a>
          </p>
        </section>
      )}

      {tab === 'how' && (
        <section className="block about-section">
          <h2 className="page-h2">How it works</h2>
          <ol className="about-steps">
            <li>
              <strong>Map first.</strong> Start on Map. Load, generation, and interchange are the
              latest EIA-930 hour, or EMPTY if the server key is missing. CAISO fuel mix sits under
              the map.
            </li>
            <li>
              <strong>Demand.</strong> Measured EIA-930 demand (type D). The day-ahead forecast
              (type DF) is a separate chart and is labeled forecast.
            </li>
            <li>
              <strong>Balance.</strong> Measured EIA-930 demand, net generation, and absolute total
              interchange. No sample pathway.
            </li>
            <li>
              <strong>USA.</strong> EIA State Electricity Profiles: summer capacity, generation,
              clean share, and trade, each with a period. California also shows the live CAISO panel.
            </li>
            <li>
              <strong>Assets, fuels, policy, scenarios.</strong> Unsourced sample catalogs are
              EMPTY. They come back only with a named primary source and an as-of date.
            </li>
            <li>
              <strong>Thesis.</strong> Catalog, as of June 22, 2026, source Chronometer Letter III
              (Got Gas), plus related papers with their own years and URLs.
            </li>
            <li>
              <strong>#test.</strong> A simulated national graph kept for development. The banner
              says TEST DATA. It is not the live map.
            </li>
          </ol>
          <p className="sub" style={{ maxWidth: '40rem', marginTop: '1rem' }}>
            Dark mode and reduced-motion preferences are respected. Role views stay on the labeled
            #test map. They do not change the EIA-930 figures.
          </p>
        </section>
      )}

      {tab === 'sources' && (
        <section className="block about-section">
          <h2 className="page-h2">Sources &amp; methods</h2>
          <p className="sub" style={{ maxWidth: '40rem' }}>
            Live tiles name a source and an as-of time. A missing key or a failed pull stays EMPTY.
          </p>
          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Feed</th>
                  <th>Update rate now</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>National map</td>
                  <td>EIA-930 hourly, lag about 1-2 hours. Edge cache about 300 s.</td>
                  <td>Form EIA-930 via /api/live/eia. Server env EIA_API_KEY. The key is not sent to the browser.</td>
                </tr>
                <tr>
                  <td>CAISO Today&apos;s Outlook</td>
                  <td>Every 15 s when the tab is open, 90 s when hidden. Edge cache about 10 s. Stale after 10 min.</td>
                  <td>CAISO public CSV via /api/live/caiso</td>
                </tr>
                <tr>
                  <td>CA weather (Open-Meteo)</td>
                  <td>Same pull cycle as CAISO. Stale after 30 min. Shown even if the fuel table fails.</td>
                  <td>open-meteo.com</td>
                </tr>
                <tr>
                  <td>Demand / Balance</td>
                  <td>EIA-930 history. Forecast is a separate labeled series.</td>
                  <td>Form EIA-930. EMPTY if EIA_API_KEY is not set.</td>
                </tr>
                <tr>
                  <td>USA state profiles</td>
                  <td>Annual catalog. The period year is the as-of label.</td>
                  <td>EIA State Electricity Profiles</td>
                </tr>
                <tr>
                  <td>Thesis</td>
                  <td>Catalog, as of June 22, 2026</td>
                  <td>Chronometer Letter III (Got Gas) and the cited papers</td>
                </tr>
                <tr>
                  <td>#test map</td>
                  <td>Every 0.8 s, labeled TEST DATA</td>
                  <td>Simulated graph. Not a measurement. Not the default map.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Domain</th>
                  <th>Reference sources</th>
                  <th>In this app</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Generation &amp; capacity</td>
                  <td>EIA-860 / 860m, EIA Electric Power Monthly, plant operator reports</td>
                  <td>State profile page when EIA returns Table 1 and Table 4. Assets catalog is EMPTY.</td>
                </tr>
                <tr>
                  <td>Operations &amp; markets</td>
                  <td>CAISO OASIS, ERCOT, PJM, MISO, SPP, NYISO, ISO-NE public dashboards</td>
                  <td>EIA-930 hourly map. CAISO outlook under the map and on #state/CA.</td>
                </tr>
                <tr>
                  <td>Grid structure</td>
                  <td>NERC, FERC, ISO/RTO about pages, EIA-861 utility lists</td>
                  <td>EMPTY. The old intertie MW schematic had no per-figure source.</td>
                </tr>
                <tr>
                  <td>Demand outlook</td>
                  <td>EIA AEO, NREL, ISO load forecasts, IRPs</td>
                  <td>Demand and Balance show EIA-930 history, or EMPTY.</td>
                </tr>
                <tr>
                  <td>Fossil / fuels</td>
                  <td>EIA petroleum, natural gas, coal historical series</td>
                  <td>EMPTY. The fuels tab sample series had no per-figure source.</td>
                </tr>
                <tr>
                  <td>Hydro &amp; plants</td>
                  <td>USACE, USBR, TVA, BPA, EIA plant inventory</td>
                  <td>EMPTY. Plant nameplate samples are not shown.</td>
                </tr>
                <tr>
                  <td>Policy</td>
                  <td>Federal statutes, FERC, state PUCs, local ordinances (summaries)</td>
                  <td>EMPTY until each row has a primary source URL and date.</td>
                </tr>
                <tr>
                  <td>Trade / transfers</td>
                  <td>EIA state-to-state electricity, intertie public ratings</td>
                  <td>State trade from EIA source and disposition, or EMPTY. Intertie MW samples are not shown.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <h3 className="page-h2" style={{ fontSize: '1.05rem', marginTop: '1.25rem' }}>
            Limitations
          </h3>
          <ul className="about-steps" style={{ listStyle: 'disc', paddingLeft: '1.25rem' }}>
            <li>Not real-time SCADA or billing-grade metering.</li>
            <li>EIA-930 is hourly and lags about 1 to 2 hours. The label on the map says so.</li>
            <li>A CAISO forecast reported as 0 is shown as EMPTY.</li>
            <li>National load is a sum of reporting balancing authorities at one shared hour, with the count shown.</li>
            <li>Only California, Texas, and New York are treated as a single EIA-930 authority (CISO, ERCO, NYIS). That hourly reading is not an annual state peak.</li>
          </ul>
          <p className="sub" style={{ maxWidth: '40rem', marginTop: '1rem' }}>
            Official portals:{' '}
            <a href="https://www.eia.gov" target="_blank" rel="noopener noreferrer">
              eia.gov
            </a>
            {' · '}
            <a href="https://www.caiso.com" target="_blank" rel="noopener noreferrer">
              caiso.com
            </a>
            {' · '}
            <a href="https://www.ferc.gov" target="_blank" rel="noopener noreferrer">
              ferc.gov
            </a>
            {' · '}
            <a href="https://www.nerc.com" target="_blank" rel="noopener noreferrer">
              nerc.com
            </a>
          </p>
        </section>
      )}

      {tab === 'donate' && (
        <section className="block about-section donate-section">
          <p className="kicker">Support</p>
          <h2 className="page-h2">Support Energy Intelligence System</h2>
          <p className="sub" style={{ maxWidth: '36rem' }}>
            Independent energy software. No ads, no paywalls, no corporate sponsors, no user
            tracking. Your contribution funds development, data, and hosting.
          </p>

          <p className="kicker" style={{ marginTop: '1.25rem' }}>
            Donation methods
          </p>

          <a
            className="donate-method-card"
            href="https://venmo.com/davidtphung"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="donate-method-badge" aria-hidden>
              V
            </span>
            <span className="donate-method-body">
              <strong>Venmo</strong>
              <span className="muted">@davidtphung</span>
            </span>
            <span className="donate-method-ext muted" aria-hidden>
              ↗
            </span>
          </a>

          <div className="donate-crypto-list">
            {CRYPTO_METHODS.map((m) => (
              <div key={m.key} className="donate-crypto-card">
                <div className="donate-crypto-head">
                  <strong>{m.name}</strong>
                  <span className="muted">{m.network}</span>
                </div>
                <CopyAddress address={m.address} label={m.name} />
              </div>
            ))}
          </div>

          <div className="donate-important">
            <p className="kicker">Important</p>
            <ul className="about-steps" style={{ listStyle: 'disc', paddingLeft: '1.25rem' }}>
              <li>Donations are voluntary and non-refundable.</li>
              <li>
                Crypto transactions are irreversible. Please double-check every address before
                sending.
              </li>
              <li>This is not a 501(c)(3) nonprofit. Contributions are not tax deductible.</li>
            </ul>
          </div>

          <p className="footer-line" style={{ marginTop: '1.25rem' }}>
            Questions or feedback?{' '}
            <a href="https://x.com/davidtphung" target="_blank" rel="noopener noreferrer">
              @davidtphung
            </a>{' '}
            on X.
          </p>
        </section>
      )}
    </div>
  )
}
