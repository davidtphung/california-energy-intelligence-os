/**
 * Unsourced sample figures are not rendered.
 * A catalog number can come back only with a named primary source and an as-of date.
 */

export type EmptiedView = {
  kicker: string
  title: string
  removed: string[]
}

export const EMPTIED: Record<string, EmptiedView> = {
  portfolios: {
    kicker: 'Assets',
    title: 'Plant and portfolio catalog',
    removed: [
      'Portfolio nameplate MW and sample output MW',
      'US plant and hydro nameplate MW and sample output rings',
      'Technology and state rollup GW',
    ],
  },
  fossil: {
    kicker: 'Fuels',
    title: 'Fossil and natural gas series',
    removed: [
      'Oil, gas, and coal historical sample series',
      'State dry-gas production Bcf and year-over-year percents',
      'LNG capacity Bcf/d and export mix',
    ],
  },
  scenarios: {
    kicker: 'Scenarios',
    title: 'Scenario planner',
    removed: [
      'Preset pathway MW for 2030, 2035, and 2045',
      'Mock KPI outputs from sample assumptions',
    ],
  },
  policy: {
    kicker: 'Policy',
    title: 'Policy catalog',
    removed: [
      'Statute and tariff entries labeled as an educational sample, without a per-row primary source URL',
    ],
  },
  consistency: {
    kicker: 'Consistency',
    title: 'Source consistency bands',
    removed: [
      'Capacity factor, firm credit, diurnal swing, and forecast-error percents',
    ],
  },
  'data-engineering': {
    kicker: 'Data',
    title: 'Data engineering sample',
    removed: ['Sample pipeline log, quality counts, and mock entity rows'],
  },
  developer: {
    kicker: 'Developer',
    title: 'Developer sample registry',
    removed: ['Mock metric registry and sample API tables'],
  },
  grid: {
    kicker: 'Grid',
    title: 'Intertie schematic',
    removed: [
      'Transfer capability MW samples',
      'Clocked intertie utilization percent',
      'AI 2030 sample peak on the intertie panel',
    ],
  },
  build: {
    kicker: 'Construction',
    title: 'Construction map',
    removed: ['Project nameplate MW and COD years that were public-scale samples'],
  },
  future: {
    kicker: 'Future',
    title: 'Future balance path',
    removed: ['Firm-supply and deficit sample path through 2045', 'National source-gap GW'],
  },
}

export function EmptiedCatalog({ view }: { view: string }) {
  const item = EMPTIED[view] ?? {
    kicker: 'Catalog',
    title: 'Unsourced figures',
    removed: ['Sample numbers that were not tied to a named source and date'],
  }
  return (
    <section className="block fadein t1" id={`emptied-${view}`}>
      <p className="kicker">{item.kicker}</p>
      <h1 className="page-h2">{item.title}</h1>
      <p className="empty-block">
        <strong className="empty-figure">EMPTY</strong>
        <span>
          {' '}
          These figures were unsourced samples. They are not shown, so they cannot be read as live.
          A figure can return here only with a named primary source and an as-of date, labeled
          catalog.
        </span>
      </p>
      <ul className="about-steps">
        {item.removed.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  )
}
