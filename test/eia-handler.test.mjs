import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  aggregateInterchange,
  aggregateRegionRows,
  buildStateProfiles,
  clearEiaCache,
  handleEiaRequest,
  historySeries,
} from '../api/eia/handler.mjs'

test('missing EIA_API_KEY returns EIA key not set and does not call the network', async () => {
  clearEiaCache()
  let called = false
  const out = await handleEiaRequest('/api/live/eia/regions', {}, () => {
    called = true
    throw new Error('should not fetch')
  })
  assert.equal(called, false)
  assert.equal(out.status, 503)
  assert.equal(out.body.error, 'EIA key not set')
  assert.equal(out.body.code, 'EIA_KEY_MISSING')
  assert.equal(JSON.stringify(out.body).includes('api_key'), false)
})

test('region aggregate keeps -4044 interchange and separates the forecast', () => {
  const agg = aggregateRegionRows([
    {
      period: '2026-12-04T17',
      respondent: 'CISO',
      'respondent-name': 'California ISO',
      type: 'D',
      value: '30402',
      'value-units': 'megawatthours',
    },
    {
      period: '2026-12-04T17',
      respondent: 'CISO',
      'respondent-name': 'California ISO',
      type: 'NG',
      value: '28000',
      'value-units': 'megawatthours',
    },
    {
      period: '2026-12-04T17',
      respondent: 'CISO',
      'respondent-name': 'California ISO',
      type: 'TI',
      value: '-4044',
      'value-units': 'megawatthours',
    },
    {
      period: '2026-12-04T17',
      respondent: 'CISO',
      'respondent-name': 'California ISO',
      type: 'DF',
      value: '31000',
      'value-units': 'megawatthours',
    },
    {
      period: '2026-12-04T16',
      respondent: 'ERCO',
      'respondent-name': 'ERCOT',
      type: 'D',
      value: '3404',
      'value-units': 'megawatthours',
    },
  ])
  const ciso = agg.balancingAuthorities.find((b) => b.id === 'CISO')
  assert.equal(ciso.interchange.value, -4044)
  assert.equal(ciso.forecast.value, 31000)
  assert.equal(agg.sharedHour.period, '2026-12-04T17')
  assert.equal(agg.sharedHour.demandMw, 30402)
  assert.equal(agg.sharedHour.interchangeAbsMw, 4044)
  const erco = agg.balancingAuthorities.find((b) => b.id === 'ERCO')
  assert.equal(erco.demand.value, 3404)
})

test('history series does not fold the forecast into demand', () => {
  const series = historySeries([
    { period: '2026-12-04T17', respondent: 'CISO', type: 'D', value: '100' },
    { period: '2026-12-04T17', respondent: 'CISO', type: 'DF', value: '80' },
    { period: '2026-12-04T17', respondent: 'ERCO', type: 'D', value: '50' },
  ])
  assert.equal(series.length, 1)
  assert.equal(series[0].demandMw, 150)
  assert.equal(series[0].forecastMw, 80)
  assert.equal(series[0].demandBaCount, 2)
})

test('interchange aggregate keeps a negative flow', () => {
  const agg = aggregateInterchange([
    { period: '2026-12-04T17', fromba: 'CISO', toba: 'BPAT', value: '-4044' },
    { period: '2026-12-04T16', fromba: 'CISO', toba: 'NEVP', value: '10' },
  ])
  assert.equal(agg.period, '2026-12-04T17')
  assert.equal(agg.pairs.length, 1)
  assert.equal(agg.pairs[0].value, -4044)
})

test('state profiles leave missing trade empty and do not treat zero generation as a clean share', () => {
  const states = buildStateProfiles({
    summaryRows: [
      {
        period: '2023',
        stateID: 'CA',
        'net-summer-capacity': '80000',
        'net-generation': '200000',
        'prime-source': 'Natural gas',
      },
    ],
    capabilityRows: [
      {
        period: '2023',
        stateId: 'CA',
        producertypeid: 'TOT',
        'producer-type-name': 'Total Electric Power Industry',
        energysourceid: 'NG',
        'energy-source-desc': 'Natural gas',
        capability: '38000',
      },
      {
        period: '2023',
        stateId: 'CA',
        producertypeid: 'ELEC',
        'producer-type-name': 'Electric utilities',
        energysourceid: 'SUN',
        'energy-source-desc': 'Solar',
        capability: '99999',
      },
    ],
    dispositionRows: [{ period: '2023', state: 'CA', 'net-interstate-trade': null }],
    generationRows: [
      { period: '2023', location: 'CA', sectorid: '99', fueltypeid: 'NG', fuelTypeDescription: 'natural gas', generation: '100' },
      { period: '2023', location: 'CA', sectorid: '99', fueltypeid: 'SUN', fuelTypeDescription: 'solar', generation: '50' },
      { period: '2023', location: 'CA', sectorid: '99', fueltypeid: 'HPS', fuelTypeDescription: 'pumped storage', generation: '-4' },
      { period: '2022', location: 'WY', sectorid: '99', fueltypeid: 'COL', fuelTypeDescription: 'coal', generation: '0' },
    ],
  })
  assert.equal(states.CA.capacityMw, 80000)
  assert.equal(states.CA.cleanSharePct, 33.3)
  assert.equal(states.CA.bySource.length, 1)
  assert.equal(states.CA.bySource[0].capabilityMw, 38000)
  assert.equal(states.CA.trade.netInterstateTradeMillionKwh, null)
  assert.equal(states.WY.cleanSharePct, null)
})

test('a successful handler does not echo the API key', async () => {
  clearEiaCache()
  const out = await handleEiaRequest('/api/live/eia/regions', { EIA_API_KEY: 'secret-key-value' }, async () => {
    return new Response(
      JSON.stringify({
        response: {
          data: [
            {
              period: '2026-12-04T17',
              respondent: 'CISO',
              'respondent-name': 'California ISO',
              type: 'D',
              value: '10',
              'value-units': 'megawatthours',
            },
          ],
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    )
  })
  assert.equal(out.status, 200)
  assert.equal(out.body.sharedHour.demandMw, 10)
  assert.equal(out.headers['Cache-Control'].includes('s-maxage=300'), true)
  const blob = JSON.stringify(out)
  assert.equal(blob.includes('secret-key-value'), false)
})
