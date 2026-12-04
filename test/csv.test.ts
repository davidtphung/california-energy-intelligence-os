import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertCaisoCsv, contentTypeIsHtml, forecastMw, caisoStatusFigures, parseCsv } from '../src/lib/csv.ts'

const FUEL_WITH_4044 = `Time,Solar,Wind,Geothermal,Biomass,Biogas,Small hydro,Coal,Nuclear,Natural Gas,Large Hydro,Batteries,Imports,Other
00:00,-60,7571,669,206,158,118,2,2219,8612,1216,-4044,2175,0
00:05,3404,7421,669,208,158,118,3,2219,8556,1250,486,2211,0
`

test('fuelsource CSV containing -4044 and 3404 is accepted', () => {
  const check = assertCaisoCsv(FUEL_WITH_4044, 'fuelsource')
  assert.equal(check.ok, true)
  const rows = parseCsv(FUEL_WITH_4044)
  assert.equal(rows[1][11], '-4044')
  assert.equal(rows[2][1], '3404')
})

test('co2 CSV containing 3404 is accepted', () => {
  const text = `Time,Biogas CO2,Biomass CO2,Natural Gas CO2,Coal CO2,Imports CO2,Geothermal CO2
00:00,80,88,3404,2,920,6
`
  assert.equal(assertCaisoCsv(text, 'co2').ok, true)
})

test('HTML and a bare 404 page are rejected from header shape', () => {
  const html = assertCaisoCsv('<html><body>404 Not Found</body></html>', 'fuelsource')
  assert.equal(html.ok, false)
  if (!html.ok) assert.equal(html.reason, 'HTML body')
  const bare = assertCaisoCsv('404 Not Found\n', 'storage')
  assert.equal(bare.ok, false)
  if (!bare.ok) assert.equal(bare.reason, 'Unexpected header')
  assert.equal(contentTypeIsHtml('text/html; charset=utf-8'), true)
  assert.equal(contentTypeIsHtml('text/csv'), false)
})

test('systemstatus produced header is accepted', () => {
  const text = `Produced,12/04/2026 09:07
Current demand,30402,12/04/2026 09:04
Forecasted peak,0,12/04/2026 17:45
Tomorrow's Forecasted peak,25371
`
  assert.equal(assertCaisoCsv(text, 'systemstatus').ok, true)
})

test('forecast of 0 or blank is empty and a positive peak is kept', () => {
  assert.equal(forecastMw(0), null)
  assert.equal(forecastMw(null), null)
  assert.equal(forecastMw(undefined), null)
  assert.equal(forecastMw(-5), null)
  assert.equal(forecastMw(25371), 25371)
})

test('capacity and reserves are read only when present and positive', () => {
  const rows = parseCsv(`Produced,12/04/2026 09:07
Current demand,30402,12/04/2026 09:04
Available capacity,45000,12/04/2026 09:04
Operating reserves,0,12/04/2026 09:04
Forecasted peak,27399,12/04/2026 17:45
`)
  const figs = caisoStatusFigures(rows)
  assert.equal(figs.capacity?.mw, 45000)
  assert.equal(figs.reserves, null)
})
