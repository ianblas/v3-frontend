import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ethereumRiders, transactionScale } from '../src/encoding.mjs'
import { seating } from '../src/seating.mjs'
import { seat } from '../src/boarding.mjs'

const samples = (values) => values.map((gas, i) => ({ id: String(i), fee: i, size: 5, gas }))
test('a batch of high gas limits stays average, with equal sizes for equal data', () => {
  const raw = samples([21000, ...Array(148).fill(16000000), ...Array(88).fill(16099028)])
  const riders = ethereumRiders(raw)
  assert.equal(riders[1].streetScale, 0.8)
  assert.equal(riders[148].streetScale, 0.8)
  assert.ok(riders[0].streetScale < 0.65)
  assert.ok(riders.at(-1).streetScale > 0.85 && riders.at(-1).streetScale < 1)
  assert.deepEqual(
    riders.map((t) => t.id),
    raw.map((t) => t.id),
  )
  assert.ok(raw.every((t) => t.streetScale == null && t.size === 5))
  assert.deepEqual(ethereumRiders([]), [])
  assert.equal(ethereumRiders(samples([21000]))[0].streetScale, 0.8)
})

test('walking, boarding and cached seats use the same current pool, including both middle values', () => {
  const rows = samples([21000, 42000, 84000, 16000000])
  const pool = { ids: rows.map((t) => t.id), rows }
  const { rows: rendered, waiting } = seating(pool, [{ ids: ['0', '3'] }], 'eth')
  assert.ok(transactionScale(rendered.get('1')) < 0.8)
  assert.ok(transactionScale(rendered.get('2')) > 0.8)
  assert.equal(waiting[0], rendered.get('2'))
  assert.ok(transactionScale(rendered.get('3')) > 1.07)
  assert.equal(seat(100, 100, rendered.get('3')).diameter, 26 * transactionScale(rendered.get('3')))
  const next = ethereumRiders([rows[1], rows[1], rows[2]])
  assert.equal(transactionScale(next[0]), 0.8)
  assert.equal(seating(pool, [], 'btc').rows.get('1'), rows[1])
})

test('common caps do not trigger a wave of halos as the median crosses groups', () => {
  const input = [...Array(60).fill(21000), ...Array(39).fill(16000000), 16000001]
  const sizes = ethereumRiders(samples(input)).map(transactionScale)
  assert.equal(sizes[59], 0.8)
  assert.ok(sizes[60] > 0.8 && sizes[60] < 1.07)
  assert.ok(sizes[99] >= sizes[60])
  const flat = ethereumRiders(samples([...Array(80).fill(16000000), ...Array(20).fill(16000001)]))
  assert.ok(flat.every((t) => Math.abs(transactionScale(t) - 0.8) < 0.01))
})
