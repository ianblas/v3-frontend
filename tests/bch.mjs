import test from 'node:test'
import assert from 'node:assert/strict'
import { reducePacket } from '../src/poolSync.mjs'
import { reconcilePool } from '../src/projections.mjs'
import { bitcoinForecast } from '../src/bitcoinPacking.mjs'
import { readShare, sharePath } from '../src/sharing.mjs'
import { storefronts } from '../src/boulevardData.mjs'

const ids = ['a'.repeat(64), 'b'.repeat(64)]
const pending = ids.map((id, i) => ({
  id,
  fee: i + 1,
  vsize: 600000,
  activity: i ? 'cashtokens' : 'payments',
}))
const packet = { ids, pending, at: 1, total: 2, detailed: 2 }
test('BCH uses byte capacity, orders by sat/B and clears confirmed passengers', () => {
  const { next } = reducePacket(null, packet, 'bch', undefined, 1)
  const [bus] = bitcoinForecast(next)
  assert.deepEqual(bus.ids, [ids[1], ids[0]])
  assert.equal(bus.load, 1200000 / 32000000)
  assert.deepEqual(
    storefronts('bch', next).map((x) => x.count),
    venues.bch.map((v) => Number(['payments', 'cashtokens'].includes(v.id))),
  )
  const { result } = reconcilePool(next, [{ rows: [pending[1]] }])
  assert.deepEqual(bitcoinForecast(result)[0].ids, [ids[0]])
  assert.deepEqual(result.ids, [ids[0]])
})
test('BCH rejects partial inventory and keeps shared hashes on BCH', () => {
  assert.throws(() =>
    reducePacket(
      null,
      { ...packet, detailed: 1, pending: pending.slice(0, 1) },
      'bch',
      undefined,
      1,
    ),
  )
  for (const kind of ['tx', 'block'])
    assert.deepEqual(readShare(sharePath('bch', kind, ids[0])), { chain: 'bch', kind, id: ids[0] })
})

import {
  occupiedExtra,
  fleet,
  confirmedTrim,
  overBus,
  PITCH,
  extension,
  STOP,
} from '../src/fleet.mjs'
import { cabinMap, tileFlight } from '../src/cabinMap.mjs'
import { rearDoorY } from '../src/streetLayout.mjs'
import { venues } from '../src/venues.mjs'
import { shopMatches } from '../src/search.mjs'
test('articulated BCH cabins clear the following bus and reach history on the regular road', () => {
  const extra = extension('bch')
  assert.ok(extra > 100)
  assert.equal(extension('btc'), 0)
  const block = { used: 100000, limit: 32000000 }
  assert.equal(confirmedTrim(block, 0, extra), -extra)
  assert.equal(fleet(0, extra).front, STOP + PITCH + extra)
  for (let i = 0; i <= 150; i++) {
    const age = i / 100
    const { front, leaving } = fleet(age, extra)
    assert.ok(front - leaving >= 334 - confirmedTrim(block, age, extra) - 1)
  }
  assert.equal(confirmedTrim(block, 1.24, extra), confirmedTrim(block))
  assert.equal(fleet(1.24, extra).leaving, fleet(1.24).leaving)
  assert.ok(overBus(STOP + 400, STOP, -extra))
  assert.ok(!overBus(STOP + 400, STOP))
})
test('BCH tiles use the extended map and leave through the rear door', () => {
  const extra = extension('bch')
  const rows = new Map(pending.map((r) => [r.id, r]))
  const cells = cabinMap(ids, rows, false, undefined, false, false, false, extra)
  assert.equal(Math.max(...[...cells.values()].map((t) => t.y + t.h / 2)), 245 + extra)
  assert.equal(tileFlight(cells.get(ids[0]), 1, true, extra).y, rearDoorY + extra)
})
test('BCH activity is searchable and each output category has one door', () => {
  const shops = venues.bch
  const keys = shops.map((s) => s.id)
  const rows = keys.map((activity) => ({ activity }))
  const counts = storefronts('bch', { rows, ids: keys })
  for (const key of keys) assert.equal(counts[shops.findIndex((v) => v.id === key)].count, 1)
  assert.equal(
    shopMatches('PUSD', [{ symbol: 'bch', name: 'Bitcoin Cash', shops }])[0].id,
    'paryon',
  )
})

test('a Kepler swap lights only the game doorway', () => {
  const rows = [{ id: 'a', activity: 'kepler' }]
  const counts = storefronts('bch', { rows, ids: ['a'] })
  const lit = venues.bch.filter((_, i) => counts[i].count)
  assert.deepEqual(lit.map((shop) => shop.id), ['kepler'])
  assert.equal(lit[0].site, 'https://www.kepler22b.xyz/')
})

import { blockTooltip } from '../src/blockHover.mjs'
import { groups } from '../src/blockTools.mjs'
import { rearExit } from '../src/seating.mjs'
test('BCH capacity is distinct from the readable forward map and departure size', () => {
  const pitch = PITCH + extension('bch')
  for (const load of [0, 0.003, 0.25, 0.5, 0.99, 1]) {
    const extra = extension('bch', load)
    assert.ok(297 + extra >= 800 && 297 + extra < pitch)
    const map = occupiedExtra(extra, load)
    assert.ok(map <= extra && map >= 0)
    if (load < 0.01) assert.equal(map, 0)
    if (load === 1) assert.equal(map, extra)
    const testBus = { count: 1, load }
    const exit = rearExit(
      {
        pool: { chain: 'bch' },
        buses: [testBus, testBus],
        seats: { rows: new Map([[ids[0], pending[0]]]), ranks: new Map([[ids[0], 0]]) },
      },
      pending[0],
      1,
      0,
      1,
    )
    assert.equal(exit.origin.y, STOP + pitch + rearDoorY + extra)
    for (let i = 0; i < 190; i++) {
      const age = i / 100
      const { front, leaving } = fleet(age, extension('bch'))
      const trim = confirmedTrim({ used: load * 32e6, limit: 32e6 }, age, extra)
      assert.ok(front - leaving >= 297 - trim)
    }
  }
  const live = { block: { height: 123 }, projections: [{ load: 80000 / 32e6 }] }
  assert.match(blockTooltip('bch', 1, { live, index: 0 }), /80,000 B .*32 MB.*0.25%/)
  assert.match(
    blockTooltip('bch', 1, { block: { height: 123, used: 80000, limit: 32e6, rows: [] } }),
    /0.25%/,
  )
})
test('BCH filters and aliases map to the same project as the doorway', () => {
  const networks = [{ symbol: 'bch', name: 'Bitcoin Cash', shops: venues.bch }]
  for (const [query, id] of [
    ['BCH Bull', 'anyhedge'],
    ['Guanaco DEX', 'guanaco'],
    ['Kepler22b', 'kepler'],
    ['Kepler 22b', 'kepler'],
    ['MUSD', 'moria'],
    ['Cauldron', 'cauldron'],
  ]) {
    const [shop] = shopMatches(query, networks)
    assert.equal(shop.id, id)
    const items = groups('bch', [{ id: '1', activity: id }])
    assert.equal(items.length, 1)
    assert.equal(items[0].label, shop.name)
  }
})

import { poolRequest } from '../src/mods/feeds.mjs'
test('TxCity uses separate inventories without redirecting ETH or custom relays', () => {
  for (const coin of ['btc','bch','ltc']) {
    assert.ok(poolRequest(coin,{id:'txcity'},12).endsWith('/city/'+coin+'?since=12'))
    assert.ok(poolRequest(coin,null,0).endsWith('/pool/'+coin+'?since=0'))
  }
  assert.ok(poolRequest('eth',{id:'txcity'},0).endsWith('/pool/eth?since=0&source=txcity'))
  assert.ok(poolRequest('btc',{id:'txcity',relay:'https://example.org'},0).startsWith('https://example.org/pool/btc?'))
})
