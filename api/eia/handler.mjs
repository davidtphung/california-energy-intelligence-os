/**
 * Server-side EIA Open Data v2. The API key stays in EIA_API_KEY.
 * Never put the key in a response, a log line, or a URL returned to the browser.
 */

const EIA_ORIGIN = 'https://api.eia.gov/v2/'
const CACHE_MS = 300_000
const cache = new Map()

export const EIA_REGION_URL = 'https://www.eia.gov/opendata/browser/electricity/rto/region-data'
export const EIA_INTERCHANGE_URL =
  'https://www.eia.gov/opendata/browser/electricity/rto/interchange-data'
export const EIA_GRID_URL = 'https://www.eia.gov/electricity/gridmonitor/about'
export const EIA_SUMMARY_URL =
  'https://www.eia.gov/opendata/browser/electricity/state-electricity-profiles/summary'
export const EIA_CAPABILITY_URL =
  'https://www.eia.gov/opendata/browser/electricity/state-electricity-profiles/capability'
export const EIA_DISPOSITION_URL =
  'https://www.eia.gov/opendata/browser/electricity/state-electricity-profiles/source-disposition'
export const EIA_GENERATION_URL =
  'https://www.eia.gov/opendata/browser/electricity/electric-power-operational-data'
export const EIA_STATE_PAGE = 'https://www.eia.gov/electricity/state/'

const REGION_TYPES = new Set(['D', 'NG', 'TI', 'DF'])
const CLEAN_FUEL_IDS = new Set(['NUC', 'HYC', 'WND', 'SUN', 'GEO', 'WWW', 'WAS', 'ORW', 'WAT'])
const DROP_FUEL_IDS = new Set(['ALL', 'TOT', 'TOTAL'])

export function numOrNull(v) {
  if (v == null || v === '' || v === 'w' || v === 'W' || v === '*') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function field(row, ...names) {
  if (!row || typeof row !== 'object') return null
  for (const n of names) {
    if (row[n] != null && row[n] !== '') return row[n]
  }
  const keys = Object.keys(row)
  for (const n of names) {
    const hit = keys.find((k) => k.toLowerCase() === n.toLowerCase())
    if (hit && row[hit] != null && row[hit] !== '') return row[hit]
  }
  return null
}

export function periodToUtc(period) {
  const m = String(period ?? '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})(?::(\d{2}))?/)
  if (!m) return null
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +(m[5] || 0))).toISOString()
}

function stateCode(row) {
  const raw = field(row, 'stateID', 'stateId', 'stateid', 'state', 'location')
  if (raw == null) return null
  const s = String(raw).trim().toUpperCase()
  return /^[A-Z]{2}$/.test(s) ? s : null
}

function sumMap(map) {
  let s = 0
  for (const v of map.values()) s += v
  return map.size ? s : null
}

function sumAbsMap(map) {
  let s = 0
  for (const v of map.values()) s += Math.abs(v)
  return map.size ? s : null
}

/**
 * Latest D / NG / TI / DF per balancing authority, plus a shared-hour sum.
 * Values such as -4044 are kept. Forecast (DF) is not added into demand.
 */
export function aggregateRegionRows(rows) {
  const items = []
  for (const r of rows || []) {
    const type = String(field(r, 'type') ?? '')
    if (!REGION_TYPES.has(type)) continue
    const value = numOrNull(field(r, 'value'))
    if (value == null) continue
    const respondent = String(field(r, 'respondent') ?? '').trim()
    const period = String(field(r, 'period') ?? '')
    if (!respondent || !period) continue
    items.push({
      period,
      respondent,
      name: String(field(r, 'respondent-name', 'respondentName') ?? respondent),
      type,
      value,
      units: field(r, 'value-units', 'valueUnits'),
    })
  }

  const latest = new Map()
  for (const it of items) {
    const k = `${it.respondent}|${it.type}`
    const prev = latest.get(k)
    if (!prev || it.period > prev.period) latest.set(k, it)
  }

  const bas = new Map()
  for (const it of latest.values()) {
    let ba = bas.get(it.respondent)
    if (!ba) {
      ba = {
        id: it.respondent,
        name: it.name,
        demand: null,
        generation: null,
        interchange: null,
        forecast: null,
      }
      bas.set(it.respondent, ba)
    }
    const point = {
      value: it.value,
      period: it.period,
      periodUtc: periodToUtc(it.period),
      units: it.units,
    }
    if (it.type === 'D') ba.demand = point
    else if (it.type === 'NG') ba.generation = point
    else if (it.type === 'TI') ba.interchange = point
    else ba.forecast = point
  }

  const demandByPeriod = new Map()
  const genByPeriod = new Map()
  const tiByPeriod = new Map()
  for (const it of items) {
    const dest = it.type === 'D' ? demandByPeriod : it.type === 'NG' ? genByPeriod : it.type === 'TI' ? tiByPeriod : null
    if (!dest) continue
    if (!dest.has(it.period)) dest.set(it.period, new Map())
    dest.get(it.period).set(it.respondent, it.value)
  }

  let bestCount = 0
  for (const m of demandByPeriod.values()) bestCount = Math.max(bestCount, m.size)
  const threshold = Math.max(1, Math.floor(bestCount * 0.8))
  const periods = [...demandByPeriod.keys()].sort()
  let chosen = null
  for (let i = periods.length - 1; i >= 0; i--) {
    if (demandByPeriod.get(periods[i]).size >= threshold) {
      chosen = periods[i]
      break
    }
  }

  const demandMap = chosen ? demandByPeriod.get(chosen) : new Map()
  const genMap = chosen && genByPeriod.get(chosen) ? genByPeriod.get(chosen) : new Map()
  const tiMap = chosen && tiByPeriod.get(chosen) ? tiByPeriod.get(chosen) : new Map()

  return {
    balancingAuthorities: [...bas.values()].sort((a, b) => a.id.localeCompare(b.id)),
    sharedHour: chosen
      ? {
          period: chosen,
          periodUtc: periodToUtc(chosen),
          demandMw: sumMap(demandMap),
          generationMw: sumMap(genMap),
          interchangeAbsMw: sumAbsMap(tiMap),
          demandBaCount: demandMap.size,
          generationBaCount: genMap.size,
          interchangeBaCount: tiMap.size,
        }
      : null,
    units: items[0]?.units ?? null,
    rowCount: items.length,
  }
}

export function aggregateInterchange(rows) {
  const parsed = []
  for (const r of rows || []) {
    const value = numOrNull(field(r, 'value'))
    const from = String(field(r, 'fromba') ?? '').trim()
    const to = String(field(r, 'toba') ?? '').trim()
    const period = String(field(r, 'period') ?? '')
    if (value == null || !from || !to || !period) continue
    parsed.push({
      period,
      from,
      fromName: String(field(r, 'fromba-name', 'frombaName') ?? from),
      to,
      toName: String(field(r, 'toba-name', 'tobaName') ?? to),
      value,
      units: field(r, 'value-units', 'valueUnits'),
    })
  }
  if (!parsed.length) {
    return { period: null, periodUtc: null, pairs: [], units: null }
  }
  const counts = new Map()
  for (const p of parsed) counts.set(p.period, (counts.get(p.period) || 0) + 1)
  let best = 0
  for (const n of counts.values()) best = Math.max(best, n)
  const threshold = Math.max(1, Math.floor(best * 0.8))
  const periods = [...counts.keys()].sort()
  let chosen = periods[periods.length - 1]
  for (let i = periods.length - 1; i >= 0; i--) {
    if (counts.get(periods[i]) >= threshold) {
      chosen = periods[i]
      break
    }
  }
  const pairs = parsed.filter((p) => p.period === chosen)
  return {
    period: chosen,
    periodUtc: periodToUtc(chosen),
    pairs,
    units: pairs[0]?.units ?? null,
  }
}

export function historySeries(rows) {
  const byPeriod = new Map()
  for (const r of rows || []) {
    const type = String(field(r, 'type') ?? '')
    if (!REGION_TYPES.has(type)) continue
    const value = numOrNull(field(r, 'value'))
    const period = String(field(r, 'period') ?? '')
    const id = String(field(r, 'respondent') ?? '').trim()
    if (value == null || !period || !id) continue
    if (!byPeriod.has(period)) {
      byPeriod.set(period, {
        period,
        demand: new Map(),
        generation: new Map(),
        interchange: new Map(),
        forecast: new Map(),
        units: field(r, 'value-units', 'valueUnits'),
      })
    }
    const bucket = byPeriod.get(period)
    const dest =
      type === 'D' ? bucket.demand : type === 'NG' ? bucket.generation : type === 'TI' ? bucket.interchange : bucket.forecast
    dest.set(id, value)
  }
  return [...byPeriod.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((p) => ({
      period: p.period,
      periodUtc: periodToUtc(p.period),
      demandMw: sumMap(p.demand),
      demandBaCount: p.demand.size,
      generationMw: sumMap(p.generation),
      generationBaCount: p.generation.size,
      interchangeAbsMw: sumAbsMap(p.interchange),
      interchangeBaCount: p.interchange.size,
      forecastMw: sumMap(p.forecast),
      forecastBaCount: p.forecast.size,
      units: p.units,
    }))
}

function isTotalProducer(row) {
  const id = String(field(row, 'producertypeid', 'producerTypeid') ?? '').toUpperCase()
  const name = String(
    field(row, 'producer-type-name', 'producertypeName', 'producerTypeName') ?? ''
  ).toLowerCase()
  if (id === 'ALL' || id === 'TOT' || id === '99') return true
  return name.includes('total')
}

function fuelId(row) {
  return String(field(row, 'fueltypeid', 'fuelTypeid', 'energysourceid', 'energySourceId') ?? '')
    .trim()
    .toUpperCase()
}

function fuelName(row) {
  return String(
    field(
      row,
      'fuelTypeDescription',
      'fueltypeDescription',
      'fuel-type-desc',
      'energy-source-desc',
      'energySourceDescription'
    ) ?? ''
  )
}

function isPumped(id, desc) {
  return id === 'HPS' || desc.toLowerCase().includes('pumped')
}

function isTotalFuel(id, desc) {
  const d = desc.toLowerCase().trim()
  return DROP_FUEL_IDS.has(id) || d === 'total' || d.startsWith('total ')
}

function isCleanFuel(id, desc) {
  const d = desc.toLowerCase()
  if (!d && CLEAN_FUEL_IDS.has(id)) return true
  if (d.includes('pumped') || d.includes('natural gas') || d.includes('coal') || d.includes('petroleum')) {
    return false
  }
  if (/nuclear|conventional hydro|hydroelectric|wind|solar|geothermal|biomass|wood/.test(d)) return true
  return CLEAN_FUEL_IDS.has(id)
}

function latestByState(rows) {
  const best = new Map()
  for (const row of rows || []) {
    const code = stateCode(row)
    const period = String(field(row, 'period') ?? '')
    if (!code || !period) continue
    const prev = best.get(code)
    if (!prev || period > prev.period) best.set(code, { period, rows: [row] })
    else if (period === prev.period) prev.rows.push(row)
  }
  return best
}

export function buildStateProfiles({ summaryRows, capabilityRows, dispositionRows, generationRows }) {
  const summary = latestByState(summaryRows)
  const capability = latestByState(capabilityRows)
  const disposition = latestByState(dispositionRows)
  const generation = latestByState(generationRows)
  const codes = new Set([...summary.keys(), ...capability.keys(), ...disposition.keys(), ...generation.keys()])
  const states = {}

  for (const code of codes) {
    const s = summary.get(code)
    const sRow = s?.rows?.[0]
    const d = disposition.get(code)
    const dRow = d?.rows?.[0]
    const g = generation.get(code)
    let clean = 0
    let total = 0
    let sawGen = false
    const fuels = []
    for (const row of g?.rows ?? []) {
      const id = fuelId(row)
      const name = fuelName(row)
      if (isTotalFuel(id, name) || isPumped(id, name)) continue
      const value = numOrNull(field(row, 'generation'))
      if (value == null) continue
      sawGen = true
      total += value
      const cleanRow = isCleanFuel(id, name)
      if (cleanRow) clean += value
      fuels.push({
        id: id || null,
        name: name || id || 'unlabeled',
        generationThousandMwh: value,
        clean: cleanRow,
      })
    }

    let bySource = null
    let bySourceNote = null
    const cap = capability.get(code)
    if (cap) {
      const totalRows = cap.rows.filter(isTotalProducer)
      if (!totalRows.length) {
        bySourceNote =
          'Capability rows for this state did not include a total electric power industry sector, so the source split is empty.'
      } else {
        bySource = []
        for (const row of totalRows) {
          const id = fuelId(row)
          const name = fuelName(row)
          if (isTotalFuel(id, name)) continue
          const mw = numOrNull(field(row, 'capability'))
          if (mw == null) continue
          bySource.push({ id: id || null, name: name || id || 'unlabeled', capabilityMw: mw })
        }
        bySource.sort((a, b) => b.capabilityMw - a.capabilityMw)
      }
    }

    states[code] = {
      capacityMw: sRow ? numOrNull(field(sRow, 'net-summer-capacity')) : null,
      capacityPeriod: s?.period ?? null,
      generationThousandMwh: sRow ? numOrNull(field(sRow, 'net-generation')) : null,
      generationPeriod: s?.period ?? null,
      primeSource: sRow ? field(sRow, 'prime-source') : null,
      cleanSharePct: sawGen && total > 0 ? Math.round((clean / total) * 1000) / 10 : null,
      cleanThousandMwh: sawGen ? clean : null,
      generationMixThousandMwh: sawGen ? total : null,
      cleanSharePeriod: g?.period ?? null,
      fuels,
      bySource,
      bySourceNote,
      bySourcePeriod: cap?.period ?? null,
      trade: dRow
        ? {
            period: d.period,
            netInterstateTradeMillionKwh: numOrNull(field(dRow, 'net-interstate-trade')),
            internationalImportsMillionKwh: numOrNull(field(dRow, 'total-international-imports')),
            internationalExportsMillionKwh: numOrNull(field(dRow, 'total-international-exports')),
          }
        : null,
    }
  }

  return states
}

function jsonResult(status, body, cacheOk) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheOk
        ? 'public, s-maxage=300, stale-while-revalidate=120'
        : 'no-store',
    },
    body,
  }
}

function keyMissing() {
  return jsonResult(
    503,
    {
      ok: false,
      error: 'EIA key not set',
      code: 'EIA_KEY_MISSING',
    },
    false
  )
}

export async function eiaFetch(route, params, env, fetchImpl = fetch) {
  const key = env?.EIA_API_KEY
  if (key == null || !String(key).trim()) {
    return { ok: false, status: 503, error: 'EIA key not set', code: 'EIA_KEY_MISSING' }
  }
  const url = new URL(String(route).replace(/^\//, ''), EIA_ORIGIN)
  for (const [k, v] of Object.entries(params)) {
    if (v == null) continue
    if (Array.isArray(v)) {
      for (const item of v) url.searchParams.append(k, String(item))
    } else url.searchParams.set(k, String(v))
  }
  url.searchParams.set('api_key', String(key).trim())
  let res
  try {
    res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    })
  } catch (e) {
    return {
      ok: false,
      status: 502,
      error: e instanceof Error ? e.message : 'EIA request failed',
      code: 'EIA_UPSTREAM',
    }
  }
  const text = await res.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  if (!res.ok || !json?.response) {
    return {
      ok: false,
      status: 502,
      error: json?.error?.message || `EIA HTTP ${res.status}`,
      code: json?.error?.code || 'EIA_UPSTREAM',
    }
  }
  return { ok: true, status: 200, rows: json.response.data ?? [] }
}

function cached(key) {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() > hit.exp) {
    cache.delete(key)
    return null
  }
  return hit.value
}

function store(key, value) {
  cache.set(key, { exp: Date.now() + CACHE_MS, value })
}

function hourlyParams(types, respondent) {
  const params = {
    frequency: 'hourly',
    'data[0]': 'value',
    'facets[type][]': types,
    'sort[0][column]': 'period',
    'sort[0][direction]': 'desc',
    offset: '0',
    length: '5000',
  }
  if (respondent) params['facets[respondent][]'] = respondent
  return params
}

function safeRespondent(raw) {
  if (!raw) return null
  const s = String(raw).trim().toUpperCase()
  return /^[A-Z0-9]{2,8}$/.test(s) ? s : null
}

function regionMeta(extra = {}) {
  return {
    ok: true,
    label: 'EIA-930 hourly, lag ~1-2h',
    source: 'Form EIA-930 via EIA Open Data v2',
    sourceUrl: EIA_REGION_URL,
    gridMonitorUrl: EIA_GRID_URL,
    unitNote:
      'EIA reports the hourly value as megawatthours. One megawatthour in the hour is average megawatts.',
    fetchedAt: new Date().toISOString(),
    ...extra,
  }
}

async function loadRegions(env, fetchImpl) {
  const hit = cached('regions')
  if (hit) return hit
  const pulled = await eiaFetch(
    'electricity/rto/region-data/data/',
    hourlyParams(['D', 'NG', 'TI', 'DF']),
    env,
    fetchImpl
  )
  if (!pulled.ok) return jsonResult(pulled.status, { ok: false, error: pulled.error, code: pulled.code }, false)
  const agg = aggregateRegionRows(pulled.rows)
  const body = regionMeta({
    ...agg,
    interchangeUrl: EIA_INTERCHANGE_URL,
  })
  const out = jsonResult(200, body, true)
  store('regions', out)
  return out
}

async function loadInterchange(env, fetchImpl) {
  const hit = cached('interchange')
  if (hit) return hit
  const pulled = await eiaFetch(
    'electricity/rto/interchange-data/data/',
    {
      frequency: 'hourly',
      'data[0]': 'value',
      'sort[0][column]': 'period',
      'sort[0][direction]': 'desc',
      offset: '0',
      length: '5000',
    },
    env,
    fetchImpl
  )
  if (!pulled.ok) return jsonResult(pulled.status, { ok: false, error: pulled.error, code: pulled.code }, false)
  const agg = aggregateInterchange(pulled.rows)
  const out = jsonResult(
    200,
    {
      ok: true,
      label: 'EIA-930 hourly, lag ~1-2h',
      source: 'Form EIA-930 interchange via EIA Open Data v2',
      sourceUrl: EIA_INTERCHANGE_URL,
      unitNote:
        'Positive value means the from balancing authority is exporting. Shown as megawatts (hourly megawatthours).',
      fetchedAt: new Date().toISOString(),
      ...agg,
    },
    true
  )
  store('interchange', out)
  return out
}

async function loadHistory(url, env, fetchImpl) {
  const types = (url.searchParams.get('types') || 'D,DF')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((t) => REGION_TYPES.has(t))
  const respondent = safeRespondent(url.searchParams.get('respondent'))
  if (url.searchParams.get('respondent') && !respondent) {
    return jsonResult(400, { ok: false, error: 'Bad respondent code', code: 'BAD_REQUEST' }, false)
  }
  const useTypes = types.length ? types : ['D']
  const cacheKey = `history:${useTypes.join(',')}:${respondent || '*'}`
  const hit = cached(cacheKey)
  if (hit) return hit
  const pulled = await eiaFetch(
    'electricity/rto/region-data/data/',
    hourlyParams(useTypes, respondent),
    env,
    fetchImpl
  )
  if (!pulled.ok) return jsonResult(pulled.status, { ok: false, error: pulled.error, code: pulled.code }, false)
  const out = jsonResult(
    200,
    regionMeta({
      respondent: respondent,
      types: useTypes,
      series: historySeries(pulled.rows),
      measuredTypes: useTypes.filter((t) => t !== 'DF'),
      forecastTypes: useTypes.filter((t) => t === 'DF'),
    }),
    true
  )
  store(cacheKey, out)
  return out
}

async function loadStates(env, fetchImpl) {
  const hit = cached('states')
  if (hit) return hit
  if (env?.EIA_API_KEY == null || !String(env.EIA_API_KEY).trim()) return keyMissing()

  const [summary, capability, disposition, generation] = await Promise.all([
    eiaFetch(
      'electricity/state-electricity-profiles/summary/data/',
      {
        frequency: 'annual',
        'data[0]': 'net-summer-capacity',
        'data[1]': 'net-generation',
        'data[2]': 'prime-source',
        'sort[0][column]': 'period',
        'sort[0][direction]': 'desc',
        offset: '0',
        length: '5000',
      },
      env,
      fetchImpl
    ),
    eiaFetch(
      'electricity/state-electricity-profiles/capability/data/',
      {
        frequency: 'annual',
        'data[0]': 'capability',
        'sort[0][column]': 'period',
        'sort[0][direction]': 'desc',
        offset: '0',
        length: '5000',
      },
      env,
      fetchImpl
    ),
    eiaFetch(
      'electricity/state-electricity-profiles/source-disposition/data/',
      {
        frequency: 'annual',
        'data[0]': 'net-interstate-trade',
        'data[1]': 'total-international-imports',
        'data[2]': 'total-international-exports',
        'sort[0][column]': 'period',
        'sort[0][direction]': 'desc',
        offset: '0',
        length: '5000',
      },
      env,
      fetchImpl
    ),
    eiaFetch(
      'electricity/electric-power-operational-data/data/',
      {
        frequency: 'annual',
        'data[0]': 'generation',
        'facets[sectorid][]': '99',
        'sort[0][column]': 'period',
        'sort[0][direction]': 'desc',
        offset: '0',
        length: '5000',
      },
      env,
      fetchImpl
    ),
  ])

  const warnings = []
  for (const [name, pulled] of [
    ['summary', summary],
    ['capability', capability],
    ['source-disposition', disposition],
    ['generation', generation],
  ]) {
    if (!pulled.ok) warnings.push({ dataset: name, error: pulled.error, code: pulled.code })
  }
  if (warnings.length === 4) {
    const first = warnings[0]
    return jsonResult(502, { ok: false, error: first.error, code: first.code || 'EIA_UPSTREAM', warnings }, false)
  }

  const states = buildStateProfiles({
    summaryRows: summary.ok ? summary.rows : [],
    capabilityRows: capability.ok ? capability.rows : [],
    dispositionRows: disposition.ok ? disposition.rows : [],
    generationRows: generation.ok ? generation.rows : [],
  })

  const out = jsonResult(
    200,
    {
      ok: true,
      label: 'EIA State Electricity Profiles, annual',
      source: 'EIA State Electricity Profiles and electric power operational data',
      sourceUrl: EIA_STATE_PAGE,
      fetchedAt: new Date().toISOString(),
      units: {
        capacity:
          'net-summer-capacity from State Electricity Profiles Table 1, megawatts',
        generation:
          'net-generation from State Electricity Profiles Table 1, thousand megawatthours',
        trade:
          'source-disposition columns from State Electricity Profiles Table 10, million kilowatthours',
        cleanShare:
          'generation mix from electric-power-operational-data, annual, sector 99, thousand megawatthours. Pumped storage is left out of the share.',
        capability:
          'capability from State Electricity Profiles Table 4, net summer capacity megawatts, total sector only',
      },
      sources: [
        { id: 'summary', url: EIA_SUMMARY_URL },
        { id: 'capability', url: EIA_CAPABILITY_URL },
        { id: 'source-disposition', url: EIA_DISPOSITION_URL },
        { id: 'generation', url: EIA_GENERATION_URL },
      ],
      warnings,
      states,
    },
    true
  )
  store('states', out)
  return out
}

export async function handleEiaRequest(rawUrl, env = process.env, fetchImpl = fetch) {
  const url = new URL(rawUrl || '/api/live/eia', 'http://localhost')
  const parts = url.pathname.split('/').filter(Boolean)
  const eiaAt = parts.lastIndexOf('eia')
  const kind = eiaAt >= 0 ? parts[eiaAt + 1] || '' : ''

  if (!env?.EIA_API_KEY || !String(env.EIA_API_KEY).trim()) {
    return keyMissing()
  }

  if (kind === 'regions') return loadRegions(env, fetchImpl)
  if (kind === 'interchange') return loadInterchange(env, fetchImpl)
  if (kind === 'history') return loadHistory(url, env, fetchImpl)
  if (kind === 'states') return loadStates(env, fetchImpl)

  return jsonResult(
    404,
    {
      ok: false,
      error: 'Unknown EIA route. Use /api/live/eia/regions, /interchange, /history, or /states.',
      code: 'NOT_FOUND',
    },
    false
  )
}

export function clearEiaCache() {
  cache.clear()
}
