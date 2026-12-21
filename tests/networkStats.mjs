import { test } from 'node:test'
import assert from 'node:assert/strict'
import { transferUSD, pins, observedStats, arrivals, pendingRate } from '../src/networkStats.mjs'

test('recent stats join backfill by parent and exclude the oldest block from TPS', () => {
  const row = (height, n) => ({
    height,
    id: String(height),
    parent: String(height - 1),
    timestamp: height * 12,
    used: height,
    rows: Array(n),
  })
  const head = row(5, 24)
  const older = row(3, 1000)
  assert.equal(observedStats([head, older], new Map()).tps, null)
  const stats = observedStats([head, older], new Map([['4', row(4, 12)]]))
  assert.deepEqual(stats, { count: 3, tps: 1.5, interval: 12, tx: 24, used: 4 })
})
test('bar and sign choices survive empty lists and corrupted storage', () => {
  assert.deepEqual(pins('{"sign":["fee","fee"],"bar":[]}'), { bar: [], sign: ['fee'] })
  assert.deepEqual(pins('broken'), pins('{"sign":{},"bar":["fee"]}'))
})

test('observed arrival rate excludes the snapshot, re-ranked rows and stale intervals', () => {
  const observations = arrivals(null, { ids: ['a', 'b'] }, 'btc', 0)
  const previous = { ids: ['a', 'b'], observations }
  for (const chain of ['eth', 'btc']) {
    const data = arrivals(
      previous,
      { ids: ['a', 'c'], pending: [{ id: 'a' }, { id: 'c' }] },
      chain,
      10000,
    )
    assert.equal(pendingRate(data, 10000), 0.1)
    assert.equal(pendingRate(data, 80000), null)
    assert.equal(pendingRate(observations, 1000), null)
  }
})

test('signal estimates simple transfer costs from gwei and atomic units per vB', () => {
  assert.equal(transferUSD('eth', 10, 3000).toFixed(2), '0.63')
  assert.equal(transferUSD('btc', 2, 90000).toFixed(3), '0.252')
  assert.equal(transferUSD('ltc', 1, 60).toFixed(6), '0.000084')
  assert.equal(transferUSD('btc', undefined, 90000), null)
  assert.equal(transferUSD('eth', 10, 0), null)
})

import { transferLabel } from '../src/networkStats.mjs'
import { blockTooltip, transactionTooltip } from '../src/blockHover.mjs'

test('next block uses the signal and later estimates use the whole projection even across the drawing cap', () => {
  const rows = [
    { id: 'a', fee: 15, priority: 1 },
    { id: 'b', fee: 12, priority: 4 },
    { id: 'c', fee: 5.5, priority: 3 },
  ]
  const live = {
    block: { height: 1000 },
    seats: { rows: new Map([['a', rows[0]]]) },
    inventory: { rows },
    projections: [{}, { ids: ['a', 'b', 'c'], count: 3, base: 5 }],
  }
  const signal = transferLabel('eth', 10, 3000)
  assert.equal(
    blockTooltip('eth', 3000, { live, index: 0, signal }),
    'Pending · #1,001\nTransfer ≈ $0.63',
  )
  assert.match(
    blockTooltip('eth', 3000, { live, index: 1 }),
    /1,002\nTransfer at median rate ≈ \$0\.378$/,
  )
  assert.match(blockTooltip('eth', undefined, { live, index: 1 }), /Fee —$/)
  assert.match(
    blockTooltip('ltc', 60, {
      live: { block: live.block, projections: [{}, { median: 1 }] },
      index: 1,
    }),
    /< \$0.0001$/,
  )
})

test('confirmed fee uses the exact block and excludes coinbase, with no estimate for missing observations', () => {
  const block = { height: 891000, rows: [{ fee: 0 }, { fee: 1 }, { fee: 3 }] }
  assert.equal(
    blockTooltip('btc', 90000, { block }),
    'Confirmed · #891,000\nTransfer at median rate ≈ $0.252',
  )
  assert.match(blockTooltip('btc', 90000, { block: { ...block, rows: [{ fee: 0 }] } }), /Fee —$/)
  assert.match(blockTooltip('btc', 45000, { block }), /\$0.126$/)
})

test('hover identifies actual gas, gas limits, UTXO size and coinbase correctly', () => {
  const tx = { id: 'abc', gas: 55000, used: 21000, vsize: 142 }
  assert.equal(
    transactionTooltip('eth', tx, 11, true, 'USDC', 2, false),
    'USDC · Confirmed · #11\nabc · 2 gwei · 21,000 gas used',
  )
  assert.match(
    transactionTooltip('eth', { ...tx, used: undefined }, 12, false, 'USDC', 2, false),
    /55,000 gas limit/,
  )
  assert.equal(
    transactionTooltip('btc', tx, 11, true, '', 0, true),
    'Coinbase · Confirmed · #11\nabc · 142 vB',
  )
})

import { seedThroughput } from '../src/networkStats.mjs'
test('TPS and Pending default pins respect saved choices and validate startup data', () => {
  assert.deepEqual(pins(null).bar, ['tps', 'pending'])
  assert.deepEqual(pins('{"bar":["load","pending"],"sign":[]}').bar, ['load', 'pending'])
  const point = (n) => [{ at: 1000, n }]
  const seed = { tps: point(2.4), height: point(44), tx: point(2) }
  const block = { height: 44, rows: [{}, {}] }
  assert.equal(seedThroughput(seed, block, 5000), 2.4)
  assert.equal(seedThroughput(seed, block, 62000), null)
  assert.equal(seedThroughput({ ...seed, tx: point(3) }, block, 5000), null)
  assert.equal(seedThroughput(seed, { ...block, height: 45 }, 5000), null)
  assert.equal(seedThroughput(undefined, block, 5000), null)
})
