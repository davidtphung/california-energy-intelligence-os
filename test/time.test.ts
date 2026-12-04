import assert from 'node:assert/strict'
import { test } from 'node:test'
import { caisoIntervalMs, formatPacific, pacificWallToUtc, parseCaisoLocal } from '../src/lib/time.ts'

test('December wall time is Pacific standard time', () => {
  const ms = pacificWallToUtc(2026, 12, 4, 9, 4)
  assert.equal(ms, Date.parse('2026-12-04T17:04:00Z'))
  assert.equal(parseCaisoLocal('12/04/2026 09:04'), ms)
})

test('July wall time is Pacific daylight time', () => {
  const ms = pacificWallToUtc(2026, 7, 4, 9, 4)
  assert.equal(ms, Date.parse('2026-07-04T16:04:00Z'))
})

test('fuel interval uses the produced date plus HH:MM', () => {
  const ms = caisoIntervalMs('12/04/2026 09:07', '09:05')
  assert.equal(ms, Date.parse('2026-12-04T17:05:00Z'))
  const label = formatPacific(ms)
  assert.match(label, /9:05/)
  assert.match(label, /PST/)
})
