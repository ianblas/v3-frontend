import { test } from 'node:test'
import assert from 'node:assert/strict'
import { streetInventory, seating } from '../src/seating.mjs'
import { poolHistory } from '../src/networkStats.mjs'
import { gasBuses } from '../src/projections.mjs'

test('only ETH rendering is capped, across blocks and through a nonce dependency', () => {
  const rows = Array.from({ length: 3400 }, (_, i) => ({ id: 'tx' + i, fee: i + 1, gas: 21000 }))
  rows[0].from = rows[3399].from = 'alice'
  rows[0].nonce = 0
  rows[3399].nonce = 1
  const pool = { rows, ids: rows.map((r) => r.id) }
  const buses = gasBuses(rows, { limit: 21000 * 1600, used: 0, rows: [] })
  const street = streetInventory('eth', pool, buses, 0)
  assert.equal(street.pool.ids.length, 3000)
  assert.equal(street.buses.length, 2)
  assert.equal(street.buses[1].ids.length, 1400)
  assert.equal(street.buses[1].count, 1600)
  assert.equal(street.pool.ids.includes('tx3399'), false)
  assert.equal(street.pool.ids.includes('tx3398'), true)
  assert.equal(pool.ids.length, 3400)
  assert.equal(buses.flatMap((b) => b.ids).length, 3400)
  assert.equal(streetInventory('btc', pool, buses).pool, pool)
  assert.equal(streetInventory('ltc', pool, buses).buses, buses)
  const queue = streetInventory('eth', pool, buses.slice(0, 1), 0)
  const seats = seating(queue.pool, queue.buses, 'eth')
  assert.equal(seats.waiting.length, 1400)
  assert.equal(seats.rows.size, 3000)
})
test('pool history deduplicates minutes, preserves gaps and expires after one day', () => {
  const saved = JSON.stringify([
    { minute: 0, count: 50 },
    { minute: 1, count: 42 },
    { minute: 1440, count: 80 },
    { minute: 1441, count: 22 },
    { minute: 8, count: -1 },
  ])
  assert.deepEqual(poolHistory(saved, 1440 * 60000, 0), [
    { minute: 1, count: 42 },
    { minute: 1440, count: 0 },
  ])
  assert.deepEqual(poolHistory('bad', 60000, 2), [{ minute: 1, count: 2 }])
})

test('rendering a subset keeps gas sizes relative to the complete pool', () => {
  const r = { id: 'a', gas: 21000 }
  const population = [r, { id: 'b', gas: 200000 }, { id: 'c', gas: 200000 }]
  const seats = seating({ rows: [r], ids: ['a'] }, [], 'eth', population)
  assert.ok(seats.rows.get('a').streetScale < 0.8)
})

test('quiet ETH queue uses the relay clock and cap without changing forecasts or inventory', () => {
  const now = 1800000000
  const rows = [
    { id: 'old', fee: 9, seen: now - 604800 },
    { id: 'recent', fee: 9, seen: now - 604799 },
    { id: 'cheap', fee: 12, cap: 4.99 },
    { id: 'low-tip', fee: 0, cap: 5, priority: 0 },
    { id: 'missing-age', fee: 10 },
    { id: 'projected', fee: 1, seen: now - 800000 },
  ]
  const pool = { at: now * 1000, nextBaseFee: 10, rows, ids: rows.map((r) => r.id) }
  const buses = [{ ids: ['projected'], count: 1 }]
  const street = streetInventory('eth', pool, buses, 9)
  assert.deepEqual(street.pool.ids, ['recent', 'low-tip', 'missing-age', 'projected'])
  assert.equal(seating(street.pool, street.buses, 'eth').outside, 3)
  assert.deepEqual(street.buses, buses)
  assert.equal(pool.rows.length, 6)
  assert.equal(streetInventory('eth', pool, buses, 9, ['old', 'cheap']).pool, pool)
  assert.ok(
    streetInventory('eth', { ...pool, nextBaseFee: 8 }, buses, 9).pool.ids.includes('cheap'),
  )
  assert.equal(streetInventory('btc', pool, buses, 9).pool, pool)
})
