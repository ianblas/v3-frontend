import { test } from 'node:test'
import assert from 'node:assert/strict'
import { streetInventory, seating } from '../src/seating.mjs'
import { poolHistory } from '../src/networkStats.mjs'
import { cabinMap, pendingMapEnabled } from '../src/cabinMap.mjs'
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
  const second = street.buses[1]
  const options = { tileCabins: true, showMaps: true, roofs: false }
  assert.equal(pendingMapEnabled(options, second), true)
  assert.equal(pendingMapEnabled({ ...options, showMaps: false }, second), true)
  assert.equal(pendingMapEnabled({ ...options, tileCabins: false }, second), false)
  assert.equal(pendingMapEnabled(options, { count: 1600 }), false)
  const visible = seating(street.pool, street.buses, 'eth').rows
  const tiles = cabinMap(second.ids, visible, true, second.base, false, false)
  assert.deepEqual(new Set(tiles.keys()), new Set(second.ids))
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

test('ETH filters stale and distant bids without changing the full forecast', () => {
  const now = 1800000000
  const rows = [
    { id: 'old', fee: 10, seen: now - 86400 },
    { id: 'recent', fee: 10, seen: now - 899 },
    { id: 'cheap', fee: 12, cap: 6.69, from: 'Alice', nonce: 0 },
    { id: 'child', fee: 100, from: 'alice', nonce: 1 },
    { id: 'low-tip', fee: 0, cap: 10, priority: 0 },
    { id: 'missing-age', fee: 10 },
    { id: 'queued', fee: 10, seen: now - 900 },
  ]
  const pool = { at: now * 1000, nextBaseFee: 10, rows, ids: rows.map((r) => r.id) }
  const buses = [
    { ids: ['low-tip', 'old'], count: 2 },
    { ids: ['cheap', 'child'], count: 2 },
  ]
  const street = streetInventory('eth', pool, buses, 9)
  assert.deepEqual(street.pool.ids, ['recent', 'low-tip', 'missing-age'])
  assert.deepEqual(street.buses, [{ ids: ['low-tip'], count: 2 }])
  assert.equal(seating(street.pool, street.buses, 'eth').outside, 2)
  assert.equal(pool.rows.length, 7)
  assert.deepEqual(buses[1].ids, ['cheap', 'child'])
  assert.deepEqual(streetInventory('eth', pool, buses, 9, ['queued', 'cheap']).buses[1].ids, [
    'cheap',
  ])
  assert.ok(
    streetInventory('eth', { ...pool, nextBaseFee: 8 }, buses, 9).pool.ids.includes('child'),
  )
  assert.equal(streetInventory('btc', pool, buses, 9).pool, pool)
})

test('ETH gives nearby gaps six minutes and keeps consecutive forecasted rows and watches', () => {
  const now = 1800000000
  const rows = [1, 2, 3, 7, 5].map((nonce) => ({
    id: String(nonce),
    nonce,
    accountNonce: 0,
    fee: 10,
    waitReason: 'nonce',
    seen: now - (nonce === 2 ? 359 : nonce === 7 ? 1 : 360),
  }))
  const pool = { at: now * 1000, rows, ids: rows.map((r) => r.id) }
  const buses = [{ count: 1, ids: ['1'] }]
  assert.deepEqual(streetInventory('eth', pool, buses, 10, ['5']).pool.ids, ['1', '2', '5'])
  assert.deepEqual(streetInventory('eth', { ...pool, at: pool.at + 1000 }, buses, 10).pool.ids, [
    '1',
  ])
})

test('persistent underbids disappear from distant buses and return when affordable', () => {
  const at = 1800000000000
  const rows = [299, 300].map((age) => ({
    id: String(age),
    seen: at / 1000 - age,
    cap: 9,
    fee: 20,
  }))
  const pool = { at, rows, ids: ['299', '300'] }
  const buses = [
    { ids: [], count: 0 },
    { ids: pool.ids, count: 2 },
  ]
  const street = streetInventory('eth', pool, buses, 10)
  assert.deepEqual(street.buses[1].ids, ['299'])
  assert.equal(street.buses[0].count, 0)
  assert.equal(streetInventory('eth', { ...pool, at: at + 1000 }, buses, 10).buses.length, 0)
  assert.equal(streetInventory('eth', pool, buses, 9).pool, pool)
  assert.equal(streetInventory('eth', pool, buses, 10, ['300']).pool, pool)
})

test('filtering does not leave a long strip of empty blocks or move a later bid up', () => {
  const rows = [
    { id: 'cheap', fee: 1 },
    { id: 'later', fee: 10 },
  ]
  const pool = { rows, ids: rows.map((r) => r.id) }
  const buses = [
    { count: 1, ids: ['cheap'] },
    { count: 0, ids: [] },
    { count: 0, ids: [] },
    { count: 1, ids: ['later'] },
  ]
  const street = streetInventory('eth', pool, buses, 10)
  assert.equal(street.buses.length, 0)
  assert.deepEqual(street.pool.ids, ['later'])
  assert.equal(buses[3].ids[0], 'later')
})

test('ETH caps only blocked sidewalk traffic and leaves real data intact', () => {
  const rows = Array.from({ length: 420 }, (_, i) => ({
    id: String(i),
    fee: 10,
    seen: 100,
    waitReason: 'nonce',
    nonce: (i % 6) + 1,
    accountNonce: 0,
  }))
  rows.push({ id: 'ready', fee: 12, seen: 100 })
  const pool = { at: 300000, rows, ids: rows.map((r) => r.id) }
  const street = streetInventory('eth', pool, [], 10, ['419'])
  assert.equal(street.pool.ids.length, 402)
  for (const id of ['ready', '419', '0']) assert.ok(street.pool.ids.includes(id))
  assert.equal(pool.ids.length, 421)
})
